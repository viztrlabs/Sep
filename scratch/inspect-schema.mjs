import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');
console.log(code.substring(3564000, 3566000));
