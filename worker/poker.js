// Planning poker for people and AI agents. One Durable Object per room.
//
// GET  /api/poker/<room>/ws   people join from the page over a WebSocket
// POST /api/poker/mcp         agents join over MCP (JSON-RPC over HTTP)
//
// A room is only its code: anyone with the code can join it. Nothing is kept
// but the story, the names and the votes, and a room is deleted after a day
// without activity.

import { DurableObject } from "cloudflare:workers";

export const DECK = ["0", "1", "2", "3", "5", "8", "13", "21", "?"];
export const ROOM_PATTERN = /^[a-z0-9]{6,24}$/;
const LIMITS = { name: 40, story: 600, reason: 400, voters: 20 };
const IDLE_MS = 24 * 60 * 60 * 1000;

const freshRoom = () => ({ story: "", round: 1, revealed: false, voters: {} });
const cleanText = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
const cleanStory = (value) => String(value ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").slice(0, LIMITS.story);

export class PokerRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get("room")) || freshRoom();
    });
  }

  async save() {
    await this.ctx.storage.put("room", this.room);
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
    this.room = freshRoom();
    for (const socket of this.ctx.getWebSockets()) socket.close(1000, "room closed after a day without activity");
  }

  /** The room as one voter sees it: other votes stay hidden until they are revealed. */
  view(viewer) {
    const { story, round, revealed, voters } = this.room;
    return {
      story, round, revealed, deck: DECK,
      voters: Object.entries(voters).map(([name, voter]) => ({
        name,
        kind: voter.kind,
        voted: voter.vote !== null,
        vote: revealed || name === viewer ? voter.vote : null,
        reason: revealed || name === viewer ? voter.reason : "",
      })),
    };
  }

  broadcast() {
    for (const socket of this.ctx.getWebSockets()) {
      const { name } = socket.deserializeAttachment() || {};
      try { socket.send(JSON.stringify({ type: "room", room: this.view(name) })); } catch {}
    }
  }

  async fetch(request) {
    if (request.headers.get("upgrade") !== "websocket") return new Response("expected a websocket", { status: 426 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify({ type: "room", room: this.view(null) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket, message) {
    let data;
    try { data = JSON.parse(typeof message === "string" ? message : ""); } catch { return; }
    const attached = socket.deserializeAttachment() || {};
    const fail = (error) => socket.send(JSON.stringify({ type: "error", error }));
    const room = this.room;

    if (data.type === "join") {
      const name = cleanText(data.name, LIMITS.name);
      if (!name) return fail("Write a name first.");
      const existing = room.voters[name];
      if (existing && existing.kind === "agent") return fail("An agent already uses that name.");
      if (!existing && Object.keys(room.voters).length >= LIMITS.voters) return fail("This room is full.");
      if (attached.name && attached.name !== name && room.voters[attached.name]?.kind === "person") delete room.voters[attached.name];
      room.voters[name] = existing || { kind: "person", vote: null, reason: "" };
      socket.serializeAttachment({ name });
    } else {
      const me = attached.name && room.voters[attached.name];
      if (!me) return fail("Join the room first.");
      if (data.type === "vote") {
        if (room.revealed) return fail("The votes are shown. Start the next round to vote again.");
        if (data.value !== null && !DECK.includes(data.value)) return;
        me.vote = data.value;
      } else if (data.type === "story") {
        room.story = cleanStory(data.text);
      } else if (data.type === "reveal") {
        room.revealed = true;
      } else if (data.type === "next") {
        room.round += 1;
        room.revealed = false;
        room.story = "";
        for (const voter of Object.values(room.voters)) { voter.vote = null; voter.reason = ""; }
      } else if (data.type === "remove") {
        const target = cleanText(data.name, LIMITS.name);
        if (room.voters[target]?.kind === "agent") delete room.voters[target];
      } else return;
    }
    await this.save();
    this.broadcast();
  }

  async webSocketClose(socket) {
    const { name } = socket.deserializeAttachment() || {};
    const stillHere = this.ctx.getWebSockets().some((other) => other !== socket && other.deserializeAttachment()?.name === name);
    if (name && !stillHere && this.room.voters[name]?.kind === "person") {
      delete this.room.voters[name];
      await this.save();
      this.broadcast();
    }
  }

  // Called by the MCP handler.
  readRound() {
    return this.view(null);
  }

  async agentVote(nameInput, value, reasonInput) {
    const name = cleanText(nameInput, LIMITS.name);
    const reason = cleanText(reasonInput, LIMITS.reason);
    const room = this.room;
    if (!name) return { error: "A name is required." };
    if (!DECK.includes(value)) return { error: `The value must be one of: ${DECK.join(", ")}.` };
    if (!reason) return { error: "A short reason is required." };
    if (room.voters[name]?.kind === "person") return { error: "A person in this room already uses that name. Pick another one." };
    if (!room.voters[name] && Object.keys(room.voters).length >= LIMITS.voters) return { error: "This room is full." };
    if (room.revealed) return { error: "The votes of this round are already shown. Wait for the next round, then call get_round again." };
    if (!room.story.trim()) return { error: "There is no story to estimate yet. Wait until someone writes one, then call get_round again." };
    room.voters[name] = { kind: "agent", vote: value, reason };
    await this.save();
    this.broadcast();
    return { ok: true, round: this.view(name) };
  }
}

// ---- MCP --------------------------------------------------------------

const PROTOCOL = "2025-06-18";
const INSTRUCTIONS = "Planning poker on aymen.co. A person gives you a room code. Call get_round to read the story, then call vote once with your estimate and a one- or two-sentence reason. Votes stay hidden until a person reveals them.";
const TOOLS = [
  {
    name: "get_round",
    description: "Read the current round of a planning poker room: the story to estimate, the deck, who has voted, and the votes once they are revealed.",
    inputSchema: {
      type: "object",
      properties: { room: { type: "string", description: "The room code, from the room's page." } },
      required: ["room"],
      additionalProperties: false,
    },
  },
  {
    name: "vote",
    description: "Vote on the story of the current round. Votes stay hidden until a person reveals them. Voting again in the same round replaces your vote.",
    inputSchema: {
      type: "object",
      properties: {
        room: { type: "string", description: "The room code." },
        name: { type: "string", description: "The name shown on your card, for example Claude." },
        value: { type: "string", enum: DECK, description: "Your estimate in story points. ? means you cannot estimate it." },
        reason: { type: "string", description: "One or two sentences on why, shown when the votes are revealed." },
      },
      required: ["room", "name", "value", "reason"],
      additionalProperties: false,
    },
  },
];

const rpcResult = (id, result) => ({ jsonrpc: "2.0", id, result });
const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
const toolText = (value, isError = false) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }], ...(isError ? { isError: true } : {}) });

