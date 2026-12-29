const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

// Local: http://127.0.0.1:3000
// Online: set PORT/ HOST automatically on most hosts, and configure FRONTEND_ORIGIN.
const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const FILES = path.join(DATA, 'files');
const MAX_UPLOAD = 10 * 1024 * 1024;

// Valid folder keys — covers both the "Characters" and "Artifacts" categories shown in
// the Database window. The frontend (CHARACTERS + ARTIFACTS arrays in RustOS.html /
// index.html) only needs a key to be listed *somewhere* here; storage itself doesn't
// care which category a key belongs to. To add an entry: add its key here AND to the
// matching category array in the frontend, then redeploy.
let ITEM_KEYS = [
  'goku', 'sonic', 'goodwire', 'fg', 'rustthedgehog', 'bryce', 'milessa', 'flow',
  'tempest', 'tempestpendragon', 'artorius', 'comet', 'fluxen', 'takuya', 'takeru',
  'dawn', 'dusk', 'sorin', 'thedoctor', 'tinitus', 'lindoz', 'smudger', 'db',
  'crimson', 'mitis', 'gareth', 'gawain', 'agravain', 'apricity', 'kurotsuki',
  'sable', 'kirby', 'shadow', 'knuckles', 'tails', 'cream', 'sally', 'vanilla',
  'amy', 'big', 'silver', 'blaze', 'pokedex',
  'chaosemeralds', 'superemeralds', 'masteremerald', 'warprings', 'worldrings',
  'timewireb', 'timewireg', 'thevoid', 'thewhitespace', 'pulsesquad', 'dragonballsuper',
  'superform', 'darkform', 'hyperform', 'darkspineform', 'werehog', 'excalibur',
  'knightarmor', 'overdrive', 'kaioken', 'ssj', 'ssj2', 'ssj3', 'ssj4', 'ssj5',
  'ssg', 'ssjb', 'ssjbe', 'uio', 'mui', 'ue', 'lssj', 'chaoscharged'
];

// GitHub-backed persistent storage (used in production instead of a Render disk).
const GITHUB_API = 'https://api.github.com';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const GITHUB_OWNER = process.env.GITHUB_OWNER || '';
const GITHUB_REPO = process.env.GITHUB_REPO || '';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'rustos-data';
const GITHUB_BASE_BRANCH = process.env.GITHUB_BASE_BRANCH || 'main';
const GITHUB_PATH_PREFIX = (process.env.GITHUB_PATH_PREFIX || 'RustOS/rustos-data').replace(/^\/+|\/+$/g, '');
// Change these in your hosting provider's environment variables before publishing.
const isProduction = process.env.NODE_ENV === 'production';
const USE_GITHUB_STORAGE = isProduction && Boolean(GITHUB_TOKEN && GITHUB_OWNER && GITHUB_REPO);
if (isProduction && !USE_GITHUB_STORAGE) {
  console.error('GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO must be set in production.');
  process.exit(1);
}
// The editor account is labeled "Host" in the UI. It still reads its password from
// RUST_PASSWORD so existing Render environment variables don't need to be renamed.
const hostPassword = process.env.RUST_PASSWORD || (isProduction ? null : 'God');
// The read-only account is labeled "User" in the UI. It still reads its password from
// FG_PASSWORD so existing Render environment variables don't need to be renamed.
const userPassword = process.env.FG_PASSWORD || (isProduction ? null : 'User');
if (isProduction && (!hostPassword || !userPassword)) {
  console.error('RUST_PASSWORD and FG_PASSWORD must be set in production.');
  process.exit(1);
}
const USERS = {
  Host: { password: hostPassword, role: 'editor' },
  User: { password: userPassword, role: 'viewer' }
};

// GitHub Pages -> backend is cross-origin, so CORS must allow the exact site origin.
// Example: https://yourname.github.io
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || '';
const SESSIONS = new Map();

