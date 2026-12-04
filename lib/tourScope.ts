export interface TourScope {
  tourId?: string;
  slug?: string;
  experienceId?: string;
  projectId?: string;
  ownerId?: string;
  title?: string;
}

export function parseTourParams(searchParams: URLSearchParams): {
  scope: TourScope;
  isPublic: boolean;
} {
  const tour = searchParams.get('tour') || searchParams.get('tourId') || searchParams.get('id') || undefined;
  const slug = searchParams.get('slug') || undefined;
  const experienceId = searchParams.get('experience') || searchParams.get('experienceId') || undefined;
  const projectId = searchParams.get('project') || searchParams.get('projectId') || undefined;
  const isPublic = searchParams.get('public') === '1' || searchParams.get('public') === 'true';

  return {
    scope: {
      tourId: tour,
      slug: slug || tour,
      experienceId,
      projectId,
    },
    isPublic,
  };
}
