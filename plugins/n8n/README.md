# n8n

`@tritonai/plugin-n8n` is the first production integration built on the TritonAI Plugin SDK. It
connects TritonAI Harness to UC San Diego's remote n8n MCP server without n8n-specific Harness or
Installer code. n8n owns workflow behavior and authorization. This package owns browser OAuth,
PKCE, the reviewed tool surface, input validation, and bounded Streamable HTTP transport.

Each user signs in to n8n in their system browser. The provider uses OAuth discovery and dynamic
client registration, requests the reviewed Read and Write scope ceiling, and stores tokens only
through the SDK's package-scoped secret facade. The user's n8n consent choice determines access.
Read only grants the offered read scopes, while All grants both read and write scopes. Harness reflects that
grant instead of offering a competing capability switch. There is no API key, shared account,
client secret, embedded browser, generic REST client, or n8n API reimplementation.

## Configuration and environments

The plugin can reach two reviewed n8n deployments, and the user picks one in Harness:

| Environment    | MCP endpoint                                        | Stored sign-in                                      |
| -------------- | --------------------------------------------------- | --------------------------------------------------- |
| Prod (default) | `https://n8n.tritonai.ucsd.edu/mcp-server/http`     | `oauth`, `oauth-revocation`                         |
| Dev            | `https://n8n-dev.tritonai.ucsd.edu/mcp-server/http` | `development.oauth`, `development.oauth-revocation` |

The managed configuration still accepts exactly
`{ "serverUrl": "https://n8n.tritonai.ucsd.edu/mcp-server/http" }` and rejects extra fields or any
other URL, including Dev. Dev is a reviewed constant in the plugin, selected only through the
host's service-environment choice. Each environment keeps OAuth discovery and every advertised
endpoint on its own origin, and its credential is bound to that endpoint and issuer.

The manifest declares both as `serviceEnvironments` (Prod first), which requires Harness host
contract level 3. Harness saves the user's choice and passes it to every operation as
`context.serviceEnvironment`. Each environment has its own sign-in, session, and stored
credential, so switching never signs the user out of the other one. Disconnecting affects only the
selected environment. A host that sends no selection gets Prod, and existing Prod sign-ins keep
working without reconnecting. When the other environment also has a stored sign-in, the status
message says so (for example, "Also signed in to Dev.").

An administrator of **each** n8n instance must add `http://127.0.0.1/oauth2/callback` under
**Settings → Instance-level MCP → Allowed OAuth Redirect URLs**. The provider uses an ephemeral
loopback port for each sign-in; n8n permits that varying port while still matching the callback's
scheme, host, and path. Without this entry, n8n rejects authorization with
`Redirect URI not in allowed list` before the user can approve access.

## Access model

The provider requests every reviewed scope the instance advertises, and the user's n8n consent
choice is authoritative. n8n lets the user approve all of them, Read only, or any narrower subset;
Harness reports Read when any read scope was granted and Write when any write scope was, and n8n's
own tool list decides which individual tools that grant unlocks. n8n remains the resource-level RBAC
boundary. The SDK host still requires explicit approval and one commit admission before every
mutating call, including workflow execution, Agent chat, publishing, and community-node installs.

Read covers workflow and execution data, dependency and node lookups, projects, folders, tags,
credential metadata, Data Tables, Agents and sessions, skills, activity, preferences, migration
reports, and custom MCP servers. Write can also manage those resources where n8n permits it,
change credential descriptions, run workflows and Agents, and install verified community nodes.

Existing tokens retain their original permissions. If an instance supports a new feature and
the current token lacks its scope, disconnect and reconnect that environment to review the new
consent request. Reconnecting cannot enable a server feature or grant a missing project role.

Before rolling back to 1.2.0, disconnect each signed-in environment in 1.3.0 and verify that
status no longer reports pending revocation. Sign in again after rollback. Version 1.2.0 cannot
read grants with newer scopes. For those grants, the plugin also records the current refresh
handle in that environment's encrypted revocation queue. If rollback already happened, use
Disconnect in 1.2.0 and retry when online until revocation is confirmed, then give fresh consent.
The queue is drained only when the active sign-in is absent.

For `verify_agent_mcp_server`, confirm the destination and selected credential before approval.
Direct credential-backed probes require HTTPS without URL credentials. n8n resolves registry
expressions and applies its credential domain policy. In 3.7.4, n8n's authenticated fetch
stops adding credential headers after a redirect crosses origins.

Use `search_workflows` with `availableInMCP: true` to find workflows that permit MCP access.
Read `get_workflow_details` for the exact trigger and input shape, requesting `includePinData` only
when needed. An Execute Workflow Trigger takes `inputs.workflowInputs`. For a form, use
`open_workflow_form` to inspect fields. The preview uses keys such as `field-0` and omits hidden
defaults. Verify output names and fixed values against the published trigger before passing the
confirmed values as `inputs.formData` to `execute_workflow`. Use the native form if any mapping is
uncertain. Harness does not render the MCP App or expose its private Send action.

To check a run, call `get_workflow_execution` with its workflow and execution IDs. By default this
returns status without node data. If requested node data would exceed the Harness result limit,
the plugin returns execution metadata with `dataOmitted: true`. Use `nodeNames` or `truncateData`
to narrow the next read. The transport's eight-megabyte response limit still applies.

## Upstream catalog

The pin in `src/upstream-tools.ts` covers [n8n 3.7.4](https://github.com/n8n-io/n8n/tree/n8n%403.7.4/packages/cli/src/modules/mcp).
The [scope table](https://github.com/n8n-io/n8n/blob/n8n%403.7.4/packages/cli/src/modules/mcp/mcp-scopes.ts)
covers 93 definitions across 23 OAuth scopes. Harness exposes the 92 model-visible tools.
[`submit_workflow_form` is app-only](https://apps.extensions.modelcontextprotocol.io/api/documents/overview.html).
The snapshot combines live discovery with the same release's schema registrations for optional
features, including licensed folders, migration reports, and custom servers. No single connection
needs to offer every tool.

Every session checks the reviewed MCP protocol, input shapes, model visibility, and effect hints
before dispatch. Discovery ignores unknown tools and scopes. A changed tool is paused on its own
and listed in connection status. A tool missing from the server's list stays unavailable for that
grant. Search, details, execution, test, publish, and unpublish also recognize their earlier
2.41.3 workflow contracts. Older servers reject newer inputs locally and retain the stronger
current approval requirements. Agent removal now uses `archive_agent`.

For release checks, set `N8N_MCP_URL` and `N8N_MCP_TOKEN` in a private environment for a disposable
test instance with MCP enabled. From this package, run the following read-only comparison.

```sh
node scripts/capture-upstream-tools.mjs --check
```

The check reports unavailable definitions separately and fails on new or changed definitions.
Run it against each feature configuration. To refresh the pin, review the complete set of raw
`tools/list` entries, including optional features. Provide the combined JSON array with
`--from <file>`, or omit that option for an instance that exposes every tool. Set `N8N_VERSION`
and pass `--write` to replace the snapshot. Partial live captures cannot overwrite the pin.
Review grants, visibility, local bounds and effects before rebuilding. The normal test suite
compares every model-visible schema, capability and effect with the runtime and sealed manifest.

## Validation

```sh
pnpm --filter @tritonai/plugin-n8n typecheck
pnpm --filter @tritonai/plugin-n8n test
pnpm --filter @tritonai/plugin-n8n build
pnpm readiness
```
