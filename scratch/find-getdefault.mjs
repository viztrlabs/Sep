import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

let pos = 3564000;
while ((pos = code.indexOf('getDefault', pos)) !== -1 && pos < 3570000) {
  console.log('getDefault at', pos, code.substring(pos - 30, pos + 200));
  pos += 12;
}
