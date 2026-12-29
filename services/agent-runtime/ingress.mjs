import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";

// This package-local listener accepts the CLI capability for one
// application turn and expires as soon as the turn is closed.
export async function openTurnGateway({ model, signal, send, sceneTurn=false,work=false }) {
  signal.throwIfAborted();
  const ticket = randomBytes(32).toString("hex");
  const expected = Buffer.from("Bearer " + ticket);
  const lifetime = new AbortController();
  const requests = new Set();
  let count = 0;
  const server = createServer({ maxHeaderSize: 16 * 1024 }, async (req, res) => {
    const authorization = Buffer.from(req.headers.authorization ?? "");
    const reject = status => { res.writeHead(status, { connection: "close" }); res.end(); };
    if (authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) return reject(401);
    if (req.method !== "POST" || !["/v1/messages", "/v1/messages?beta=true"].includes(req.url)) return reject(404);
    if (++count > (work?24:sceneTurn?12:4) || requests.size >= (work?3:1)) return reject(429);
    const request = new AbortController();
    requests.add(request);
    const stop = () => request.abort();
    res.once("close", stop);
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 256 * 1024) return reject(413);
        chunks.push(chunk);
      }
      let body;
      try { body = JSON.parse(Buffer.concat(chunks)); } catch { return reject(400); }
      const message = body;
      if (message?.model !== model) return reject(403);
      const response = await send(message, AbortSignal.any([lifetime.signal, request.signal]));
      if (!response.ok) return reject(response.status >= 400 && response.status <= 599 ? response.status : 502);
      res.writeHead(200, { "content-type": message.stream ? "text/event-stream" : "application/json", "cache-control": "no-store" });
      let received = 0;
      for await (const chunk of response.body) {
        received += chunk.length;
        if (received > 1024 * 1024) throw new Error("Provider response too large");
        if (!res.write(chunk)) await once(res, "drain", { signal: request.signal });
      }
      res.end();
    } catch {
      if (res.headersSent) res.destroy();
      else if (!res.destroyed) reject(502);
    } finally {
      request.abort();
      requests.delete(request);
      res.off("close", stop);
    }
  });
  server.headersTimeout = 5000;
  server.requestTimeout = 10000;
  server.maxConnections = 8;
  const close = () => {
    lifetime.abort();
    for (const request of requests) request.abort();
    server.close();
    server.closeAllConnections();
    signal.removeEventListener("abort", close);
  };
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening", { signal });
    signal.throwIfAborted();
    signal.addEventListener("abort", close, { once: true });
    return { url: "http://127.0.0.1:" + server.address().port, ticket, close };
  } catch (error) {
    close();
    throw error;
  }
}
