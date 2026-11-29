export interface TourScope {
  tourId?: string;
  slug?: string;
  experienceId?: string;
  projectId?: string;
  title?: string;
  ownerId?: string;
}

export interface ParsedTourParams {
  scope: TourScope;
  isPublic: boolean;
}

function cleanParam(value: string | null | undefined, maxLen = 128): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function parseTourParams(searchParams: URLSearchParams | Record<string, string | undefined>): ParsedTourParams {
  const get = (key: string): string | undefined => {
    if (searchParams instanceof URLSearchParams) {
      return cleanParam(searchParams.get(key));
    }
    return cleanParam(searchParams?.[key]);
  };

  const tourParam = get('tour') || get('tourId') || get('id') || get('slug');
  const experienceId = get('experience') || get('experienceId');
  const projectId = get('project') || get('projectId');
  const title = get('title');
  const publicFlag = get('public');

  const scope: TourScope = {
    tourId: tourParam,
    slug: tourParam,
    experienceId,
    projectId,
    title,
  };

  return {
    scope,
    isPublic: publicFlag === '1' || publicFlag === 'true',
  };
}
