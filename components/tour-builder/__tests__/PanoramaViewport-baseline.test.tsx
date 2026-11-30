/**
 * PanoramaViewport ThreePanoramaEngine baseline: mounts ThreePanoramaEngine
 * and loads the active room's equirectangular panorama without error.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { PanoramaViewport } from '@/components/tour-builder/PanoramaViewport';
import { useTourStore } from '@/lib/tourClientStore';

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
      id: 'hs-1',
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

const room = {
  id: 'r1',
  name: 'Lobby',
  url: 'https://x/pano.jpg',
  initialYaw: 0,
  initialPitch: 0,
  initialFov: 75,
  hotspots: [],
};

describe('PanoramaViewport ThreePanoramaEngine baseline', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedEngine.__instances.length = 0;
    useTourStore.setState({ scenes: [room] } as any);
  });

  it('initializes ThreePanoramaEngine and loads the room panorama', async () => {
    render(
      <PanoramaViewport
        roomId="r1"
        activeTool="select"
        selectedHotspotId=""
        onSelectHotspot={jest.fn()}
      />
    );
    await waitFor(() => expect(mockedEngine.__instances.length).toBeGreaterThan(0));
    await waitFor(() => {
      const instance = mockedEngine.__instances[0];
      expect(instance.loadImage).toHaveBeenCalledWith('https://x/pano.jpg');
    });
  });

  it('renders no error banner for a room with a valid url', async () => {
    render(
      <PanoramaViewport
        roomId="r1"
        activeTool="select"
        selectedHotspotId=""
        onSelectHotspot={jest.fn()}
      />
    );
    await waitFor(() => expect(mockedEngine.__instances.length).toBeGreaterThan(0));
    expect(screen.queryByText('Failed to load panorama')).not.toBeInTheDocument();
  });
});
