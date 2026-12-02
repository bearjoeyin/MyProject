import { loadImportedSignals } from './imported-sources.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const routes = new Map([
  ['/', ['index.html', 'text/html']],
  ...['app', 'model', 'xlsx', 'sources/amazon', 'sources/tiktok', 'sources/walmart'].map(name =>
    ['/' + name + '.mjs', [name + '.mjs', 'text/javascript']]),
  ['/style.css', ['style.css', 'text/css']],
]);
createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  if (path === '/api/signals' && request.method === 'GET') {
    const payload = await loadImportedSignals();
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(payload));
    return;
  }
  const route = routes.get(path);
  if (!route) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(route[0], import.meta.url));
    response.writeHead(200, { 'Content-Type': route[1] + '; charset=utf-8' }).end(body);
  } catch {
    response.writeHead(500).end('Could not read app file');
  }
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'));
