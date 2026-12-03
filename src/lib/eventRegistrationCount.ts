export function getEventRegistrationCount(
  registered: number | null | undefined,
  baseRegistered: number | null | undefined = 0,
): number {
  return Math.max(0, registered ?? 0) + Math.max(0, baseRegistered ?? 0);
}

export function getEventRegistrationProgress(
  registeredCount: number,
  targetCount: number,
): { percentage: number; progress: number } {
  if (targetCount <= 0) return { percentage: 0, progress: 0 };

  const percentage = Math.round((registeredCount / targetCount) * 100);
  return { percentage, progress: Math.min(100, percentage) };
}
