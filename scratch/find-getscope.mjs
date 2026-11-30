import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const idx = code.indexOf('getScope(t)', 3550000);
if (idx !== -1) {
  console.log('getScope(t) at', idx, ':\n', code.substring(idx - 50, idx + 400));
} else {
  // search getScope
  let pos = 3550000;
  while ((pos = code.indexOf('getScope', pos)) !== -1) {
    console.log('pos', pos, code.substring(pos - 20, pos + 100));
    pos += 10;
  }
}
