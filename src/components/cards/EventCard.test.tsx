// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '@/types/types';

vi.mock('@/contexts/I18nContext', () => ({ useI18n: () => ({ t: (zh: string) => zh, lang: 'zh' }) }));
vi.mock('react-router-dom', () => ({
  Link: ({ to, children }: { to: string; children: import('react').ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock('./MediaFrame', () => ({
  default: ({ children }: { children?: import('react').ReactNode }) => <div data-testid="event-cover">{children}</div>,
}));
vi.mock('./InteractionButton', () => ({ default: () => null }));
vi.mock('@/components/common/ShareDialog', () => ({ default: () => null }));

import EventCard from './EventCard';

afterEach(cleanup);

describe('EventCard status tag', () => {
  it('shows an event at its target as open and places the tag below the cover', () => {
    const event = {
      id: 'event-1',
      title: 'AI 社区线下活动',
      summary: '活动简介',
      event_date: new Date(Date.now() + 86400000).toISOString(),
      event_end_date: new Date(Date.now() + 90000000).toISOString(),
      capacity: 10,
      registered: 10,
      base_registered: 0,
    } as EventItem;

    render(<EventCard item={event} />);

    const cover = screen.getByTestId('event-cover');
    const status = screen.getByText('报名中');
    expect(cover.contains(status)).toBe(false);
    expect(cover.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

