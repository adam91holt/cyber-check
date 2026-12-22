// Sits between a temporary tunnel and `wrangler dev`.
// wrangler dev also serves debugging pages (under /cdn-cgi/) that must never be public,
// so only the exact paths this site needs are let through.
import http from "node:http";

const PORT = Number(process.env.PROXY_PORT ?? 8788);
const APP = { host: "127.0.0.1", port: Number(process.env.APP_PORT ?? 8787) };
const MAX_BODY = 2048;

export const ALLOWED = new Map([
  ...["/", "/index.html", "/privacy", "/privacy.html", "/app.js", "/styles.css", "/api/config",
    "/assets/logo-320.png", "/assets/logo-light-320.png", "/assets/favicon-32.png", "/assets/favicon-192.png",
    "/assets/apple-touch-icon.png", "/assets/inter-latin.woff2", "/assets/playfair-display-latin.woff2"].map((p) => [p, ["GET", "HEAD"]]),
  ["/api/check", ["POST"]],
]);
const PASS_UP = ["content-type", "content-length", "accept", "if-none-match", "cf-connecting-ip"];
const DROP_DOWN = new Set(["connection", "keep-alive", "transfer-encoding", "server"]);

const refuse = (res, status, text) => {
  res.writeHead(status, { "content-type": "text/plain", "cache-control": "no-store", connection: "close" });
  res.end(text);
};

const server = http.createServer((req, res) => {
  // Compared exactly, before any decoding. Query strings are dropped.
  const path = (req.url ?? "").split("?")[0];
  if (!ALLOWED.get(path)?.includes(req.method)) return refuse(res, 404, "Not found");
  if (req.method === "POST" && !(Number(req.headers["content-length"]) <= MAX_BODY)) return refuse(res, 413, "Too long");

  const headers = { host: `${APP.host}:${APP.port}` };
  for (const name of PASS_UP) if (req.headers[name] !== undefined) headers[name] = req.headers[name];
  const up = http.request({ ...APP, path, method: req.method, headers, timeout: 40000 }, (reply) => {
    const out = {};
    for (const [k, v] of Object.entries(reply.headers)) if (!DROP_DOWN.has(k)) out[k] = v;
    res.writeHead(reply.statusCode ?? 502, out);
    reply.pipe(res);
  });
  up.on("timeout", () => up.destroy());
  up.on("error", () => (res.headersSent ? res.destroy() : refuse(res, 502, "The preview isn't running right now.")));
  req.pipe(up);
});
server.headersTimeout = 10000;
server.requestTimeout = 45000;
server.maxConnections = 200;
server.listen(PORT, "127.0.0.1");