if (!USE_GITHUB_STORAGE) {
  for (const dir of [DATA, FILES, ...ITEM_KEYS.map(c => path.join(FILES, c))]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function githubHeaders() {
  return {
    'Accept': 'application/vnd.github+json',
    'Authorization': `Bearer ${GITHUB_TOKEN}`,
    'X-GitHub-Api-Version': '2026-03-10',
    'User-Agent': 'RustOS'
  };
}
function githubPath(character, name = '') {
  if (!ITEM_KEYS.includes(character)) throw new Error('Invalid character');
  return [GITHUB_PATH_PREFIX, character, name && safePart(name)].filter(Boolean).join('/');
}
async function githubRequest(method, apiPath, bodyJson) {
  const r = await fetch(GITHUB_API + apiPath, {
    method,
    headers: { ...githubHeaders(), ...(bodyJson ? { 'Content-Type': 'application/json' } : {}) },
    body: bodyJson ? JSON.stringify(bodyJson) : undefined
  });
  const text = await r.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!r.ok) {
    const detail = data && data.message ? data.message : `GitHub API ${r.status}`;
    throw new Error(detail);
  }
  return data;
}
async function githubList(character) {
  const p = encodeURIComponent(githubPath(character));
  try {
    const data = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
    return Array.isArray(data) ? data.filter(x => x.type === 'file') : [];
  } catch (e) {
    if (/not found/i.test(e.message)) return [];
    throw e;
  }
}
async function githubGet(character, name) {
  const p = encodeURIComponent(githubPath(character, name));
  const data = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
  if (data.type !== 'file' || !data.sha) throw new Error('File not found');
  const blob = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/git/blobs/${encodeURIComponent(data.sha)}`);
  if (typeof blob.content !== 'string') throw new Error('File content unavailable');
  return { data: Buffer.from(blob.content.replace(/\n/g, ''), 'base64'), sha: data.sha, name: data.name, download_url: data.download_url };
}
async function githubEnsureBranch() {
  if (GITHUB_BRANCH === GITHUB_BASE_BRANCH) return;
  const base = `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}`;
  try {
    await githubRequest('GET', `${base}/git/ref/heads/${encodeURIComponent(GITHUB_BRANCH)}`);
    return;
  } catch (e) {
    if (!/not found/i.test(e.message)) throw e;
  }
  const baseRef = await githubRequest('GET', `${base}/git/ref/heads/${encodeURIComponent(GITHUB_BASE_BRANCH)}`);
  await githubRequest('POST', `${base}/git/refs`, { ref: `refs/heads/${GITHUB_BRANCH}`, sha: baseRef.object.sha });
}
async function githubPut(character, name, buffer, message) {
  const p = encodeURIComponent(githubPath(character, name));
  let sha;
  try { sha = (await githubGet(character, name)).sha; } catch (e) { if (!/not found/i.test(e.message)) throw e; }
  const payload = { message, content: buffer.toString('base64'), branch: GITHUB_BRANCH, committer: { name: 'RustOS', email: 'rustos@users.noreply.github.com' } };
  if (sha) payload.sha = sha;
  return githubRequest('PUT', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}`, payload);
}

const DEFAULT_STATS_TABLE = `| Statistic | Details |
| --- | --- |
| Attack | |
| Ranged Attack | |
| Defense | |
| Speed | |
| Agility | |
| Stamina | |
| Durability | |
| Intelligence | |
| Combat Skill | |
| Special Abilities | |
| Weaknesses | |
| Power Level | |
`;

// Ensure every database entry has a starter stats TXT without overwriting an existing TXT.
async function ensureStatsTextFile(key, label = '') {
  const filename = `${key}.txt`;
  if (USE_GITHUB_STORAGE) {
    const files = await githubList(key);
    if (files.some(file => /\.txt$/i.test(file.name))) return false;
    const title = String(label || key).trim() || key;
    await githubPut(key, filename, Buffer.from(`# ${title}\n\n${DEFAULT_STATS_TABLE}`, 'utf8'), `RustOS: create stats TXT for ${key}`);
    return true;
  }
  const dir = path.join(FILES, key);
  fs.mkdirSync(dir, { recursive: true });
  const existing = fs.readdirSync(dir).some(name => /\.txt$/i.test(name) && fs.statSync(path.join(dir, name)).isFile());
  if (existing) return false;
  const title = String(label || key).trim() || key;
  fs.writeFileSync(path.join(dir, filename), `# ${title}\n\n${DEFAULT_STATS_TABLE}`, 'utf8');
  return true;
}

