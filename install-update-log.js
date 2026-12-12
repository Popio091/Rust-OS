// RustOS Update Log installer
// Run from the root of your Rust-OS repository with: node install-update-log.js
// Creates backups before changing index.html and server.js.
const fs = require('fs');
const path = require('path');

const htmlPath = path.join(process.cwd(), 'index.html');
const serverPath = path.join(process.cwd(), 'server.js');
if (!fs.existsSync(htmlPath) || !fs.existsSync(serverPath)) {
  throw new Error('Run this script from the Rust-OS repository root (index.html and server.js must be here).');
}
let html = fs.readFileSync(htmlPath, 'utf8');
let server = fs.readFileSync(serverPath, 'utf8');

if (html.includes('window-updates') || server.includes('/api/updates')) {
  throw new Error('Update Log code appears to already be installed. No files were changed.');
}
function replaceOnce(source, anchor, replacement, label) {
  const first = source.indexOf(anchor);
  if (first < 0 || source.indexOf(anchor, first + anchor.length) >= 0) {
    throw new Error('Could not safely locate a unique insertion point: ' + label);
  }
  return source.slice(0, first) + replacement + source.slice(first + anchor.length);
}

// Desktop icon
html = replaceOnce(html, '  </div>\n\n  <!-- Database Window -->', `
    <div class="icon" id="icon-updates" tabindex="0">
      <svg class="icon-glyph" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="7" y="5" width="34" height="38" rx="4" fill="#e8e8e8"/>
        <path d="M14 15h20M14 22h20M14 29h14M14 36h11" stroke="#3478c8" stroke-width="3" stroke-linecap="round"/>
      </svg>
      <div class="icon-label">Update Log</div>
    </div>
  </div>

  <!-- Database Window -->`, 'desktop icon area');

// Standalone desktop window
html = replaceOnce(html, '  <!-- Database Window -->', `
  <!-- Update Log Window: separate content and storage from the Database -->
  <div class="window hidden" id="window-updates" style="left: 210px; top: 95px; width: 680px; height: 500px;">
    <div class="titlebar">
      <svg class="title-icon" viewBox="0 0 48 48"><rect x="7" y="5" width="34" height="38" rx="4" fill="#e8e8e8"/><path d="M14 15h20M14 22h20M14 29h14M14 36h11" stroke="#3478c8" stroke-width="3" stroke-linecap="round"/></svg>
      <div class="title-text">Update Log</div>
      <div class="win-btn" data-action="minimize" data-target="updates">&#x2013;</div>
      <div class="win-btn" data-action="maximize" data-target="updates">&#x25a1;</div>
      <div class="win-btn close" data-action="close" data-target="updates">&#x2715;</div>
    </div>
    <div class="updates-body">
      <div class="updates-toolbar">
        <div><strong>RustOS Updates</strong><span id="updates-count">Loading updates...</span></div>
        <button id="update-add-btn" type="button" class="update-primary" hidden>+ Add update</button>
      </div>
      <div id="updates-editor" class="updates-editor" hidden>
        <h3 id="updates-editor-heading">New update</h3>
        <form id="updates-form">
          <div class="updates-fields">
            <label>Title<input id="update-title" maxlength="120" required></label>
            <label>Version<input id="update-version" maxlength="40" placeholder="e.g. 1.2.0" required></label>
            <label>Date<input id="update-date" type="date" required></label>
          </div>
          <label class="updates-description-label">Description<textarea id="update-description" maxlength="12000" rows="5" placeholder="Describe what's new..." required></textarea></label>
          <div class="updates-form-actions">
            <button type="submit" class="update-primary" id="update-save-btn">Publish update</button>
            <button type="button" id="update-cancel-btn">Cancel</button>
          </div>
        </form>
      </div>
      <div id="updates-list" class="updates-list"><div class="updates-empty">Loading updates...</div></div>
    </div>
    <div class="status-bar" id="updates-statusbar">Ready</div>
  </div>

  <!-- Database Window -->`, 'window insertion');

