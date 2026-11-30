/**
 * useTourEngine lifecycle tests (ThreePanoramaEngine / SPHR):
 * engine creation, scene switching, hotspot sync, zoom/coords, autorotate, and cleanup.
 */
import React, { useRef } from 'react';
import { render, waitFor, act } from '@testing-library/react';
import { useTourEngine } from '@/components/tour-viewer/useTourEngine';
import type { EngineApi } from '@/components/tour-viewer/useTourEngine';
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

const makeScene = (id: string): TourScene => ({
  id,
  name: id,
  type: '360',
  url: `https://x/${id}.jpg`,
  thumbnailUrl: '',
  initialYaw: 0,
  initialPitch: 0,
  initialFov: 75,
  hotspots: [],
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
});

let engine: EngineApi | null = null;
function Harness(props: {
  scenes: TourScene[];
  activeSceneId: string;
  onHotspotClick?: (sceneId: string, hotspotId: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  engine = useTourEngine(ref, {
    scenes: props.scenes,
    activeSceneId: props.activeSceneId,
    onHotspotClick: props.onHotspotClick,
  });
  return <div ref={ref} />;
}

const currentInstance = () => mockedEngine.__instances[0];

describe('useTourEngine lifecycle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedEngine.__instances.length = 0;
    engine = null;
  });

  it('creates ThreePanoramaEngine and loads the active scene panorama', async () => {
    render(<Harness scenes={[makeScene('a')]} activeSceneId="a" />);
    await waitFor(() => expect(mockedEngine.__instances.length).toBe(1));
    await waitFor(() => {
      expect(currentInstance().loadImage).toHaveBeenCalledWith('https://x/a.jpg');
    });
  });

  it('switches scenes cleanly on activeSceneId change without recreating the WebGL engine', async () => {
    const { rerender } = render(
      <Harness scenes={[makeScene('a'), makeScene('b')]} activeSceneId="a" />
    );
    await waitFor(() => expect(currentInstance().loadImage).toHaveBeenCalledWith('https://x/a.jpg'));
    rerender(<Harness scenes={[makeScene('a'), makeScene('b')]} activeSceneId="b" />);
    await waitFor(() => {
      expect(currentInstance().loadImage).toHaveBeenCalledWith('https://x/b.jpg');
      expect(mockedEngine.__instances.length).toBe(1);
    });
  });

  it('applies scene view constraints via setLimits and delegates zoomBy', async () => {
    render(<Harness scenes={[makeScene('a')]} activeSceneId="a" />);
    await waitFor(() => expect(currentInstance().setLimits).toHaveBeenCalled());
    expect(currentInstance().setLimits).toHaveBeenCalledWith(
      expect.objectContaining({
        minFovRad: (60 * Math.PI) / 180,
        maxFovRad: (120 * Math.PI) / 180,
      })
    );
    act(() => engine!.zoomBy(0.8));
    expect(currentInstance().zoomBy).toHaveBeenCalledWith(0.8);
  });

  it('exposes screenToCoordinates from ThreePanoramaEngine', async () => {
    render(<Harness scenes={[makeScene('a')]} activeSceneId="a" />);
    await waitFor(() => expect(currentInstance().loadImage).toHaveBeenCalled());
    let coords: any = null;
    act(() => {
      coords = engine!.screenToCoordinates(10, 20);
    });
    expect(coords).toEqual({ yaw: 0.5, pitch: 0.1 });
  });

  it('destroys ThreePanoramaEngine on unmount without throwing', async () => {
    const { unmount } = render(
      <Harness scenes={[makeScene('a'), makeScene('b')]} activeSceneId="a" />
    );
    await waitFor(() => expect(currentInstance().loadImage).toHaveBeenCalled());
    const inst = currentInstance();
    expect(() => unmount()).not.toThrow();
    expect(inst.destroy).toHaveBeenCalled();
  });
});

describe('useTourEngine hotspots + autorotate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedEngine.__instances.length = 0;
    engine = null;
  });

  it('creates engine hotspots for the active scene with radian coords', async () => {
    const onHotspotClick = jest.fn();
    const scene = makeScene('a');
    scene.hotspots = [
      { id: 'h1', yaw: Math.PI / 4, pitch: 0.1, type: 'navigation', title: 'Door', description: '' },
    ];
    render(<Harness scenes={[scene]} activeSceneId="a" onHotspotClick={onHotspotClick} />);
    await waitFor(() => expect(currentInstance().createHotspot).toHaveBeenCalled());
    expect(currentInstance().createHotspot.mock.calls[0][1]).toEqual({
      yaw: Math.PI / 4,
      pitch: 0.1,
    });
    const el = currentInstance().createHotspot.mock.calls[0][0] as HTMLElement;
    expect(el.getAttribute('role')).toBe('button');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onHotspotClick).toHaveBeenCalledWith('a', 'h1');
  });

  it('re-syncs hotspots when the list changes without recreating the engine', async () => {
    const scene = makeScene('a');
    scene.hotspots = [{ id: 'h1', yaw: 0, pitch: 0, type: 'info', title: 'A', description: '' }];
    const { rerender } = render(<Harness scenes={[scene]} activeSceneId="a" />);
    await waitFor(() => expect(currentInstance().createHotspot).toHaveBeenCalledTimes(1));

    const updated = {
      ...scene,
      hotspots: [
        { id: 'h1', yaw: 0.2, pitch: 0, type: 'info', title: 'A', description: '' },
        { id: 'h2', yaw: 1, pitch: 0, type: 'info', title: 'B', description: '' },
      ],
    } as TourScene;
    rerender(<Harness scenes={[updated]} activeSceneId="a" />);
    await waitFor(() => expect(currentInstance().createHotspot).toHaveBeenCalledTimes(3));
    expect(currentInstance().destroyHotspot).toHaveBeenCalled();
    expect(mockedEngine.__instances.length).toBe(1);
  });

  it('disables autorotate for autorotateEnabled=false scenes', async () => {
    const scene = makeScene('a');
    scene.autorotateEnabled = false;
    render(<Harness scenes={[scene]} activeSceneId="a" />);
    await waitFor(() => {
      expect(currentInstance().setAutorotate).toHaveBeenCalledWith(false, expect.any(Number));
    });
  });

  it('setAutorotate(true, speed) enables ThreePanoramaEngine autorotate in rad/sec', async () => {
    render(<Harness scenes={[makeScene('a')]} activeSceneId="a" />);
    await waitFor(() => expect(currentInstance().loadImage).toHaveBeenCalled());
    act(() => engine!.setAutorotate(true, 2));
    await waitFor(() => {
      expect(currentInstance().setAutorotate).toHaveBeenCalledWith(true, (2 * Math.PI) / 180);
    });
  });
});
