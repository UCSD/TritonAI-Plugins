import { UPSTREAM_TOOLS } from "../src/upstream-tools.ts";
import changes from "./fixtures/full-2026-12-19-changes.json" with { type: "json" };

// The nine changed definitions from tools/list on /mcp (Lucid build 20261218-183926).
// Keep names, input schemas and safety hints. Omit prose and tool-level _meta.
// The remaining contracts use the October capture, independent of the routing policy.
export const decemberChanges = changes;
const replaced = new Set(changes.map(({ name }) => name));
replaced.add("lucid_update_document"); // Renamed to lucid_update_document_metadata.
export const decemberCatalog = [
  ...UPSTREAM_TOOLS.filter(({ name }) => !replaced.has(name)),
  ...changes,
];
