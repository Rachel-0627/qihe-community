// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { marked } from 'marked';
import { uploadMedia } from '@/lib/api';
import { injectHeadingIds } from './contentHeadings';
import { sanitizeRichHtml } from './sanitizeRichHtml';
vi.mock('pdfjs-dist', () => ({}));
vi.mock('@/lib/api', () => ({ uploadMedia: vi.fn() }));
import { importMarkdown, restoreUnstyledDocxHeadings } from './documentImport';

describe('Markdown submission import', () => {
  const markdown = new File([[
    '# 导入测试', '## 使用步骤', '#### 注意事项', '###### 补充说明', '',
    '| 参数 | 说明 |', '| --- | --- |', '| model | 模型 |', '',
    '1. **准备**文档', '2. 选择图片', '',
    '```js', 'const value = 1;', '```', '', '![示意图](images/example.png)',
  ].join('\n')], 'example.md', { type: 'text/markdown' });

  it('preserves heading order, table, list, code block and an attached local image in the submission HTML', async () => {
    const url = 'https://example.com/media/example.png';
    vi.mocked(uploadMedia).mockResolvedValueOnce(url);
    const image = new File(['image'], 'example.png', { type: 'image/png' });
    const result = await importMarkdown(markdown, 'cases/content', [image]);
    const { headings, html } = injectHeadingIds(sanitizeRichHtml(await marked.parse(result.content)));
    const body = new DOMParser().parseFromString(html, 'text/html').body;

    expect(result).toMatchObject({ uploadedImages: 1, missingImages: [], failedUploads: [] });
    expect(headings.map(({ level }) => level)).toEqual([1, 2, 4, 6]);
    expect(body.querySelector('table tbody td')?.textContent).toBe('model');
    expect(body.querySelector('ol li strong')?.textContent).toBe('准备');
    expect(body.querySelector('pre code')?.textContent?.trim()).toBe('const value = 1;');
    expect(body.querySelector('img')?.getAttribute('src')).toBe(url);
  });

  it('reports missing and failed local images separately', async () => {
    const missing = await importMarkdown(markdown, 'projects/content', []);
    expect(missing.missingImages).toEqual(['example.png']);
    vi.mocked(uploadMedia).mockRejectedValueOnce(new Error('Upload failed'));
    const image = new File(['image'], 'example.png', { type: 'image/png' });
    const failed = await importMarkdown(markdown, 'projects/content', [image]);
    expect(failed.failedUploads).toEqual(['example.png']);
  });
});

describe('Word heading recovery', () => {
  it('recovers a bold title and numbered sections without changing ordinary paragraphs or tables', () => {
    const html = '<p><strong>对接说明</strong></p><p>说明文字</p><p><strong>一、接口速查</strong></p><table><tr><td>参数</td></tr></table><p>请求参数:</p>';
    const result = restoreUnstyledDocxHeadings(html);
    expect(result).toContain('<h1><strong>对接说明</strong></h1>');
    expect(result).toContain('<h2><strong>一、接口速查</strong></h2>');
    expect(result).toContain('<table>');
    expect(result).toContain('<p>请求参数:</p>');
  });

  it('leaves documents with real heading styles unchanged', () => {
    const html = '<h1>正式标题</h1><p><strong>强调文字</strong></p>';
    expect(restoreUnstyledDocxHeadings(html)).toBe(html);
  });
});