// Build a short-lived text index for Global Search. GitHub mode uses one recursive
// tree request and fetches text blobs in small batches instead of listing every folder.
let searchIndexCache = { builtAt: 0, entries: [] };
const SEARCH_INDEX_TTL_MS = 90000;
const SEARCHABLE_EXTENSIONS = new Set(['.txt','.md','.log','.csv']);
const SEARCHABLE_IMAGE_EXTENSIONS = new Set(['.png','.jpg','.jpeg','.gif','.webp','.svg']);
async function buildSearchIndex() {
  if (Date.now() - searchIndexCache.builtAt < SEARCH_INDEX_TTL_MS) return searchIndexCache.entries;
  const entries = [];
  if (USE_GITHUB_STORAGE) {
    const repo = `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}`;
    const ref = await githubRequest('GET', `${repo}/git/ref/heads/${encodeURIComponent(GITHUB_BRANCH)}`);
    const tree = await githubRequest('GET', `${repo}/git/trees/${encodeURIComponent(ref.object.sha)}?recursive=1`);
    const prefix = GITHUB_PATH_PREFIX + '/';
    const candidates = (tree.tree || []).filter(item => item.type === 'blob' && item.path.startsWith(prefix) && (item.size || 0) <= 1500000)
      .map(item => {
        const rest = item.path.slice(prefix.length).split('/');
        return { key: rest[0], filename: rest.slice(1).join('/'), sha: item.sha };
      })
      .filter(item => ITEM_KEYS.includes(item.key) && item.filename && (SEARCHABLE_EXTENSIONS.has(path.extname(item.filename).toLowerCase()) || SEARCHABLE_IMAGE_EXTENSIONS.has(path.extname(item.filename).toLowerCase())));
    let cursor = 0;
    const workers = Array.from({length:6}, async () => {
      while (cursor < candidates.length) {
        const item = candidates[cursor++];
        try {
          const ext = path.extname(item.filename).toLowerCase();
          if (SEARCHABLE_IMAGE_EXTENSIONS.has(ext)) { entries.push({key:item.key, filename:item.filename, content:'', image:true}); continue; }
          const blob = await githubRequest('GET', `${repo}/git/blobs/${encodeURIComponent(item.sha)}`);
          if (typeof blob.content !== 'string') continue;
          const content = Buffer.from(blob.content.replace(/\n/g,''), 'base64').toString('utf8');
          entries.push({key:item.key, filename:item.filename, content, image:false});
        } catch (e) { console.warn('Global Search skipped a file:', item.key, item.filename, e.message); }
      }
    });
    await Promise.all(workers);
  } else {
    for (const key of ITEM_KEYS) {
      const dir = path.join(FILES, key);
      if (!fs.existsSync(dir)) continue;
      for (const filename of fs.readdirSync(dir)) {
        const ext=path.extname(filename).toLowerCase();
        if (!SEARCHABLE_EXTENSIONS.has(ext) && !SEARCHABLE_IMAGE_EXTENSIONS.has(ext)) continue;
        const fp = path.join(dir, filename);
        if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) continue;
        const image=SEARCHABLE_IMAGE_EXTENSIONS.has(ext);
        entries.push({key, filename, content:image?'':fs.readFileSync(fp,'utf8'), image});
      }
    }
  }
  searchIndexCache = {builtAt:Date.now(), entries};
  return entries;
}
function makeSearchSnippet(content, query) {
  const text = String(content || '').replace(/\s+/g,' ').trim();
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return text.slice(0,220);
  const start = Math.max(0, at - 90);
  return (start ? '…' : '') + text.slice(start, Math.min(text.length, at + query.length + 130)) + (at + query.length + 130 < text.length ? '…' : '');
}


