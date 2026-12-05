import { useState, type ReactNode } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import {
  Bold, CodeXml, Eraser, Highlighter, ImagePlus, Italic, Link2, List, ListOrdered,
  Quote, Redo2, Table2, Underline, Undo2,
} from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const headingLevels = [1, 2, 3, 4, 5, 6] as const;
const fontFamilies = [
  ['sans-serif', '无衬线', 'Sans serif'],
  ['serif', '衬线体', 'Serif'],
  ['monospace', '等宽体', 'Monospace'],
] as const;
const textColors = [
  ['#a53024', '红色', 'Red'], ['#8b5115', '棕色', 'Brown'],
  ['#246544', '绿色', 'Green'], ['#2759a5', '蓝色', 'Blue'], ['#744390', '紫色', 'Purple'],
] as const;
const highlights = [
  ['#fff0b3', '浅黄', 'Yellow'], ['#f9d6d9', '浅粉', 'Pink'],
  ['#d9ebd7', '浅绿', 'Green'], ['#dbe8fb', '浅蓝', 'Blue'],
] as const;

function Group({ label, children }: { label: string; children: ReactNode }) {
  return <div className="shrink-0 space-y-1 border-r border-border px-2 last:border-r-0">
    <span className="block text-[11px] font-medium text-muted-foreground">{label}</span>
    <div className="flex items-center gap-1">{children}</div>
  </div>;
}

function Tool({ title, onClick, active, disabled, children }: {
  title: string; onClick: () => void; active?: boolean; disabled?: boolean; children: ReactNode;
}) {
  return <button type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled}
    className={cn('inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded px-1.5 text-xs hover:bg-muted disabled:opacity-40', active && 'bg-accent/15 text-accent')}
    onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
    {children}
  </button>;
}

function Choice({ label, value, onChange, children, disabled }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode; disabled?: boolean;
}) {
  return <select aria-label={label} title={label} value={value} disabled={disabled}
    className="h-8 max-w-32 rounded border border-border bg-background px-1.5 text-xs disabled:opacity-40"
    onChange={(event) => onChange(event.target.value)}>
    {children}
  </select>;
}

