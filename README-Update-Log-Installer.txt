RustOS Update Package (v2) - Fixed Express Dependency & Build Issues
======================================================================

What's New in v2:
-----------------
1. Added `package.json` with required dependencies: `express`, `cors`, and `@octokit/rest`.
   This resolves Render error: "Cannot find module 'express'".
2. Preserved mobile responsiveness (auto full-screen for <= 820px screen width).
3. Preserved Update Log category & Host/User permission structure.

Deployment Instructions:
-------------------------
1. Extract this zip file.
2. Push `package.json`, `server.js`, `RustOS.html`, and `index.html` to the root of your GitHub repository (`Popio091/Rust-OS`).
3. In your Render Dashboard:
   - Build Command: `npm install`
   - Start Command: `node server.js`
4. Trigger a Manual Deploy on Render ("Clear build cache & deploy").
