import type { JsonObject } from "./host-contract.js";
import type { JsonSchema } from "./remote-mcp/json-schema.js";
import type { RemoteMcpTarget, UpstreamToolSnapshot } from "./remote-mcp/RemoteMcpProvider.js";

// Reviewed differences from the October pin, observed on /mcp on 2026-12-19,
// Lucid build 20261218-183926. Only these contracts can replace the original targets.
// Keep Lucid's optional analytics fields out of the local tool inputs.
const string = { type: "string" };
const optional = (schema: JsonSchema) => ({ anyOf: [schema, { type: "null" }], default: null });
const product = { ...string, default: "lucidchart" };
const cardinality = optional({
  ...string,
  enum: ["one", "many", "zeroOrOne", "zeroOrMore", "oneOrMore", "exactlyOne"],
});
const attribute = {
  type: "object",
  additionalProperties: false,
  properties: { name: string, type: optional(string), key: optional(string) },
  required: ["name"],
};
export const erdEntity = {
  type: "object",
  additionalProperties: false,
  properties: { id: string, name: string, attributes: { type: "array", items: attribute } },
  required: ["id", "name"],
};
export const erdRelationship = {
  type: "object",
  additionalProperties: false,
  properties: {
    from: string,
    to: string,
    fromAttribute: optional(string),
    toAttribute: optional(string),
    fromCardinality: cardinality,
    toCardinality: cardinality,
    label: optional(string),
  },
  required: ["from", "to"],
};
export const orgNode = {
  type: "object",
  properties: { id: string, name: string, managerId: string, role: string, imageUrl: string },
};

function currentOrgChart(input: JsonObject): JsonObject {
  // The original public tool uses a missing or null manager for the root.
  const nodes = input.nodes as readonly JsonObject[];
  return { ...input, nodes: nodes.map((node) => ({ ...node, managerId: node.managerId ?? "" })) };
}

export function reviewedReplacement(upstream: UpstreamToolSnapshot): RemoteMcpTarget | undefined {
  const withInputs = (properties: JsonSchema, required: string[]): RemoteMcpTarget => ({
    ...upstream,
    inputSchema: { type: "object", properties, required },
  });
  switch (upstream.name) {
    case "lucid_copy_document_style":
      return { ...upstream, annotations: { ...upstream.annotations, destructiveHint: false } };
    case "lucid_create_diagram_from_specification":
      return withInputs(
        {
          title: string,
          standard_import_json: string,
          product,
          use_assisted_layout: { type: "boolean", default: true },
        },
        ["title", "standard_import_json"],
      );
    case "lucid_create_sequence_diagram":
      return withInputs({ title: string, markup: string, product }, ["title", "markup"]);
    case "lucid_create_erd":
      return withInputs(
        {
          title: string,
          product,
          entities: { type: "array", items: erdEntity },
          relationships: { type: "array", items: erdRelationship },
        },
        ["title", "entities", "relationships"],
      );
    case "lucid_create_org_chart":
      return {
        ...withInputs({ title: string, nodes: { type: "array", items: orgNode } }, [
          "title",
          "nodes",
        ]),
        mapArguments: currentOrgChart,
      };
    case "lucid_get_script_catalog":
      // The catalog is now user-wide. Only this lookup loses its document ID.
      return { ...withInputs({}, []), mapArguments: () => ({}) };
    case "lucid_load_script_documentation":
      return withInputs({ name: string, document_id: optional(string) }, ["name"]);
    case "lucid_run_script":
      return withInputs(
        { source: string, document_id: optional(string), relevant_skill: optional(string) },
        ["source"],
      );
    case "lucid_update_document":
      return { ...upstream, name: "lucid_update_document_metadata" };
    default:
      return undefined;
  }
}
