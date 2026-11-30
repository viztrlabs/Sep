import fs from 'fs';
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

const regex = /this\.editorSettings\.([a-zA-Z0-9_]+)/g;
const fields = new Set();
let m;
while ((m = regex.exec(code)) !== null) {
  fields.add(m[1]);
}
console.log('editorSettings properties:', Array.from(fields));

// Also search for editor.call("settings:projectUser").get(...)
const getRegex = /settings:projectUser["']\)\.get\(["']editor\.([^"']+)["']/g;
const gets = new Set();
while ((m = getRegex.exec(code)) !== null) {
  gets.add(m[1]);
}
console.log('projectUser editor.* gets:', Array.from(gets));
