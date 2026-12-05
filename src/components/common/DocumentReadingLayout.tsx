import type { ReactNode } from 'react';
import ChapterToc from '@/components/common/ChapterToc';
import { cn } from '@/lib/utils';
import type { ContentHeading } from '@/lib/contentHeadings';

export default function DocumentReadingLayout({ headings, contentId, children }: {
  headings: ContentHeading[];
  contentId: string;
  children: ReactNode;
}) {
  return (
    <article className={cn(
      'mx-auto w-full max-w-[78rem] px-4 py-8 md:px-8 md:py-12',
      headings.length > 0 && 'lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-8 xl:gap-12',
    )}>
      <ChapterToc headings={headings} contentSelector={`#${contentId}`} />
      <div className="mx-auto min-w-0 w-full max-w-[54rem]">{children}</div>
    </article>
  );
}
