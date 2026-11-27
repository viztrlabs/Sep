export function maskSecret(value?: string | null, visibleChars = 4): string {
  if (!value) return '';
  if (value.length <= visibleChars) return '•'.repeat(value.length);
  return `${'•'.repeat(Math.min(12, value.length - visibleChars))}${value.slice(-visibleChars)}`;
}
