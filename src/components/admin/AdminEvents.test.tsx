// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '@/types/types';

const mocks = vi.hoisted(() => ({
  fetchEvents: vi.fn(),
  saveEvent: vi.fn(),
  deleteEvent: vi.fn(),
  fetchEventFilterOptions: vi.fn(),
  isShowOnHomeReady: vi.fn(),
  isBaseRegisteredReady: vi.fn(),
  isEventRegistrationFieldsReady: vi.fn(),
  getEventRegistrationExport: vi.fn(),
  navigate: vi.fn(),
  profile: { role: 'admin' },
  t: (zh: string) => zh,
}));

vi.mock('@/lib/api', () => ({
  fetchEvents: mocks.fetchEvents,
  saveEvent: mocks.saveEvent,
  deleteEvent: mocks.deleteEvent,
  fetchEventFilterOptions: mocks.fetchEventFilterOptions,
  isShowOnHomeReady: mocks.isShowOnHomeReady,
  isBaseRegisteredReady: mocks.isBaseRegisteredReady,
  isEventRegistrationFieldsReady: mocks.isEventRegistrationFieldsReady,
  getEventRegistrationExport: mocks.getEventRegistrationExport,
}));
vi.mock('@/db/supabase', () => ({
  supabase: {
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: vi.fn(),
  },
}));
vi.mock('@/contexts/I18nContext', () => ({ useI18n: () => ({ t: mocks.t, lang: 'zh' }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: mocks.profile }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('xlsx', () => ({ utils: { aoa_to_sheet: vi.fn(), book_new: vi.fn(), book_append_sheet: vi.fn() }, writeFile: vi.fn() }));
vi.mock('@/components/common/FileUploadField', () => ({ default: () => null }));

import AdminEvents from './AdminEvents';

afterEach(cleanup);

describe('AdminEvents base registration count', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchEvents.mockResolvedValue([]);
    mocks.saveEvent.mockResolvedValue(undefined);
    mocks.fetchEventFilterOptions.mockResolvedValue([]);
    mocks.isShowOnHomeReady.mockResolvedValue(true);
    mocks.isBaseRegisteredReady.mockResolvedValue(true);
    mocks.isEventRegistrationFieldsReady.mockResolvedValue(true);
  });

  it('lets an admin save a base registration count', async () => {
    render(<AdminEvents />);
    fireEvent.click(await screen.findByRole('button', { name: '新建活动' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getAllByRole('textbox')[0], { target: { value: 'AI线下交流' } });
    fireEvent.change(within(dialog).getByLabelText(/基础报名人数/), { target: { value: '12' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() => expect(mocks.saveEvent).toHaveBeenCalledWith(expect.objectContaining({ base_registered: 12 })));
  });

  it('does not send the loaded online registration count when saving an edited event', async () => {
    const start = new Date(Date.now() + 7 * 86400000);
    const event: EventItem = {
      id: 'event-1',
      title: 'AI线下交流',
      title_en: '',
      summary: '',
      summary_en: '',
      cover_url: '',
      video_url: '',
      city: '杭州',
      city_en: '',
      theme: '交流',
      theme_en: '',
      location: '社区空间',
      location_en: '',
      event_date: start.toISOString(),
      event_end_date: new Date(start.getTime() + 2 * 3600000).toISOString(),
      capacity: 50,
      show_on_home: true,
      base_registered: 0,
      registered: 7,
      likes: 0,
      favorites: 0,
      views: 0,
      base_likes: 0,
      base_favorites: 0,
      base_views: 0,
      sort_order: 0,
      created_at: new Date().toISOString(),
    };
    mocks.fetchEvents.mockResolvedValue([event]);
    render(<AdminEvents />);

    const row = (await screen.findByText(event.title)).closest('tr');
    if (!row) throw new Error('Event row not found');
    fireEvent.click(within(row).getAllByRole('button')[1]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() => expect(mocks.saveEvent).toHaveBeenCalled());
    expect(mocks.saveEvent.mock.calls[0][0]).not.toHaveProperty('registered');
  });

  it('disables the base count until the Supabase migration is available', async () => {
    mocks.isBaseRegisteredReady.mockResolvedValue(false);
    render(<AdminEvents />);
    fireEvent.click(await screen.findByRole('button', { name: '新建活动' }));
    const dialog = await screen.findByRole('dialog');

    await waitFor(() => expect(within(dialog).getByLabelText(/基础报名人数/)).toHaveProperty('disabled', true));
    expect(within(dialog).getByText('基础报名人数需要先更新 Supabase 数据库后才能编辑。')).toBeTruthy();
  });
});
