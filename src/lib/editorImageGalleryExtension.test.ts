// @vitest-environment jsdom
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, describe, expect, it } from 'vitest';
import EditorImage from './editorImageExtension';
import EditorImageGallery from './editorImageGalleryExtension';
import { sanitizeRichHtml } from './sanitizeRichHtml';

let editor: Editor | undefined;

function createEditor(content = '') {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: [StarterKit, EditorImage, EditorImageGallery],
    content,
  });
  return editor;
}

afterEach(() => editor?.destroy());

describe('editor image galleries', () => {
  it('keeps the observed Feishu gallery together through paste, cleanup and reload', () => {
    const instance = createEditor();
    instance.view.pasteHTML(
      `<div><div class="gallery" data-ace-gallery-json='{"columns":3}'>
        <img src="/before.png"><img src="/after.png"><img src="/reference.png">
      </div><p>正文</p></div>`,
      new Event('paste') as ClipboardEvent,
    );

    const saved = sanitizeRichHtml(instance.getHTML());
    expect(saved).toContain('data-image-gallery');
    expect(saved).toContain('data-columns="3"');
    expect(saved).not.toContain('data-ace-gallery-json');
    instance.commands.setContent(saved);

    const gallery = instance.state.doc.firstChild;
    expect(gallery?.type.name).toBe('imageGallery');
    expect(gallery?.content.content.map((image) => image.attrs.src)).toEqual(['/before.png', '/after.png', '/reference.png']);
    expect(instance.state.doc.textContent).toBe('正文');
  });

  it('defaults to two columns when Feishu metadata is unreadable', () => {
    const instance = createEditor('<div data-ace-gallery-json="unknown"><img src="/a.png"><img src="/b.png"></div>');
    expect(instance.state.doc.firstChild?.attrs.columns).toBe('2');
  });

  it('groups only selected adjacent images and keeps captions after column changes and splitting', () => {
    const instance = createEditor(
      '<figure data-editor-image><img src="/a.png"><figcaption>整理前</figcaption></figure>'
      + '<figure data-editor-image><img src="/b.png"><figcaption>整理后</figcaption></figure>'
      + '<p>隔开的正文</p><img src="/c.png">',
    );
    expect(instance.state.doc.firstChild?.type.name).toBe('editorImage');
    instance.commands.setNodeSelection(0);
    expect(instance.commands.groupWithNextImage()).toBe(true);
    expect(instance.can().groupWithNextImage()).toBe(false);
    instance.commands.updateAttributes('imageGallery', { columns: '1' });
    expect(instance.state.doc.firstChild?.attrs.columns).toBe('1');
    expect(instance.commands.splitImageGallery()).toBe(true);
    expect(instance.state.doc.content.content.filter((node) => node.type.name === 'editorImage' || node.textContent)
      .map((node) => node.attrs.caption ?? node.textContent)).toEqual(
      ['整理前', '整理后', '隔开的正文', ''],
    );
  });
});
