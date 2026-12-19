// Copies the app into hosting/grp/ so Firebase Hosting serves it at /grp/.
//
// Runs as the hosting predeploy step (see firebase.json), so a plain
// `firebase deploy --only hosting` always ships the current app files.
// hosting/grp/ is git-ignored: the repo root stays the source of truth, and
// local preview from the repo root (python -m http.server) keeps working.

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'hosting', 'grp');

// Everything the app loads at runtime. All paths in the app are relative,
// so it runs unchanged under /grp/.
const FILES = [
  'index.html',
  'firebase-init.js',
  'sw.js',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
];
const DIRS = ['logos', 'sounds', 'vendor'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(root, f), path.join(out, f));
for (const d of DIRS) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });

const count = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
console.log(`build-hosting: copied ${count(out)} files to hosting/grp/`);
