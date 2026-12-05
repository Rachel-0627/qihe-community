import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowLeft, ListTree, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';

const headingsSelector = 'h1, h2, h3, h4, h5, h6';
const isDesktop = () => window.matchMedia?.('(min-width: 1024px)').matches ?? true;

export default function AdminWritingDialog({ id, title, html, titleField, titleMissing, children, settings, onSave, onSaveDraft, saving = false }: {
  id: string;
  title: string;
  html: string;
  titleField: ReactNode;
  titleMissing: boolean;
  children: (toolbarContainer: HTMLDivElement | null) => ReactNode;
  settings: ReactNode;
  onSave: () => void;
  onSaveDraft: () => void;
  saving?: boolean;
}) {
  const { t } = useI18n();
  const outlineId = useId();
  const settingsId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const [toolbarContainer, setToolbarContainer] = useState<HTMLDivElement | null>(null);
  const [outlineOpen, setOutlineOpen] = useState(isDesktop);
  const [settingsOpen, setSettingsOpen] = useState(isDesktop);
  const [savedHtml, setSavedHtml] = useState<string | null>(null);
  const headings = useMemo(() => {
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    return [...body.querySelectorAll(headingsSelector)].map((heading, index) => ({
      index, level: Number(heading.tagName.slice(1)), text: heading.textContent?.trim(),
    })).filter(({ text }) => text);
  }, [html]);
  const baseLevel = headings.length ? Math.min(...headings.map(({ level }) => level)) : 1;
  const showOutline = outlineOpen && headings.length > 0;

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background" />
      <DialogPrimitive.Content id={id} aria-describedby={undefined}
        className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-background text-foreground">
        <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2 sm:px-6">
          <DialogPrimitive.Close asChild>
            <Button type="button" size="icon" variant="ghost" aria-label={t('返回后台', 'Back to admin')} disabled={saving}>
              <ArrowLeft size={18} aria-hidden />
            </Button>
          </DialogPrimitive.Close>
          <DialogPrimitive.Title className="min-w-0 flex-1 truncate font-display text-lg font-medium">{title}</DialogPrimitive.Title>
          {headings.length > 0 && (
            <Button type="button" size="icon" variant="ghost" aria-label={t('目录', 'Contents')}
              aria-expanded={showOutline} aria-controls={outlineId} onClick={() => setOutlineOpen(!outlineOpen)}>
              <ListTree size={18} aria-hidden />
            </Button>
          )}
          <Button type="button" size="icon" variant="ghost" aria-label={t('内容设置', 'Content settings')}
            aria-expanded={settingsOpen} aria-controls={settingsId} onClick={() => setSettingsOpen(!settingsOpen)}>
            <Settings2 size={18} aria-hidden />
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => {
            onSaveDraft();
            setSavedHtml(html);
          }}>
            <span aria-live="polite">{savedHtml === html ? t('草稿已保存', 'Draft saved') : t('保存草稿', 'Save draft')}</span>
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={() => {
            if (titleMissing) setSettingsOpen(true);
            onSave();
          }}>
            {saving ? t('保存中…', 'Saving…') : t('保存', 'Save')}
          </Button>
        </header>
        <div ref={setToolbarContainer} className="shrink-0 border-b border-border bg-card px-2 sm:px-5" />
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {showOutline && (
            <nav id={outlineId} aria-label={t('正文目录', 'Document outline')}
              className="max-h-[35dvh] shrink-0 overflow-y-auto border-b border-border bg-background p-3 lg:max-h-none lg:w-52 lg:border-b-0 lg:border-r lg:p-4">
              <ul className="space-y-1">
                {headings.map(({ index, level, text }) => (
                  <li key={index} style={{ paddingInlineStart: `${(level - baseLevel) * 0.55}rem` }}>
                    <button type="button" className="w-full break-words rounded px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => {
                        if (!isDesktop()) setOutlineOpen(false);
                        requestAnimationFrame(() => contentRef.current?.querySelectorAll(headingsSelector)[index]?.scrollIntoView({ block: 'start' }));
                      }}>{text}</button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="min-w-0 flex-1 lg:overflow-y-auto">
            <div className="submission-writing-content mx-auto w-full max-w-[62rem] px-4 py-6 sm:px-8 lg:py-10">
              <div ref={contentRef}>{children(toolbarContainer)}</div>
            </div>
          </div>
          <aside id={settingsId} aria-label={t('内容设置', 'Content settings')} hidden={!settingsOpen}
            className={cn('order-first shrink-0 border-b border-border bg-card px-4 py-5 lg:order-none lg:w-[min(24rem,34vw)] lg:overflow-y-auto lg:border-b-0 lg:border-l lg:px-5', !settingsOpen && 'hidden')}>
            <h2 className="mb-4 text-sm font-medium">{t('内容设置', 'Content settings')}</h2>
            <div className="mb-4">{titleField}</div>
            {settings}
          </aside>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