// Styling
html = replaceOnce(html, '  /* ---------- Taskbar ---------- */', `
  /* ---------- Update Log ---------- */
  .updates-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;background:#1e1e1e;color:#d4d4d4}
  .updates-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 16px;background:#252526;border-bottom:1px solid #3c3c3c;flex-shrink:0}
  .updates-toolbar strong{display:block;color:#fff;font-size:15px}
  .updates-toolbar span{display:block;margin-top:3px;color:#999;font-size:11px}
  .updates-toolbar button,.updates-form-actions button,.update-entry-actions button{padding:7px 11px;border:1px solid #4a4a4d;background:#303033;color:#ddd;cursor:pointer;border-radius:3px}
  .updates-toolbar button.update-primary,.updates-form-actions button.update-primary{background:#155ca8;border-color:#2878ca;color:#fff}
  .updates-list{flex:1;min-height:0;overflow-y:auto;padding:16px}
  .update-entry{padding:14px 15px;margin-bottom:12px;border:1px solid #3c3c3c;border-left:3px solid #3478c8;border-radius:4px;background:#252526}
  .update-entry-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
  .update-entry-title{margin:0;color:#fff;font-size:16px;line-height:1.35;overflow-wrap:anywhere}
  .update-version{display:inline-block;margin-right:7px;padding:2px 6px;border-radius:3px;background:#123b60;color:#a9d5ff;font-size:11px;font-weight:700}
  .update-date{margin-top:5px;color:#999;font-size:11px}
  .update-description{margin-top:11px;color:#d0d0d0;font-size:13px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
  .update-entry-actions{display:flex;gap:6px;flex-shrink:0}
  .update-entry-actions button{padding:5px 8px;font-size:11px}
  .update-entry-actions .update-delete{color:#ffaaaa}
  .updates-empty{padding:34px 16px;color:#999;text-align:center;font-size:13px}
  .updates-editor{padding:14px 16px;border-bottom:1px solid #3c3c3c;background:#202022;flex-shrink:0;overflow-y:auto;max-height:60%}
  .updates-editor h3{margin:0 0 12px;color:#fff;font-size:14px}
  .updates-editor label{display:block;color:#bdbdbd;font-size:11px}
  .updates-fields{display:grid;grid-template-columns:minmax(0,1fr) 120px 145px;gap:10px}
  .updates-editor input,.updates-editor textarea{display:block;width:100%;margin-top:5px;padding:8px 9px;border:1px solid #454549;border-radius:3px;outline:none;background:#171719;color:#eee;font:inherit;font-size:13px}
  .updates-description-label{margin-top:10px}
  .updates-editor textarea{resize:vertical;min-height:82px;line-height:1.45}
  .updates-form-actions{display:flex;gap:8px;margin-top:10px}
  @media(max-width:820px),(max-height:500px){
    .updates-toolbar{padding:12px}.updates-list{padding:12px}.update-entry{padding:13px}
    .updates-fields{grid-template-columns:1fr 1fr}
    .updates-fields label:first-child{grid-column:1/-1}
    .updates-editor{max-height:65%}
    .updates-editor input,.updates-editor textarea{font-size:16px}
    .update-entry-header{flex-wrap:wrap}.update-entry-actions{width:100%}
    .update-entry-actions button{padding:8px 12px}
  }

  /* ---------- Taskbar ---------- */`, 'stylesheet taskbar marker');

// Register window
html = replaceOnce(html, 'const windows = {\n', `const windows = {
  updates: {
    el: document.getElementById('window-updates'),
    title: 'Update Log',
    iconSVG: '<svg viewBox="0 0 48 48"><rect x="7" y="5" width="34" height="38" rx="4" fill="#e8e8e8"/><path d="M14 15h20M14 22h20M14 29h14M14 36h11" stroke="#3478c8" stroke-width="3" stroke-linecap="round"/></svg>'
  },
`, 'windows object');

