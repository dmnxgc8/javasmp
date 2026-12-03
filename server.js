
const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;
const BACKEND_HOST = process.env.BACKEND_HOST || "15.204.143.131";
const BACKEND_PORT = Number(process.env.BACKEND_PORT || 17748);

const MAX_CONNECTIONS = 40;
let connections = 0;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("javasmp relay is running");
});

const wss = new WebSocket.Server({
  server,
  maxPayload: 1024 * 1024
});

wss.on("connection", (client, request) => {
  if (connections >= MAX_CONNECTIONS) {
    client.close(1013, "Server busy");
    return;
  }

  connections++;

  const backendUrl =
    `ws://${BACKEND_HOST}:${BACKEND_PORT}${request.url}`;

  const backend = new WebSocket(backendUrl);

  let closed = false;
  const pending = [];

  function cleanup() {
    if (closed) return;
    closed = true;
    connections--;

    if (client.readyState === WebSocket.OPEN) {
      client.close();
    }

    if (
      backend.readyState === WebSocket.OPEN ||
      backend.readyState === WebSocket.CONNECTING
    ) {
      backend.terminate();
    }
  }

  const timeout = setTimeout(() => {
    if (backend.readyState !== WebSocket.OPEN) {
      cleanup();
    }
  }, 15000);

  backend.on("open", () => {
    clearTimeout(timeout);
    console.log("EaglerXPaper WebSocket connected");

    for (const packet of pending) {
      if (backend.readyState === WebSocket.OPEN) {
        backend.send(packet.data, { binary: packet.binary });
      }
    }
    pending.length = 0;
  });

  client.on("message", (data, isBinary) => {
    if (backend.readyState === WebSocket.OPEN) {
      backend.send(data, { binary: isBinary });
    } else if (backend.readyState === WebSocket.CONNECTING) {
      pending.push({ data, binary: isBinary });
    }
  });

  backend.on("message", (data, isBinary) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data, { binary: isBinary });
    }
  });

  client.on("close", cleanup);
  client.on("error", cleanup);
  backend.on("close", cleanup);
  backend.on("error", (err) => {
    console.error("Backend WebSocket error:", err.message);
    cleanup();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`javasmp listening on ${PORT}`);
});
