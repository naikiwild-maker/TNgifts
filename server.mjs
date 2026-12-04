import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const COMMUNITY_FILE = path.join(PUBLIC_DIR, 'data', 'community-cases.json');
const PORT = process.env.PORT || 5173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function readCommunityCases() {
  try {
    const raw = fs.readFileSync(COMMUNITY_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCommunityCases(list) {
  fs.mkdirSync(path.dirname(COMMUNITY_FILE), { recursive: true });
  fs.writeFileSync(COMMUNITY_FILE, JSON.stringify(list.slice(0, 60), null, 2), 'utf8');
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const reqPath = urlObj.pathname;

  if (reqPath === '/api/community-cases') {
    if (req.method === 'GET') {
      return sendJson(res, 200, { ok: true, cases: readCommunityCases() });
    }
    if (req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        if (!body || typeof body.name !== 'string' || !Array.isArray(body.items) || body.items.length < 2) {
          return sendJson(res, 400, { ok: false, error: 'Неверные данные кейса' });
        }
        const sanitized = {
          id: String(body.id || `user-${Date.now()}`).slice(0, 64),
          name: body.name.trim().slice(0, 36),
          subtitle: String(body.subtitle || '').trim().slice(0, 90),
          author: String(body.author || '@player').trim().slice(0, 24) || '@player',
          badge: String(body.badge || 'CUSTOM').trim().slice(0, 10) || 'CUSTOM',
          priceTon: Math.max(0.2, Math.min(50000, Number(body.priceTon) || 5)),
          accent: String(body.accent || '#38BDF8').slice(0, 24),
          gradient: String(body.gradient || 'linear-gradient(135deg, #0C4A6E 0%, #0F172A 65%, #082F49 100%)').slice(0, 200),
          pattern: String(body.pattern || 'grid').slice(0, 16),
          emblem: String(body.emblem || 'gift').slice(0, 24),
          coverGiftId: body.coverGiftId ? String(body.coverGiftId).slice(0, 64) : null,
          items: body.items.slice(0, 24).map((it) => {
            const w = Number(it.weight);
            return {
              giftId: String(it.giftId || '').slice(0, 64),
              weight: Number.isFinite(w) ? Math.min(500, Math.max(0.01, Number(w.toFixed(2)))) : 1,
            };
          }),
          createdAt: Number(body.createdAt) || Date.now(),
          isCustom: true,
        };
        const current = readCommunityCases().filter((c) => c.id !== sanitized.id);
        current.unshift(sanitized);
        writeCommunityCases(current);
        return sendJson(res, 201, { ok: true, caseItem: sanitized });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message });
      }
    }
    if (req.method === 'DELETE') {
      const id = urlObj.searchParams.get('id');
      if (!id) return sendJson(res, 400, { ok: false, error: 'Missing id' });
      const next = readCommunityCases().filter((c) => c.id !== id);
      writeCommunityCases(next);
      return sendJson(res, 200, { ok: true });
    }
    res.writeHead(405);
    res.end('Method Not Allowed');
    return;
  }

  let safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404);
        res.end('Not Found');
      } else {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isMedia = ext === '.png' || ext === '.webp' || ext === '.jpg' || ext === '.jpeg';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isMedia ? 'public, max-age=86400' : 'no-cache',
    });
    res.end(content);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`TNgifts server running at http://localhost:${PORT}`);
});
