# n8n Agents

- Read `n8n.get_agent_builder_reference` and `n8n.get_agent` before editing an Agent.
- Pass the latest `configHash` to `n8n.mutate_agent`.
- `n8n.call_agent` runs the draft Agent with its real tools and credentials. Treat it like a
  production execution and confirm the environment, Agent, and inputs first.
- Confirm before publishing (`n8n.publish_agent`), unpublishing (`n8n.unpublish_agent`), reverting
  (`n8n.revert_agent`), or archiving (`n8n.archive_agent`) an Agent, or changing its chat
  integrations (`n8n.update_agent_integration`).
- Before calling `n8n.verify_agent_mcp_server`, confirm the destination, project, and credential.
  Use an HTTPS endpoint or an n8n registry entry, and inspect the outcome of a failed preview before
  retrying.
