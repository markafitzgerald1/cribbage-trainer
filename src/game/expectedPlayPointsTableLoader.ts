import { type ExpectedPlayPointsTable } from "./expectedPlayPoints";
import { createExpectedPointsTableLoader } from "./expectedPointsTableLoader";
import { watchTableLoad } from "../ui/trainingTelemetry";

const loader = createExpectedPointsTableLoader<ExpectedPlayPointsTable>(() =>
  watchTableLoad(import("./expectedPlayPointsTable.json")),
);

export const { getTableSync, loadTable, setTableSync } = loader;
