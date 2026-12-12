==================================================
RustOS Mobile & Host/User Update Log Setup Guide
==================================================

This package contains all files required to enable:
1. Mobile Responsiveness (Fullscreen windows, tap-to-open, single pane DB view, iOS zoom prevention).
2. Host vs. User Account Permissions (Host edits/creates, User views only).
3. Update Log Category (Host can add/edit log entries; User can read them).

FILES INCLUDED:
- server.js       : Backend server with 'updatelog' in ITEM_KEYS & Host/User permission checks.
- RustOS.html     : Frontend desktop interface with Update Log category & mobile layout.
- index.html      : Identical copy of RustOS.html for root hosting.
- install-rustos-updates-mobile.js : Node installer script to apply updates locally.

HOW TO DEPLOY TO GITHUB & RENDER:
1. Replace or update RustOS.html, index.html, and server.js in your GitHub repository's main branch.
2. In Render environment settings, configure the following environment variables:
   - RUST_PASSWORD  = <Your Host Password>  (Full Edit/Create permissions)
   - FG_PASSWORD    = <Your User Password>  (Read-Only permissions)
   - GITHUB_TOKEN   = <Fine-grained GitHub Token with Contents: Read & write>
   - GITHUB_OWNER   = popio091
   - GITHUB_REPO    = Rust-OS
   - GITHUB_BRANCH  = rustos-data
   - GITHUB_BASE_BRANCH = main
   - GITHUB_PATH_PREFIX = RustOS/rustos-data
3. Redeploy your service on Render.
