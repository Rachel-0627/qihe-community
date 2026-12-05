import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/contexts/I18nContext';
import { useCodeCopy } from '@/hooks/useCodeCopy';

export default function DocumentBody({ id, html }: { id: string; html: string }) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const imageTrigger = useRef<HTMLImageElement | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const imageLabel = t('查看大图', 'View full image');
  const tableLabel = t('正文表格', 'Document table');

  useCodeCopy(rootRef, {
    copy: t('复制', 'Copy'),
    copied: t('已复制', 'Copied'),
    failed: t('复制失败', 'Copy failed'),
    wrap: t('自动换行', 'Wrap lines'),
  }, html);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const wrappers: HTMLDivElement[] = [];
    root.querySelectorAll('table').forEach((table) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'document-table-scroll';
      wrapper.tabIndex = 0;
      wrapper.setAttribute('role', 'region');
      wrapper.setAttribute('aria-label', tableLabel);
      table.before(wrapper);
      wrapper.append(table);
      wrappers.push(wrapper);
    });

    const images = [...root.querySelectorAll('img')].filter((img) => img.getAttribute('src') && !img.closest('a'));
    for (const img of images) {
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', img.alt ? `${imageLabel} · ${img.alt}` : imageLabel);
    }
    function showImage(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target;
      if (!(target instanceof HTMLImageElement) || !images.includes(target)) return;
      event.preventDefault();
      imageTrigger.current = target;
      setImage(target);
    }
    root.addEventListener('click', showImage);
    root.addEventListener('keydown', showImage);
    return () => {
      root.removeEventListener('click', showImage);
      root.removeEventListener('keydown', showImage);
      for (const wrapper of wrappers) wrapper.replaceWith(...wrapper.childNodes);
    };
  }, [html, imageLabel, tableLabel]);

  return (
    <>
      <div ref={rootRef} id={id} className="project-content document-body" dangerouslySetInnerHTML={{ __html: html }} />
      <Dialog open={image !== null} onOpenChange={(open) => { if (!open) setImage(null); }}>
        <DialogContent
          className="w-[calc(100%-2rem)] max-w-[72rem] p-4 pt-10"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => { event.preventDefault(); imageTrigger.current?.focus(); }}
        >
          <DialogTitle className="sr-only">{image?.alt || imageLabel}</DialogTitle>
          {image && <img className="mx-auto max-h-[78dvh] max-w-full object-contain" src={image.currentSrc || image.src} alt={image.alt} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
