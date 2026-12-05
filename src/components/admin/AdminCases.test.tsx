// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchCases: vi.fn(),
  fetchCategories: vi.fn(),
  deleteCases: vi.fn(),
  bulkUpdateCases: vi.fn(),
  isShowOnHomeReady: vi.fn(),
  navigate: vi.fn(),
  t: (zh: string) => zh,
  profile: { role: 'admin' },
}));

vi.mock('@/lib/api', () => ({ ...mocks, fetchCaseById: vi.fn(), saveCase: vi.fn(), deleteCase: vi.fn(), toggleCasePinned: vi.fn() }));
vi.mock('@/contexts/I18nContext', () => ({ useI18n: () => ({ t: mocks.t, lang: 'zh' }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: mocks.profile }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/lib/documentImport', () => ({ importMarkdown: vi.fn(), importDocx: vi.fn(), importPdf: vi.fn() }));
vi.mock('@/components/editor/ImmersiveEditor', () => ({ default: () => null }));
vi.mock('@/components/common/FileUploadField', () => ({ default: () => null }));

import AdminCases from './AdminCases';

describe('AdminCases batch actions', () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchCases.mockResolvedValue([
      { id: 'a', title: '案例甲', is_pinned: false, show_on_home: true },
      { id: 'b', title: '案例乙', is_pinned: false, show_on_home: true },
      { id: 'c', title: '案例丙', is_pinned: false, show_on_home: true },
    ]);
    mocks.fetchCategories.mockResolvedValue([{ id: 'cat', name: '教程' }]);
    mocks.isShowOnHomeReady.mockResolvedValue(true);
  });

  it('requires confirmation and deletes only the checked cases', async () => {
    mocks.deleteCases.mockResolvedValue(['a', 'c']);
    render(<AdminCases />);
    const first = await screen.findByRole('checkbox', { name: '选择案例 案例甲' });
    expect(screen.getByRole('button', { name: '批量删除' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(first);
    fireEvent.click(screen.getByRole('checkbox', { name: '选择案例 案例丙' }));
    fireEvent.click(screen.getByRole('button', { name: '批量删除' }));
    const confirmation = screen.getByRole('alertdialog', { name: '确认删除 2 个案例' });
    expect(mocks.deleteCases).not.toHaveBeenCalled();
    fireEvent.click(within(confirmation).getByRole('button', { name: '取消' }));
    expect(mocks.deleteCases).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '批量删除' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: '确认删除' }));
    await waitFor(() => expect(screen.queryByText('案例甲')).toBeNull());
    expect(mocks.deleteCases).toHaveBeenCalledExactlyOnceWith(['a', 'c']);
    expect(screen.getByText('案例乙')).toBeTruthy();
  });

  it('selects the visible list and only sends the category and selected display settings', async () => {
    mocks.bulkUpdateCases.mockResolvedValue(['a', 'b', 'c']);
    render(<AdminCases />);
    await screen.findByText('案例甲');
    const all = screen.getByRole('checkbox', { name: '全选当前列表案例' });
    fireEvent.click(all);
    expect(all.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: '批量编辑' }));
    const editor = within(screen.getByRole('dialog', { name: '批量编辑 3 个案例' }));
    const apply = editor.getByRole('button', { name: '应用修改' });
    expect(apply.hasAttribute('disabled')).toBe(true);
    fireEvent.change(editor.getByRole('combobox', { name: '分类' }), { target: { value: 'none' } });
    fireEvent.change(editor.getByRole('combobox', { name: '置顶展示' }), { target: { value: 'yes' } });
    fireEvent.click(apply);
    await waitFor(() => expect(screen.getAllByText('已置顶')).toHaveLength(3));
    expect(mocks.bulkUpdateCases).toHaveBeenCalledExactlyOnceWith(['a', 'b', 'c'], { category_id: null, is_pinned: true });
  });
});
