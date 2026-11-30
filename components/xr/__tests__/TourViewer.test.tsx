/**
 * TourViewer baseline regression tests (ThreePanoramaEngine / SPHR).
 */
import React from 'react';
import { render, waitFor } from '@testing-library/react';
import TourViewer from '@/components/xr/TourViewer';
import type { TourScene } from '@/lib/tourClientStore';

jest.mock('@/lib/xr/three-panorama-engine', () => {
  const instances: any[] = [];
  class ThreePanoramaEngine {
    loadImage = jest.fn(() => Promise.resolve());
    getView = jest.fn(() => ({ yaw: 0, pitch: 0, fov: Math.PI / 2 }));
    setView = jest.fn();
    lookTo = jest.fn();
    zoomBy = jest.fn();
    setLimits = jest.fn();
    setAutorotate = jest.fn();
    coordinatesToScreen = jest.fn(() => ({ x: 10, y: 10 }));
    screenToCoordinates = jest.fn(() => ({ yaw: 0.5, pitch: 0.1 }));
    createHotspot = jest.fn((el: HTMLElement, coords: { yaw: number; pitch: number }) => ({
      id: `hs-${Math.random()}`,
      el,
      yaw: coords.yaw,
      pitch: coords.pitch,
    }));
    destroyHotspot = jest.fn();
    clearHotspots = jest.fn();
    onViewChange = jest.fn(() => jest.fn());
    onContextRestored = jest.fn(() => jest.fn());
    resize = jest.fn();
    destroy = jest.fn();
    constructor(el: HTMLElement) {
      el.appendChild(document.createElement('canvas'));
      instances.push(this);
    }
  }
  return {
    __instances: instances,
    ThreePanoramaEngine,
  };
});

const mockedEngine: any = jest.requireMock('@/lib/xr/three-panorama-engine');

const scene: TourScene = {
  id: 's1',
  name: 'Living Room',
  type: '360',
  url: 'https://x/pano.jpg',
  thumbnailUrl: '',
  initialYaw: 0,
  initialPitch: 0,
  initialFov: 75,
  hotspots: [
    { id: 'h1', yaw: Math.PI / 4, pitch: 0, type: 'navigation', title: 'Door', description: '' },
  ],
  viewConstraints: {
    top: -90,
    bottom: 90,
    left: -180,
    right: 180,
    zoomMin: 60,
    zoomMax: 120,
    mobileZoomEnabled: false,
  },
  autorotateEnabled: false,
  autorotateSpeed: 1,
};

const waitForReady = () =>
  waitFor(() => {
    expect(mockedEngine.__instances.length).toBeGreaterThan(0);
    expect(mockedEngine.__instances[0].loadImage).toHaveBeenCalledWith('https://x/pano.jpg');
  });

describe('TourViewer ThreePanoramaEngine baseline', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedEngine.__instances.length = 0;
  });

  it('mounts ThreePanoramaEngine and loads the initial panorama image', async () => {
    render(<TourViewer scene={scene} />);
    await waitForReady();
    expect(mockedEngine.__instances[0].loadImage).toHaveBeenCalledWith('https://x/pano.jpg');
  });

  it('creates hotspots via ThreePanoramaEngine#createHotspot with ARIA + radian coords', async () => {
    render(<TourViewer scene={scene} />);
    await waitForReady();
    const inst = mockedEngine.__instances[0];
    await waitFor(() => expect(inst.createHotspot).toHaveBeenCalledTimes(1));
    const [el, coords] = inst.createHotspot.mock.calls[0];
    expect((el as HTMLElement).getAttribute('role')).toBe('button');
    expect((el as HTMLElement).getAttribute('aria-label')).toContain('Door');
    expect(coords).toEqual({ yaw: Math.PI / 4, pitch: 0 });
  });

  it('destroys hotspots and the engine on unmount without throwing', async () => {
    const { unmount } = render(<TourViewer scene={scene} />);
    await waitForReady();
    const inst = mockedEngine.__instances[0];
    expect(() => unmount()).not.toThrow();
    expect(inst.destroy).toHaveBeenCalled();
  });
});
