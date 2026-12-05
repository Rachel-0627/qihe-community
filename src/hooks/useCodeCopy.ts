import { useEffect, type RefObject } from 'react';
import { createBlockCopyButton, type BlockCopyLabels } from '@/lib/blockCopyButton';

interface Labels extends BlockCopyLabels {
  wrap: string;
}

/** Adds reading controls to code and prompt blocks in the rendered document HTML. */
export function useCodeCopy(rootRef: RefObject<HTMLElement | null>, { copy, copied, failed, wrap }: Labels, ready: unknown) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const cleanups = [...root.querySelectorAll<HTMLElement>('pre, [data-prompt]')].map((block) => {
      const isCode = block.tagName === 'PRE';
      const toolbar = document.createElement('div');
      toolbar.className = 'document-block-toolbar';
      let wrapped = !isCode;

      const wrapButton = document.createElement('button');
      wrapButton.type = 'button';
      wrapButton.textContent = wrap;
      wrapButton.setAttribute('aria-pressed', String(wrapped));
      wrapButton.onclick = () => {
        wrapped = !wrapped;
        block.classList.toggle('document-block-no-wrap', !wrapped);
        block.classList.toggle('document-block-wrap', wrapped);
        wrapButton.setAttribute('aria-pressed', String(wrapped));
      };

      const copyButton = createBlockCopyButton(() => {
        const code = isCode && block.querySelector('code');
        return code ? (code.textContent ?? '') : isCode ? (block.textContent ?? '') : block.innerText;
      }, { copy, copied, failed });

      const frame = document.createElement('div');
      frame.className = 'document-block-frame';
      toolbar.append(wrapButton, copyButton);
      block.before(frame);
      frame.append(toolbar, block);

      return () => {
        block.classList.remove('document-block-no-wrap', 'document-block-wrap');
        frame.replaceWith(block);
      };
    });

    return () => cleanups.reverse().forEach((cleanup) => cleanup());
  }, [rootRef, copy, copied, failed, wrap, ready]);
}
