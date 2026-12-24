import { PONE, type Seat } from "./pegging";
import { type PolicyShard, parsePolicyShard } from "./pegPolicyShard";
import type { BotShardLookup } from "./botHand";
import { index_sha256 as indexDigest } from "../policy-shards.json";

export const policyFilesId = indexDigest;

const HAND_KEY = /^[A2-9TJQK](?:_[A2-9TJQK]){3}$/u;
const GZIP_FIRST_BYTE = 0x1f;
const GZIP_SECOND_BYTE = 0x8b;

const fetchShard = async (
  url: string,
  signal: AbortSignal,
  retry: boolean,
): Promise<PolicyShard | null> => {
  const response = await fetch(url, {
    cache: retry ? "reload" : "default",
    signal,
  });
  if (!response.ok || response.body === null) {
    return null;
  }
  const stream = response.body.pipeThrough(new TransformStream(), { signal });
  const payload = await new Response(stream).arrayBuffer();
  const bytes = new Uint8Array(payload);
  // Fetch may already have decoded a server's Content-Encoding.
  if (bytes[0] !== GZIP_FIRST_BYTE || bytes[1] !== GZIP_SECOND_BYTE) {
    signal.throwIfAborted();
    return parsePolicyShard(bytes);
  }
  const decoded = new Blob([payload])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"), { signal });
  const decompressed = await new Response(decoded).arrayBuffer();
  signal.throwIfAborted();
  return parsePolicyShard(new Uint8Array(decompressed));
};

interface ShardRequest {
  pending: Promise<PolicyShard | null> | null;
  retry: boolean;
}

/**
 * Call for each new hand with its original keep keys. Switching hands
 * invalidates the old lookup and drops both parsed shards.
 */
export const createPolicyShardLoader = (
  baseUrl = import.meta.env.VITE_POLICY_SHARDS_URL ??
    `${import.meta.env.BASE_URL.replace(/\/$/u, "")}/pegging-policy-shards/${indexDigest}/`,
): ((poneKey: string, dealerKey: string) => BotShardLookup) => {
  let stopPrevious: (() => void) | null = null;

  return (poneKey, dealerKey) => {
    stopPrevious?.();
    const controller = new AbortController();
    const { signal } = controller;
    const requests = new Map<Seat, ShardRequest>();
    stopPrevious = () => {
      requests.clear();
      controller.abort();
    };

    return (seat, handKey) => {
      const expectedKey = seat === PONE ? poneKey : dealerKey;
      if (
        signal.aborted ||
        handKey !== expectedKey ||
        !HAND_KEY.test(handKey) ||
        new Set(handKey.split("_")).size === 1
      ) {
        return null;
      }

      const request = requests.get(seat) ?? { pending: null, retry: false };
      requests.set(seat, request);
      const role = seat === PONE ? "pone" : "dealer";
      // Reload after a failure so retries bypass a cached error from Pages.
      request.pending ??= fetchShard(
        `${baseUrl}${role}/${handKey}.bin.gz`,
        signal,
        request.retry,
      )
        .catch(() => null)
        .then((shard) => {
          if (signal.aborted) {
            return null;
          }
          if (shard === null) {
            request.pending = null;
            request.retry = true;
          }
          return shard;
        });
      return request.pending;
    };
  };
};
