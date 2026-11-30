import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const regex = /["']editor\.([a-zA-Z0-9_.]+)["']/g;
const paths = new Set();
let m;
while ((m = regex.exec(code)) !== null) {
  paths.add(m[1]);
}
console.log('paths with editor.*:', Array.from(paths));
