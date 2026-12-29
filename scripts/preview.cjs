// Serve only the built site and a local gallery of its Open Graph cards.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dist = path.resolve(__dirname, '../dist');
const files = new Set(fs.readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => path.relative(dist, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.txt': 'text/plain', '.xml': 'application/xml'
};

const server = http.createServer((req, res) => {
  let file;
  try {
    file = decodeURIComponent(req.url.split('?')[0].slice(1)) || 'index.html';
  } catch {
    return res.writeHead(400).end();
  }
  const gallery = file === 'preview.html';
  if (!gallery && !files.has(file)) return res.writeHead(404).end();
  const source = gallery ? path.resolve(__dirname, '../src/preview.html') : path.join(dist, file);
  fs.readFile(source, (error, data) => {
    if (error) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

server.listen(4174, '127.0.0.1', () => console.log('http://127.0.0.1:4174/preview.html'));
