import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { createBlockCopyButton, type BlockCopyLabels } from './blockCopyButton';

const key = new PluginKey<DecorationSet>('editorBlockCopy');

export default Extension.create<BlockCopyLabels>({
  name: 'editorBlockCopy',

  addOptions() {
    return { copy: '复制', copied: '已复制', failed: '复制失败' };
  },

  addProseMirrorPlugins() {
    const labels = this.options;
    function build(state: EditorState) {
      const widgets: Decoration[] = [];
      state.doc.descendants((node, position) => {
        if (node.type.name !== 'codeBlock' && node.type.name !== 'promptBlock') return;
        widgets.push(Decoration.widget(position, (view, getPos) => {
          const toolbar = document.createElement('div');
          toolbar.className = 'document-block-toolbar editor-block-toolbar';
          toolbar.append(createBlockCopyButton(() => {
            const pos = getPos();
            const current = pos === undefined ? null : view.state.doc.nodeAt(pos);
            if (!current) return '';
            return current.type.name === 'codeBlock' ? current.textContent
              : current.textBetween(0, current.content.size, '\n', (leaf) => leaf.type.name === 'hardBreak' ? '\n' : '');
          }, labels));
          return toolbar;
        }, {
          side: -1,
          key: `${node.type.name}-${position}`,
          ignoreSelection: true,
          stopEvent: () => true,
        }));
      });
      return DecorationSet.create(state.doc, widgets);
    }

    return [new Plugin({
      key,
      state: {
        init: (_, state) => build(state),
        apply: (transaction, decorations, _old, state) => transaction.docChanged ? build(state) : decorations,
      },
      props: { decorations: (state) => key.getState(state) },
    })];
  },
});
