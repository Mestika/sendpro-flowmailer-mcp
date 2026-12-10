---
name: sendpro-flowmailer
description: Use the SendPro/FlowMailer MCP server to inspect messages, delivery errors, recipients, flows, templates, and other account resources, or perform explicitly requested message operations.
---

# SendPro / FlowMailer

Use the connected SendPro/FlowMailer MCP server for account data. If its tools are unavailable, tell the user that installing this skill does not configure the server; direct them to the [server setup guide](https://github.com/Mestika/sendpro-flowmailer-mcp#configuration). Never ask for credentials in chat.

- Prefer the specific `flowmailer_*` tool for the task. Use `flowmailer_endpoint_catalog` and `flowmailer_request` for other supported endpoints; generic request paths are relative and start with `/`.
- Narrow message searches to the relevant date range and filters. `flowmailer_list_messages` uses reference-based pagination: extract the reference from the response's `next-range` header (for `items=next:10`, use `next`) and pass it as `reference` for the next page. Report when results are incomplete.
- Inspect message details or error archives when needed to explain a delivery failure. Message archives and recipient records can contain personal data; retrieve and disclose only what the task needs.
- The server defaults to read-only. Submit, simulate and resend tools are available only when write mode is enabled. Perform mutations only when authorized; never change server configuration to bypass read-only mode without the user's direction.
- Inspect tool schemas and results for the installed server version. Report API errors or missing data rather than assuming delivery or a successful change.
