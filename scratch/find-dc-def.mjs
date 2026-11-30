import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const idx = code.indexOf('var dc=');
if (idx !== -1) {
  console.log('var dc at', idx, code.substring(idx, idx + 100));
} else {
  const matches = code.match(/[a-zA-Z0-9_$]+ as dc/g);
  console.log('imports as dc:', matches);
}
