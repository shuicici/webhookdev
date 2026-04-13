#!/usr/bin/env node

import chalk from 'chalk';
import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || 3000;

// In-memory request store
const requests = [];
let requestId = 0;

const app = express();
app.use(express.raw({ type: '*/*', limit: '10mb' }));
app.use(express.static(join(__dirname, 'public')));

// Capture all incoming webhooks
app.all('*', (req, res) => {
  const id = ++requestId;
  const entry = {
    id,
    method: req.method,
    path: req.path,
    headers: req.headers,
    query: req.query,
    body: req.body instanceof Buffer ? req.body.toString('utf-8') : req.body,
    timestamp: new Date().toISOString(),
    status: 'received',
    response: null
  };
  
  requests.unshift(entry);
  if (requests.length > 100) requests.pop();
  
  // Broadcast to WebSocket clients
  broadcast({ type: 'new_request', request: entry });
  
  res.json({ 
    success: true, 
    id,
    message: `WebhookDev received request #${id}`
  });
});

const server = createServer(app);
const wss = new WebSocketServer({ server });

const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  // Send existing requests to new client
  ws.send(JSON.stringify({ type: 'init', requests }));
  ws.on('close', () => clients.delete(ws));
});

function broadcast(data) {
  const msg = JSON.stringify(data);
  clients.forEach(client => {
    if (client.readyState === 1) client.send(msg);
  });
}

// Replay endpoint
app.post('/api/replay', express.json(), (req, res) => {
  const { requestId: reqId, targetUrl } = req.body;
  const entry = requests.find(r => r.id === reqId);
  
  if (!entry) {
    return res.status(404).json({ error: 'Request not found' });
  }
  
  if (!targetUrl) {
    return res.status(400).json({ error: 'targetUrl required' });
  }
  
  // Forward the request to target URL
  fetch(targetUrl, {
    method: entry.method,
    headers: entry.headers,
    body: typeof entry.body === 'string' ? entry.body : JSON.stringify(entry.body)
  })
    .then(r => r.text())
    .then(body => {
      entry.response = { status: r.status, body };
      broadcast({ type: 'request_updated', request: entry });
      res.json({ success: true, response: { status: r.status, body } });
    })
    .catch(err => {
      entry.response = { error: err.message };
      broadcast({ type: 'request_updated', request: entry });
      res.json({ success: false, error: err.message });
    });
});

// Dashboard HTML
app.get('/dashboard', (req, res) => {
  res.send(getDashboardHTML());
});