async function callTool(env, name, args) {
  const code = String(args?.room ?? "").trim().toLowerCase();
  if (!ROOM_PATTERN.test(code)) return toolText("The room code is not valid. It has 6 to 24 lowercase letters and digits.", true);
  const room = env.POKER_ROOMS.get(env.POKER_ROOMS.idFromName(code));
  if (name === "get_round") return toolText(await room.readRound());
  if (name === "vote") {
    const outcome = await room.agentVote(args.name, args.value, args.reason);
    return outcome.error ? toolText(outcome.error, true) : toolText(outcome.round);
  }
  return null;
}

async function handleRpc(env, message) {
  const { id, method, params } = message || {};
  const isNotification = id === undefined || id === null;
  if (method === "initialize") {
    return rpcResult(id, {
      protocolVersion: typeof params?.protocolVersion === "string" ? params.protocolVersion : PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: { name: "aymen-planning-poker", version: "1.0.0" },
      instructions: INSTRUCTIONS,
    });
  }
  if (isNotification) return null;
  if (method === "ping") return rpcResult(id, {});
  if (method === "tools/list") return rpcResult(id, { tools: TOOLS });
  if (method === "tools/call") {
    const result = await callTool(env, params?.name, params?.arguments || {});
    return result ? rpcResult(id, result) : rpcError(id, -32602, `Unknown tool: ${params?.name}`);
  }
  return rpcError(id, -32601, `Method not found: ${method}`);
}

const MCP_HEADERS = { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, mcp-session-id, mcp-protocol-version", "access-control-allow-methods": "POST, OPTIONS" };

export async function poker(request, url, env) {
  if (url.pathname === "/api/poker/mcp") {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: MCP_HEADERS });
    if (request.method !== "POST") return new Response("This MCP server answers POST requests only.", { status: 405, headers: { ...MCP_HEADERS, allow: "POST" } });
    if (Number(request.headers.get("content-length") || 0) > 16000) return new Response(JSON.stringify(rpcError(null, -32600, "Request too large")), { status: 413, headers: MCP_HEADERS });
    let body;
    try { body = await request.json(); } catch { return new Response(JSON.stringify(rpcError(null, -32700, "Parse error")), { status: 400, headers: MCP_HEADERS }); }
    try {
      if (Array.isArray(body)) {
        const answers = (await Promise.all(body.slice(0, 20).map((message) => handleRpc(env, message)))).filter(Boolean);
        return answers.length ? new Response(JSON.stringify(answers), { headers: MCP_HEADERS }) : new Response(null, { status: 202, headers: MCP_HEADERS });
      }
      const answer = await handleRpc(env, body);
      return answer ? new Response(JSON.stringify(answer), { headers: MCP_HEADERS }) : new Response(null, { status: 202, headers: MCP_HEADERS });
    } catch {
      return new Response(JSON.stringify(rpcError(body?.id ?? null, -32603, "The room store is not available.")), { status: 503, headers: MCP_HEADERS });
    }
  }
  const socketPath = url.pathname.match(/^\/api\/poker\/([a-z0-9]{6,24})\/ws$/);
  if (socketPath) {
    if (request.headers.get("upgrade") !== "websocket") return new Response("expected a websocket", { status: 426 });
    const room = env.POKER_ROOMS.get(env.POKER_ROOMS.idFromName(socketPath[1]));
    return room.fetch(request);
  }
  return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "content-type": "application/json" } });
}
