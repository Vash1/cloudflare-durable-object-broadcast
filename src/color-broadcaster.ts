const SYNC_DELAY_MS = 2000;
const PING_INTERVAL_MS = 5000;

interface ClientState {
  latencyMs: number;
}

export class ColorBroadcaster implements DurableObject {
  private currentColor: string | null = null;
  private effectiveAt: number | null = null;

  constructor(private ctx: DurableObjectState, private env: unknown) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/ws") {
      const pair = new WebSocketPair();
      const [client, server] = [pair[0], pair[1]];

      this.ctx.acceptWebSocket(server);

      const state: ClientState = { latencyMs: 0 };
      server.serializeAttachment(state);

      if (this.currentColor) {
        const now = Date.now();
        server.send(JSON.stringify({
          type: "color",
          color: this.currentColor,
          effective_at: this.effectiveAt ?? now,
          server_time: now,
        }));
      }

      this.sendPing(server);

      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/set") {
      const color = url.searchParams.get("color")!;
      this.currentColor = color.length === 3
        ? color.split("").map(c => c + c).join("")
        : color;
      this.effectiveAt = Date.now() + SYNC_DELAY_MS;

      this.broadcast();

      return new Response(JSON.stringify({
        color: this.currentColor,
        effective_at: this.effectiveAt,
      }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response("Not found", { status: 404 });
  }

  private broadcast() {
    const sockets = this.ctx.getWebSockets();
    const now = Date.now();

    for (const ws of sockets) {
      ws.send(JSON.stringify({
        type: "color",
        color: this.currentColor,
        effective_at: this.effectiveAt,
        server_time: now,
      }));
    }
  }

  private sendPing(ws: WebSocket) {
    ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== "string") return;

    try {
      const data = JSON.parse(message);

      if (data.type === "pong" && typeof data.ts === "number") {
        const now = Date.now();
        const rtt = now - data.ts;
        const state = ws.deserializeAttachment() as ClientState;
        state.latencyMs = rtt / 2;
        ws.serializeAttachment(state);

        ws.send(JSON.stringify({
          type: "latency",
          latency_ms: state.latencyMs,
          server_time: now,
        }));

        setTimeout(() => {
          try {
            this.sendPing(ws);
          } catch {}
        }, PING_INTERVAL_MS);
      }
    } catch {}
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean) {}

  async webSocketError(ws: WebSocket, error: unknown) {
    ws.close(1011, "WebSocket error");
  }
}
