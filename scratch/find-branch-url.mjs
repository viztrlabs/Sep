import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

let pos = 0;
while ((pos = code.indexOf('/branch', pos)) !== -1) {
  console.log('pos', pos, code.substring(pos - 60, pos + 60));
  pos += 7;
}
