// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '@/types/types';

const mocks = vi.hoisted(() => ({
  fetchEventById: vi.fn(),
  incrementContentView: vi.fn(),
  navigate: vi.fn(),
  useParams: vi.fn(() => ({ id: 'event-1' })),
  t: (zh: string) => zh,
}));

vi.mock('@/lib/api', () => ({
  fetchEventById: mocks.fetchEventById,
  incrementContentView: mocks.incrementContentView,
  getUserInteractions: vi.fn(),
  toggleInteractionV2: vi.fn(),
  registerEvent: vi.fn(),
  cancelRegistration: vi.fn(),
  getUserRegistrations: vi.fn(),
  signInWithWechat: vi.fn(),
}));
vi.mock('@/contexts/I18nContext', () => ({ useI18n: () => ({ t: mocks.t, lang: 'zh' }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('react-router-dom', () => ({
  Link: ({ to, children }: { to: string; children: import('react').ReactNode }) => <a href={to}>{children}</a>,
  useParams: mocks.useParams,
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: '/events/event-1', search: '' }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/feedback', () => ({ notifyLoadFailed: vi.fn(), notifyActionFailed: vi.fn(), notifyNeedLogin: vi.fn() }));
vi.mock('@/components/common/ShareDialog', () => ({
  default: () => null,
  ShareButton: () => <button type="button">分享</button>,
}));

import EventDetailPage from './EventDetailPage';

afterEach(cleanup);

describe('EventDetailPage summary formatting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.incrementContentView.mockResolvedValue(undefined);
    mocks.fetchEventById.mockResolvedValue({
      id: 'event-1',
      title: '线下活动',
      title_en: '',
      summary: '活动介绍第一段\n活动介绍第二段',
      summary_en: '',
      city: '杭州',
      city_en: '',
      theme: '交流',
      theme_en: '',
      location: '社区空间',
      location_en: '',
      event_date: new Date(Date.now() + 86400000).toISOString(),
      event_end_date: new Date(Date.now() + 90000000).toISOString(),
      capacity: 10,
      show_on_home: true,
      registered: 0,
      base_registered: 0,
      registration_fields: [],
      likes: 0,
      favorites: 0,
      views: 0,
      base_likes: 0,
      base_favorites: 0,
      base_views: 0,
      sort_order: 0,
      created_at: new Date().toISOString(),
    } satisfies Partial<EventItem>);
  });

  it('preserves line breaks in the saved event summary', async () => {
    const { container } = render(<EventDetailPage />);
    await screen.findByRole('heading', { name: '线下活动' });

    expect(mocks.fetchEventById).toHaveBeenCalledWith('event-1');
    const summary = container.querySelector('p.text-pretty');
    expect(summary?.textContent).toBe('活动介绍第一段\n活动介绍第二段');
    expect(summary?.classList.contains('whitespace-pre-line')).toBe(true);
  });
});