// Open icon and load when opening
html = replaceOnce(html, "bindOpen(document.getElementById('icon-database'), () => openWindow('database'));",
`bindOpen(document.getElementById('icon-database'), () => openWindow('database'));
bindOpen(document.getElementById('icon-updates'), () => openWindow('updates'));`, 'database icon binding');
html = replaceOnce(html, "function openWindow(id) { windows[id].el.classList.remove('hidden'); bringToFront(id); renderTaskbar(); }",
"function openWindow(id) { windows[id].el.classList.remove('hidden'); bringToFront(id); renderTaskbar(); if (id === 'updates') loadUpdates(); }", 'openWindow function');

// Frontend app logic
html = replaceOnce(html, 'async function api(url, opt = {}) {', `
/* ---------- Update Log app logic ---------- */
let updateEntries = [];
let editingUpdateId = null;
const updatesList = document.getElementById('updates-list');
const updatesStatusbar = document.getElementById('updates-statusbar');
const updatesEditor = document.getElementById('updates-editor');
const updatesForm = document.getElementById('updates-form');
const updateAddBtn = document.getElementById('update-add-btn');

function updateDateLabel(value) {
  const d = new Date(value + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
}
function renderUpdates() {
  const sorted = [...updateEntries].sort((a,b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  document.getElementById('updates-count').textContent = sorted.length + (sorted.length === 1 ? ' published update' : ' published updates');
  if (!sorted.length) { updatesList.innerHTML = '<div class="updates-empty">No updates have been published yet.</div>'; return; }
  updatesList.innerHTML = sorted.map(item => \`
    <article class="update-entry">
      <div class="update-entry-header"><div>
        <h3 class="update-entry-title"><span class="update-version">v\${esc(item.version)}</span>\${esc(item.title)}</h3>
        <div class="update-date">\${esc(updateDateLabel(item.date))}</div>
      </div>
      \${canEdit ? \`<div class="update-entry-actions"><button type="button" data-edit-update="\${esc(item.id)}">Edit</button><button type="button" class="update-delete" data-delete-update="\${esc(item.id)}">Delete</button></div>\` : ''}
      </div>
      <div class="update-description">\${esc(item.description)}</div>
    </article>\`).join('');
}
async function loadUpdates() {
  updatesStatusbar.textContent = 'Loading...';
  try {
    const data = await api('/api/updates');
    updateEntries = Array.isArray(data.updates) ? data.updates : [];
    renderUpdates();
    updatesStatusbar.textContent = 'Up to date';
  } catch (e) {
    updatesList.innerHTML = '<div class="updates-empty">Could not load updates: ' + esc(e.message) + '</div>';
    updatesStatusbar.textContent = 'Load failed';
  }
}
function resetUpdateForm() {
  editingUpdateId = null;
  updatesForm.reset();
  document.getElementById('update-date').value = new Date().toISOString().slice(0,10);
  document.getElementById('updates-editor-heading').textContent = 'New update';
  document.getElementById('update-save-btn').textContent = 'Publish update';
  updatesEditor.hidden = true;
  updateAddBtn.hidden = !canEdit;
}
function showUpdateForm(item = null) {
  if (!canEdit) return;
  editingUpdateId = item ? item.id : null;
  document.getElementById('updates-editor-heading').textContent = item ? 'Edit update' : 'New update';
  document.getElementById('update-save-btn').textContent = item ? 'Save changes' : 'Publish update';
  document.getElementById('update-title').value = item ? item.title : '';
  document.getElementById('update-version').value = item ? item.version : '';
  document.getElementById('update-date').value = item ? item.date : new Date().toISOString().slice(0,10);
  document.getElementById('update-description').value = item ? item.description : '';
  updatesEditor.hidden = false;
  updateAddBtn.hidden = true;
  document.getElementById('update-title').focus();
}
updateAddBtn.onclick = () => showUpdateForm();
document.getElementById('update-cancel-btn').onclick = resetUpdateForm;
updatesForm.onsubmit = async e => {
  e.preventDefault();
  if (!canEdit) return;
  const payload = {
    title:document.getElementById('update-title').value.trim(),
    version:document.getElementById('update-version').value.trim(),
    date:document.getElementById('update-date').value,
    description:document.getElementById('update-description').value.trim()
  };
  if (!payload.title || !payload.version || !payload.date || !payload.description) return;
  const saveButton = document.getElementById('update-save-btn');
  const wasEditing = Boolean(editingUpdateId);
  saveButton.disabled = true;
  updatesStatusbar.textContent = 'Saving update...';
  try {
    const url = wasEditing ? '/api/updates/' + encodeURIComponent(editingUpdateId) : '/api/updates';
    await api(url,{method:wasEditing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    resetUpdateForm();
    await loadUpdates();
    updatesStatusbar.textContent = wasEditing ? 'Update saved' : 'Update published';
  } catch(err) { updatesStatusbar.textContent = 'Save failed: ' + err.message; }
  finally { saveButton.disabled = false; }
};
updatesList.addEventListener('click',async e => {
  const edit = e.target.closest('[data-edit-update]');
  const del = e.target.closest('[data-delete-update]');
  if (edit && canEdit) {
    const item = updateEntries.find(x => x.id === edit.dataset.editUpdate);
    if (item) showUpdateForm(item);
  }
  if (del && canEdit) {
    const item = updateEntries.find(x => x.id === del.dataset.deleteUpdate);
    if (!item || !confirm('Delete update v' + item.version + ' — ' + item.title + '?')) return;
    updatesStatusbar.textContent = 'Deleting update...';
    try {
      await api('/api/updates/' + encodeURIComponent(item.id),{method:'DELETE'});
      await loadUpdates();
      updatesStatusbar.textContent = 'Update deleted';
    } catch(err) { updatesStatusbar.textContent = 'Delete failed: ' + err.message; }
  }
});

async function api(url, opt = {}) {`, 'frontend API function');
html = replaceOnce(html, "document.getElementById('upload-row').classList.toggle('visible', canEdit);",
"document.getElementById('upload-row').classList.toggle('visible', canEdit);\n    updateAddBtn.hidden = !canEdit;", 'Host role UI setup');

