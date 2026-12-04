'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import type { GTMPageRule } from '@/lib/super-admin-store-types';

interface GTMConfig {
  containerId: string;
  isEnabled: boolean;
  defaultRule: 'include_all' | 'exclude_all';
  pageRules: GTMPageRule[];
}

/**
 * Lightweight layout injector that reads persisted GTM settings from `/api/gtm/config`
 * and injects the Google Tag Manager `<script>` tag into `<head>` on enabled public routes.
 */
export function TagManagerInjector() {
  const pathname = usePathname();
  const configRef = useRef<GTMConfig | null>(null);
  const scriptInjectedRef = useRef<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    async function evaluateAndInject() {
      try {
        if (!configRef.current) {
          const res = await fetch('/api/gtm/config', { cache: 'no-store' });
          const contentType = res.headers.get('content-type') || '';
          if (!res.ok || !contentType.includes('application/json')) {
            return;
          }
          const data = await res.json();
          if (data?.success && data?.data) {
            configRef.current = data.data;
          }
        }

        const config = configRef.current;
        if (!config || !config.isEnabled || !config.containerId) {
          return;
        }

        const rules = config.pageRules || [];
        const currentPath = pathname || '/';

        let isPageEnabled = config.defaultRule === 'include_all';
        const matchingRule = rules.find((r) => {
          if (r.path === currentPath) return true;
          if (r.path !== '/' && currentPath.startsWith(r.path)) return true;
          return false;
        });

        if (matchingRule) {
          isPageEnabled = Boolean(matchingRule.enabled);
        }

        if (!isPageEnabled) {
          if (typeof window !== 'undefined' && (window as any).dataLayer) {
            (window as any).dataLayer.push({
              event: 'gtm_suppressed_for_route',
              path: currentPath,
            });
          }
          return;
        }

        if (!scriptInjectedRef.current && isMounted) {
          (window as any).dataLayer = (window as any).dataLayer || [];
          const dataLayer = (window as any).dataLayer as unknown[];
          dataLayer.push(['js', new Date()]);

          if (!document.getElementById('gtm-injected-script')) {
            const script = document.createElement('script');
            script.async = true;
            script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(config.containerId)}`;
            script.id = 'gtm-injected-script';
            document.head.appendChild(script);
          }

          scriptInjectedRef.current = true;
        } else if (scriptInjectedRef.current && typeof window !== 'undefined' && (window as any).dataLayer) {
          (window as any).dataLayer.push({
            event: 'pageview',
            page: currentPath,
          });
        }
      } catch (err) {
        console.error('Failed to initialize Google Tag Manager:', err);
      }
    }

    void evaluateAndInject();

    return () => {
      isMounted = false;
    };
  }, [pathname]);

  return null;
}

export default TagManagerInjector;