function updatesGitHubPath() { return [GITHUB_PATH_PREFIX, 'updates', 'updates.json'].join('/'); }
async function githubGetUpdatesFile() {
  const p = encodeURIComponent(updatesGitHubPath());
  const data = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
  if (data.type !== 'file' || !data.sha) throw new Error('Update Log file not found');
  const blob = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/git/blobs/${encodeURIComponent(data.sha)}`);
  if (typeof blob.content !== 'string') throw new Error('Update Log content unavailable');
  return { updates: JSON.parse(Buffer.from(blob.content.replace(/\n/g, ''), 'base64').toString('utf8')), sha:data.sha };
}
async function readUpdates() {
  if (USE_GITHUB_STORAGE) {
    try { return (await githubGetUpdatesFile()).updates; }
    catch (e) { if (/not found/i.test(e.message)) return []; throw e; }
  }
  const fp = path.join(DATA, 'updates.json');
  if (!fs.existsSync(fp)) return [];
  const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}
async function writeUpdates(updates) {
  const content = Buffer.from(JSON.stringify(updates, null, 2) + '\n', 'utf8');
  if (USE_GITHUB_STORAGE) {
    const p = encodeURIComponent(updatesGitHubPath());
    let sha;
    try { sha = (await githubGetUpdatesFile()).sha; }
    catch (e) { if (!/not found/i.test(e.message)) throw e; }
    const payload = { message:'RustOS: update Update Log', content:content.toString('base64'), branch:GITHUB_BRANCH, committer:{name:'RustOS',email:'rustos@users.noreply.github.com'} };
    if (sha) payload.sha = sha;
    await githubRequest('PUT', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}`, payload);
    return;
  }
  const fp = path.join(DATA, 'updates.json');
  fs.mkdirSync(path.dirname(fp), {recursive:true});
  const tmp = fp + '.tmp';
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, fp);
}
function validateUpdate(bodyData) {
  const date = String(bodyData.date || '');
  const title = String(bodyData.title || '').trim();
  const content = String(bodyData.content || '');
  const parsedDate = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0,10) !== date) throw new Error('Enter a valid date.');
  if (!title || title.length > 100) throw new Error('Name must be between 1 and 100 characters.');
  if (!content.trim() || content.length > 12000) throw new Error('Contents must be between 1 and 12,000 characters.');
  return {date,title,content};
}

