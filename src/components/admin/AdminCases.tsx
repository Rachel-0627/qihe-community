import { useState, useEffect, useCallback, useMemo, useId, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '@/contexts/I18nContext';
import { useAuth } from '@/contexts/AuthContext';
import { fetchCases, fetchCaseById, fetchCategories, saveCase, deleteCase, deleteCases, bulkUpdateCases, isShowOnHomeReady, type BulkCasePatch } from '@/lib/api';
import { importMarkdown, importDocx, importPdf, type ImportResult } from '@/lib/documentImport';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Pencil, Trash2, Plus, Pin } from 'lucide-react';
import ImmersiveEditor, { type ImmersiveEditorApi } from '@/components/editor/ImmersiveEditor';
import FileUploadField from '@/components/common/FileUploadField';
import NumberField from '@/components/admin/NumberField';
import { toggleCasePinned } from '@/lib/api';
import { loadDraft, saveDraft, useLocalDraft } from '@/lib/useLocalDraft';
import AdminWritingDialog from '@/components/admin/AdminWritingDialog';
import { totalCount } from '@/lib/utils';
import type { CaseItem, Category } from '@/types/types';

const UNCHANGED = 'unchanged';
const bulkDefaults = { category: UNCHANGED, pinned: UNCHANGED, home: UNCHANGED };

const emptyCase = (): Partial<CaseItem> => ({
  title: '', title_en: '', summary: '', summary_en: '', cover_url: '', video_url: '',
  category_id: null, author: '', author_en: '', is_featured: false, is_pinned: false, sort_order: 0, show_on_home: true,
  content: '', content_en: '',
  likes: 0, favorites: 0, views: 0,
  base_likes: 0, base_favorites: 0, base_views: 0,
});

