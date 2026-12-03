import { describe, expect, it } from 'vitest';
import { getEventRegistrationCount } from './eventRegistrationCount';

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
