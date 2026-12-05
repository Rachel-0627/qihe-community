import { Node } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';

const gallerySelector = '[data-ace-gallery-json], div.gallery';
const captionSelector = 'figcaption, [data-image-caption], [data-ace-image-caption], .image-caption';
const galleryItemTags = 'div, figure, p, span, img[src], br';

function galleryColumns(value: unknown): string {
  return value === 1 || value === '1' ? '1' : value === 3 || value === '3' ? '3' : '2';
}

function readGalleryMetadata(element: HTMLElement) {
  try {
    return JSON.parse(element.getAttribute('data-ace-gallery-json') ?? 'null');
  } catch {
    return null;
  }
}

function isImageGallery(element: HTMLElement): boolean {
  if (element.querySelector(gallerySelector) || element.querySelectorAll('img[src]').length < 2) return false;

  // Full-document HTML can wrap each image and its caption in extra elements.
  // Only normalize image containers, leaving mixed text or unsupported blocks to normal parsing.
  const content = element.cloneNode(true) as HTMLElement;
  content.querySelectorAll(captionSelector).forEach((caption) => {
    if (!caption.querySelector('img')) caption.remove();
  });
  return !content.textContent?.trim() && !content.querySelector(`:not(${galleryItemTags})`);
}

function getWrappedCaption(image: Element, gallery: HTMLElement): string | undefined {
  for (let wrapper = image.parentElement; wrapper && wrapper !== gallery; wrapper = wrapper.parentElement) {
    if (wrapper.querySelectorAll('img').length > 1) break;
    const caption = wrapper.querySelector(captionSelector)?.textContent?.trim();
    if (caption) return caption;
  }
}

function galleryContent(element: HTMLElement): HTMLElement {
  const document = element.ownerDocument;
  const content = document.createElement('div');
  const metadata = readGalleryMetadata(element);
  const images = [...element.querySelectorAll('img[src]')];
  const items = metadata?.images ?? metadata?.items;
  const captions = metadata?.captions;
  for (const [index, image] of images.entries()) {
    const existingFigure = image.closest('figure[data-editor-image]');
    if (existingFigure && element.contains(existingFigure) && existingFigure.querySelectorAll('img').length === 1) {
      content.append(existingFigure.cloneNode(true));
      continue;
    }
    const item = Array.isArray(items) && items.length === images.length ? items[index] : undefined;
    const caption = [
      getWrappedCaption(image, element),
      image.getAttribute('data-ace-caption'),
      image.getAttribute('data-caption'),
      item?.caption,
      Array.isArray(captions) && captions.length === images.length ? captions[index] : undefined,
    ].find((value): value is string => typeof value === 'string' && Boolean(value.trim()));
    const imageCopy = image.cloneNode(true);
    if (!caption) {
      content.append(imageCopy);
      continue;
    }
    const figure = document.createElement('figure');
    figure.setAttribute('data-editor-image', '');
    const label = document.createElement('figcaption');
    label.textContent = caption.trim();
    figure.append(imageCopy, label);
    content.append(figure);
  }
  return content;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    imageGallery: {
      groupWithNextImage: () => ReturnType;
      splitImageGallery: () => ReturnType;
    };
  }
}

export default Node.create({
  name: 'imageGallery',
  group: 'block',
  content: 'editorImage+',
  isolating: true,

  addAttributes() {
    return {
      columns: {
        default: '2',
        parseHTML: (element) => element.hasAttribute('data-image-gallery')
          ? galleryColumns(element.getAttribute('data-columns'))
          : null,
        renderHTML: ({ columns }) => ({ 'data-columns': galleryColumns(columns) }),
      },
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-image-gallery]' },
      {
        tag: gallerySelector,
        contentElement: galleryContent,
        getAttrs: (element) => {
          if (!isImageGallery(element)) return false;
          const metadata = readGalleryMetadata(element);
          return { columns: galleryColumns(metadata?.columns ?? metadata?.columnCount) };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { 'data-image-gallery': '', ...HTMLAttributes }, 0];
  },

  addCommands() {
    return {
      groupWithNextImage: () => ({ state, dispatch, tr }) => {
        const { selection, schema } = state;
        if (!(selection instanceof NodeSelection) || selection.node.type !== schema.nodes.editorImage) return false;
        const next = selection.$to.nodeAfter;
        if (next?.type !== schema.nodes.editorImage) return false;

        const { $from, from, to } = selection;
        const index = $from.index();
        const gallery = schema.nodes.imageGallery;
        if (!$from.parent.canReplaceWith(index, index + 2, gallery)) return false;
        if (dispatch) {
          tr.replaceWith(from, to + next.nodeSize, gallery.create({ columns: '2' }, [selection.node, next]));
          tr.setSelection(NodeSelection.create(tr.doc, from + 1));
        }
        return true;
      },
      splitImageGallery: () => ({ state, dispatch, tr }) => {
        const { selection, schema } = state;
        const { $from } = selection;
        const gallery = schema.nodes.imageGallery;
        const selectedGallery = selection instanceof NodeSelection && selection.node.type === gallery;
        const node = selectedGallery ? selection.node : $from.parent;
        if (node.type !== gallery) return false;
        const from = selectedGallery ? selection.from : $from.before();
        const position = state.doc.resolve(from);
        const index = position.index();
        if (!position.parent.canReplace(index, index + 1, node.content)) return false;
        if (dispatch) {
          tr.replaceWith(from, from + node.nodeSize, node.content);
          tr.setSelection(NodeSelection.create(tr.doc, from));
        }
        return true;
      },
    };
  },
});
