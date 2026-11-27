export function xyPercentsToYawPitch(xPercent: number, yPercent: number): { yaw: number; pitch: number } {
  const yaw = ((xPercent / 100) * 2 - 1) * Math.PI;
  const pitch = (0.5 - yPercent / 100) * Math.PI;
  return { yaw, pitch };
}

export function yawPitchToXYPercents(yaw: number, pitch: number): { xPercent: number; yPercent: number } {
  const xPercent = (((yaw / Math.PI + 1) / 2) * 100 + 100) % 100;
  const yPercent = Math.max(0, Math.min(100, (0.5 - pitch / Math.PI) * 100));
  return { xPercent, yPercent };
}
