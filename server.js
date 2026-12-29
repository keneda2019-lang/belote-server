const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;
const rooms = new Map();

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Belote WebSocket server OK");
});

const wss = new WebSocket.Server({ server });

wss.on("connection", (ws) => {
  let currentRoom = null;

  ws.on("message", (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === "join") {
      const roomKey = `${data.room || "default"}::${data.password || ""}`;
      if (!rooms.has(roomKey)) {
        rooms.set(roomKey, new Set());
      }
      const clients = rooms.get(roomKey);

      if (clients.size >= 2 && !clients.has(ws)) {
        ws.send(JSON.stringify({ type: "error", message: "Salon complet (2 joueurs max)" }));
        return;
      }

      currentRoom = roomKey;
      clients.add(ws);

      clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: "players", count: clients.size }));
        }
      });
      return;
    }

    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).forEach((client) => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify(data));
        }
      });
    }
  });

  ws.on("close", () => {
    if (currentRoom && rooms.has(currentRoom)) {
      const clients = rooms.get(currentRoom);
      clients.delete(ws);
      if (clients.size === 0) {
        rooms.delete(currentRoom);
      } else {
        clients.forEach((client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type: "players", count: clients.size }));
          }
        });
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
