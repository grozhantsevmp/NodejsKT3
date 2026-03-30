const WebSocket = require('ws');
const http = require('http');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

// Store connected clients with their information
const clients = new Map();

wss.on('connection', (ws) => {
  console.log('New client connected');

  // When a client sends a message
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      // Handle user introduction (Part II)
      if (data.type === 'join') {
        const username = data.username;
        const color = data.color || '#000000';

        // Store client information
        clients.set(ws, {
          username: username,
          color: color
        });

        // Message for the new user
        if (clients.size === 1) {
          // First user
          ws.send(JSON.stringify({
            type: 'system',
            message: 'Добро пожаловать. Вы первый в чате.'
          }));
        } else {
          // Existing users
          const userList = Array.from(clients.values())
            .filter(client => client.username !== username)
            .map(client => client.username)
            .join(', ');

          ws.send(JSON.stringify({
            type: 'system',
            message: `Добро пожаловать. В чате уже присутствуют: ${userList}.`
          }));
        }

        // Notify other users about the new user
        broadcast({
          type: 'system',
          message: `К нам присоединился ${username}.`
        }, ws);

        // Update user list for all clients
        updateUserList();

        console.log(`${username} joined the chat`);
      }
      // Handle regular messages (Part I)
      else if (data.type === 'message') {
        const clientInfo = clients.get(ws);
        if (clientInfo) {
          const messageData = {
            type: 'message',
            username: clientInfo.username,
            color: clientInfo.color,
            text: data.text
          };

          // Check if it's a direct message (Part III)
          if (data.to) {
            sendDirectMessage(messageData, data.to);
          } else {
            broadcast(messageData);
          }
        }
      }
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });

  // When a client disconnects
  ws.on('close', () => {
    const clientInfo = clients.get(ws);
    if (clientInfo) {
      const username = clientInfo.username;
      clients.delete(ws);

      // Notify other users
      broadcast({
        type: 'system',
        message: `${username} нас покинул.`
      });

      // Update user list
      updateUserList();
      console.log(`${username} left the chat`);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Broadcast message to all clients
function broadcast(data, exceptWs = null) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client !== exceptWs) {
      client.send(JSON.stringify(data));
    }
  });
}

// Send direct message to specific user
function sendDirectMessage(messageData, targetUsername) {
  let targetWs = null;

  // Find the target client
  for (let [ws, info] of clients) {
    if (info.username === targetUsername) {
      targetWs = ws;
      break;
    }
  }

  if (targetWs) {
    targetWs.send(JSON.stringify({
      ...messageData,
      private: true,
      from: messageData.username,
      text: `[Приватно от ${messageData.username}]: ${messageData.text}`
    }));
  }
}

// Update user list for all clients
function updateUserList() {
  const userList = Array.from(clients.values()).map(client => ({
    username: client.username,
    color: client.color
  }));

  broadcast({
    type: 'userList',
    users: userList
  });
}

server.listen(8080, () => {
  console.log('WebSocket server is running on ws://localhost:8080');
});
