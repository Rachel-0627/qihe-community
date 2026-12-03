export function getEventRegistrationCount(
  registered: number | null | undefined,
  baseRegistered: number | null | undefined = 0,
): number {
  return Math.max(0, registered ?? 0) + Math.max(0, baseRegistered ?? 0);
}