// Dynamic Database Manager metadata and persistent Activity Monitor history.
const MANIFEST_RELATIVE_PATH = 'manifest.json';
const ACTIVITY_RELATIVE_PATH = 'activity/activity.json';
const DEFAULT_MANIFEST = { version: 1, categories: [] };
function storedGithubPath(relativePath) {
  return [GITHUB_PATH_PREFIX, ...String(relativePath).split('/').map(safePart)].join('/');
}
async function readStoredJson(relativePath, fallback) {
  if (USE_GITHUB_STORAGE) {
    const p = encodeURIComponent(storedGithubPath(relativePath));
    try {
      const file = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const blob = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/git/blobs/${encodeURIComponent(file.sha)}`);
      return JSON.parse(Buffer.from(String(blob.content || '').replace(/\\n/g,''), 'base64').toString('utf8'));
    } catch (e) { if (/not found/i.test(e.message)) return fallback; throw e; }
  }
  const fp = path.join(DATA, ...relativePath.split('/'));
  if (!fs.existsSync(fp)) return fallback;
  return JSON.parse(fs.readFileSync(fp, 'utf8'));
}
async function writeStoredJson(relativePath, value, message) {
  const content = Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8');
  if (USE_GITHUB_STORAGE) {
    const fullPath = storedGithubPath(relativePath);
    const p = encodeURIComponent(fullPath);
    let sha;
    try {
      const file = await githubRequest('GET', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      sha = file.sha;
    } catch (e) { if (!/not found/i.test(e.message)) throw e; }
    const payload = { message, content:content.toString('base64'), branch:GITHUB_BRANCH, committer:{name:'RustOS',email:'rustos@users.noreply.github.com'} };
    if (sha) payload.sha = sha;
    await githubRequest('PUT', `/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${p}`, payload);
    return;
  }
  const fp = path.join(DATA, ...relativePath.split('/'));
  fs.mkdirSync(path.dirname(fp), {recursive:true});
  const tmp = fp + '.tmp';
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, fp);
}
async function readDatabaseManifest() {
  const manifest = await readStoredJson(MANIFEST_RELATIVE_PATH, DEFAULT_MANIFEST);
  if (!manifest || !Array.isArray(manifest.categories)) return DEFAULT_MANIFEST;
  const dynamicKeys = manifest.categories.flatMap(c => Array.isArray(c.items) ? c.items.map(i => i.key) : []);
  for (const key of dynamicKeys) if (typeof key === 'string' && /^[a-z0-9][a-z0-9_-]{0,59}$/.test(key) && !ITEM_KEYS.includes(key)) ITEM_KEYS.push(key);
  return manifest;
}
async function writeDatabaseManifest(manifest) {
  await writeStoredJson(MANIFEST_RELATIVE_PATH, manifest, 'RustOS: update database manifest');
}
async function recordActivity(actor, action, target, details = '') {
  try {
    const history = await readStoredJson(ACTIVITY_RELATIVE_PATH, []);
    const entries = Array.isArray(history) ? history : [];
    entries.unshift({ id:crypto.randomUUID(), actor:String(actor || 'System'), action:String(action), target:String(target), details:String(details || ''), timestamp:new Date().toISOString() });
    await writeStoredJson(ACTIVITY_RELATIVE_PATH, entries.slice(0,500), 'RustOS: record activity');
  } catch (e) { console.error('Could not record RustOS activity:', e.message); }
}
function validSlug(value) { return /^[a-z0-9][a-z0-9_-]{0,59}$/.test(String(value || '')); }
function cleanLabel(value, max=80) { return String(value || '').trim().slice(0,max); }


function corsHeaders(req) {
  const origin = req.headers.origin;
  const allowed = FRONTEND_ORIGIN && origin === FRONTEND_ORIGIN ? origin : null;
  return allowed ? {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
  } : {};
}

function send(res, status, body, headers = {}) {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(status, { 'Content-Length': data.length, ...headers });
  res.end(data);
}
function json(res, status, body, headers = {}) {
  send(res, status, body, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
}
function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map(x => {
    const i = x.indexOf('=');
    return [x.slice(0, i).trim(), decodeURIComponent(x.slice(i + 1).trim())];
  }));
}
function session(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return SESSIONS.get(auth.slice(7));
  const id = parseCookies(req).rustos_session;
  return id ? SESSIONS.get(id) : undefined;
}
function safePart(s) { return path.basename(String(s)); }
function filePath(character, name) {
  if (!ITEM_KEYS.includes(character)) throw new Error('Invalid character');
  return path.join(FILES, character, safePart(name));
}
function mime(name) {
  const ext = path.extname(name).toLowerCase();
  return ({
    '.txt': 'text/plain', '.md': 'text/markdown', '.log': 'text/plain', '.csv': 'text/csv',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
    '.webp': 'image/webp', '.svg': 'image/svg+xml'
  })[ext] || 'application/octet-stream';
}
function requireAuth(req, res) {
  const s = session(req);
  if (!s) { json(res, 401, { error: 'Not signed in' }); return null; }
  return s;
}
function requireEditor(req, res) {
  const s = requireAuth(req, res);
  if (!s) return null;
  if (s.role !== 'editor') { json(res, 403, { error: 'Read-only account' }); return null; }
  return s;
}
function body(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_UPLOAD) {
        reject(new Error('Request too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function multipart(buffer, boundary) {
  if (!boundary) throw new Error('Missing multipart boundary');
  const parts = buffer.toString('binary').split('--' + boundary);
  for (const p of parts) {
    const i = p.indexOf('\r\n\r\n');
    if (i < 0) continue;
    const head = p.slice(0, i);
    const m = head.match(/filename="([^"]+)"/i);
    if (m) {
      let data = p.slice(i + 4);
      data = data.replace(/\r\n--?$/, '');
      return { name: Buffer.from(m[1], 'binary').toString(), data: Buffer.from(data, 'binary') };
    }
  }
  throw new Error('No file supplied');
}
function cookieHeader(id, maxAge) {
  return `rustos_session=${id || ''}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
function publicSession(id) {
  return id;
}

const server = http.createServer(async (req, res) => {
  const common = corsHeaders(req);
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '', common);

    const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const headers = { ...common };

    if (req.method === 'GET' && u.pathname === '/api/health') {
      return json(res, 200, { ok: true, service: 'RustOS' }, headers);
    }

    if (req.method === 'GET' && u.pathname === '/api/me') {
      const s = session(req);
      if (!s) return json(res, 401, { error: 'Not signed in' }, headers);
      return json(res, 200, { user: s.user, role: s.role }, headers);
    }

    if (req.method === 'GET' && u.pathname === '/api/search') {
      const s = requireAuth(req, res); if (!s) return;
      const query = String(u.searchParams.get('q') || '').trim().slice(0,80);
      const type = String(u.searchParams.get('type') || 'all');
      if (query.length < 2) return json(res, 400, {error:'Search query must contain at least two characters.'}, headers);
      if (!['all','text','image'].includes(type)) return json(res, 400, {error:'Invalid search type.'}, headers);
      const q = query.toLowerCase();
      await readDatabaseManifest();
      const entries = await buildSearchIndex();
      let results = entries.filter(item => {
        const ext = path.extname(item.filename).toLowerCase();
        if (type === 'text' && !SEARCHABLE_EXTENSIONS.has(ext)) return false;
        if (type === 'image' && !SEARCHABLE_IMAGE_EXTENSIONS.has(ext)) return false;
        return item.filename.toLowerCase().includes(q) || item.content.toLowerCase().includes(q);
      }).map(item => ({key:item.key, filename:item.filename, snippet:makeSearchSnippet(item.content, q)}));
      if (results.length > 100) results = results.slice(0,100);
      return json(res, 200, {results, total:results.length, indexedFiles:entries.length}, headers);
    }


    // Database Manager manifest. Existing hardcoded entries remain the legacy baseline;
    // this manifest stores only categories and entries created inside RustOS.
    if (u.pathname === '/api/manager/manifest' && req.method === 'GET') {
      const s = requireAuth(req, res); if (!s) return;
      const manifest = await readDatabaseManifest();
      return json(res, 200, {manifest}, headers);
    }
    if (u.pathname === '/api/manager/categories' && req.method === 'POST') {
      const s = requireEditor(req, res); if (!s) return;
      const b = JSON.parse((await body(req)).toString() || '{}');
      const id = String(b.id || '').trim().toLowerCase();
      const label = cleanLabel(b.label);
      if (!validSlug(id) || !label) return json(res, 400, {error:'Enter a valid folder ID and name.'}, headers);
      const manifest = await readDatabaseManifest();
      if (['characters','artifacts','verses','transformations'].includes(id) || manifest.categories.some(c => c.id === id)) return json(res, 409, {error:'That folder ID already exists or is reserved.'}, headers);
      manifest.categories.push({id,label,items:[]});
      await writeDatabaseManifest(manifest);
      await recordActivity(s.user, 'Created folder', label, `Category ID: ${id}`);
      return json(res, 201, {ok:true,category:{id,label,items:[]},manifest}, headers);
    }
    if (u.pathname === '/api/manager/items' && req.method === 'POST') {
      const s = requireEditor(req, res); if (!s) return;
      const b = JSON.parse((await body(req)).toString() || '{}');
      const key = String(b.key || '').trim().toLowerCase();
      const label = cleanLabel(b.label);
      const category = String(b.category || '').trim().toLowerCase();
      if (!validSlug(key) || !label || !validSlug(category)) return json(res, 400, {error:'Enter a valid entry ID, name and folder.'}, headers);
      const manifest = await readDatabaseManifest();
      if (ITEM_KEYS.includes(key) || manifest.categories.some(c => (c.items || []).some(i => i.key === key))) return json(res, 409, {error:'That entry ID already exists.'}, headers);
      const target = manifest.categories.find(c => c.id === category);
      if (!target) return json(res, 404, {error:'Folder not found.'}, headers);
      target.items = Array.isArray(target.items) ? target.items : [];
      target.items.push({key,label});
      await writeDatabaseManifest(manifest);
      ITEM_KEYS.push(key);
      const statsFileCreated = await ensureStatsTextFile(key, label);
      searchIndexCache.builtAt = 0;
      await recordActivity(s.user, 'Created database entry', label, `Folder: ${target.label} · ID: ${key}${statsFileCreated ? ' · Stats TXT created' : ' · Existing TXT kept'}`);
      return json(res, 201, {ok:true,item:{key,label,category},statsFileCreated,manifest}, headers);
    }
    if (u.pathname === '/api/admin/backfill-text-files' && req.method === 'POST') {
      const s = requireEditor(req, res); if (!s) return;
      const manifest = await readDatabaseManifest(); // Adds Database Manager entries to ITEM_KEYS.
      const dynamicLabels = new Map(manifest.categories.flatMap(category => (category.items || []).map(item => [item.key, item.label])));
      const created = [];
      let skipped = 0;
      for (const key of ITEM_KEYS) {
        const wasCreated = await ensureStatsTextFile(key, dynamicLabels.get(key) || key);
        if (wasCreated) created.push(`${key}/${key}.txt`);
        else skipped++;
      }
      searchIndexCache.builtAt = 0;
      await recordActivity(s.user, 'Checked stats TXT files', 'Database', `Created ${created.length}; already present ${skipped}; checked ${ITEM_KEYS.length}`);
      return json(res, 200, {ok:true,created,skipped,checked:ITEM_KEYS.length}, headers);
    }

    if (u.pathname === '/api/activity' && req.method === 'GET') {
      const s = requireAuth(req, res); if (!s) return;
      const entries = await readStoredJson(ACTIVITY_RELATIVE_PATH, []);
      return json(res, 200, {entries:Array.isArray(entries) ? entries.slice(0,300) : []}, headers);
    }

    // Update Log is independent from Database files. All signed-in accounts may read;
    // only the editor/Host role may create, edit, or delete entries.
    if (u.pathname === '/api/updates' && req.method === 'GET') {
      const s = requireAuth(req, res); if (!s) return;
      const updates = await readUpdates();
      updates.sort((a,b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      return json(res, 200, {updates}, headers);
    }
    if (u.pathname === '/api/updates' && req.method === 'POST') {
      const s = requireEditor(req, res); if (!s) return;
      let data;
      try { data = validateUpdate(JSON.parse((await body(req)).toString() || '{}')); }
      catch (e) { return json(res, 400, {error:e.message || 'Invalid update'}, headers); }
      const updates = await readUpdates();
      const entry = {id:crypto.randomUUID(), ...data, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()};
      updates.push(entry);
      await writeUpdates(updates);
      await recordActivity(s.user, 'Published Update Log entry', entry.title, entry.date);
      return json(res, 201, {ok:true, update:entry}, headers);
    }
    const updateMatch = u.pathname.match(/^\/api\/updates\/([^/]+)$/);
    if (updateMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
      const s = requireEditor(req, res); if (!s) return;
      const id = decodeURIComponent(updateMatch[1]);
      const updates = await readUpdates();
      const index = updates.findIndex(item => item.id === id);
      if (index < 0) return json(res, 404, {error:'Update not found'}, headers);
      if (req.method === 'DELETE') {
        const deletedTitle = updates[index].title;
        updates.splice(index,1);
        await writeUpdates(updates);
        await recordActivity(s.user, 'Deleted Update Log entry', deletedTitle || id, '');
        return json(res, 200, {ok:true}, headers);
      }
      let data;
      try { data = validateUpdate(JSON.parse((await body(req)).toString() || '{}')); }
      catch (e) { return json(res, 400, {error:e.message || 'Invalid update'}, headers); }
      updates[index] = {...updates[index], ...data, updatedAt:new Date().toISOString()};
      await writeUpdates(updates);
      await recordActivity(s.user, 'Edited Update Log entry', updates[index].title, updates[index].date);
      return json(res, 200, {ok:true, update:updates[index]}, headers);
    }

    if (req.method === 'POST' && u.pathname === '/api/login') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const user = USERS[b.username];
      if (!user || user.password !== b.password) return json(res, 401, { error: 'Invalid account or password' }, headers);
      const sid = crypto.randomBytes(32).toString('hex');
      SESSIONS.set(sid, { user: b.username, role: user.role, createdAt: Date.now() });
      headers['Set-Cookie'] = cookieHeader(sid, 28800);
      return json(res, 200, { ok: true, user: b.username, role: user.role, token: publicSession(sid) }, headers);
    }

    if (req.method === 'POST' && u.pathname === '/api/logout') {
      const auth = req.headers.authorization || '';
      const sid = auth.startsWith('Bearer ') ? auth.slice(7) : parseCookies(req).rustos_session;
      if (sid) SESSIONS.delete(sid);
      headers['Set-Cookie'] = cookieHeader('', 0);
      return json(res, 200, { ok: true }, headers);
    }

    if (u.pathname === '/api/files' && req.method === 'GET') {
      const s = requireAuth(req, res); if (!s) return;
      await readDatabaseManifest();
      const c = u.searchParams.get('character');
      if (!ITEM_KEYS.includes(c)) return json(res, 400, { error: 'Invalid character' }, headers);
      let files;
      if (USE_GITHUB_STORAGE) {
        const items = await githubList(c);
        files = items.map(x => ({ name: x.name, size: x.size || 0, mime: mime(x.name), modified: x.git_url ? 0 : 0 }));
      } else {
        const dir = path.join(FILES, c);
        files = fs.readdirSync(dir, { withFileTypes: true }).filter(x => x.isFile()).map(x => {
          const n = x.name, st = fs.statSync(path.join(dir, n));
          return { name: n, size: st.size, mime: mime(n), modified: st.mtimeMs };
        });
      }
      return json(res, 200, { files }, headers);
    }

    const match = u.pathname.match(/^\/api\/files\/([^/]+)(?:\/(.+))?$/);
    if (match) {
      await readDatabaseManifest();
      const c = decodeURIComponent(match[1]);
      const n = match[2] && decodeURIComponent(match[2]);
      if (req.method === 'GET') {
        const s = requireAuth(req, res); if (!s) return;
        if (!n) return json(res, 400, { error: 'Filename required' }, headers);
        if (USE_GITHUB_STORAGE) {
          try {
            const item = await githubGet(c, n);
            return send(res, 200, item.data, { ...headers, 'Content-Type': mime(n), 'Cache-Control': 'no-cache' });
          } catch (e) {
            if (/not found/i.test(e.message)) return json(res, 404, { error: 'File not found' }, headers);
            throw e;
          }
        }
        const fp = filePath(c, n);
        if (!fs.existsSync(fp)) return json(res, 404, { error: 'File not found' }, headers);
        return send(res, 200, fs.readFileSync(fp), { ...headers, 'Content-Type': mime(n), 'Cache-Control': 'no-cache' });
      }

      const s = requireEditor(req, res); if (!s) return;
      if (req.method === 'POST') {
        const ct = req.headers['content-type'] || '';
        if (!ct.startsWith('multipart/form-data')) return json(res, 415, { error: 'Use multipart/form-data' }, headers);
        const matchBoundary = ct.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
        const boundary = matchBoundary && (matchBoundary[1] || matchBoundary[2]);
        const p = multipart(await body(req), boundary);
        if (!/^[a-zA-Z0-9 _.-]+\.(txt|md|log|csv|png|jpg|jpeg|gif|webp|svg)$/i.test(p.name)) return json(res, 400, { error: 'Unsupported filename' }, headers);
        if (USE_GITHUB_STORAGE) {
          await githubPut(c, p.name, p.data, `RustOS: upload ${c}/${p.name}`);
        } else {
          fs.writeFileSync(filePath(c, p.name), p.data);
        }
        searchIndexCache.builtAt = 0;
        await recordActivity(s.user, 'Uploaded database file', p.name, `Entry: ${c}`);
        return json(res, 200, { ok: true, name: p.name }, headers);
      }
      if (req.method === 'PUT') {
        if (!n) return json(res, 400, { error: 'Filename required' }, headers);
        const b = JSON.parse((await body(req)).toString() || '{}');
        if (typeof b.content !== 'string') return json(res, 400, { error: 'content must be text' }, headers);
        if (USE_GITHUB_STORAGE) {
          try { await githubPut(c, n, Buffer.from(b.content, 'utf8'), `RustOS: edit ${c}/${n}`); }
          catch (e) { if (/not found/i.test(e.message)) return json(res, 404, { error: 'File not found' }, headers); throw e; }
        } else {
          const fp = filePath(c, n);
          if (!fs.existsSync(fp)) return json(res, 404, { error: 'File not found' }, headers);
          fs.writeFileSync(fp, b.content, 'utf8');
        }
        searchIndexCache.builtAt = 0;
        await recordActivity(s.user, 'Edited database file', n, `Entry: ${c}`);
        return json(res, 200, { ok: true }, headers);
      }
    }

    // Serve the frontend locally. GitHub Pages serves RustOS.html itself.
    if (req.method === 'GET' && u.pathname === '/') {
      return send(res, 200, fs.readFileSync(path.join(ROOT, 'RustOS.html')), { ...headers, 'Content-Type': 'text/html; charset=utf-8' });
    }
    if (req.method === 'GET') {
      const rel = path.normalize(u.pathname).replace(/^([.][.][\\/])+/, '');
      const fp = path.join(ROOT, rel);
      if (fp.startsWith(ROOT) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
        return send(res, 200, fs.readFileSync(fp), { ...headers, 'Content-Type': mime(fp) });
      }
    }
    return json(res, 404, { error: 'Not found' }, headers);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: e.message || 'Server error' }, common);
  }
});

if (USE_GITHUB_STORAGE) {
  githubEnsureBranch().then(() => {
    server.listen(PORT, HOST, () => console.log(`RustOS backend running on ${HOST}:${PORT} with GitHub storage`));
  }).catch(err => {
    console.error('GitHub storage setup failed:', err.message);
    process.exit(1);
  });
} else {
  server.listen(PORT, HOST, () => console.log(`RustOS backend running on ${HOST}:${PORT}`));
}
