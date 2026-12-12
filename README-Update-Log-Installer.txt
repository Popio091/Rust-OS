RustOS Update Log installer
===========================

This package adds a separate Update Log desktop app to RustOS.

What it adds
------------
- A new Update Log desktop icon and window.
- Host can add, edit and delete updates.
- User can read updates only.
- Each update stores version, title, date and description.
- Update data is stored separately from Database character files.
- In production, updates are stored in the existing GitHub-backed data branch.
- In local development, updates are stored in data/updates.json.

Before you start
----------------
1. Download or clone your Rust-OS repository.
2. Make a backup of the repository (or at least index.html and server.js).
3. Put install-update-log.js in the repository's root folder, beside index.html and server.js.
4. Open a terminal in that folder and run:

   node install-update-log.js

The installer also creates:
- index.html.backup
- server.js.backup

After running it
----------------
1. Check the changed index.html and server.js.
2. Upload those two changed files to the Rust-OS repository, replacing the old versions.
3. Commit the changes.
4. Wait for the Render backend to redeploy.
5. Refresh the GitHub Pages site and sign in as Host to test adding an update.
6. Sign in as User to confirm that the update list is visible but editing controls are not.

Rollback
--------
If something goes wrong, restore index.html.backup as index.html and
server.js.backup as server.js, then commit/redeploy those restored files.

Important
---------
The installer modifies only index.html and server.js. It does not change the
existing Database data files or account passwords. The server enforces the
Host-only write permission; hiding the buttons in the User interface is not
the only security check.

Run the installer from the repository root. Do not upload the installer
script itself as part of the website; it is a local helper.
