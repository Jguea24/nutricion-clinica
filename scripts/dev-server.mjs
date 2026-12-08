// Servidor local sencillo, sin dependencias. Uso: npm run dev  ->  http://localhost:5500
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 5500;
const types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif', '.woff2': 'font/woff2',
    '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'
};
const blocked = /(^|[\\/])(\.env|\.git|node_modules|scripts|firebase)([\\/]|$)/;

createServer(async (req, res) => {
    try {
        let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        if (path.endsWith('/')) path += 'index.html';
        const file = normalize(join(root, path));
        if (!file.startsWith(root + sep) || blocked.test(file.slice(root.length))) {
            res.writeHead(403).end('Prohibido');
            return;
        }
        let target = file;
        if ((await stat(target).catch(() => null))?.isDirectory()) target = join(target, 'index.html');
        const body = await readFile(target);
        res.writeHead(200, { 'Content-Type': types[extname(target).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(body);
    } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
    }
}).listen(port, () => {
    console.log(`Sitio:  http://localhost:${port}/`);
    console.log(`Admin:  http://localhost:${port}/admin/`);
});
