/**
 * PanoramaPreview hotspot anchoring tests (ThreePanoramaEngine / SPHR).
 *
 * Hotspots are stored in equirect IMAGE coordinates (xPercent/yPercent of the
 * flat 360 image — see lib/marzipano/coords.ts) and must be PROJECTED to
 * screen pixels for display, so they stay glued to the scene as the camera
 * rotates. Placement clicks must be UNPROJECTED the same way so the stored
 * coordinates match the world position the artist clicked.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import PanoramaPreview from '@/components/editor/PanoramaPreview';
import { yawPitchToXYPercents } from '@/lib/marzipano/coords';

jest.mock('@/lib/xr/three-panorama-engine', () => {
  const listeners: Array<(view: { yaw: number; pitch: number; fov: number }) => void> = [];
  const coordinatesToScreen = jest.fn(() => ({ x: 123, y: 45 }) as { x: number; y: number } | null);
  const screenToCoordinates = jest.fn(() => ({ yaw: Math.PI / 2, pitch: 0 }) as { yaw: number; pitch: number } | null);
  const loadImage = jest.fn(() => Promise.resolve());
  const setView = jest.fn();
  const zoomBy = jest.fn();
  const destroy = jest.fn();

  class ThreePanoramaEngine {
    coordinatesToScreen = coordinatesToScreen;
    screenToCoordinates = screenToCoordinates;
    loadImage = loadImage;
    setView = setView;
    zoomBy = zoomBy;
    destroy = destroy;
    getView = jest.fn(() => ({ yaw: 0, pitch: 0, fov: Math.PI / 2 }));
    onViewChange = jest.fn((cb: (view: { yaw: number; pitch: number; fov: number }) => void) => {
      listeners.push(cb);
      return () => {
        const idx = listeners.indexOf(cb);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    });
    constructor(_container: HTMLElement) {}
  }

  return {
    ThreePanoramaEngine,
    __listeners: listeners,
    __mocks: { coordinatesToScreen, screenToCoordinates, loadImage, setView, zoomBy, destroy },
  };
});

const mockedEngine: any = jest.requireMock('@/lib/xr/three-panorama-engine');

const baseRect = {
  left: 0,
  top: 0,
  width: 800,
  height: 400,
  right: 800,
  bottom: 400,
  x: 0,
  y: 0,
  toJSON: () => ({}),
};

let origGetBCR: typeof Element.prototype.getBoundingClientRect;
beforeAll(() => {
  origGetBCR = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = () => baseRect as DOMRect;
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = origGetBCR;
});

const hotspot = {
  id: 'h1',
  xPercent: 75,
  yPercent: 50,
  title: 'Door',
  type: 'room_link' as const,
};

const waitForReady = async () => {
  await waitFor(() => {
    expect(screen.getByTitle('Door')).toBeInTheDocument();
  });
};

describe('PanoramaPreview hotspot anchoring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedEngine.__listeners.length = 0;
    mockedEngine.__mocks.coordinatesToScreen.mockReturnValue({ x: 123, y: 45 });
    mockedEngine.__mocks.screenToCoordinates.mockReturnValue({ yaw: Math.PI / 2, pitch: 0 });
    mockedEngine.__mocks.loadImage.mockResolvedValue(undefined);
  });

  it('positions markers from sphere projection (pixels), not screen percents', async () => {
    render(<PanoramaPreview panoramaUrl="https://x/pano.jpg" hotspots={[hotspot]} />);
    const marker = await screen.findByTitle('Door');
    expect(marker.style.left).toBe('123px');
    expect(marker.style.top).toBe('45px');
  });

  it('repositions markers when the camera view changes', async () => {
    render(<PanoramaPreview panoramaUrl="https://x/pano.jpg" hotspots={[hotspot]} />);
    await waitForReady();

    mockedEngine.__mocks.coordinatesToScreen.mockReturnValue({ x: 77, y: 33 });
    act(() => {
      for (const cb of mockedEngine.__listeners) {
        cb({ yaw: 0.2, pitch: 0.1, fov: Math.PI / 2 });
      }
    });

    await waitFor(() => {
      expect(screen.getByTitle('Door').style.left).toBe('77px');
      expect(screen.getByTitle('Door').style.top).toBe('33px');
    });
  });

  it('hides markers that are behind the camera', async () => {
    mockedEngine.__mocks.coordinatesToScreen.mockReturnValue(null);
    render(<PanoramaPreview panoramaUrl="https://x/pano.jpg" hotspots={[hotspot]} />);
    await waitFor(() => {
      expect(mockedEngine.__mocks.coordinatesToScreen).toHaveBeenCalled();
    });
    expect(screen.queryByTitle('Door')).not.toBeInTheDocument();
  });

  it('places new hotspots at the clicked WORLD position (unprojected), not screen percent', async () => {
    const onRequestAddHotspot = jest.fn();
    const { container } = render(
      <PanoramaPreview
        panoramaUrl="https://x/pano.jpg"
        hotspots={[]}
        addMode
        onRequestAddHotspot={onRequestAddHotspot}
      />,
    );
    const panoContainer = container.querySelector('div.bg-black')!;
    expect(panoContainer).toBeTruthy();

    await waitFor(() => {
      expect(screen.queryByText('Initializing 360° viewer…')).not.toBeInTheDocument();
    });

    // Click at screen (400, 200) — screenToCoordinates returns yaw=PI/2, pitch=0 -> (75, 50).
    fireEvent.click(panoContainer, { clientX: 400, clientY: 200 });
    const expected = yawPitchToXYPercents(Math.PI / 2, 0);
    expect(onRequestAddHotspot).toHaveBeenCalledWith(
      Math.round(expected.xPercent * 10) / 10,
      Math.round(expected.yPercent * 10) / 10,
    );
  });

  it('persists equirect coords while dragging a marker', async () => {
    mockedEngine.__mocks.screenToCoordinates.mockReturnValue({ yaw: 0.5, pitch: -0.1 });
    const onHotspotPositionChange = jest.fn();
    render(
      <PanoramaPreview
        panoramaUrl="https://x/pano.jpg"
        hotspots={[hotspot]}
        onHotspotPositionChange={onHotspotPositionChange}
      />,
    );
    const marker = await screen.findByTitle('Door');

    fireEvent.pointerDown(marker, { pointerId: 1, clientX: 123, clientY: 45 });
    fireEvent.pointerMove(marker, { pointerId: 1, clientX: 600, clientY: 300 });

    const expected = yawPitchToXYPercents(0.5, -0.1);
    expect(onHotspotPositionChange).toHaveBeenCalledWith(
      'h1',
      Math.round(expected.xPercent * 10) / 10,
      Math.round(expected.yPercent * 10) / 10,
    );
  });
});