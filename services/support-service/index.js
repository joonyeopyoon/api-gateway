const http = require('http');
const SERVICE_NAME = process.env.SERVICE_NAME || 'unknown';
const PORT = process.env.PORT || 4000;

const server = http.createServer((req, res) => {
  const requestId = req.headers['x-request-id'] || '-';

  if (req.url === '/ping') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      service: SERVICE_NAME,
      message: 'pong',
      requestId,
      timestamp: new Date().toISOString(),
    }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: `Unknown path: ${req.url}` }));
});

server.listen(PORT, () => {
  console.log(`[${SERVICE_NAME}] listening on :${PORT}`);
});
