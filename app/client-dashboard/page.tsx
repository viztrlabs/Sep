import { redirect } from 'next/navigation';

/**
 * Legacy /client-dashboard entry consolidated into the unified VizTR Client & Experience Portal.
 * Middleware preserves the /client-access gate for unauthenticated visitors.
 */
export default function LegacyClientDashboardRedirectPage() {
  redirect('/app/client');
}