RustOS Update Log + Mobile Layout
=================================

WHAT THIS ADDS
- A separate Update Log app on the RustOS desktop.
- Each entry has version number, title, date and description.
- Host can add, edit and delete entries.
- User can read entries but cannot change them (server-side permission checks).
- Update data is stored separately from Database character files:
  - Production: <GITHUB_PATH_PREFIX>/updates/updates.json on the existing GitHub data branch.
  - Local development: data/updates.json.
- Responsive layout for phone-sized screens, including full-screen app windows,
  touch-friendly controls, a compact taskbar and a usable Database layout.

FILES CHANGED
- index.html   (GitHub Pages frontend)
- RustOS.html  (Render's local frontend entry point)
- server.js    (Update Log API and persistent storage)

INSTALL
1. Download or clone the current Rust-OS repository to your computer.
2. Extract this ZIP and copy install-rustos-updates-mobile.js into the repository root,
   next to index.html, RustOS.html and server.js.
3. Open a terminal in that folder.
4. Run:
      node install-rustos-updates-mobile.js
5. The installer checks the code before writing and creates timestamped backups
   of all three original files.
6. Upload the three modified files (index.html, RustOS.html and server.js) to the
   repository's main branch. Do not upload the installer itself unless you want
   to keep it as a local utility.
7. Wait for Render and GitHub Pages to redeploy, then test Host and User accounts.

IMPORTANT
- This installer does not change your live website or deploy anything by itself.
- Do not overwrite the original files without keeping the generated backups.
- If the installer stops with an anchor mismatch, do not force it. Send the error
  and the current files so the patch can be adjusted safely.
- Your existing Render environment variables and GitHub storage configuration
  should remain unchanged.
- The Update Log uses the existing GitHub-backed data branch and does not use
  Render's temporary local filesystem in production.
