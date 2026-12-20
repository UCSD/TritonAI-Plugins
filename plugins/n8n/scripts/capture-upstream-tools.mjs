// Compare a real tools/list against the reviewed pin. Use --write only with complete
// coverage, or supply a reviewed tools/list JSON array via --from for feature-gated tools.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import * as Fs from "node:fs/promises";
import * as Path from "node:path";

import { isDeepStrictEqual, parseArgs } from "node:util";

import { toolVisibility } from "../src/upstream-schema.ts";
import { UPSTREAM_TOOLS } from "../src/upstream-tools.ts";

const { values: options } = parseArgs({
  options: { check: { type: "boolean" }, write: { type: "boolean" }, from: { type: "string" } },
});
if (options.check && options.write) throw new Error("Choose --check or --write.");
const url = process.env.N8N_MCP_URL;
const token = process.env.N8N_MCP_TOKEN;
const version = process.env.N8N_VERSION;
if (options.write && !/^\d+\.\d+\.\d+$/u.test(version ?? "")) {
  throw new Error("Set N8N_VERSION to the reviewed release (for example 3.7.4).");
}

const PROTOCOL_VERSION = "2026-07-28";
let sequence = 0;
let session = null;

async function rpc(method, params = {}) {
  const headers = {
    accept: "application/json, text/event-stream",
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
    "mcp-method": method,
    "mcp-protocol-version": PROTOCOL_VERSION,
  };
  if (session) headers["mcp-session-id"] = session;
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: String(++sequence),
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": { name: "TritonAI n8n capture", version: "1.0.0" },
        },
      },
    }),
  });
  if (!response.ok) throw new Error(`${method} failed with HTTP ${response.status}.`);
  session = response.headers.get("mcp-session-id") ?? session;
  let text = await response.text();
  if (response.headers.get("content-type")?.includes("text/event-stream")) {
    text = text
      .split(/\r?\n/u)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
  }
  const payload = JSON.parse(text);
  if (payload.error || payload.result?.resultType !== "complete")
    throw new Error(`${method} failed.`);
  return payload.result;
}

function withoutSchemaDeclaration(schema) {
  const { $schema: _declaration, ...rest } = schema;
  return rest;
}

async function listTools() {
  if (!url || !token) throw new Error("Set N8N_MCP_URL and N8N_MCP_TOKEN.");
  const endpoint = new URL(url);
  if (
    endpoint.protocol !== "https:" &&
    !(
      endpoint.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname)
    )
  ) {
    throw new Error("Use HTTPS or a loopback development server.");
  }
  const discovery = await rpc("server/discover");
  if (!discovery.supportedVersions?.includes(PROTOCOL_VERSION) || !discovery.capabilities?.tools) {
    throw new Error("MCP discovery does not match the reviewed protocol.");
  }
  const tools = [];
  let cursor;
  for (let pageIndex = 0; pageIndex < 8; pageIndex++) {
    const page = await rpc("tools/list", cursor === undefined ? {} : { cursor });
    tools.push(...page.tools);
    cursor = page.nextCursor;
    if (cursor == null) return tools;
  }
  throw new Error("Too many MCP tool pages.");
}

const tools = options.from
  ? JSON.parse(await Fs.readFile(options.from, "utf8"))
  : await listTools();
if (
  !Array.isArray(tools) ||
  !tools.length ||
  tools.length > 256 ||
  new Set(tools.map((tool) => tool.name)).size !== tools.length
) {
  throw new Error("Invalid or duplicate MCP tools.");
}
const snapshot = tools
  .map((tool) => {
    const { readOnlyHint, destructiveHint, idempotentHint, openWorldHint } = tool.annotations ?? {};
    if (
      typeof readOnlyHint !== "boolean" ||
      typeof openWorldHint !== "boolean" ||
      [destructiveHint, idempotentHint].some(
        (hint) => hint !== undefined && typeof hint !== "boolean",
      )
    ) {
      throw new Error(`Missing or invalid effect annotations for ${tool.name}.`);
    }
    const visibility = toolVisibility(tool._meta);
    if (visibility === null) throw new Error(`Invalid visibility metadata for ${tool.name}.`);
    return {
      name: tool.name,
      ...(visibility === undefined ? {} : { _meta: { ui: { visibility } } }),
      title: tool.annotations?.title ?? tool.title ?? tool.name,
      annotations: {
        readOnlyHint,
        ...(destructiveHint === undefined ? {} : { destructiveHint }),
        ...(idempotentHint === undefined ? {} : { idempotentHint }),
        openWorldHint,
      },
      inputSchema: withoutSchemaDeclaration(tool.inputSchema),
    };
  })
  .toSorted((left, right) => left.name.localeCompare(right.name));

const pinned = new Map(UPSTREAM_TOOLS.map((tool) => [tool.name, tool]));
const missing = [...pinned.keys()].filter((name) => !snapshot.some((tool) => tool.name === name));
const changed = snapshot.filter((tool) => !isDeepStrictEqual(pinned.get(tool.name), tool));
console.log(
  `Checked ${snapshot.length} tools. ${missing.length} unavailable on this server or grant.`,
);
if (missing.length) console.log(`Unavailable: ${missing.join(", ")}`);
if (changed.length) console.log(`New or changed: ${changed.map((tool) => tool.name).join(", ")}`);
if (!options.write) {
  if (changed.length) process.exitCode = 1;
} else {
  if (missing.length && !options.from) {
    throw new Error(
      "Refusing a partial live capture. Review missing tools and use --from with the complete catalog.",
    );
  }
  await writeSnapshot();
}

async function writeSnapshot() {
  const target = Path.resolve(import.meta.dirname, "..", "src", "upstream-tools.ts");
  const temporary = Path.join(Path.dirname(target), `upstream-tools.${randomUUID()}.ts`);
  try {
    await Fs.writeFile(
      temporary,
      `// Generated by scripts/capture-upstream-tools.mjs from n8n ${version}. Do not edit by hand.
import type { UpstreamToolSnapshot } from "./upstream-schema.ts";

export const UPSTREAM_N8N_VERSION = "${version}";

export const UPSTREAM_TOOLS: ReadonlyArray<UpstreamToolSnapshot> = ${JSON.stringify(snapshot, null, 2)};
`,
    );
    const formatted = spawnSync("pnpm", ["exec", "vp", "fmt", temporary], { stdio: "inherit" });
    if (formatted.status !== 0) throw new Error("Formatting the captured catalog failed.");
    await Fs.rename(temporary, target);
  } finally {
    await Fs.rm(temporary, { force: true });
  }
  console.log(
    `captured ${snapshot.length} n8n ${version} tools into ${Path.relative(process.cwd(), target)}`,
  );
}
