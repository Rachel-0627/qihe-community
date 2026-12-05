import { useEffect, useId, useState } from 'react';
import { ChevronDown, ListTree, Lock, PanelLeftClose } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { ContentHeading } from '@/lib/contentHeadings';

interface ChapterTocProps {
  headings: ContentHeading[];
  contentSelector: string;
}

function findHeading(contentSelector: string, heading: ContentHeading) {
  const selector = heading.ch ? `[data-ch="${CSS.escape(heading.ch)}"]` : `#${CSS.escape(heading.id)}`;
  return document.querySelector<HTMLElement>(`${contentSelector} ${selector}`);
}

export default function ChapterToc({ headings, contentSelector }: ChapterTocProps) {
  const { t } = useI18n();
  const listId = useId();
  const [activeId, setActiveId] = useState<string>();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const targets = headings.filter((heading) => !heading.locked)
      .map((heading) => ({ id: heading.id, element: findHeading(contentSelector, heading) }));
    let frame = 0;
    const update = () => {
      let active = targets.find(({ element }) => element)?.id;
      for (const { id, element } of targets) {
        if (element && element.getBoundingClientRect().top <= 148) active = id;
      }
      setActiveId(active);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    const content = document.querySelector(contentSelector);
    if (content) observer.observe(content);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [headings, contentSelector]);

  if (!headings.length) return null;
  const firstLevel = Math.min(...headings.map(({ level }) => level));

  return (
    <nav
      aria-label={t('正文目录', 'Document outline')}
      className={cn('sticky top-20 z-10 self-start bg-background lg:top-24', desktopOpen ? 'lg:w-56' : 'lg:w-10')}
    >
      <button
        type="button"
        className="mb-2 flex w-full items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm lg:hidden"
        aria-expanded={mobileOpen}
        aria-controls={listId}
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        <ListTree size={16} aria-hidden />
        {t('目录', 'Contents')}
        <ChevronDown size={16} aria-hidden className={cn('ml-auto', mobileOpen && 'rotate-180')} />
      </button>
      <button
        type="button"
        className="mb-2 hidden items-center gap-2 rounded-md px-2 py-2 text-sm font-medium hover:bg-muted lg:flex"
        aria-expanded={desktopOpen}
        aria-controls={listId}
        aria-label={desktopOpen ? t('收起目录', 'Collapse contents') : t('展开目录', 'Expand contents')}
        onClick={() => setDesktopOpen(!desktopOpen)}
      >
        {desktopOpen ? <PanelLeftClose size={16} aria-hidden /> : <ListTree size={16} aria-hidden />}
        {desktopOpen && t('目录', 'Contents')}
      </button>
      <ul id={listId} className={cn(
        'max-h-[min(55dvh,26rem)] space-y-1 overflow-y-auto border-b border-border pb-2 lg:max-h-[calc(100dvh-9rem)] lg:border-b-0 lg:border-r lg:pr-3',
        mobileOpen ? 'block' : 'hidden',
        desktopOpen ? 'lg:block' : 'lg:hidden',
      )}>
        {headings.map((heading) => (
          <li key={heading.id} style={{ paddingInlineStart: `${(heading.level - firstLevel) * 0.55}rem` }}>
            <button
              type="button"
              disabled={heading.locked}
              aria-current={activeId === heading.id ? 'location' : undefined}
              className={cn(
                'flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-snug',
                heading.locked ? 'text-muted-foreground/60' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                activeId === heading.id && 'bg-accent/10 font-medium text-accent',
              )}
              onClick={() => {
                const target = findHeading(contentSelector, heading);
                if (!target) return;
                setMobileOpen(false);
                setActiveId(heading.id);
                target.tabIndex = -1;
                target.focus({ preventScroll: true });
                requestAnimationFrame(() => target.scrollIntoView({
                  block: 'start',
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                }));
              }}
            >
              {heading.locked && <><Lock size={13} className="mt-0.5 shrink-0" aria-hidden /><span className="sr-only">{t('未解锁', 'Locked')}: </span></>}
              <span className="min-w-0 break-words">{heading.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
