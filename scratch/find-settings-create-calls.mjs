import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

let idx = 0;
while ((idx = code.indexOf('settings:create', idx)) !== -1) {
  console.log('Call at', idx, ':\n', code.substring(idx - 150, idx + 400));
  idx += 16;
}
