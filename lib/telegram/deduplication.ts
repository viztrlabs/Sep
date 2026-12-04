const processedUpdateIds = new Set<number>();
const MAX_ENTRIES = 2000;

export function checkAndMarkProcessed(updateId: number): boolean {
  if (processedUpdateIds.has(updateId)) {
    return false;
  }
  if (processedUpdateIds.size >= MAX_ENTRIES) {
    const first = processedUpdateIds.values().next().value;
    if (first !== undefined) processedUpdateIds.delete(first);
  }
  processedUpdateIds.add(updateId);
  return true;
}
