import { describe, expect, test, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { FlowMailerClient } from "../src/flowmailer-client.js";
import { createToolHandlers, listKnownEndpoints, listToolNames, registerTools } from "../src/tools.js";
import type { FlowMailerConfig } from "../src/config.js";

const config: FlowMailerConfig = {
  accountId: "545",
  clientId: "client-id",
  clientSecret: "client-secret",
  readOnly: true,
  apiBaseUrl: "https://api.flowmailer.net",
  authBaseUrl: "https://login.flowmailer.net",
  apiMediaType: "application/vnd.flowmailer.v1.12+json"
};

describe("tools", () => {
  test("omits mutating helpers when read-only mode is enabled", () => {
    expect(listToolNames({ readOnly: true })).toContain("flowmailer_request");
    expect(listToolNames({ readOnly: true })).not.toContain("flowmailer_submit_message");
    expect(listToolNames({ readOnly: false })).toContain("flowmailer_submit_message");
  });

  test("exposes a compact catalog of SendPro endpoints with mutating methods marked", () => {
    expect(listKnownEndpoints()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: "GET", path: "/{account_id}/messages" }),
        expect.objectContaining({ method: "POST", path: "/{account_id}/messages/submit", mutates: true }),
        expect.objectContaining({ method: "DELETE", path: "/{account_id}/templates/{template_id}", mutates: true })
      ])
    );
  });

  test("discovers the additional documented endpoints with the correct write classification", () => {
    expect(listKnownEndpoints()).toEqual(expect.arrayContaining([
      expect.objectContaining({ method: "GET", path: "/{account_id}/credits", mutates: false }),
      expect.objectContaining({ method: "GET", path: "/{account_id}/inbound_domains", mutates: false }),
      expect.objectContaining({ method: "POST", path: "/{account_id}/inbound_domains", mutates: true }),
      expect.objectContaining({ method: "POST", path: "/{account_id}/messages/submitbatch", mutates: true }),
      expect.objectContaining({ method: "POST", path: "/{account_id}/messages/{message_id}/rescheduleNow", mutates: true }),
      expect.objectContaining({ method: "POST", path: "/{account_id}/messages/{message_id}/reschedule_now", mutates: true })
    ]));
  });

  test("list messages helper maps friendly inputs to SendPro request parameters", async () => {
    const client = new FlowMailerClient(config, vi.fn<typeof fetch>());
    const request = vi.spyOn(client, "request").mockResolvedValue({
      status: 206,
      headers: { "next-range": "items=next:10" },
      data: [{ id: "message-1" }]
    });
    const handlers = createToolHandlers(client, config);

    const result = await handlers.flowmailer_list_messages({
      count: 10,
      reference: "abc",
      daterange: "2024-03-01T00:00:00Z,2024-05-01T00:00:00Z",
      flowIds: ["16801"],
      addEvents: true,
      sortField: "INSERTED",
      sortOrder: "ASC"
    });

    expect(request).toHaveBeenCalledWith({
      method: "GET",
      path: "/{account_id}/messages",
      accountId: undefined,
      matrix: {
        daterange: "2024-03-01T00:00:00Z,2024-05-01T00:00:00Z",
        flow_ids: ["16801"]
      },
      query: {
        addevents: true,
        addheaders: undefined,
        addonlinelink: undefined,
        addtags: undefined,
        sortfield: "INSERTED",
        sortorder: "ASC"
      },
      range: "items=abc:10"
    });
    expect(result.structuredContent).toEqual({
      status: 206,
      headers: { "next-range": "items=next:10" },
      data: [{ id: "message-1" }]
    });
  });

  test("submit helper calls the SendPro submit endpoint", async () => {
    const writableConfig = { ...config, readOnly: false };
    const client = new FlowMailerClient(writableConfig, vi.fn<typeof fetch>());
    const request = vi.spyOn(client, "request").mockResolvedValue({
      status: 201,
      headers: { location: "https://api.flowmailer.net/545/messages/new-id" },
      data: undefined
    });
    const handlers = createToolHandlers(client, writableConfig);

    await handlers.flowmailer_submit_message({
      body: {
        messageType: "EMAIL",
        headerToAddress: "user@example.com"
      }
    });

    expect(request).toHaveBeenCalledWith({
      method: "POST",
      path: "/{account_id}/messages/submit",
      accountId: undefined,
      body: {
        messageType: "EMAIL",
        headerToAddress: "user@example.com"
      }
    });
  });
});

