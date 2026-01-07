import { ColorBroadcaster } from "./color-broadcaster";
import CLIENT_HTML from "./client.html";

export { ColorBroadcaster };

export interface Env {
  COLOR_BROADCASTER: DurableObjectNamespace;
}

const COLOR_REGEX = /^[0-9A-Fa-f]{3}$|^[0-9A-Fa-f]{6}$/;
const DO_ID = "global";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/") {
      return new Response(CLIENT_HTML, {
        headers: { "Content-Type": "text/html" },
      });
    }

    if (path === "/health") {
      return new Response("ok");
    }

    const id = env.COLOR_BROADCASTER.idFromName(DO_ID);
    const stub = env.COLOR_BROADCASTER.get(id);

    if (path === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }
      return stub.fetch(request);
    }

    if (path === "/set") {
      const color = url.searchParams.get("color");
      if (!color) {
        return new Response("Missing color parameter", { status: 400 });
      }
      if (!COLOR_REGEX.test(color)) {
        return new Response("Invalid color format. Use 3 or 6 hex characters.", { status: 400 });
      }
      return stub.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
};
