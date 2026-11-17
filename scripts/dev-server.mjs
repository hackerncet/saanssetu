/**
 * Zero-dependency local development server for the Cloudflare Pages build.
 * Node 22+: `node --env-file-if-exists=.env scripts/dev-server.mjs`
 * The API key is read from the local process, not from the browser.
 */
import { createServer } from "node:http";
import worker from "../dist/_worker.js";

const port = Number(process.env.PORT || 8788);
if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) {
  throw new Error("PORT must be a valid unprivileged port");
}
const bindings = {
  NVIDIA_API_KEY: process.env.NVIDIA_API_KEY || undefined,
  NVIDIA_MODEL: process.env.NVIDIA_MODEL || undefined,
  AI_PROVIDER: process.env.AI_PROVIDER || "auto",
};

const server = createServer(async (request, response) => {
  const chunks = [];
  let bytes = 0;

  try {
    // Limit request-body memory even outside the Cloudflare Worker.
    for await (const chunk of request) {
      bytes += chunk.byteLength;
      if (bytes > 4096) {
        response.writeHead(413, { "content-type": "text/plain; charset=utf-8" });
        response.end("Request too large");
        return;
      }
      chunks.push(chunk);
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (Array.isArray(value)) headers.set(name, value.join(", "));
      else if (value !== undefined && value !== null) headers.set(name, value);
    }

    const path = typeof request.url === "string" && request.url.startsWith("/")
      ? request.url
      : "/";
    const url = new URL(path, `http://localhost:${port}`);
    const isBodyMethod = request.method !== "GET" && request.method !== "HEAD";
    const incoming = new Request(url, {
      method: request.method,
      headers,
      body: isBodyMethod && chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const outgoing = await worker.fetch(incoming, bindings);
    response.writeHead(outgoing.status, Object.fromEntries(outgoing.headers));
    response.end(Buffer.from(await outgoing.arrayBuffer()));
  } catch {
    response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    response.end("Development server error");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`SaansSetu development server: http://localhost:${port}`);
  console.log(bindings.NVIDIA_API_KEY
    ? "Server-side NVIDIA Nemotron configured"
    : "NVIDIA key not present; rule-based assistant fallback available");
});
