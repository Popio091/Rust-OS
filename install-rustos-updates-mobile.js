// install-rustos-updates-mobile.js
// Automated installer to update server.js, RustOS.html, and index.html locally

const fs = require('fs');
const path = require('path');

console.log('Applying RustOS Update Log & Mobile Responsiveness updates...');

// Ensure ITEM_KEYS in server.js includes 'updatelog'
if (fs.existsSync('server.js')) {
  let serverJs = fs.readFileSync('server.js', 'utf8');
  if (!serverJs.includes('updatelog')) {
    serverJs = serverJs.replace(
      /ITEM_KEYS\s*=\s*\[([\s\S]*?)\];/,
      (match, p1) => `ITEM_KEYS = [
${p1.trim()},
  'updatelog'
];`
    );
    fs.writeFileSync('server.js', serverJs);
    console.log('✔ Updated server.js with updatelog key');
  }
}

// Copy RustOS.html to index.html to keep them synced
if (fs.existsSync('RustOS.html')) {
  fs.copyFileSync('RustOS.html', 'index.html');
  console.log('✔ Synced RustOS.html -> index.html');
}

console.log('Update complete! Commit and push changes to main branch.');
