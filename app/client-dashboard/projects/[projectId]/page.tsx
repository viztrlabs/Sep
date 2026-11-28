import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import ProjectDetailClient from './ProjectDetailClient';
import { INITIAL_MANAGED_PROJECTS } from '@/lib/projects-data';
import {
  isFrontendPreviewEnabled,
  isValidPreviewRole,
  PREVIEW_ROLE_COOKIE,
} from '@/lib/frontend/preview-session';

interface PageProps {
  params: Promise<{ projectId: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { projectId } = await params;
  return {
    title: `Project ${projectId} | VizTR Client Dashboard`,
    description: `View project details, files, feedback, and approvals for ${projectId}`,
  };
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { projectId } = await params;
  const session = await getServerSession(authOptions);
  const cookieStore = await cookies();
  const previewRoleCookie = isFrontendPreviewEnabled()
    ? cookieStore.get(PREVIEW_ROLE_COOKIE)?.value
    : undefined;
  const hasPreviewSession = isValidPreviewRole(previewRoleCookie);

  if (!session?.user?.email && !hasPreviewSession) {
    redirect('/client-access');
  }

  const userEmail = session?.user?.email || 'elena@kengopartners.studio';
  const userRole = (session?.user as any)?.role || previewRoleCookie || 'client';

  const matched =
    INITIAL_MANAGED_PROJECTS.find(
      (p) =>
        p.id === projectId &&
        (userRole !== 'client' ||
          hasPreviewSession ||
          p.clientEmail.toLowerCase() === userEmail.toLowerCase())
    ) ?? (hasPreviewSession ? INITIAL_MANAGED_PROJECTS[0] : null);

  if (!matched) {
    redirect('/client-dashboard?error=project_not_found');
  }

  return <ProjectDetailClient initialProject={matched} userEmail={userEmail} userRole={userRole} />;
}