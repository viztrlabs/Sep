import fs from 'fs';
import vm from 'vm';

const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

// Find YD class definition in editor.js
const ydIdx = code.indexOf('YD=class{');
console.log('YD found at', ydIdx);

// Let's create a minimal runner to test schema parsing
const scriptContent = `
const window = {};
${code.substring(3560000, 3575000)}
`;