export default function FormattingToolbar({ editor, onImage, popupContainerId, docked = false }: {
  editor: Editor; onImage: () => void; popupContainerId?: string; docked?: boolean;
}) {
  const { t } = useI18n();
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState('');
  const [invalidLink, setInvalidLink] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const container = popupContainerId ? document.getElementById(popupContainerId) : undefined;
  const current = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      heading: headingLevels.find((level) => e.isActive('heading', { level })) ?? 0,
      font: (e.getAttributes('textStyle').fontFamily as string) || '',
      size: (e.getAttributes('textStyle').fontSize as string) || '',
      color: (e.getAttributes('textStyle').color as string) || '',
      highlight: (e.getAttributes('highlight').color as string) || '',
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'),
      link: e.isActive('link'), quote: e.isActive('blockquote'),
      bullets: e.isActive('bulletList'), numbers: e.isActive('orderedList'),
      code: e.isActive('codeBlock'), prompt: e.isActive('promptBlock'),
      table: e.isActive('table'), canMerge: e.can().mergeCells(), canSplit: e.can().splitCell(),
      image: e.isActive('editorImage'),
      gallery: e.isActive('imageGallery'),
      galleryColumns: (e.getAttributes('imageGallery').columns as string) || '2',
      canGroupImages: e.can().groupWithNextImage(),
      imageAlign: (e.getAttributes('editorImage').align as string) || '',
      imageWidth: (e.getAttributes('editorImage').width as string) || '',
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });

  const focus = () => editor.chain().focus();

  function applyLink() {
    const input = link.trim();
    if (!input) {
      focus().extendMarkRange('link').unsetLink().run();
    } else {
      const href = input.startsWith('/') && !input.startsWith('//') || input.startsWith('#')
        ? input : /^https?:\/\//i.test(input) ? input : `https://${input}`;
      if (!/^https?:\/\/[^\s]+$/i.test(href) && !/^(?:\/(?!\/)|#)\S*$/.test(href)
        || /[\s\\]/.test(input) || (/^[a-z][a-z\d+.-]*:/i.test(input) && !/^https?:\/\//i.test(input))) {
        setInvalidLink(true);
        return;
      }
      const chain = focus().extendMarkRange('link');
      const { selection } = editor.state;
      if (selection.empty && !current.link) {
        chain.insertContent({ type: 'text', text: input, marks: [{ type: 'link', attrs: { href } }] }).run();
      } else {
        chain.setLink({ href }).run();
      }
    }
    setLinkOpen(false);
  }

  const tableActions = {
    rowBefore: () => focus().addRowBefore().run(),
    rowAfter: () => focus().addRowAfter().run(),
    removeRow: () => focus().deleteRow().run(),
    columnBefore: () => focus().addColumnBefore().run(),
    columnAfter: () => focus().addColumnAfter().run(),
    removeColumn: () => focus().deleteColumn().run(),
    merge: () => focus().mergeCells().run(),
    split: () => focus().splitCell().run(),
    header: () => focus().toggleHeaderRow().run(),
    remove: () => focus().deleteTable().run(),
  };

  return (
    <div className={cn('bg-card', !docked && 'formatting-toolbar sticky z-20 mb-3 rounded-md border border-border')}>
      <div className="flex gap-y-2 overflow-x-auto py-2 lg:flex-wrap" role="toolbar" aria-label={t('正文编辑工具栏', 'Document formatting toolbar')}>
        <Group label={t('撤销与恢复', 'History')}>
          <Tool title={t('撤销', 'Undo')} onClick={() => focus().undo().run()} disabled={!current.undo}><Undo2 size={16} /></Tool>
          <Tool title={t('重做', 'Redo')} onClick={() => focus().redo().run()} disabled={!current.redo}><Redo2 size={16} /></Tool>
        </Group>
        <Group label={t('字体', 'Font')}>
          <Choice label={t('字体', 'Font family')} value={current.font} onChange={(font) => font ? focus().setFontFamily(font).run() : focus().unsetFontFamily().run()}>
            <option value="">{t('默认字体', 'Default font')}</option>
            {fontFamilies.map(([value, zh, en]) => <option key={value} value={value}>{t(zh, en)}</option>)}
            {current.font && !fontFamilies.some(([value]) => value === current.font) && <option value={current.font}>{current.font}</option>}
          </Choice>
          <Choice label={t('字号', 'Font size')} value={current.size} onChange={(size) => size ? focus().setFontSize(size).run() : focus().unsetFontSize().run()}>
            <option value="">{t('默认字号', 'Default size')}</option>
            <option value="12pt">12 pt</option><option value="14pt">14 pt</option><option value="18pt">18 pt</option>
            {current.size && !['12pt', '14pt', '18pt'].includes(current.size) && <option value={current.size}>{current.size}</option>}
          </Choice>
          <Tool title={t('加粗', 'Bold')} active={current.bold} onClick={() => focus().toggleBold().run()}><Bold size={16} /></Tool>
          <Tool title={t('斜体', 'Italic')} active={current.italic} onClick={() => focus().toggleItalic().run()}><Italic size={16} /></Tool>
          <Tool title={t('下划线', 'Underline')} active={current.underline} onClick={() => focus().toggleUnderline().run()}><Underline size={16} /></Tool>
          <Choice label={t('文字颜色', 'Text color')} value={current.color} onChange={(color) => color ? focus().setColor(color).run() : focus().unsetColor().run()}>
            <option value="">{t('默认颜色', 'Default color')}</option>
            {textColors.map(([value, zh, en]) => <option key={value} value={value} style={{ color: value }}>{t(zh, en)}</option>)}
            {current.color && !textColors.some(([value]) => value === current.color) && <option value={current.color}>{t('当前颜色', 'Current color')}</option>}
          </Choice>
          <Choice label={t('文字高亮', 'Highlight color')} value={current.highlight} onChange={(color) => color ? focus().setHighlight({ color }).run() : focus().unsetHighlight().run()}>
            <option value="">{t('无高亮', 'No highlight')}</option>
            {highlights.map(([value, zh, en]) => <option key={value} value={value} style={{ backgroundColor: value }}>{t(zh, en)}</option>)}
            {current.highlight && !highlights.some(([value]) => value === current.highlight) && <option value={current.highlight}>{t('当前高亮', 'Current highlight')}</option>}
          </Choice>
          <Tool title={t('清除文字格式', 'Clear text formatting')} onClick={() => focus().unsetAllMarks().run()}><Eraser size={16} /></Tool>
        </Group>
        <Group label={t('段落和标题', 'Paragraph and headings')}>
          <Choice label={t('段落样式', 'Paragraph style')} value={String(current.heading)} onChange={(value) => {
            const level = headingLevels.find((option) => String(option) === value);
            if (level) focus().setHeading({ level }).run();
            else focus().setParagraph().run();
          }}>
            <option value="0">{t('正文', 'Normal')}</option>
            {headingLevels.map((level) => <option key={level} value={level}>{t(`标题 ${level}`, `Heading ${level}`)}</option>)}
          </Choice>
          <Tool title={t('项目符号', 'Bulleted list')} active={current.bullets} onClick={() => focus().toggleBulletList().run()}><List size={16} /></Tool>
          <Tool title={t('编号列表', 'Numbered list')} active={current.numbers} onClick={() => focus().toggleOrderedList().run()}><ListOrdered size={16} /></Tool>
          <Tool title={t('引用', 'Quote')} active={current.quote} onClick={() => focus().toggleBlockquote().run()}><Quote size={16} /></Tool>
        </Group>
        <Group label={t('插入', 'Insert')}>
          <Popover open={linkOpen} onOpenChange={(open) => {
            setLinkOpen(open);
            if (open) {
              setLink(editor.getAttributes('link').href || '');
              setInvalidLink(false);
            }
          }}>
            <PopoverTrigger asChild>
              <button type="button" aria-label={t('链接', 'Link')} title={t('链接', 'Link')}
                className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-muted"><Link2 size={16} /></button>
            </PopoverTrigger>
            <PopoverContent container={container} align="start" className="w-72 space-y-2 p-3">
              <label className="block text-sm">{t('链接地址', 'Link URL')}
                <input value={link} onChange={(event) => { setLink(event.target.value); setInvalidLink(false); }}
                  onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyLink(); } }}
                  placeholder="https://" className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm" />
              </label>
              {invalidLink && <p role="alert" className="text-xs text-destructive">{t('请输入有效的网址', 'Enter a valid URL')}</p>}
              <Tool title={t('应用链接', 'Apply link')} onClick={applyLink}>{t('应用', 'Apply')}</Tool>
              {current.link && <Tool title={t('移除链接', 'Remove link')} onClick={() => { focus().extendMarkRange('link').unsetLink().run(); setLinkOpen(false); }}>{t('移除', 'Remove')}</Tool>}
            </PopoverContent>
          </Popover>
          <Tool title={t('插入图片', 'Insert image')} onClick={onImage}><ImagePlus size={16} /></Tool>
          <Tool title={t('提示词块', 'Prompt block')} active={current.prompt} onClick={() => focus().setPromptBlock().run()}><Highlighter size={16} /></Tool>
          <Tool title={t('代码块', 'Code block')} active={current.code} onClick={() => focus().toggleCodeBlock().run()}><CodeXml size={16} /></Tool>
          <Tool title={t('插入表格', 'Insert table')} disabled={current.table} onClick={() => focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 size={16} /></Tool>
        </Group>
        {current.table && (
          <Group label={t('表格', 'Table')}>
            <Choice label={t('表格操作', 'Table actions')} value="" onChange={(action) => tableActions[action as keyof typeof tableActions]?.()}>
              <option value="">{t('表格操作', 'Table actions')}</option>
              <option value="rowBefore">{t('在上方插入行', 'Insert row above')}</option>
              <option value="rowAfter">{t('在下方插入行', 'Insert row below')}</option>
              <option value="removeRow">{t('删除所选行', 'Delete selected rows')}</option>
              <option value="columnBefore">{t('在左侧插入列', 'Insert column left')}</option>
              <option value="columnAfter">{t('在右侧插入列', 'Insert column right')}</option>
              <option value="removeColumn">{t('删除所选列', 'Delete selected columns')}</option>
              <option value="merge" disabled={!current.canMerge}>{t('合并所选单元格', 'Merge selected cells')}</option>
              <option value="split" disabled={!current.canSplit}>{t('拆分单元格', 'Split cell')}</option>
              <option value="header">{t('切换表头行', 'Toggle header row')}</option>
              <option value="remove">{t('删除表格', 'Delete table')}</option>
            </Choice>
          </Group>
        )}
        {current.gallery && (
          <Group label={t('图片组', 'Image gallery')}>
            <Choice label={t('图片组列数', 'Gallery columns')} value={current.galleryColumns}
              onChange={(columns) => focus().updateAttributes('imageGallery', { columns }).run()}>
              <option value="1">{t('单列', 'One column')}</option>
              <option value="2">{t('双列', 'Two columns')}</option>
              <option value="3">{t('三列', 'Three columns')}</option>
            </Choice>
            <Tool title={t('拆分图片组', 'Split gallery')} onClick={() => focus().splitImageGallery().run()}>
              {t('拆分图片组', 'Split gallery')}
            </Tool>
          </Group>
        )}
        {current.image && (
          <Group label={t('图片', 'Image')}>
            {current.canGroupImages && (
              <Tool title={t('与下一张并排', 'Group with next image')} onClick={() => focus().groupWithNextImage().run()}>
                {t('与下一张并排', 'Group with next image')}
              </Tool>
            )}
            <Choice label={t('图片对齐', 'Image alignment')} value={current.imageAlign} onChange={(align) => focus().updateAttributes('editorImage', { align }).run()}>
              <option value="left">{t('左对齐', 'Align left')}</option>
              <option value="center">{t('居中', 'Center')}</option>
              <option value="right">{t('右对齐', 'Align right')}</option>
            </Choice>
            <Choice label={t('图片宽度', 'Image width')} value={current.imageWidth} onChange={(width) => focus().updateAttributes('editorImage', { width }).run()}>
              {['25%', '50%', '75%', '100%'].map((width) => <option key={width} value={width}>{width}</option>)}
              {current.imageWidth && !['25%', '50%', '75%', '100%'].includes(current.imageWidth) && <option value={current.imageWidth}>{current.imageWidth}</option>}
            </Choice>
            <Popover open={captionOpen} onOpenChange={(open) => {
              setCaptionOpen(open);
              if (open) setCaption(editor.getAttributes('editorImage').caption || '');
            }}>
              <PopoverTrigger asChild>
                <button type="button" className="rounded px-2 py-1 text-xs hover:bg-muted">{t('图片说明', 'Caption')}</button>
              </PopoverTrigger>
              <PopoverContent container={container} align="start" className="w-64 space-y-2 p-3">
                <label className="block text-sm">{t('图片说明', 'Caption')}
                  <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={300}
                    className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm" />
                </label>
                <Tool title={t('应用图片说明', 'Apply caption')} onClick={() => {
                  focus().updateAttributes('editorImage', { caption: caption.trim() }).run();
                  setCaptionOpen(false);
                }}>{t('应用', 'Apply')}</Tool>
              </PopoverContent>
            </Popover>
          </Group>
        )}
      </div>
    </div>
  );
}
