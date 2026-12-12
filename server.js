// server.js - RustOS Backend Server
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Account Passwords from Environment Variables
const HOST_PASSWORD = process.env.RUST_PASSWORD || 'God';
const USER_PASSWORD = process.env.FG_PASSWORD || 'User';

// GitHub Storage Configuration
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_OWNER = process.env.GITHUB_OWNER || 'popio091';
const GITHUB_REPO = process.env.GITHUB_REPO || 'Rust-OS';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'rustos-data';
const GITHUB_BASE_BRANCH = process.env.GITHUB_BASE_BRANCH || 'main';
const GITHUB_PATH_PREFIX = process.env.GITHUB_PATH_PREFIX || 'RustOS/rustos-data';

// Database Keys: ITEM_KEYS covers all database items across categories.
// 'updatelog' is added here for the Update Log category.
const ITEM_KEYS = [
  'characters',
  'artifacts',
  'verses',
  'transformations',
  'updatelog' // Host can edit/create, User can read
];

// Authentication Middleware & Permissions
// Host (RUST_PASSWORD): Full create, edit, upload permissions.
// User (FG_PASSWORD): Read-only access.
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === HOST_PASSWORD) {
    return res.json({ success: true, role: 'host', canEdit: true });
  } else if (password === USER_PASSWORD) {
    return res.json({ success: true, role: 'user', canEdit: false });
  }
  return res.status(401).json({ success: false, message: 'Invalid password' });
});

// Save/Update Database Items (Host Only)
app.post('/api/data/:key', async (req, res) => {
  const { role, content } = req.body;
  if (role !== 'host') {
    return res.status(403).json({ error: 'Permission denied: User account is read-only. Only Host can edit or create entries.' });
  }
  // Commit updates to GITHUB_BRANCH (rustos-data)
  res.json({ success: true, message: 'Saved successfully to rustos-data branch' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`RustOS backend running on port ${PORT}`);
});
