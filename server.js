const http = require("http");
const net = require("net");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;
const BACKEND_HOST = process.env.BACKEND_HOST;
const BACKEND_PORT = Number(process.env.BACKEND_PORT);
const MAX_CONNECTIONS = 40;

if (!BACKEND_HOST || !BACKEND_PORT) {
  throw new Error("Missing backend configuration");
}

let connections = 0;

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/plain"
  });
  res.end("javasmp relay is running");
});

const wss = new WebSocket.Server({
  server,
  maxPayload: 1024 * 1024
});

wss.on("connection", (ws) => {
  if (connections >= MAX_CONNECTIONS) {
    ws.close(1013, "Server busy");
    return;
  }

  connections++;

  const tcp = net.createConnection({
    host: BACKEND_HOST,
    port: BACKEND_PORT
  });

  let closed = false;

  function cleanup() {
    if (closed) return;
    closed = true;
    connections--;
    tcp.destroy();
    if (ws.readyState === WebSocket.OPEN) {
      ws.close();
    }
  }

  tcp.on("connect", () => {
    console.log("Backend connected");
  });

  tcp.on("data", (data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data, { binary: true });
    }
  });

  ws.on("message", (data) => {
    if (!tcp.destroyed) {
      tcp.write(data);
    }
  });

  ws.on("close", cleanup);
  ws.on("error", cleanup);
  tcp.on("error", cleanup);
  tcp.on("close", cleanup);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`javasmp listening on ${PORT}`);
});