function getDashboardHTML() {
  return `<!DOCTYPE html>
<html>
<head>
  <title>WebhookDev</title>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f0f; color: #e0e0e0; height: 100vh; display: flex; flex-direction: column; }
    header { background: #1a1a1a; border-bottom: 1px solid #333; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; }
    h1 { font-size: 18px; color: #00d4aa; }
    .port-badge { background: #333; padding: 4px 12px; border-radius: 4px; font-size: 13px; color: #888; }
    .main { display: flex; flex: 1; overflow: hidden; }
    .sidebar { width: 360px; border-right: 1px solid #333; overflow-y: auto; }
    .request-item { padding: 12px 16px; border-bottom: 1px solid #222; cursor: pointer; transition: background 0.15s; }
    .request-item:hover { background: #1a1a1a; }
    .request-item.selected { background: #1a2a2a; border-left: 3px solid #00d4aa; }
    .request-method { font-size: 11px; font-weight: bold; padding: 2px 6px; border-radius: 3px; background: #00d4aa; color: #000; display: inline-block; margin-right: 8px; }
    .request-method.post { background: #ff9500; }
    .request-method.put { background: #007aff; }
    .request-method.delete { background: #ff3b30; }
    .request-path { font-size: 13px; color: #ccc; }
    .request-time { font-size: 11px; color: #666; margin-top: 4px; }
    .empty-state { text-align: center; padding: 60px 20px; color: #555; }
    .empty-state h3 { font-size: 16px; margin-bottom: 8px; }
    .empty-state p { font-size: 13px; }
    .detail { flex: 1; overflow-y: auto; padding: 20px; display: none; }
    .detail.active { display: block; }
    .detail h3 { font-size: 14px; color: #888; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 1px; }
    .detail pre { background: #1a1a1a; border: 1px solid #333; border-radius: 6px; padding: 16px; font-size: 12px; overflow-x: auto; white-space: pre-wrap; word-break: break-all; max-height: 300px; overflow-y: auto; }
    .detail .replay-form { margin-top: 16px; display: flex; gap: 8px; }
    .detail .replay-form input { flex: 1; background: #1a1a1a; border: 1px solid #333; border-radius: 6px; padding: 10px 14px; color: #e0e0e0; font-size: 13px; }
    .detail .replay-form button { background: #00d4aa; color: #000; border: none; border-radius: 6px; padding: 10px 20px; font-size: 13px; font-weight: bold; cursor: pointer; }
    .detail .replay-form button:hover { background: #00e8bb; }
    .response-section { margin-top: 20px; }
    .no-selection { display: flex; align-items: center; justify-content: center; height: 100%; color: #444; font-size: 14px; }
    .status { font-size: 12px; margin-top: 8px; }
    .status.replayed { color: #00d4aa; }
    .status.error { color: #ff3b30; }
  </style>
</head>
<body>
  <header>
    <h1>🪝 WebhookDev</h1>
    <span class="port-badge">Port ${PORT}</span>
  </header>
  <div class="main">
    <div class="sidebar">
      <div id="request-list">
        <div class="empty-state">
          <h3>Waiting for webhooks...</h3>
          <p>Send a request to <strong>http://localhost:${PORT}/any-path</strong></p>
        </div>
      </div>
    </div>
    <div class="detail" id="detail">
      <div class="no-selection">Select a request to view details</div>
    </div>
  </div>
  <script>
    let ws;
    let requests = [];
    let selectedId = null;

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(\`\${protocol}//\${location.host}\`);
      
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'init') {
          requests = data.requests;
          render();
        } else if (data.type === 'new_request') {
          requests.unshift(data.request);
          render();
        } else if (data.type === 'request_updated') {
          const idx = requests.findIndex(r => r.id === data.request.id);
          if (idx !== -1) requests[idx] = data.request;
          render();
          if (selectedId === data.request.id) showDetail(data.request);
        }
      };
      
      ws.onclose = () => setTimeout(connect, 1000);
    }

    function render() {
      const list = document.getElementById('request-list');
      if (requests.length === 0) {
        list.innerHTML = '<div class="empty-state"><h3>Waiting for webhooks...</h3><p>Send a request to <strong>http://localhost:${PORT}/any-path</strong></p></div>';
        return;
      }
      list.innerHTML = requests.map(r => \`
        <div class="request-item\${r.id === selectedId ? ' selected' : ''}" onclick="select(\${r.id})">
          <span class="request-method \${r.method.toLowerCase()}">\${r.method}</span>
          <span class="request-path">\${r.path}</span>
          <div class="request-time">\${new Date(r.timestamp).toLocaleTimeString()}</div>
        </div>
      \`).join('');
    }

    function select(id) {
      selectedId = id;
      const req = requests.find(r => r.id === id);
      render();
      showDetail(req);
    }

    function showDetail(req) {
      const detail = document.getElementById('detail');
      detail.classList.add('active');
      detail.innerHTML = \`
        <h3>\${req.method} \${req.path}</h3>
        <p style="color:#666;font-size:12px;margin-bottom:16px">\${new Date(req.timestamp).toLocaleString()}</p>
        
        <h3>Headers</h3>
        <pre>\${JSON.stringify(req.headers, null, 2)}</pre>
        
        <h3 style="margin-top:16px">Body</h3>
        <pre>\${formatBody(req.body)}</pre>
        
        \${req.response ? \`
        <div class="response-section">
          <h3>Replay Response</h3>
          <pre>\${req.response.error || JSON.stringify(JSON.parse(req.response.body || '{}'), null, 2)}</pre>
          <div class="status \${req.response.error ? 'error' : 'replayed'}">\${req.response.error ? '❌ ' + req.response.error : '✅ Replayed with status ' + req.response.status}</div>
        </div>
        \` : ''}
        
        <h3 style="margin-top:16px">Replay To:</h3>
        <div class="replay-form">
          <input type="text" id="target-url" placeholder="http://localhost:4000/webhook" value="http://localhost:4000\${req.path}">
          <button onclick="replay(\${req.id})">Replay</button>
        </div>
      \`;
    }

    function formatBody(body) {
      if (!body) return '(empty)';
      try {
        return JSON.stringify(JSON.parse(body), null, 2);
      } catch {
        return body;
      }
    }

    async function replay(id) {
      const url = document.getElementById('target-url').value;
      if (!url) return alert('Enter target URL');
      const btn = document.querySelector('.replay-form button');
      btn.textContent = 'Sending...';
      btn.disabled = true;
      try {
        const res = await fetch('/api/replay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestId: id, targetUrl: url })
        });
        const data = await res.json();
        showDetail(requests.find(r => r.id === id));
      } finally {
        btn.textContent = 'Replay';
        btn.disabled = false;
      }
    }

    connect();
  </script>
</body>
</html>`;
}

server.listen(PORT, () => {
  console.log(chalk.cyan(`🪝 WebhookDev running!`));
  console.log();
  console.log(chalk.white(`  Dashboard:  `) + chalk.bold(`http://localhost:${PORT}/dashboard`));
  console.log(chalk.white(`  Webhook endpoint:  `) + chalk.bold(`http://localhost:${PORT}/anything`));
  console.log();
  console.log(chalk.gray(`  Point your webhooks to: http://localhost:${PORT}/your-path`));
  console.log(chalk.gray(`  Press Ctrl+C to stop`));
});
