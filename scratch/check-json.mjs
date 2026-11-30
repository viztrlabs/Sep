import fs from 'fs';

const code = fs.readFileSync('forks/editor/dist/js/editor.js', 'utf8');

// Let's check how editor.call("settings:projectUser") initializes
// In editor.js pos 3704466:
// let e = {
//   ...editor.api.globals.schema.settings.getDefaultProjectUserSettings(),
//   branch: he.self.branch.id,
//   favoriteBranches: he.project.masterBranch ? [he.project.masterBranch] : []
// },
// s = editor.call("settings:create", { name: "projectUser", ... data: e })

console.log('e.editor is already set by getDefaultProjectUserSettings()!');
