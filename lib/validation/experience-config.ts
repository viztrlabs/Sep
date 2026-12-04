export interface ExperienceConfigValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: Record<string, any>;
}

export function validateExperienceConfig(
  input: unknown
): ExperienceConfigValidationResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Config must be a JSON object'] };
  }
  return {
    valid: true,
    errors: [],
    sanitized: input as Record<string, any>,
  };
}
