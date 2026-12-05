import { Node } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';

const gallerySelector = 'div[data-ace-gallery-json]';

function galleryColumns(value: unknown): string {
  return value === 1 || value === '1' ? '1' : value === 3 || value === '3' ? '3' : '2';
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
        getAttrs: (element) => {
          // Only group the image-only gallery shape observed in Feishu clipboard HTML.
          const children = [...element.children];
          if (children.length < 2 || children.some((child) => !child.matches('img[src], figure[data-editor-image]'))) {
            return false;
          }
          try {
            const metadata = JSON.parse(element.getAttribute('data-ace-gallery-json') ?? 'null');
            return { columns: galleryColumns(metadata?.columns ?? metadata?.columnCount) };
          } catch {
            return { columns: '2' };
          }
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
