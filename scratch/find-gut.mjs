import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

let pos = 0;
while ((pos = code.indexOf('gut(', pos)) !== -1) {
  console.log('gut call at', pos, code.substring(pos - 50, pos + 200));
  pos += 5;
}
