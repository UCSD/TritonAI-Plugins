import * as Schema from "effect/Schema";
import { describe, expect, it } from "vite-plus/test";

import { decoderFromJsonSchema, decoderSchema, mergeAllOfMembers } from "./upstream-schema.ts";

const decode = (schema: Record<string, unknown>, input: unknown) =>
  Schema.decodeUnknownPromise(decoderFromJsonSchema(schema) as Schema.Decoder<unknown>)(input, {
    onExcessProperty: "error",
  });

describe("upstream schema decoding", () => {
  it("only projects disjoint oneOf branches and the reviewed JSON definition", () => {
    const member = (kind: string) => ({
      type: "object",
      required: ["kind"],
      properties: { kind: { type: "string", const: kind } },
    });
    const branches = [member("a"), member("b")];
    expect(decoderSchema({ oneOf: branches })).toEqual({ anyOf: branches });
    expect(() => decoderSchema({ oneOf: [member("a"), member("a")] })).toThrow(/Ambiguous/u);
    const unsupported = { ...member("a"), properties: { kind: { const: { code: "x" } } } };
    expect(() => decoderSchema({ oneOf: [unsupported, structuredClone(unsupported)] })).toThrow(
      /Ambiguous/u,
    );
    expect(() =>
      decoderSchema({ oneOf: [member("a"), { ...member("b"), type: "string" }] }),
    ).toThrow(/Ambiguous/u);
    expect(() => decoderSchema({ $ref: "#/$defs/__schema0" })).toThrow(/reference/u);
    expect(() =>
      decoderSchema({ $defs: { __schema0: { type: "string" } }, $ref: "#/$defs/__schema0" }),
    ).toThrow(/definitions/u);
  });

  it("keeps every constraint an allOf member adds", async () => {
    const schema = {
      type: "object",
      properties: { agentId: { type: "string" } },
      required: ["agentId"],
      additionalProperties: false,
      allOf: [
        { properties: { versionId: { type: "string", maxLength: 8 } }, required: ["versionId"] },
      ],
    };
    await expect(decode(schema, { agentId: "a", versionId: "v1" })).resolves.toEqual({
      agentId: "a",
      versionId: "v1",
    });
    await expect(decode(schema, { agentId: "a" })).rejects.toBeDefined();
    await expect(decode(schema, { agentId: "a", versionId: "too-long-id" })).rejects.toBeDefined();
  });

  it("keeps the stricter bound when members constrain the same keyword", async () => {
    const schema = {
      allOf: [
        { type: "string", maxLength: 10 },
        { type: "string", maxLength: 4 },
      ],
    };
    await expect(decode(schema, "abcd")).resolves.toBe("abcd");
    await expect(decode(schema, "abcde")).rejects.toBeDefined();
  });

  it("refuses to build a decoder from allOf members that conflict", () => {
    expect(() =>
      decoderFromJsonSchema({ allOf: [{ type: "string" }, { type: "number" }] }),
    ).toThrow(/cannot be merged/u);
    expect(
      mergeAllOfMembers({ properties: { id: { type: "string" } } }, [
        { properties: { id: { type: "number" } } },
      ]),
    ).toBeNull();
    expect(mergeAllOfMembers({ pattern: "^a" }, [{ pattern: "^b" }])).toBeNull();
  });
});
