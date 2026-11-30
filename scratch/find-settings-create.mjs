import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const idx = code.indexOf('editor.method("settings:create"');
console.log('settings:create code:\n', code.substring(idx - 100, idx + 1500));