// Backend: dedicated JSON file path, separate from database files
server = replaceOnce(server, 'function corsHeaders(req) {', `
const UPDATES_FILE = path.join(DATA, 'updates.json');
const GITHUB_UPDATES_PATH = [GITHUB_PATH_PREFIX, 'updates', 'updates.json'].filter(Boolean).join('/');
async function readUpdates() {
  if (USE_GITHUB_STORAGE) {
    const p = encodeURIComponent(GITHUB_UPDATES_PATH);
    try {
      const file = await githubRequest('GET', \`/repos/\${encodeURIComponent(GITHUB_OWNER)}/\${encodeURIComponent(GITHUB_REPO)}/contents/\${p}?ref=\${encodeURIComponent(GITHUB_BRANCH)}\`);
      if (!file.sha) throw new Error('Update Log file has no GitHub SHA');
      const blob = await githubRequest('GET', \`/repos/\${encodeURIComponent(GITHUB_OWNER)}/\${encodeURIComponent(GITHUB_REPO)}/git/blobs/\${encodeURIComponent(file.sha)}\`);
      return JSON.parse(Buffer.from(String(blob.content || '').replace(/\n/g,''),'base64').toString('utf8'));
    } catch (e) { if (/not found/i.test(e.message)) return []; throw e; }
  }
  if (!fs.existsSync(UPDATES_FILE)) return [];
  const data = JSON.parse(fs.readFileSync(UPDATES_FILE,'utf8'));
  return Array.isArray(data) ? data : [];
}
async function writeUpdates(updates, message) {
  const content = JSON.stringify(updates,null,2) + '\n';
  if (!USE_GITHUB_STORAGE) {
    fs.mkdirSync(DATA,{recursive:true});
    const temp = UPDATES_FILE + '.tmp';
    fs.writeFileSync(temp,content,'utf8');
    fs.renameSync(temp,UPDATES_FILE);
    return;
  }
  const p = encodeURIComponent(GITHUB_UPDATES_PATH);
  let sha;
  try {
    const current = await githubRequest('GET',\`/repos/\${encodeURIComponent(GITHUB_OWNER)}/\${encodeURIComponent(GITHUB_REPO)}/contents/\${p}?ref=\${encodeURIComponent(GITHUB_BRANCH)}\`);
    sha = current.sha;
  } catch (e) { if (!/not found/i.test(e.message)) throw e; }
  const payload = {message,content:Buffer.from(content,'utf8').toString('base64'),branch:GITHUB_BRANCH,committer:{name:'RustOS',email:'rustos@users.noreply.github.com'}};
  if (sha) payload.sha = sha;
  await githubRequest('PUT',\`/repos/\${encodeURIComponent(GITHUB_OWNER)}/\${encodeURIComponent(GITHUB_REPO)}/contents/\${p}\`,payload);
}
function validateUpdate(input) {
  if (!input || typeof input !== 'object') return 'Invalid update';
  for (const key of ['version','title','date','description']) {
    if (typeof input[key] !== 'string' || !input[key].trim()) return 'Version, title, date and description are required';
  }
  if (input.version.length > 40 || input.title.length > 120 || input.description.length > 12000) return 'One or more fields are too long';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date+'T00:00:00Z'))) return 'Date must be a valid date';
  return null;
}

function corsHeaders(req) {`, 'backend storage helpers');
server = server.replace("'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS'", "'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'");

