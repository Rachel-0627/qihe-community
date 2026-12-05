import { toast } from 'sonner';

export interface BlockCopyLabels {
  copy: string;
  copied: string;
  failed: string;
}

/** The button is a view control and never belongs to the block's saved HTML. */
export function createBlockCopyButton(read: () => string, labels: BlockCopyLabels) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = labels.copy;
  button.setAttribute('aria-live', 'polite');
  let reset: ReturnType<typeof setTimeout> | undefined;
  button.onmousedown = (event) => event.preventDefault();
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(read());
      if (!button.isConnected) return;
      button.textContent = labels.copied;
      clearTimeout(reset);
      reset = setTimeout(() => { button.textContent = labels.copy; }, 1800);
    } catch {
      if (button.isConnected) toast.error(labels.failed);
    }
  };
  return button;
}