export default function AdminCases({ resumeEditor, onEditorChange }: {
  resumeEditor?: string | null;
  onEditorChange?: (id: string | null) => void;
} = {}) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { profile, user } = useAuth();

  const [cases, setCases] = useState<CaseItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<CaseItem> | null>(null);
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkAction, setBulkAction] = useState<'edit' | 'delete' | null>(null);
  const [bulkEdit, setBulkEdit] = useState(bulkDefaults);
  const [bulkSaving, setBulkSaving] = useState(false);
  const bulkBusy = useRef(false);
  // 数据库迁移未执行时，这个开关存不进去，置灰并说明原因，避免静默失效
  const [homeToggleReady, setHomeToggleReady] = useState(true);
  const editorRef = useRef<ImmersiveEditorApi>(null);
  const writingWorkspaceId = useId();
  const draftType = user ? `case-${user.id}` : 'case';
  const initialEditing = useRef<Partial<CaseItem> | null>(null);
  const draftId = editing?.id || 'new';
  const draftKey = useMemo(() => ({ type: draftType, id: draftId }), [draftType, draftId]);
  const openedEditor = useRef<string | null>(null);

  const { clearDraft: clearCaseDraft } = useLocalDraft<Partial<CaseItem>>(
    draftKey,
    editing || {},
    (draft) => setEditing((prev) => (prev ? { ...prev, ...draft } : prev)),
    open && editing !== initialEditing.current,
    { restore: false, flushOnLeave: true },
  );

  useEffect(() => {
    isShowOnHomeReady().then(setHomeToggleReady).catch(() => setHomeToggleReady(false));
  }, []);

  useEffect(() => {
    if (profile && profile.role !== 'admin') { navigate('/', { replace: true }); return; }
    Promise.all([fetchCases(), fetchCategories('case')])
      .then(([c, cat]) => { setCases(c); setCategories(cat); })
      .catch(() => toast.error(t('加载失败', 'Load failed')))
      .finally(() => setLoading(false));
  }, [profile, navigate, t]);

  const showEditor = useCallback((item?: CaseItem) => {
    const id = item?.id || 'new';
    const saved = loadDraft<Partial<CaseItem>>({ type: draftType, id });
    const initial = { ...(item ?? emptyCase()), ...saved, id: item?.id };
    initialEditing.current = initial;
    setEditing(initial);
    setOpen(true);
    openedEditor.current = id;
  }, [draftType]);
  const openNew = () => { showEditor(); onEditorChange?.('new'); };
  const openEdit = (item: CaseItem) => { showEditor(item); onEditorChange?.(item.id); };
  useEffect(() => {
    if (!resumeEditor || loading || open || openedEditor.current === resumeEditor) return;
    if (resumeEditor === 'new') {
      showEditor();
      return;
    }
    const item = cases.find(({ id }) => id === resumeEditor);
    if (item) {
      showEditor(item);
      return;
    }
    let cancelled = false;
    void fetchCaseById(resumeEditor).then((result) => {
      if (cancelled) return;
      if (!result) throw new Error('Case no longer exists');
      showEditor(result);
    }).catch(() => {
      if (!cancelled) toast.error(t('案例加载失败，请刷新重试', 'Failed to load the case. Refresh and retry.'));
    });
    return () => { cancelled = true; };
  }, [cases, loading, open, resumeEditor, showEditor, t]);

  const closeEditor = useCallback(() => {
    setOpen(false);
    setEditing(null);
    onEditorChange?.(null);
  }, [onEditorChange]);

  const handleTogglePinned = async (item: CaseItem) => {
    const nextPinned = !item.is_pinned;
    try {
      await toggleCasePinned(item.id, nextPinned);
      setCases((prev) => prev.map((c) => c.id === item.id ? { ...c, is_pinned: nextPinned } : c));
      toast.success(nextPinned ? t('已置顶', 'Pinned to top') : t('已取消置顶', 'Unpinned'));
    } catch {
      toast.error(t('操作失败', 'Operation failed'));
    }
  };

  const handleImportFile = useCallback(async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.docx,.pdf,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf';
    input.multiple = true;
    input.onchange = async (e) => {
      const files = Array.from((e.target as HTMLInputElement).files || []);
      if (files.length === 0) return;
      const doc = files.find((f) => !f.type.startsWith('image/'));
      const sidecars = files.filter((f) => f.type.startsWith('image/'));
      if (!doc) {
        toast.error('请选择一个 Markdown、Word 或 PDF 文件');
        return;
      }
      try {
        const ext = doc.name.split('.').pop()?.toLowerCase() || '';
        const folder = `cases/${editing?.id || 'new'}`;
        let result: ImportResult;
        if (ext === 'md' || ext === 'markdown' || doc.type === 'text/markdown') {
          result = await importMarkdown(doc, folder, sidecars);
        } else if (ext === 'docx') {
          result = await importDocx(doc, folder);
        } else if (ext === 'pdf') {
          result = await importPdf(doc, folder);
        } else {
          toast.error('仅支持 Markdown、Word、PDF 文件');
          return;
        }
        editorRef.current?.setHTML(result.content);
        setEditing((prev) => prev ? { ...prev, content: result.content } : prev);
        if (result.missingImages.length > 0) {
          toast.warning(`缺少图片文件：${result.missingImages.join(', ')}`);
        }
        if (result.failedUploads.length > 0) {
          toast.warning(`部分图片上传失败：${result.failedUploads.join(', ')}`);
        }
        if (result.uploadedImages > 0) {
          toast.success(`已导入并上传 ${result.uploadedImages} 张图片`);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '导入失败');
      }
    };
    input.click();
  }, [editing?.id]);

  const handleSave = useCallback(async () => {
    if (!editing) return;
    if (!editing.title?.trim()) { toast.error(t('请填写标题', 'Title is required')); return; }
    const toInt = (n: unknown) => Math.max(0, Math.floor(Number(n) || 0));
    const payload = {
      ...editing,
      category_id: editing.category_id?.trim() || null,
      base_likes: toInt(editing.base_likes),
      base_favorites: toInt(editing.base_favorites),
      base_views: toInt(editing.base_views),
    };
    try {
      await saveCase(payload);
      clearCaseDraft();
      toast.success(t('保存成功', 'Saved successfully'));
      closeEditor();
      // 乐观更新：先立即刷新本地数据，避免数据库主从延迟导致列表未变
      if (payload.id) {
        setCases((prev) =>
          prev.map((c) =>
            c.id === payload.id
              ? { ...c, base_likes: payload.base_likes, base_favorites: payload.base_favorites, base_views: payload.base_views }
              : c
          )
        );
      }
      const data = await fetchCases();
      setCases(data);
    } catch { toast.error(t('保存失败', 'Save failed')); }
  }, [editing, t, clearCaseDraft, closeEditor]);

  const handleDelete = async (id: string) => {
    try {
      await deleteCase(id);
      toast.success(t('已删除', 'Deleted'));
      setCases((prev) => prev.filter((c) => c.id !== id));
      setSelectedIds((prev) => new Set([...prev].filter((selected) => selected !== id)));
    } catch { toast.error(t('删除失败', 'Delete failed')); }
  };

  const selectedCases = cases.filter(({ id }) => selectedIds.has(id));
  const selectedCount = selectedCases.length;
  const allSelected = selectedCount > 0 && selectedCount === cases.length;

  const patch: BulkCasePatch = {};
  if (bulkEdit.category !== UNCHANGED) patch.category_id = bulkEdit.category === 'none' ? null : bulkEdit.category;
  if (bulkEdit.pinned !== UNCHANGED) patch.is_pinned = bulkEdit.pinned === 'yes';
  if (homeToggleReady && bulkEdit.home !== UNCHANGED) patch.show_on_home = bulkEdit.home === 'yes';
  const hasChanges = Object.keys(patch).length > 0;

  const runBulkAction = async (action: 'edit' | 'delete') => {
    const ids = selectedCases.map(({ id }) => id);
    if (bulkBusy.current || !ids.length || (action === 'edit' && !hasChanges)) return;
    bulkBusy.current = true;
    setBulkSaving(true);
    try {
      const affected = new Set(action === 'delete' ? await deleteCases(ids) : await bulkUpdateCases(ids, patch));
      if (!affected.size) {
        toast.error(t('没有案例被修改，请检查权限或刷新列表', 'No cases were changed. Check your access or refresh the list.'));
        return;
      }
      if (action === 'delete') {
        setCases((prev) => prev.filter(({ id }) => !affected.has(id)));
      } else {
        const category = categories.find(({ id }) => id === patch.category_id);
        setCases((prev) => prev.map((item) => affected.has(item.id) ? {
          ...item,
          ...patch,
          categories: patch.category_id === undefined ? item.categories : category,
        } : item));
      }
      setSelectedIds(new Set(ids.filter((id) => !affected.has(id))));
      setBulkAction(null);
      if (affected.size < ids.length) {
        toast.warning(t(`仅有 ${affected.size} / ${ids.length} 个案例处理成功`, `${affected.size} of ${ids.length} cases were processed`));
      } else {
        toast.success(action === 'delete'
          ? t(`已删除 ${affected.size} 个案例`, `Deleted ${affected.size} cases`)
          : t(`已更新 ${affected.size} 个案例`, `Updated ${affected.size} cases`));
      }
    } catch {
      toast.error(action === 'delete' ? t('批量删除失败', 'Bulk delete failed') : t('批量编辑失败', 'Bulk edit failed'));
    } finally {
      bulkBusy.current = false;
      setBulkSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <p className="editorial-label">{t('案例管理', 'Cases')}</p>
          <h2 className="mt-1 font-display text-xl font-medium">{t('管理展示案例', 'Manage Showcase Cases')}</h2>
        </div>
        <Dialog open={open} onOpenChange={(next) => { if (!next) { if (editing && editing !== initialEditing.current) saveDraft(draftKey, editing); closeEditor(); } }}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="gap-1.5 font-mono-label text-xs"><Plus className="h-3.5 w-3.5" />{t('新建案例', 'New Case')}</Button>
          </DialogTrigger>
          {open && editing && (
            <AdminWritingDialog
              id={writingWorkspaceId}
              title={editing.id ? t('编辑案例', 'Edit Case') : t('新建案例', 'New Case')}
              html={typeof editing.content === 'string' ? editing.content : ''}
              onSave={handleSave}
              onSaveDraft={() => saveDraft(draftKey, editing)}
              titleMissing={!editing.title?.trim()}
              titleField={
                <div className="space-y-1.5">
                  <Label className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">
                    {t('标题', 'Title')}
                  </Label>
                  <Input value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="px-3" />
                </div>
              }
              settings={
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">
                      {t('摘要', 'Summary')}
                    </Label>
                    <Textarea value={editing.summary || ''} onChange={(e) => setEditing({ ...editing, summary: e.target.value })} className="px-3" rows={2} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('作者', 'Author')}</Label>
                    <Input value={editing.author || ''} onChange={(e) => setEditing({ ...editing, author: e.target.value })} className="px-3" />
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <FileUploadField label={t('封面图', 'Cover Image')} value={editing.cover_url || ''} onChange={(url) => setEditing({ ...editing, cover_url: url })} folder="cases/covers" accept="image/jpeg,image/png,image/webp,image/gif" id={editing.id} />
                    <FileUploadField label={t('视频', 'Video')} value={editing.video_url || ''} onChange={(url) => setEditing({ ...editing, video_url: url })} folder="cases/videos" accept="video/mp4" preview="video" id={editing.id} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('分类', 'Category')}</Label>
                    <Select value={editing.category_id || 'none'} onValueChange={(v) => setEditing({ ...editing, category_id: v === 'none' ? null : v })}>
                      <SelectTrigger><SelectValue placeholder={t('选择分类', 'Select category')} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t('无', 'None')}</SelectItem>
                        {categories.map((c) => <SelectItem key={c.id} value={c.id}>{lang === 'en' ? c.name_en : c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <NumberField
                      label={t('基础点赞', 'Base likes')}
                      value={editing.base_likes}
                      onChange={(v) => setEditing({ ...editing, base_likes: v })}
                      actual={editing.likes}
                    />
                    <NumberField
                      label={t('基础收藏', 'Base favorites')}
                      value={editing.base_favorites}
                      onChange={(v) => setEditing({ ...editing, base_favorites: v })}
                      actual={editing.favorites}
                    />
                    <NumberField
                      label={t('基础浏览', 'Base views')}
                      value={editing.base_views}
                      onChange={(v) => setEditing({ ...editing, base_views: v })}
                      actual={editing.views}
                    />
                  </div>
                  <div className="flex items-center gap-3 border border-border bg-muted/30 px-4 py-3">
                    <Switch
                      id="case-pinned"
                      checked={!!editing.is_pinned}
                      onCheckedChange={(v) => setEditing({ ...editing, is_pinned: v })}
                    />
                    <Label htmlFor="case-pinned" className="flex items-center gap-1.5 font-mono-label text-xs uppercase tracking-wider text-muted-foreground">
                      <Pin className="h-3.5 w-3.5 text-accent" />
                      {t('置顶展示（优先排在列表最前列）', 'Pin to top (prioritize at the top of list)')}
                    </Label>
                  </div>
                  <div className="flex items-center gap-3 border border-border bg-muted/30 px-4 py-3">
                    <Switch
                      id="case-on-home"
                      disabled={!homeToggleReady}
                      checked={editing.show_on_home !== false}
                      onCheckedChange={(v) => setEditing({ ...editing, show_on_home: v })}
                    />
                    <Label htmlFor="case-on-home" className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">
                      {t('在首页「精选案例」板块展示', 'Show in homepage "Featured Cases" section')}
                      {!homeToggleReady && (
                        <span className="ml-2 normal-case tracking-normal text-destructive">
                          {t('（暂不可用 · 需先更新数据库）', '(unavailable · database update required)')}
                        </span>
                      )}
                    </Label>
                  </div>
                </div>
              }
            >
              {(toolbarContainer) => (
                <ImmersiveEditor
                  ref={editorRef}
                  value={typeof editing.content === 'string' ? editing.content : ''}
                  onChange={(html) => setEditing((current) => current ? { ...current, content: html } : current)}
                  uploadFolder="cases"
                  uploadId={editing.id}
                  onImportFile={handleImportFile}
                  popupContainerId={writingWorkspaceId}
                  toolbarContainer={toolbarContainer}
                />
              )}
            </AdminWritingDialog>
          )}
        </Dialog>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border border-border bg-card px-4 py-3">
        <span className="mr-auto text-sm text-muted-foreground">
          {t(`已选 ${selectedCount} 个案例（当前列表 ${cases.length} 个）`, `${selectedCount} selected (${cases.length} listed)`)}
        </span>
        <Button variant="outline" disabled={!selectedCount || loading || bulkSaving} onClick={() => {
          setBulkEdit(bulkDefaults);
          setBulkAction('edit');
        }}>
          <Pencil className="mr-1.5 h-3.5 w-3.5" />{t('批量编辑', 'Bulk edit')}
        </Button>
        <Button variant="destructive" disabled={!selectedCount || loading || bulkSaving} onClick={() => setBulkAction('delete')}>
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />{t('批量删除', 'Bulk delete')}
        </Button>
      </div>

      <Dialog open={bulkAction === 'edit'} onOpenChange={(next) => { if (!next && !bulkBusy.current) setBulkAction(null); }}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t(`批量编辑 ${selectedCount} 个案例`, `Edit ${selectedCount} cases`)}</DialogTitle>
            <DialogDescription>{t('只修改选中的字段，其他字段保持不变。', 'Only the fields you choose will be updated.')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <BulkCaseField label={t('分类', 'Category')} value={bulkEdit.category} disabled={bulkSaving}
              onChange={(category) => setBulkEdit((prev) => ({ ...prev, category }))}>
              <option value={UNCHANGED}>{t('保持不变', 'Leave unchanged')}</option>
              <option value="none">{t('移除分类', 'Remove category')}</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{lang === 'en' && item.name_en ? item.name_en : item.name}</option>)}
            </BulkCaseField>
            <BulkCaseField label={t('置顶展示', 'Pin to top')} value={bulkEdit.pinned} disabled={bulkSaving}
              onChange={(pinned) => setBulkEdit((prev) => ({ ...prev, pinned }))}>
              <option value={UNCHANGED}>{t('保持不变', 'Leave unchanged')}</option>
              <option value="yes">{t('置顶', 'Pin')}</option>
              <option value="no">{t('取消置顶', 'Unpin')}</option>
            </BulkCaseField>
            <BulkCaseField label={t('首页精选案例展示', 'Show in Featured Cases')} value={bulkEdit.home}
              disabled={!homeToggleReady || bulkSaving} onChange={(home) => setBulkEdit((prev) => ({ ...prev, home }))}>
              <option value={UNCHANGED}>{t('保持不变', 'Leave unchanged')}</option>
              <option value="yes">{t('展示', 'Show')}</option>
              <option value="no">{t('隐藏', 'Hide')}</option>
            </BulkCaseField>
            {!homeToggleReady && <p className="text-xs text-muted-foreground">{t('当前数据库尚未启用首页展示设置。', 'Homepage visibility is unavailable in the current database.')}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={bulkSaving} onClick={() => setBulkAction(null)}>{t('取消', 'Cancel')}</Button>
            <Button disabled={bulkSaving || !hasChanges || !selectedCount} onClick={() => void runBulkAction('edit')}>
              {bulkSaving ? t('保存中…', 'Saving…') : t('应用修改', 'Apply changes')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="mt-6 w-full max-w-full overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="px-4 py-3 text-left">
                <Checkbox aria-label={t('全选当前列表案例', 'Select all listed cases')}
                  checked={allSelected ? true : selectedCount > 0 ? 'indeterminate' : false}
                  disabled={loading || !cases.length || bulkSaving}
                  onCheckedChange={(checked) => setSelectedIds(checked === true ? new Set(cases.map(({ id }) => id)) : new Set())} />
              </th>
              <th className="whitespace-nowrap px-4 py-3 text-left font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('置顶', 'Pinned')}</th>
              <th className="whitespace-nowrap px-4 py-3 text-left font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('标题', 'Title')}</th>
              <th className="whitespace-nowrap px-4 py-3 text-left font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('作者', 'Author')}</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('点赞', 'Likes')}</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('收藏', 'Saved')}</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('浏览', 'Views')}</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('操作', 'Actions')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">{t('加载中…', 'Loading…')}</td></tr>
            ) : cases.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">{t('暂无案例', 'No cases')}</td></tr>
            ) : cases.map((item) => (
              <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/10 transition-colors">
                <td className="px-4 py-3">
                  <Checkbox aria-label={t(`选择案例 ${item.title}`, `Select case ${item.title}`)} checked={selectedIds.has(item.id)} disabled={bulkSaving}
                    onCheckedChange={(checked) => setSelectedIds((prev) => {
                      const next = new Set(prev);
                      if (checked === true) next.add(item.id);
                      else next.delete(item.id);
                      return next;
                    })} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  <button
                    type="button"
                    onClick={() => handleTogglePinned(item)}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 font-mono-label text-[11px] transition-colors ${
                      item.is_pinned
                        ? 'bg-accent/20 text-accent font-medium border border-accent/40'
                        : 'text-muted-foreground hover:text-foreground border border-transparent'
                    }`}
                    title={item.is_pinned ? t('点击取消置顶', 'Click to unpin') : t('点击置顶', 'Click to pin')}
                  >
                    <Pin className={`h-3 w-3 ${item.is_pinned ? 'text-accent fill-accent' : ''}`} />
                    {item.is_pinned ? t('已置顶', 'Pinned') : t('常规', 'Normal')}
                  </button>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-foreground">{lang === 'en' && item.title_en ? item.title_en : item.title}</td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground">{item.author}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs text-muted-foreground">{totalCount(item.likes, item.base_likes)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs text-muted-foreground">{totalCount(item.favorites, item.base_favorites)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono-label text-xs text-muted-foreground">{totalCount(item.views, item.base_views)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(item)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
                        <AlertDialogHeader>
                          <AlertDialogTitle className="font-display">{t('确认删除', 'Confirm delete')}</AlertDialogTitle>
                          <AlertDialogDescription>{t('删除后无法恢复，确定要删除该案例吗？', 'This cannot be undone. Delete this case?')}</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t('取消', 'Cancel')}</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDelete(item.id)}>{t('删除', 'Delete')}</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AlertDialog open={bulkAction === 'delete'} onOpenChange={(next) => { if (!next && !bulkBusy.current) setBulkAction(null); }}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>{t(`确认删除 ${selectedCount} 个案例`, `Delete ${selectedCount} cases?`)}</AlertDialogTitle>
            <AlertDialogDescription>{t('删除后无法恢复，请确认选中的案例无误。', 'This cannot be undone. Check the selected cases before continuing.')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkSaving}>{t('取消', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={bulkSaving || !selectedCount} onClick={(event) => {
              event.preventDefault();
              void runBulkAction('delete');
            }}>{bulkSaving ? t('删除中…', 'Deleting…') : t('确认删除', 'Delete selected')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BulkCaseField({ label, value, disabled, onChange, children }: {
  label: string; value: string; disabled: boolean; onChange: (value: string) => void; children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm">
      {label}
      <select className="h-10 rounded-md border border-input bg-background px-3 disabled:opacity-50" value={value}
        onChange={(event) => onChange(event.target.value)} disabled={disabled}>{children}</select>
    </label>
  );
}