describe("MCP integration", () => {
  test.each(["1.12", "1.16"])("passes recipient history and resource calls through with API %s", async (version) => {
    const mediaType = `application/vnd.flowmailer.v${version}+json`;
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ access_token: "token", expires_in: 60 }))
      .mockImplementation(async () => new Response(JSON.stringify({ filters: [{ reason: "Bounce", expiresOn: "2026-05-27T09:49:58.000Z" }] }), {
        headers: { "content-type": mediaType }
      }));
    const testConfig = { ...config, apiMediaType: mediaType };
    const server = new McpServer({ name: "test-server", version: "1.0.0" });
    registerTools(server, new FlowMailerClient(testConfig, fetchMock), testConfig);
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      for (const includeRemoved of [true, false, undefined]) {
        const result = await client.callTool({ name: "flowmailer_get_recipient", arguments: {
          recipient: "person+test@example.com", ...(includeRemoved === undefined ? {} : { includeRemoved })
        } });
        expect(result.isError).not.toBe(true);
        expect(result.structuredContent).toMatchObject({ data: { filters: [{ reason: "Bounce", expiresOn: "2026-05-27T09:49:58.000Z" }] } });
      }
      for (const resource of ["credits", "inbound_domains"]) {
        const result = await client.callTool({ name: "flowmailer_list_resource", arguments: { resource } });
        expect(result.isError).not.toBe(true);
      }
      const urls = fetchMock.mock.calls.slice(1).map(([url]) => url.toString());
      expect(urls).toEqual([
        "https://api.flowmailer.net/545/recipient/person%2Btest%40example.com?include_removed=true",
        "https://api.flowmailer.net/545/recipient/person%2Btest%40example.com?include_removed=false",
        "https://api.flowmailer.net/545/recipient/person%2Btest%40example.com",
        "https://api.flowmailer.net/545/credits",
        "https://api.flowmailer.net/545/inbound_domains"
      ]);
      for (const [, init] of fetchMock.mock.calls) {
        expect(init?.headers).toMatchObject({ accept: mediaType });
      }
    } finally {
      await client.close();
      await server.close();
    }
  });

  test("batch submission preserves an array body and is blocked in read-only mode", async () => {
    const batch = [{ messageType: "EMAIL", headerToAddress: "one@example.com" }];
    for (const readOnly of [true, false]) {
      const fetchMock = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ access_token: "token", expires_in: 60 }))
        .mockResolvedValueOnce(Response.json([{ id: "message-1" }], { status: 200 }));
      const testConfig = { ...config, readOnly, apiMediaType: "application/vnd.flowmailer.v1.16+json" };
      const server = new McpServer({ name: "test-server", version: "1.0.0" });
      registerTools(server, new FlowMailerClient(testConfig, fetchMock), testConfig);
      const client = new Client({ name: "test-client", version: "1.0.0" });
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      try {
        const result = await client.callTool({ name: "flowmailer_request", arguments: {
          method: "POST", path: "/{account_id}/messages/submitbatch", body: batch
        } });
        if (readOnly) {
          expect(result.isError).toBe(true);
          expect(fetchMock).not.toHaveBeenCalled();
        } else {
          expect(result.isError).not.toBe(true);
          expect(result.structuredContent).toMatchObject({ data: [{ id: "message-1" }] });
          expect(fetchMock.mock.calls[1]?.[0]).toBe("https://api.flowmailer.net/545/messages/submitbatch");
          expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ body: JSON.stringify(batch), headers: {
            "content-type": "application/vnd.flowmailer.v1.16+json"
          } });
        }
      } finally {
        await client.close();
        await server.close();
      }
    }
  });
});
