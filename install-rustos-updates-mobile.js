#!/usr/bin/env node
"use strict";

/*
 * RustOS Update Log + Mobile Layout installer
 * Run from the root of your local Rust-OS repository:
 *   node install-rustos-updates-mobile.js
 *
 * It updates index.html, RustOS.html and server.js, creating timestamped
 * backups before writing anything. It does not upload or deploy anything.
 */

const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const TARGETS = ["index.html", "RustOS.html", "server.js"];

function read(name) {
  const file = path.join(ROOT, name);
  if (!fs.existsSync(file)) throw new Error("Missing " + name + ". Run this from the Rust-OS repository root.");
  return fs.readFileSync(file, "utf8");
}

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0) throw new Error("Could not find insertion point: " + label);
  if (source.indexOf(before, first + before.length) >= 0) {
    throw new Error("Insertion point is not unique: " + label);
  }
  return source.slice(0, first) + after + source.slice(first + before.length);
}

function addFrontend(source) {
  let html = source;

  html = replaceOnce(
    html,
    '<meta charset="UTF-8">\n',
    '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#020817">\n',
    "viewport metadata"
  );

  const iconAnchor = '      <div class="icon-label">Database</div>\n    </div>\n  </div>\n\n  <!-- Database Window -->';
  const iconAdded = `      <div class="icon-label">Database</div>
    </div>

    <div class="icon" id="icon-updates" tabindex="0" role="button" aria-label="Open Update Log">
      <svg class="icon-glyph" viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="5" width="32" height="38" rx="4" fill="#263b58" stroke="#78bfff" stroke-width="2"/><path d="M15 16h18M15 23h18M15 30h12" stroke="#d8efff" stroke-width="2.5" stroke-linecap="round"/><circle cx="34" cy="34" r="8" fill="#087bff" stroke="#bceaff" stroke-width="1.5"/><path d="M34 29v10M29 34h10" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>
      <div class="icon-label">Update Log</div>
    </div>
  </div>

  <!-- Database Window -->`;
  html = replaceOnce(html, iconAnchor, iconAdded, "desktop Update Log icon");

  const windowAnchor = '    <div class="status-bar" id="db-statusbar">Ready</div>\n  </div>\n\n</div>\n\n<div id="taskbar">';
  const updateWindow = `    <div class="status-bar" id="db-statusbar">Ready</div>
  </div>

  <!-- Update Log: independent from the Database and backed by /api/updates. -->
  <div class="window hidden" id="window-updates" style="left: 190px; top: 90px; width: 760px; height: 480px;">
    <div class="titlebar">
      <svg class="title-icon" viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="5" width="32" height="38" rx="4" fill="#263b58" stroke="#78bfff" stroke-width="2"/><path d="M15 16h18M15 23h18M15 30h12" stroke="#d8efff" stroke-width="2.5" stroke-linecap="round"/></svg>
      <div class="title-text">Update Log</div>
      <div class="win-btn" data-action="minimize" data-target="updates" role="button" aria-label="Minimize">&#x2013;</div>
      <div class="win-btn" data-action="maximize" data-target="updates" role="button" aria-label="Maximize">&#x25a1;</div>
      <div class="win-btn close" data-action="close" data-target="updates" role="button" aria-label="Close">&#x2715;</div>
    </div>
    <div class="window-body updates-body">
      <div class="updates-toolbar">
        <div><strong>RustOS Updates</strong><span id="updates-status">Loading updates…</span></div>
        <button type="button" id="update-new-btn" hidden>+ New update</button>
      </div>
      <div class="updates-content">
        <div class="updates-list" id="updates-list" aria-label="Update entries">
          <div class="updates-empty">Loading updates…</div>
        </div>
        <section class="updates-detail" id="updates-detail" aria-live="polite">
          <div class="updates-empty">Select an update to read its details.</div>
        </section>
        <form class="update-editor hidden" id="update-editor">
          <h2 id="update-editor-heading">New update</h2>
          <label for="update-version">Version number</label>
          <input id="update-version" name="version" maxlength="40" placeholder="e.g. 1.2.0" required>
          <label for="update-title">Title</label>
          <input id="update-title" name="title" maxlength="120" placeholder="Update title" required>
          <label for="update-date">Date</label>
          <input id="update-date" name="date" type="date" required>
          <label for="update-description">Description</label>
          <textarea id="update-description" name="description" maxlength="10000" rows="9" placeholder="Describe what changed…" required></textarea>
          <div class="update-editor-actions">
            <button type="submit" id="update-save-btn">Save update</button>
            <button type="button" id="update-cancel-btn" class="secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  </div>

</div>

<div id="taskbar">`;
  html = replaceOnce(html, windowAnchor, updateWindow, "Update Log app window");

  const css = String.raw`
  /* ---------- Update Log ---------- */
  .updates-body { flex-direction: column; min-width: 0; }
  .updates-toolbar { min-height: 52px; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:8px 14px; background:var(--dark-panel); border-bottom:1px solid var(--dark-border); flex-shrink:0; }
  .updates-toolbar strong { display:block; color:#fff; font-size:14px; }
  .updates-toolbar span { display:block; margin-top:3px; color:var(--dark-text-dim); font-size:11px; }
  .updates-toolbar button, .update-editor-actions button, .update-action { min-height:34px; padding:7px 12px; border:1px solid #286bb6; border-radius:4px; background:#0757a8; color:#fff; font-size:12px; cursor:pointer; }
  .updates-toolbar button[hidden] { display:none; }
  .updates-content { flex:1; min-height:0; display:grid; grid-template-columns:minmax(210px, 34%) minmax(0, 1fr); overflow:hidden; }
  .updates-content.editing { display:block; }
  .updates-list { min-width:0; overflow-y:auto; border-right:1px solid var(--dark-border); background:#202124; }
  .updates-list.hidden, .updates-detail.hidden { display:none; }
  .update-list-item { display:block; width:100%; padding:13px 14px; border:0; border-bottom:1px solid var(--dark-border); background:transparent; color:var(--dark-text); text-align:left; cursor:pointer; }
  .update-list-item:hover, .update-list-item.selected { background:#173653; }
  .update-list-item strong { display:block; color:#fff; font-size:13px; overflow-wrap:anywhere; }
  .update-list-item small { display:block; margin-top:5px; color:#9fb6ce; font-size:11px; }
  .updates-detail { min-width:0; overflow-y:auto; padding:22px; color:var(--dark-text); }
  .updates-detail h2 { margin:0 0 8px; color:#fff; font-size:21px; overflow-wrap:anywhere; }
  .update-meta { margin-bottom:18px; color:#8ebce8; font-size:12px; }
  .update-description { white-space:pre-wrap; overflow-wrap:anywhere; font-size:14px; line-height:1.65; }
  .update-actions { display:flex; gap:8px; margin-top:22px; flex-wrap:wrap; }
  .update-action.danger { background:#762c37; border-color:#a34b59; }
  .updates-empty { padding:24px 16px; color:var(--dark-text-dim); font-size:13px; text-align:center; }
  .update-editor { min-width:0; overflow-y:auto; padding:16px 20px; color:var(--dark-text); height:100%; }
  .update-editor.hidden { display:none; }
  .update-editor h2 { margin:0 0 14px; color:#fff; font-size:18px; }
  .update-editor label { display:block; margin:11px 0 5px; color:#c8d7e8; font-size:12px; }
  .update-editor input, .update-editor textarea { width:100%; padding:9px 10px; border:1px solid var(--dark-border); border-radius:3px; outline:none; background:#171819; color:#fff; font:inherit; font-size:13px; }
  .update-editor textarea { resize:vertical; line-height:1.5; }
  .update-editor input:focus, .update-editor textarea:focus { border-color:var(--accent); }
  .update-editor-actions { display:flex; gap:8px; margin-top:14px; }
  .update-action.secondary, .update-editor-actions button.secondary { background:#30343a; border-color:#555d68; }

  /* ---------- Responsive RustOS ---------- */
  @media (max-width: 700px), (pointer: coarse) and (max-width: 900px) {
    :root { --taskbar-h: 52px; }
    html, body { height:100%; height:100dvh; min-height:100%; overflow:hidden; }
    #desktop { height:calc(100% - var(--taskbar-h)); height:calc(100dvh - var(--taskbar-h)); overflow:hidden; }
    .icons { position:absolute; top:8px; left:8px; right:8px; display:flex; flex-direction:row; flex-wrap:wrap; gap:4px; }
    .icon { width:auto; min-width:68px; max-width:88px; padding:7px 5px; cursor:pointer; }
    .icon-glyph { width:32px; height:32px; margin-bottom:3px; }
    .icon-label { max-width:82px; font-size:11px; }
    .window { min-width:0 !important; min-height:0 !important; max-width:100%; max-height:100%; border-left:0; border-right:0; }
    #window-database, #window-updates { left:0 !important; top:0 !important; width:100% !important; height:100% !important; }
    .titlebar { height:42px; min-height:42px; padding-left:10px; }
    .win-btn { width:36px; height:34px; margin-left:5px; font-size:15px; }
    .window-body { min-height:0; }
    #window-database .window-body { flex-direction:column; }
    .folder-sidebar { width:100%; max-height:34%; min-height:92px; padding:5px 0; border-right:0; border-bottom:1px solid var(--dark-border); }
    #folder-root, #folder-category-view { max-height:100%; overflow-y:auto; }
    .folder-sidebar .group-label { padding:4px 10px; }
    .category-folder-item, .folder-item, .folder-back-row { min-height:40px; padding:9px 12px; }
    .char-area { min-height:0; }
    .char-content { flex-direction:column; min-height:0; overflow:auto; }
    .char-image-box { width:100%; min-height:0; max-height:132px; flex-direction:row; justify-content:flex-start; border-right:0; border-bottom:1px solid var(--dark-border); padding:7px 10px; overflow:hidden; }
    .char-image-frame { width:88px; height:88px; flex:0 0 88px; }
    .char-image-filename { text-align:left; }
    .char-text-box { min-height:190px; flex:1; }
    .text-toolbar { gap:5px; padding:6px; }
    .text-toolbar button, .upload-row button { min-height:36px; padding:7px 9px; }
    .text-filename { display:none; }
    textarea.char-textarea, .char-rendered { min-height:140px; padding:11px; font-size:13px; }
    .upload-row { flex-wrap:wrap; padding:6px; }
    .upload-row input { max-width:100%; }
    .status-bar { min-height:24px; }
    #taskbar { min-height:var(--taskbar-h); height:var(--taskbar-h); }
    #start-btn { min-width:54px; justify-content:center; padding:0 12px; }
    #taskbar-items { min-width:0; overflow-x:auto; }
    .taskbar-item { flex:0 0 auto; padding:0 10px; font-size:11px; }
    .taskbar-item img, .taskbar-item svg { width:14px; height:14px; }
    #account-area { display:none; }
    #clock { padding:0 8px; font-size:10px; }
    #clock > div > div:last-child { display:none; }
    #start-menu { left:6px; right:6px; bottom:calc(var(--taskbar-h) + 6px); width:auto; max-height:calc(100dvh - var(--taskbar-h) - 16px); overflow-y:auto; grid-template-columns:1fr; gap:4px; padding:10px; }
    .start-right { border-left:0; border-top:1px solid rgba(0,174,255,.28); padding:8px 0 0; }
    .start-menu-action { min-height:42px; }
    #login-card { width:calc(100% - 32px); max-width:360px; padding:22px; }
    #login-screen::before { font-size:58vmin; }
    .updates-content { grid-template-columns:minmax(0, 1fr); grid-template-rows:minmax(110px, 34%) minmax(0, 1fr); }
    .updates-list { border-right:0; border-bottom:1px solid var(--dark-border); }
    .updates-detail { padding:14px; }
    .updates-detail h2 { font-size:18px; }
    .updates-toolbar { min-height:48px; padding:7px 10px; }
    .updates-toolbar button { min-height:38px; }
    .update-action, .update-editor-actions button { min-height:40px; }
    .update-editor { padding:12px; }
    .update-editor input, .update-editor textarea { font-size:16px; }
  }
  @media (max-width: 380px) {
    .icon { min-width:60px; }
    .icon-glyph { width:28px; height:28px; }
    .updates-toolbar strong { font-size:13px; }
    .updates-toolbar span { font-size:10px; }
    #clock { display:none; }
  }
`;
  html = replaceOnce(html, "</style>", css + "\n</style>", "responsive and Update Log CSS");

  html = replaceOnce(
    html,
    `  }
};

let zCounter = 10, maximizedState = {}, currentUser = null, canEdit = false;`,
    `  },
  updates: {
    el: document.getElementById('window-updates'),
    title: 'Update Log',
    iconSVG: '<svg viewBox="0 0 48 48"><rect x="8" y="5" width="32" height="38" rx="4" fill="#263b58" stroke="#78bfff" stroke-width="2"/><path d="M15 16h18M15 23h18M15 30h12" stroke="#d8efff" stroke-width="2.5" stroke-linecap="round"/></svg>'
  }
};

let zCounter = 10, maximizedState = {}, currentUser = null, canEdit = false;`,
    "window registry"
  );

  html = replaceOnce(
    html,
    "function openWindow(id) { windows[id].el.classList.remove('hidden'); bringToFront(id); renderTaskbar(); }",
    "function openWindow(id) { windows[id].el.classList.remove('hidden'); bringToFront(id); renderTaskbar(); if (id === 'updates') loadUpdates(); }",
    "openWindow function"
  );

  html = replaceOnce(
    html,
    "document.getElementById('icon-database').ondblclick = () => openWindow('database');",
    `document.getElementById('icon-database').ondblclick = () => openWindow('database');
document.getElementById('icon-updates').ondblclick = () => openWindow('updates');
document.getElementById('icon-updates').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWindow('updates'); } };
if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 700) {
  document.getElementById('icon-database').addEventListener('click', () => openWindow('database'));
  document.getElementById('icon-updates').addEventListener('click', () => openWindow('updates'));
  document.getElementById('icon-google').addEventListener('click', () => window.open('https://www.google.com', '_blank'));
}`,
    "icon handlers"
  );

  const apiAnchor = `async function api(url, opt = {}) {
  const target = (API_BASE + url);
  let r;
  try {
    const headers = new Headers(opt.headers || {});
    const token = localStorage.getItem('rustos_token');
    if (token) headers.set('Authorization', 'Bearer ' + token);
    r = await fetch(target, { ...opt, headers });
  } catch (e) {
    throw new Error('Cannot reach the RustOS backend. Check the server/online backend address.');
  }
  const type = r.headers.get('content-type') || '';
  let d = type.includes('application/json') ? await r.json() : await r.text();
  if (!r.ok) { const msg = (d && d.error) || 'Request failed'; throw new Error(msg); }
  return d;
}
function fileUrl(key, name)`;
  const client = `async function api(url, opt = {}) {
  const target = (API_BASE + url);
  let r;
  try {
    const headers = new Headers(opt.headers || {});
    const token = localStorage.getItem('rustos_token');
    if (token) headers.set('Authorization', 'Bearer ' + token);
    r = await fetch(target, { ...opt, headers });
  } catch (e) {
    throw new Error('Cannot reach the RustOS backend. Check the server/online backend address.');
  }
  const type = r.headers.get('content-type') || '';
  let d = type.includes('application/json') ? await r.json() : await r.text();
  if (!r.ok) { const msg = (d && d.error) || 'Request failed'; throw new Error(msg); }
  return d;
}

let updatesCache = [], selectedUpdateId = null, editingUpdateId = null;
const updatesListEl = document.getElementById('updates-list');
const updatesDetailEl = document.getElementById('updates-detail');
const updatesEditorEl = document.getElementById('update-editor');
const updatesStatusEl = document.getElementById('updates-status');
const updatesContentEl = document.querySelector('.updates-content');

function localDateValue() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function updateDateLabel(value) {
  const d = new Date(String(value) + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? String(value || '') : d.toLocaleDateString(undefined, { year:'numeric', month:'long', day:'numeric' });
}
function renderUpdatesList() {
  updatesListEl.replaceChildren();
  if (!updatesCache.length) {
    const empty = document.createElement('div');
    empty.className = 'updates-empty';
    empty.textContent = 'No updates have been published yet.';
    updatesListEl.appendChild(empty);
    return;
  }
  updatesCache.forEach(item => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'update-list-item' + (item.id === selectedUpdateId ? ' selected' : '');
    const title = document.createElement('strong');
    title.textContent = item.title || 'Untitled update';
    const meta = document.createElement('small');
    meta.textContent = 'Version ' + (item.version || '—') + ' · ' + updateDateLabel(item.date);
    button.append(title, meta);
    button.addEventListener('click', () => selectUpdate(item.id));
    updatesListEl.appendChild(button);
  });
}
function renderUpdateDetail(item) {
  updatesDetailEl.replaceChildren();
  if (!item) {
    const empty = document.createElement('div');
    empty.className = 'updates-empty';
    empty.textContent = 'Select an update to read its details.';
    updatesDetailEl.appendChild(empty);
    return;
  }
  const heading = document.createElement('h2');
  heading.textContent = item.title;
  const meta = document.createElement('div');
  meta.className = 'update-meta';
  meta.textContent = 'Version ' + item.version + ' · ' + updateDateLabel(item.date);
  const description = document.createElement('div');
  description.className = 'update-description';
  description.textContent = item.description;
  updatesDetailEl.append(heading, meta, description);
  if (canEdit) {
    const actions = document.createElement('div');
    actions.className = 'update-actions';
    const edit = document.createElement('button');
    edit.type = 'button'; edit.className = 'update-action'; edit.textContent = 'Edit';
    edit.addEventListener('click', () => showUpdateEditor(item));
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'update-action danger'; remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteUpdate(item));
    actions.append(edit, remove);
    updatesDetailEl.appendChild(actions);
  }
}
function selectUpdate(id) {
  selectedUpdateId = id;
  const item = updatesCache.find(x => x.id === id);
  renderUpdatesList();
  renderUpdateDetail(item || null);
}
function showUpdateEditor(item) {
  editingUpdateId = item ? item.id : null;
  document.getElementById('update-editor-heading').textContent = item ? 'Edit update' : 'New update';
  document.getElementById('update-version').value = item ? item.version : '';
  document.getElementById('update-title').value = item ? item.title : '';
  document.getElementById('update-date').value = item ? item.date : localDateValue();
  document.getElementById('update-description').value = item ? item.description : '';
  updatesListEl.classList.add('hidden');
  updatesDetailEl.classList.add('hidden');
  updatesContentEl.classList.add('editing');
  updatesEditorEl.classList.remove('hidden');
  document.getElementById('update-version').focus();
}
function hideUpdateEditor() {
  updatesEditorEl.classList.add('hidden');
  updatesListEl.classList.remove('hidden');
  updatesDetailEl.classList.remove('hidden');
  updatesContentEl.classList.remove('editing');
  editingUpdateId = null;
}
async function loadUpdates() {
  updatesStatusEl.textContent = 'Loading updates…';
  try {
    const result = await api('/api/updates');
    updatesCache = Array.isArray(result.updates) ? result.updates : [];
    updatesCache.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
    updatesStatusEl.textContent = updatesCache.length + (updatesCache.length === 1 ? ' update' : ' updates');
    renderUpdatesList();
    const stillSelected = updatesCache.find(x => x.id === selectedUpdateId);
    if (stillSelected) selectUpdate(stillSelected.id);
    else {
      selectedUpdateId = updatesCache.length ? updatesCache[0].id : null;
      renderUpdatesList();
      renderUpdateDetail(selectedUpdateId ? updatesCache[0] : null);
    }
  } catch (error) {
    updatesStatusEl.textContent = 'Could not load updates';
    updatesListEl.replaceChildren();
    const message = document.createElement('div');
    message.className = 'updates-empty';
    message.textContent = error.message;
    updatesListEl.appendChild(message);
  }
}
async function deleteUpdate(item) {
  if (!canEdit || !confirm('Delete "' + item.title + '" (version ' + item.version + ')?')) return;
  try {
    await api('/api/updates/' + encodeURIComponent(item.id), { method:'DELETE' });
    updatesCache = updatesCache.filter(x => x.id !== item.id);
    selectedUpdateId = updatesCache.length ? updatesCache[0].id : null;
    renderUpdatesList();
    renderUpdateDetail(selectedUpdateId ? updatesCache[0] : null);
    updatesStatusEl.textContent = updatesCache.length + (updatesCache.length === 1 ? ' update' : ' updates');
  } catch (error) {
    updatesStatusEl.textContent = 'Delete failed: ' + error.message;
  }
}
document.getElementById('update-new-btn').addEventListener('click', () => { if (canEdit) showUpdateEditor(null); });
document.getElementById('update-cancel-btn').addEventListener('click', hideUpdateEditor);
updatesEditorEl.addEventListener('submit', async event => {
  event.preventDefault();
  if (!canEdit) return;
  const payload = {
    version: document.getElementById('update-version').value.trim(),
    title: document.getElementById('update-title').value.trim(),
    date: document.getElementById('update-date').value,
    description: document.getElementById('update-description').value.trim()
  };
  const saveButton = document.getElementById('update-save-btn');
  saveButton.disabled = true;
  try {
    const requestPath = editingUpdateId ? '/api/updates/' + encodeURIComponent(editingUpdateId) : '/api/updates';
    await api(requestPath, { method: editingUpdateId ? 'PUT' : 'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(payload) });
    hideUpdateEditor();
    await loadUpdates();
    updatesStatusEl.textContent = 'Update saved';
  } catch (error) {
    updatesStatusEl.textContent = 'Save failed: ' + error.message;
  } finally {
    saveButton.disabled = false;
  }
});

function fileUrl(key, name)`;
  html = replaceOnce(html, apiAnchor, client, "Update Log frontend logic");

  html = replaceOnce(
    html,
    "document.getElementById('upload-row').classList.toggle('visible', canEdit);",
    "document.getElementById('upload-row').classList.toggle('visible', canEdit);\n    document.getElementById('update-new-btn').hidden = !canEdit;",
    "Host-only Update Log controls"
  );

  return html;
}

