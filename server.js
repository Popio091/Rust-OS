// server.js
const express = require('express');
const cors = require('cors');
const { Octokit } = require('@octokit/rest');

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json());

const RUST_PASSWORD = process.env.RUST_PASSWORD || 'host123';
const FG_PASSWORD = process.env.FG_PASSWORD || 'user123';

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_OWNER = process.env.GITHUB_OWNER || 'popio091';
const GITHUB_REPO = process.env.GITHUB_REPO || 'Rust-OS';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'rustos-data';

const octokit = new Octokit({ auth: GITHUB_TOKEN });

const ITEM_KEYS = [
  'updatelog',
  'apps',
  'games',
  'utilities',
  'settings',
  'documents'
];

async function ensureBranch() {
  if (!GITHUB_TOKEN) {
    console.warn("GITHUB_TOKEN is missing. Remote storage sync disabled.");
    return;
  }
  try {
    await octokit.repos.getBranch({
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
      branch: GITHUB_BRANCH
    });
  } catch (err) {
    if (err.status === 404) {
      const { data: mainRef } = await octokit.git.getRef({
        owner: GITHUB_OWNER,
        repo: GITHUB_REPO,
        ref: 'heads/main'
      });
      await octokit.git.createRef({
        owner: GITHUB_OWNER,
        repo: GITHUB_REPO,
        ref: `refs/heads/${GITHUB_BRANCH}`,
        sha: mainRef.object.sha
      });
      console.log(`Created storage branch: ${GITHUB_BRANCH}`);
    } else {
      console.error("Error checking GitHub storage branch:", err);
    }
  }
}

ensureBranch();

app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === RUST_PASSWORD) {
    return res.json({ success: true, role: 'host', token: 'host-token' });
  } else if (password === FG_PASSWORD) {
    return res.json({ success: true, role: 'user', token: 'user-token' });
  }
  return res.status(401).json({ success: false, error: 'Invalid password' });
});

app.get('/api/data', async (req, res) => {
  try {
    if (!GITHUB_TOKEN) {
      return res.json({ items: {} });
    }
    const { data } = await octokit.repos.getContent({
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
      path: 'db.json',
      ref: GITHUB_BRANCH
    });
    const content = Buffer.from(data.content, 'base64').toString('utf8');
    return res.json(JSON.parse(content));
  } catch (err) {
    return res.json({ items: {} });
  }
});

app.post('/api/data', async (req, res) => {
  const { auth, key, item } = req.body;
  if (auth !== 'host-token') {
    return res.status(403).json({ error: 'Permission denied. Host access required.' });
  }
  if (!ITEM_KEYS.includes(key)) {
    return res.status(400).json({ error: 'Invalid key category.' });
  }

  try {
    let sha = null;
    let db = { items: {} };
    try {
      const { data } = await octokit.repos.getContent({
        owner: GITHUB_OWNER,
        repo: GITHUB_REPO,
        path: 'db.json',
        ref: GITHUB_BRANCH
      });
      sha = data.sha;
      db = JSON.parse(Buffer.from(data.content, 'base64').toString('utf8'));
    } catch (e) {}

    if (!db.items[key]) db.items[key] = [];
    db.items[key].push(item);

    const updatedContent = Buffer.from(JSON.stringify(db, null, 2)).toString('base64');
    await octokit.repos.createOrUpdateFileContents({
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
      path: 'db.json',
      message: `Update ${key} by Host`,
      content: updatedContent,
      branch: GITHUB_BRANCH,
      ...(sha ? { sha } : {})
    });

    return res.json({ success: true, db });
  } catch (err) {
    console.error("Save error:", err);
    return res.status(500).json({ error: 'Failed to update database' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`RustOS backend running on port ${PORT}`));