// API routes, protected server-side by the existing Host/User session roles.
server = replaceOnce(server, '    // Serve the frontend locally.', `
    // Update Log API — separate JSON storage, not part of Database item files.
    if (u.pathname === '/api/updates' && req.method === 'GET') {
      const s = requireAuth(req,res); if (!s) return;
      return json(res,200,{updates:await readUpdates()},headers);
    }
    if (u.pathname === '/api/updates' && req.method === 'POST') {
      const s = requireEditor(req,res); if (!s) return;
      const input = JSON.parse((await body(req)).toString() || '{}');
      const invalid = validateUpdate(input);
      if (invalid) return json(res,400,{error:invalid},headers);
      const updates = await readUpdates();
      const now = new Date().toISOString();
      const entry = {id:crypto.randomUUID(),version:input.version.trim(),title:input.title.trim(),date:input.date,description:input.description.trim(),createdAt:now,updatedAt:now};
      updates.push(entry);
      await writeUpdates(updates,'RustOS: publish update v'+entry.version);
      return json(res,201,{ok:true,update:entry},headers);
    }
    const updateMatch = u.pathname.match(/^\/api\/updates\/([^/]+)$/);
    if (updateMatch && req.method === 'PUT') {
      const s = requireEditor(req,res); if (!s) return;
      const id = decodeURIComponent(updateMatch[1]);
      const input = JSON.parse((await body(req)).toString() || '{}');
      const invalid = validateUpdate(input);
      if (invalid) return json(res,400,{error:invalid},headers);
      const updates = await readUpdates();
      const index = updates.findIndex(x => x.id === id);
      if (index < 0) return json(res,404,{error:'Update not found'},headers);
      updates[index] = {...updates[index],version:input.version.trim(),title:input.title.trim(),date:input.date,description:input.description.trim(),updatedAt:new Date().toISOString()};
      await writeUpdates(updates,'RustOS: edit update v'+updates[index].version);
      return json(res,200,{ok:true,update:updates[index]},headers);
    }
    if (updateMatch && req.method === 'DELETE') {
      const s = requireEditor(req,res); if (!s) return;
      const id = decodeURIComponent(updateMatch[1]);
      const updates = await readUpdates();
      const next = updates.filter(x => x.id !== id);
      if (next.length === updates.length) return json(res,404,{error:'Update not found'},headers);
      await writeUpdates(next,'RustOS: delete update');
      return json(res,200,{ok:true},headers);
    }

    // Serve the frontend locally.`, 'frontend serving route marker');

fs.copyFileSync(htmlPath, htmlPath + '.backup');
fs.copyFileSync(serverPath, serverPath + '.backup');
fs.writeFileSync(htmlPath, html, 'utf8');
fs.writeFileSync(serverPath, server, 'utf8');
console.log('Update Log installed. Backups: index.html.backup and server.js.backup');
console.log('Review the changes, then upload index.html and server.js to GitHub and redeploy the backend.');
