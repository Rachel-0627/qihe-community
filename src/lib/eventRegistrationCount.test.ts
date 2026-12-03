import { describe, expect, it } from 'vitest';
import { getEventRegistrationCount, getEventRegistrationProgress } from './eventRegistrationCount';

describe('getEventRegistrationCount', () => {
  it('adds online registrations to the admin-set base count', () => {
    expect(getEventRegistrationCount(0, 12)).toBe(12);
    expect(getEventRegistrationCount(1, 12)).toBe(13);
    expect(getEventRegistrationCount(0, 12)).toBe(12);
  });

  it('keeps legacy event counts when the base count column is unavailable', () => {
    expect(getEventRegistrationCount(4, undefined)).toBe(4);
  });
});

describe('getEventRegistrationProgress', () => {
  it('shows percentages above the target while keeping the progress bar full', () => {
    expect(getEventRegistrationProgress(11, 10)).toEqual({ percentage: 110, progress: 100 });
  });

  it('returns zero progress when no target is set', () => {
    expect(getEventRegistrationProgress(11, 0)).toEqual({ percentage: 0, progress: 0 });
  });
});
