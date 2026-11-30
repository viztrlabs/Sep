// Simulate the schema API logic
function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const schemaApi = {
  getFields(t) {
    if (!t || typeof t !== 'object') return {};
    return t.properties || {};
  },
  getDefault(t) {
    if (!t || typeof t !== 'object') return { value: undefined, hasDefault: false };
    const has = Object.hasOwn(t, 'default');
    return { value: has ? t.default : undefined, hasDefault: has };
  },
  getScope(t) {
    if (t && typeof t['x-scope'] === 'string') return t['x-scope'];
    return undefined;
  }
};

function _getDefaultData(t, e) {
  let s = {};
  for (let [i, r] of Object.entries(schemaApi.getFields(t))) {
    let o = _getDefaultData(r, e);
    if (Object.keys(o).length) {
      s[i] = o;
      continue;
    }
    let a = schemaApi.getDefault(r);
    if (a.hasDefault && schemaApi.getScope(r) === e) {
      s[i] = deepCopy(a.value);
    }
  }
  return s;
}

const settingsSchema = {
  type: 'object',
  properties: {
    editor: {
      type: 'object',
      properties: {
        cameraClearColor: {
          type: 'array',
          items: { type: 'number' },
          default: [0.117, 0.117, 0.117, 1],
          'x-scope': 'projectUser'
        },
        cameraNearClip: {
          type: 'number',
          default: 0.1,
          'x-scope': 'projectUser'
        },
        cameraFarClip: {
          type: 'number',
          default: 1000,
          'x-scope': 'projectUser'
        },
        cameraToneMapping: {
          type: 'number',
          default: 0,
          'x-scope': 'projectUser'
        },
        cameraGammaCorrection: {
          type: 'number',
          default: 1,
          'x-scope': 'projectUser'
        },
        showFog: {
          type: 'boolean',
          default: true,
          'x-scope': 'projectUser'
        }
      }
    }
  }
};

const result = _getDefaultData(settingsSchema, 'projectUser');
console.log('Result for projectUser:', JSON.stringify(result, null, 2));