function addBackend(source) {
  let server = source;
  server = replaceOnce(
    server,
    "const FILES = path.join(DATA, 'files');",
    "const FILES = path.join(DATA, 'files');\nconst UPDATES_FILE = path.join(DATA, 'updates.json');",
    "separate updates storage paths"
  );

  const prefixMarker = "const GITHUB_PATH_PREFIX = (process.env.GITHUB_PATH_PREFIX || 'RustOS/rustos-data').replace";
  const prefixStart = server.indexOf(prefixMarker);
  if (prefixStart < 0 || server.indexOf(prefixMarker, prefixStart + prefixMarker.length) >= 0) {
    throw new Error("Could not find the unique GitHub storage prefix declaration.");
  }
  const prefixLineEnd = server.indexOf("\n", prefixStart);
  if (prefixLineEnd < 0) throw new Error("GitHub storage prefix declaration is incomplete.");
  server = server.slice(0, prefixLineEnd + 1) +
    "const UPDATES_REPO_PATH = [GITHUB_PATH_PREFIX, 'updates', 'updates.json'].filter(Boolean).join('/');\n" +
    server.slice(prefixLineEnd + 1);

  const githubHelpers = String.raw`
async function githubReadJsonFile(repoPath) {
  const p = encodeURIComponent(repoPath);
  const base = '/repos/' + encodeURIComponent(GITHUB_OWNER) + '/' + encodeURIComponent(GITHUB_REPO);
  const meta = await githubRequest('GET', base + '/contents/' + p + '?ref=' + encodeURIComponent(GITHUB_BRANCH));
  if (!meta || meta.type !== 'file' || !meta.sha) throw new Error('Update log file not found');
  const blob = await githubRequest('GET', base + '/git/blobs/' + encodeURIComponent(meta.sha));
  if (typeof blob.content !== 'string') throw new Error('Update log content unavailable');
  return Buffer.from(blob.content.replace(/\n/g, ''), 'base64').toString('utf8');
}
async function githubWriteJsonFile(repoPath, content, message) {
  const p = encodeURIComponent(repoPath);
  const base = '/repos/' + encodeURIComponent(GITHUB_OWNER) + '/' + encodeURIComponent(GITHUB_REPO);
  let sha = null;
  try {
    const meta = await githubRequest('GET', base + '/contents/' + p + '?ref=' + encodeURIComponent(GITHUB_BRANCH));
    if (meta && meta.type === 'file') sha = meta.sha;
  } catch (error) {
    if (!/not found/i.test(error.message)) throw error;
  }
  const payload = {
    message,
    content: Buffer.from(content, 'utf8').toString('base64'),
    branch: GITHUB_BRANCH,
    committer: { name:'RustOS', email:'rustos@users.noreply.github.com' }
  };
  if (sha) payload.sha = sha;
  return githubRequest('PUT', base + '/contents/' + p, payload);
}
`;
  server = replaceOnce(server, "function corsHeaders(req) {", githubHelpers + "\nfunction corsHeaders(req) {", "GitHub JSON helpers");

  server = replaceOnce(
    server,
    "'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS'",
    "'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'",
    "CORS DELETE support"
  );

  const persistence = String.raw`
function validateUpdate(input) {
  const version = typeof input.version === 'string' ? input.version.trim() : '';
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const date = typeof input.date === 'string' ? input.date.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!version || version.length > 40) throw new Error('Version is required (maximum 40 characters)');
  if (!title || title.length > 120) throw new Error('Title is required (maximum 120 characters)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('A valid date is required');
  const parsedDate = new Date(date + 'T00:00:00.000Z');
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw new Error('A valid date is required');
  if (!description || description.length > 10000) throw new Error('Description is required (maximum 10,000 characters)');
  return { version, title, date, description };
}
async function readUpdates() {
  let updates = [];
  if (USE_GITHUB_STORAGE) {
    try { updates = JSON.parse(await githubReadJsonFile(UPDATES_REPO_PATH)); }
    catch (error) { if (!/not found/i.test(error.message)) throw error; }
  } else if (fs.existsSync(UPDATES_FILE)) {
    updates = JSON.parse(fs.readFileSync(UPDATES_FILE, 'utf8'));
  }
  if (!Array.isArray(updates)) throw new Error('Update log data is invalid');
  return updates;
}
async function writeUpdates(updates, message) {
  const content = JSON.stringify(updates, null, 2) + '\n';
  if (USE_GITHUB_STORAGE) {
    await githubWriteJsonFile(UPDATES_REPO_PATH, content, message);
  } else {
    fs.writeFileSync(UPDATES_FILE, content, 'utf8');
  }
}

`;
  server = replaceOnce(server, "const server = http.createServer(async (req, res) => {", persistence + "const server = http.createServer(async (req, res) => {", "Update Log validation and persistence");

  const routes = String.raw`    if (u.pathname === '/api/updates') {
      const signedIn = requireAuth(req, res); if (!signedIn) return;
      if (req.method === 'GET') {
        const updates = await readUpdates();
        return json(res, 200, { updates }, headers);
      }
      if (req.method === 'POST') {
        const editor = requireEditor(req, res); if (!editor) return;
        let entry;
        try { entry = validateUpdate(JSON.parse((await body(req)).toString() || '{}')); }
        catch (error) { return json(res, 400, { error:error.message || 'Invalid update' }, headers); }
        const updates = await readUpdates();
        const now = new Date().toISOString();
        const created = { id: crypto.randomUUID(), ...entry, createdAt: now, updatedAt: now };
        updates.push(created);
        await writeUpdates(updates, 'RustOS: add update ' + created.version);
        return json(res, 201, { ok:true, update:created }, headers);
      }
      return json(res, 405, { error:'Method not allowed' }, headers);
    }

    const updateMatch = u.pathname.match(/^\/api\/updates\/([^/]+)$/);
    if (updateMatch) {
      if (req.method !== 'PUT' && req.method !== 'DELETE') return json(res, 405, { error:'Method not allowed' }, headers);
      const editor = requireEditor(req, res); if (!editor) return;
      const id = decodeURIComponent(updateMatch[1]);
      const updates = await readUpdates();
      const index = updates.findIndex(item => item.id === id);
      if (index < 0) return json(res, 404, { error:'Update not found' }, headers);
      if (req.method === 'PUT') {
        let entry;
        try { entry = validateUpdate(JSON.parse((await body(req)).toString() || '{}')); }
        catch (error) { return json(res, 400, { error:error.message || 'Invalid update' }, headers); }
        updates[index] = { ...updates[index], ...entry, updatedAt:new Date().toISOString() };
        await writeUpdates(updates, 'RustOS: edit update ' + updates[index].version);
        return json(res, 200, { ok:true, update:updates[index] }, headers);
      }
      const removed = updates.splice(index, 1)[0];
      await writeUpdates(updates, 'RustOS: delete update ' + removed.version);
      return json(res, 200, { ok:true }, headers);
    }

`;
  server = replaceOnce(server, "    if (u.pathname === '/api/files' && req.method === 'GET') {", routes + "    if (u.pathname === '/api/files' && req.method === 'GET') {", "Update Log API routes");

  return server;
}

