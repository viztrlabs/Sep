import fs from 'fs';

// Let's test the schema behavior directly using editor.js classes
const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

// Let's see what editor.api.globals.schema.settings.getDefaultProjectUserSettings() produces when settings schema is defined
console.log('Testing schema settings logic...');
