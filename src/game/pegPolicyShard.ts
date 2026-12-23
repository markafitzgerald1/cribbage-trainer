import type { Rank } from "./Card";

// The contract is simulate-cribbage-games docs/policy-shards.md.
const MAGIC = Array.from("CPS", (letter) => letter.charCodeAt(0));
const VERSION_WITHOUT_COSTS = "1".charCodeAt(0);
const VERSION_WITH_COSTS = "2".charCodeAt(0);
const ROW_COUNT_OFFSET = 4;
const HEADER_BYTES = 8;
const HISTORY_BYTES = 8;
const HIGH_WORD_OFFSET = 4;
const RANK_SLOTS = 4;
const COUNT_BYTES = 2;
const MINIMUM_WIDTH = 2;
const RANKS = 13;
const NO_COST = 255;
export const COSTS_PER_POINT = 100;
// A stored cost of 254 means at least that much.
export const COST_CAP = 254;
export const POLICY_DENOMINATOR = 1000;
// Thirteen four-bit events: 16 ** 13, which is 2 ** 52.
const HISTORY_KEY_LIMIT = 4_503_599_627_370_496;
const WORD = 4_294_967_296;
const HALF = 2;
const NIBBLE = 16;
const NOT_FOUND = -1;

export interface PolicyRow {
  // Each rank's cost against the best one, in COSTS_PER_POINT; null when the file has none for this row.
  readonly costs: readonly number[] | null;
  readonly ranks: readonly Rank[];
  readonly counts: readonly number[];
  readonly supported: boolean;
}

export interface PolicyShard {
  readonly rowCount: number;
  readonly lookup: (historyKey: number) => PolicyRow | null;
}

interface Columns {
  readonly view: DataView;
  readonly rows: number;
  readonly ranksAt: number;
  readonly widthsAt: number;
  readonly supportAt: number;
  readonly countsAt: number;
  readonly costsAt: number | null;
}

// Every event is a token from 1 to 15, so no nibble below the top may be 0.
const isPackedHistory = (history: number): boolean =>
  history === 0 ||
  (history % NIBBLE !== 0 && isPackedHistory(Math.floor(history / NIBBLE)));

const readHistories = (columns: Columns): Float64Array | null => {
  const histories = new Float64Array(columns.rows);
  let previous = 0;
  for (let row = 0; row < columns.rows; row += 1) {
    const at = HEADER_BYTES + row * HISTORY_BYTES;
    const delta =
      columns.view.getUint32(at, true) +
      columns.view.getUint32(at + HIGH_WORD_OFFSET, true) * WORD;
    const history = previous + delta;
    if (
      (row > 0 && delta === 0) ||
      history >= HISTORY_KEY_LIMIT ||
      !isPackedHistory(history)
    ) {
      return null;
    }
    histories.set([history], row);
    previous = history;
  }
  return histories;
};

const readBytes = (view: DataView, at: number, length: number): number[] =>
  Array.from({ length }, (_, index) => view.getUint8(at + index));

const readRanks = (
  columns: Columns,
  row: number,
  width: number,
): Rank[] | null => {
  const slots = readBytes(
    columns.view,
    columns.ranksAt + row * RANK_SLOTS,
    RANK_SLOTS,
  );
  const ranks = slots.slice(0, width);
  const canonical = [...new Set(ranks)].sort((left, right) => left - right);
  const ascending =
    canonical.join() === ranks.join() && ranks.every((rank) => rank < RANKS);
  const padded = slots.slice(width).every((slot) => slot === 0);
  return ascending && padded ? (ranks as Rank[]) : null;
};

const readCounts = (view: DataView, at: number, width: number): number[] =>
  Array.from({ length: width }, (_, index) =>
    view.getUint16(at + index * COUNT_BYTES, true),
  );

// Costs sit on exactly the supported rows, where the best card costs nothing.
const isSoundCostRow = (costs: readonly number[], supported: boolean) =>
  supported
    ? Math.min(...costs) === 0 && Math.max(...costs) !== NO_COST
    : costs.every((cost) => cost === NO_COST);

