import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const idx = code.indexOf('getScope(');
console.log('getScope at', idx, ':\n', code.substring(idx - 50, idx + 400));
const idx2 = code.indexOf('getDefault(');
console.log('getDefault at', idx2, ':\n', code.substring(idx2 - 50, idx2 + 400));
