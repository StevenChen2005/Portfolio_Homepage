import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const site = new URL('../site/', import.meta.url);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
const port = Number(process.argv[2] || 8165);
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const source = ['panel.js','panel.css','checks.html'].includes(path) ? new URL(path, import.meta.url) : new URL(path, site);
    if (!fileURLToPath(source).startsWith(fileURLToPath(new URL('../', import.meta.url)))) throw Error();
    const type = types[path.split('.').pop()];
    if (!type) throw Error();
    let body = await readFile(source);
    if (path === 'index.html' && url.searchParams.has('dev')) {
      body = body.toString().replace('<!-- preview -->',
        '<link rel="stylesheet" href="panel.css"><script src="panel.js"></script>');
    }
    res.writeHead(200, {'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/?dev'));
