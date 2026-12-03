import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  limit: vi.fn(),
  upsert: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock('@/db/supabase', () => ({ supabase: { from: mocks.from } }));

import { saveProject } from './api';

describe('saveProject idempotent create', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({
      select: mocks.select,
      upsert: mocks.upsert,
      insert: mocks.insert,
      update: mocks.update,
    });
    mocks.select.mockReturnValue({ limit: mocks.limit, eq: mocks.eq });
    mocks.limit.mockResolvedValue({ error: null });
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.eq.mockReturnValue({ error: null, maybeSingle: mocks.maybeSingle });
    mocks.maybeSingle.mockResolvedValue({ data: { id: 'stable-project-id' }, error: null });
    mocks.update.mockReturnValue({ eq: mocks.eq });
  });

  it('inserts a new project without reading protected content columns', async () => {
    await saveProject({ id: 'stable-project-id' }, { idempotentCreate: true });

    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'stable-project-id' }));
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('treats an existing id as a successful retry', async () => {
    mocks.insert.mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate key' } });
    await expect(saveProject({ id: 'stable-project-id' }, { idempotentCreate: true })).resolves.toBeUndefined();
    expect(mocks.select).toHaveBeenCalledWith('id');
    expect(mocks.eq).toHaveBeenCalledWith('id', 'stable-project-id');
  });

  it('still reports unrelated insert failures', async () => {
    const error = { code: '42501', message: 'permission denied' };
    mocks.insert.mockResolvedValueOnce({ error });
    await expect(saveProject({ id: 'stable-project-id' }, { idempotentCreate: true })).rejects.toEqual(error);
  });
});
