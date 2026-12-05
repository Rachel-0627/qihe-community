import type { CaseItem } from '@/types/types';

function safeVideoSource(value?: string | null): string | undefined {
  const url = value?.trim();
  if (!url || /[\u0000-\u0020\\]/.test(url)) return undefined;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return url;
  } catch {
    // Only direct web video addresses can be played in the card.
  }
  return undefined;
}

export function getCaseVideo(item: Pick<CaseItem, 'video_url' | 'content' | 'content_en'>, lang: string): string | undefined {
  const primary = safeVideoSource(item.video_url);
  if (primary || typeof document === 'undefined') return primary;

  // Parse in a detached template to avoid loading images or other embedded resources.
  const template = document.createElement('template');
  for (const body of lang === 'en' ? [item.content_en, item.content] : [item.content, item.content_en]) {
    if (typeof body !== 'string' || !/<video\b/i.test(body)) continue;
    template.innerHTML = body;
    for (const element of template.content.querySelectorAll('video[src], video source[src]')) {
      const source = safeVideoSource(element.getAttribute('src'));
      if (source) return source;
    }
  }
  return undefined;
}