const readRows = (columns: Columns): PolicyRow[] | null => {
  let action = 0;
  const rows: PolicyRow[] = [];
  for (let row = 0; row < columns.rows; row += 1) {
    const width = columns.view.getUint8(columns.widthsAt + row);
    const support = columns.view.getUint8(columns.supportAt + row);
    if (width < MINIMUM_WIDTH || width > RANK_SLOTS || support > 1) {
      return null;
    }
    const supported = support === 1;
    const ranks = readRanks(columns, row, width);
    const counts = readCounts(
      columns.view,
      columns.countsAt + action * COUNT_BYTES,
      width,
    );
    const costs =
      columns.costsAt === null
        ? null
        : readBytes(columns.view, columns.costsAt + action, width);
    if (
      ranks === null ||
      counts.reduce((sum, count) => sum + count, 0) !== POLICY_DENOMINATOR ||
      (costs !== null && !isSoundCostRow(costs, supported))
    ) {
      return null;
    }
    rows.push({ costs: supported ? costs : null, counts, ranks, supported });
    action += width;
  }
  return rows;
};

const historyAt = (histories: Float64Array, index: number): number =>
  histories.at(index) as number;

const findRow = (histories: Float64Array, key: number): number => {
  let low = 0;
  let high = histories.length;
  while (low < high) {
    const middle = Math.floor((low + high) / HALF);
    if (historyAt(histories, middle) < key) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low < histories.length && historyAt(histories, low) === key
    ? low
    : NOT_FOUND;
};

const columnsOf = (payload: Uint8Array): Columns | null => {
  const version = payload.at(MAGIC.length);
  const hasCosts = version === VERSION_WITH_COSTS;
  if (
    payload.length < HEADER_BYTES ||
    MAGIC.some((byte, index) => payload.at(index) !== byte) ||
    (!hasCosts && version !== VERSION_WITHOUT_COSTS)
  ) {
    return null;
  }
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );
  const rows = view.getUint32(ROW_COUNT_OFFSET, true);
  const ranksAt = HEADER_BYTES + rows * HISTORY_BYTES;
  const widthsAt = ranksAt + rows * RANK_SLOTS;
  const supportAt = widthsAt + rows;
  const countsAt = supportAt + rows;
  const actions = payload
    .slice(widthsAt, supportAt)
    .reduce((sum, width) => sum + width, 0);
  const countsEnd = countsAt + actions * COUNT_BYTES;
  return countsEnd + (hasCosts ? actions : 0) === payload.length
    ? {
        costsAt: hasCosts ? countsEnd : null,
        countsAt,
        ranksAt,
        rows,
        supportAt,
        view,
        widthsAt,
      }
    : null;
};

export const parsePolicyShard = (payload: Uint8Array): PolicyShard | null => {
  const columns = columnsOf(payload);
  const histories = columns === null ? null : readHistories(columns);
  const rows =
    columns === null || histories === null ? null : readRows(columns);
  if (histories === null || rows === null) {
    return null;
  }
  return {
    lookup: (historyKey) => {
      const index = findRow(histories, historyKey);
      return index === NOT_FOUND ? null : (rows.at(index) as PolicyRow);
    },
    rowCount: rows.length,
  };
};

export const drawPolicyRank = (
  row: PolicyRow,
  legal: readonly Rank[],
  draw: number,
): Rank => {
  // Array.from turns a sparse slot into undefined, which every check refuses.
  const ranks = Array.from(row.ranks);
  const counts = Array.from(row.counts);
  const sameMenu =
    ranks.length === legal.length &&
    counts.length === legal.length &&
    ranks.every(
      (rank, index) => Number.isInteger(rank) && rank === legal.at(index),
    );
  const wellFormed =
    counts.every((count) => Number.isInteger(count) && count >= 0) &&
    counts.reduce((sum, count) => sum + count, 0) === POLICY_DENOMINATOR;
  if (
    !sameMenu ||
    !wellFormed ||
    !Number.isInteger(draw) ||
    draw < 0 ||
    draw >= POLICY_DENOMINATOR
  ) {
    throw new Error("The stored menu or the draw does not fit this decision");
  }
  let remaining = draw;
  const index = counts.findIndex((count) => {
    remaining -= count;
    return remaining < 0;
  });
  return ranks.at(index) as Rank;
};
