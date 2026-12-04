import { type ExpectedCribPointsTable } from "./expectedCribPoints";
import { createExpectedPointsTableLoader } from "./expectedPointsTableLoader";
import { watchTableLoad } from "../ui/trainingTelemetry";

const loader = createExpectedPointsTableLoader<ExpectedCribPointsTable>(() =>
  watchTableLoad(import("./expectedCribPointsTable.json")),
);

export const { getTableSync, loadTable, setTableSync } = loader;
