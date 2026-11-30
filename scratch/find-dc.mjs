import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const idx = code.indexOf('Nj=class extends dc');
console.log(code.substring(idx - 100, idx + 100));
