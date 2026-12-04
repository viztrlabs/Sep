'use client';

import { useEffect } from 'react';

export function useAdminRealtime(onEvent?: (payload?: any) => void) {
  useEffect(() => {
    void onEvent;
    return () => {};
  }, [onEvent]);
}

export function useExperienceRealtime(
  projectId: string,
  onEvent?: (payload?: any) => void
) {
  useEffect(() => {
    if (!projectId) return;
    void onEvent;
    return () => {};
  }, [projectId, onEvent]);
}

export function useProjectRealtime(
  projectId: string,
  onEvent?: (payload?: any) => void
) {
  useEffect(() => {
    if (!projectId) return;
    void onEvent;
    return () => {};
  }, [projectId, onEvent]);
}
