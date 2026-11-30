import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const regex = /window\.editor\s*=/g;
console.log('window.editor matches:', code.match(regex));

const regex2 = /var editor\s*=/g;
console.log('var editor matches:', code.match(regex2));
