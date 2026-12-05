import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ListTree, Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';

const headingSelector = 'h1, h2, h3, h4, h5, h6';

export default function SubmissionWritingWorkspace({ id, title, html, onSaveDraft, children }: {
  id: string;
  title: string;
  html: string;
  onSaveDraft: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const outlineId = useId();
  const [open, setOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [savedHtml, setSavedHtml] = useState<string | null>(null);
  const headings = useMemo(() => {
    if (!open) return [];
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    return [...parsed.querySelectorAll(headingSelector)].map((heading, index) => ({
      index,
      text: heading.textContent?.trim() ?? '',
      level: Number(heading.tagName[1]),
    })).filter(({ text }) => text);
  }, [open, html]);
  const baseLevel = headings.length ? Math.min(...headings.map(({ level }) => level)) : 1;

  return (
    <div className="relative min-w-0">
      <div className="absolute bottom-full right-0 mb-2">
        <Button ref={trigger} type="button" size="sm" variant="ghost" className="gap-2" onClick={() => {
          dialog.current?.showModal();
          setOutlineOpen(window.matchMedia('(min-width: 768px)').matches);
          setOpen(true);
          requestAnimationFrame(() => content.current?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus());
        }}>
          <Maximize2 size={14} aria-hidden />
          {t('全屏编辑', 'Full screen editor')}
        </Button>
      </div>
      <dialog
        id={id}
        ref={dialog}
        aria-labelledby={titleId}
        className="submission-writing-dialog"
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      >
        {open && (
          <header className="flex shrink-0 items-center gap-2 border-b border-border bg-card px-3 py-2 sm:gap-3 sm:px-6">
            {headings.length > 0 && (
              <Button type="button" size="icon" variant="ghost" aria-label={t('目录', 'Contents')}
                aria-expanded={outlineOpen} aria-controls={outlineId} onClick={() => setOutlineOpen(!outlineOpen)}>
                <ListTree size={18} aria-hidden />
              </Button>
            )}
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-medium text-foreground sm:text-base">
              {title.trim() || t('编辑正文', 'Edit document')}
            </h2>
            <Button type="button" size="sm" variant="outline" onClick={() => {
              onSaveDraft();
              setSavedHtml(html);
            }}><span aria-live="polite">{savedHtml === html ? t('草稿已保存', 'Draft saved') : t('保存草稿', 'Save draft')}</span></Button>
            <Button type="button" size="sm" variant="ghost" className="gap-2" onClick={() => dialog.current?.close()}>
              <Minimize2 size={15} aria-hidden />
              {t('退出全屏', 'Exit full screen')}
            </Button>
          </header>
        )}
        <div className={cn(open && 'relative flex min-h-0 flex-1')}>
          {open && outlineOpen && headings.length > 0 && (
            <nav id={outlineId} aria-label={t('正文目录', 'Document outline')}
              className="absolute inset-y-0 left-0 z-10 w-56 max-w-[80%] shrink-0 overflow-y-auto border-r border-border bg-background p-4 shadow-md md:static md:shadow-none">
              <ul className="space-y-1">
                {headings.map(({ index, text, level }) => (
                  <li key={index} style={{ paddingInlineStart: `${(level - baseLevel) * 0.55}rem` }}>
                    <button type="button" className="w-full break-words rounded px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => {
                        const target = content.current?.querySelectorAll(headingSelector)[index];
                        target?.scrollIntoView({ block: 'start' });
                        if (!window.matchMedia('(min-width: 768px)').matches) setOutlineOpen(false);
                      }}>{text}</button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className={cn(open && 'min-w-0 flex-1 overflow-y-auto')}>
            <div ref={content} className={cn(open && 'submission-writing-content mx-auto min-w-0 max-w-[62rem] px-4 py-8 sm:px-8')}>
              {children}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