function validate(html, server) {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  if (scripts.length !== 1) throw new Error("Expected one inline frontend script, found " + scripts.length);
  for (const script of scripts) new Function(script);
  new Function(server);
  const requiredHtml = ["name=\"viewport\"", "id=\"icon-updates\"", "id=\"window-updates\"", "id=\"update-editor\""];
  for (const marker of requiredHtml) if (!html.includes(marker)) throw new Error("Frontend validation failed: " + marker);
  const requiredServer = ["UPDATES_REPO_PATH", "GET, POST, PUT, DELETE, OPTIONS", "function readUpdates()", "function writeUpdates()"];
  for (const marker of requiredServer) if (!server.includes(marker)) throw new Error("Backend validation failed: " + marker);
}

function main() {
  const originalIndex = read("index.html");
  const originalRustOS = read("RustOS.html");
  const originalServer = read("server.js");

  if (originalIndex !== originalRustOS) {
    throw new Error("index.html and RustOS.html are not identical. Installer stopped to avoid overwriting a different frontend.");
  }
  if (originalIndex.includes('id="window-updates"') || originalServer.includes("UPDATES_REPO_PATH")) {
    throw new Error("Update Log code appears to be already installed. No files were changed.");
  }

  const nextHtml = addFrontend(originalIndex);
  const nextServer = addBackend(originalServer);
  validate(nextHtml, nextServer);

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (const name of TARGETS) {
    fs.copyFileSync(path.join(ROOT, name), path.join(ROOT, name + ".backup-" + stamp));
  }

  const tempFiles = [
    ["index.html", nextHtml],
    ["RustOS.html", nextHtml],
    ["server.js", nextServer]
  ];
  try {
    for (const [name, content] of tempFiles) {
      fs.writeFileSync(path.join(ROOT, name + ".tmp"), content, "utf8");
    }
    for (const [name] of tempFiles) {
      fs.renameSync(path.join(ROOT, name + ".tmp"), path.join(ROOT, name));
    }
  } catch (error) {
    for (const [name] of tempFiles) {
      const temp = path.join(ROOT, name + ".tmp");
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
    throw error;
  }

  console.log("RustOS Update Log + mobile layout installed.");
  console.log("Updated: index.html, RustOS.html, server.js");
  console.log("Backups created with suffix: .backup-" + stamp);
  console.log("Next: upload those three updated files to the GitHub main branch.");
  console.log("Render should redeploy server.js automatically; GitHub Pages will serve index.html.");
}

try {
  main();
} catch (error) {
  console.error("Installer stopped: " + error.message);
  process.exitCode = 1;
}
