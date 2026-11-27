'use client';

export function useRealtime(_channel?: string, _cb?: (...args: any[]) => void) {
  return { connected: false, status: 'idle' };
}

export function useAdminRealtime(_cb?: (...args: any[]) => void) {
  return useRealtime('admin', _cb);
}

export function useProjectRealtime(_projectId?: string, _cb?: (...args: any[]) => void) {
  return useRealtime('project', _cb);
}

export function useExperienceRealtime(_experienceId?: string, _cb?: (...args: any[]) => void) {
  return useRealtime('experience', _cb);
}

export function useActivityRealtime(_projectId?: string, _cb?: (...args: any[]) => void) {
  return useRealtime('activity', _cb);
}

export function useDeliverableRealtime(_projectId?: string, _cb?: (...args: any[]) => void) {
  return useRealtime('deliverable', _cb);
}

export function useFeedbackRealtime(_projectId?: string, _cb?: (...args: any[]) => void) {
  return useRealtime('feedback', _cb);
}
