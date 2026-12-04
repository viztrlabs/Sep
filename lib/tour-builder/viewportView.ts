export interface ViewportViewState {
  yaw: number;
  pitch: number;
  fov: number;
}

let currentViewportView: ViewportViewState = {
  yaw: 0,
  pitch: 0,
  fov: Math.PI / 2,
};

export function getViewportView(): ViewportViewState {
  return { ...currentViewportView };
}

export function setViewportView(view: Partial<ViewportViewState>): ViewportViewState {
  currentViewportView = {
    yaw: view.yaw ?? currentViewportView.yaw,
    pitch: view.pitch ?? currentViewportView.pitch,
    fov: view.fov ?? currentViewportView.fov,
  };
  return { ...currentViewportView };
}
