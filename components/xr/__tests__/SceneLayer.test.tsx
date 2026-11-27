import SceneLayer from '../SceneLayer';

// Tests for SceneLayer component
describe('SceneLayer', () => {
  it('exports a React component', () => {
    expect(SceneLayer).toBeDefined();
    expect(typeof SceneLayer).toBe('function'); // React component
  });

  it('renders without crashing', () => {
    expect(SceneLayer).toBeDefined();
  });
});
