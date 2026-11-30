import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const regex = /editor\.method\((['"])settings:[^'"]+\1/g;
const matches = code.match(regex) || [];
console.log('Matches:', matches);

// Also look for how settings are initialized
const lines = [];
let pos = 0;
while ((pos = code.indexOf('projectUser', pos)) !== -1) {
  const snippet = code.substring(Math.max(0, pos - 100), Math.min(code.length, pos + 100));
  if (snippet.includes('method') || snippet.includes('class') || snippet.includes('schema') || snippet.includes('Observer')) {
    lines.push({ pos, snippet });
  }
  pos += 11;
}
console.log('Found snippets:', lines);
