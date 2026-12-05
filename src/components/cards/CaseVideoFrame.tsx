import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Film, Play } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import MediaFrame from './MediaFrame';

export default function CaseVideoFrame({ src, cover, title, href }: {
  src: string; cover?: string; title: string; href: string;
}) {
  const { t } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [nearby, setNearby] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  const [playingSource, setPlayingSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cover || !frame.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: '160px' });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [cover]);

  const previewSource = nearby && !cover && !src.includes('#') ? `${src}#t=0.1` : src;
  const started = !!playingSource;

  async function play() {
    const element = video.current;
    if (!element) return;
    // Attach the actual video in the click handler so playback uses the user's gesture.
    const attached = element.getAttribute('src');
    const source = attached || src;
    if (!attached) element.setAttribute('src', source);
    if (source !== src && element.readyState >= 1) element.currentTime = 0;
    setPlayingSource(source);
    try {
      await element.play();
    } catch {
      setFailed(true);
    }
  }

  return (
    <MediaFrame alt={title} className="shrink-0" media={
      <div ref={frame} className="relative isolate h-full w-full overflow-hidden rounded-md border border-border bg-zinc-900">
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/45 via-zinc-900 to-zinc-800" aria-hidden>
          <Film className="h-24 w-24 -rotate-12 text-white/15" />
        </div>
        <video ref={video} src={playingSource ?? (nearby ? previewSource : undefined)}
          poster={cover || undefined} aria-label={title} playsInline controls={started && !failed} tabIndex={started ? 0 : -1}
          preload={!started && nearby ? 'metadata' : 'none'}
          onLoadedData={() => setHasFrame(true)} onSeeked={() => setHasFrame(true)} onError={() => setFailed(true)}
          className={cn('relative h-full w-full object-contain', !cover && !hasFrame && !started && 'opacity-0')} />
        {(!started || failed) && (
          <>
            <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/65 px-2 py-1 text-xs text-white">
              {t('视频', 'Video')}
            </span>
            <div className="absolute inset-0 flex items-center justify-center">
              {failed ? (
                <Link to={href} className="rounded-md bg-black/75 px-3 py-2 text-sm text-white hover:bg-black">
                  {t('打开案例查看视频', 'Open case to view video')}
                </Link>
              ) : (
                <button type="button" onClick={() => void play()} aria-label={t(`播放视频：${title}`, `Play video: ${title}`)}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-white/50 bg-black/65 text-white shadow-md transition-colors hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:h-14 sm:w-14">
                  <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    } />
  );
}
