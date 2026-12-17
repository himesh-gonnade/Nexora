import React, { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import OrderedList from '@tiptap/extension-ordered-list';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Link from '@tiptap/extension-link';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Palette,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react';

const StyledOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      listType: {
        default: 'decimal',
        parseHTML: (el) => (el as HTMLElement).style.listStyleType || 'decimal',
        renderHTML: (attrs) => ({
          style: `list-style-type: ${attrs.listType || 'decimal'}`,
        }),
      },
    };
  },
});

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  error?: boolean;
}

const COLOR_SWATCHES = ['#0f172a', '#4f46e5', '#0284c7', '#059669', '#d97706', '#dc2626', '#7c3aed'];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder,
  error = false,
}) => {
  const [showColors, setShowColors] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        orderedList: false,
        heading: { levels: [1, 2, 3] },
      }),
      StyledOrderedList,
      Underline,
      TextStyle,
      Color,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
    ],
    content: value || '',
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) return null;

  const toggleNumberedList = (listType: 'decimal' | 'upper-roman' | 'lower-alpha') => {
    const isActiveSame =
      editor.isActive('orderedList') && editor.getAttributes('orderedList').listType === listType;
    if (isActiveSame) {
      editor.chain().focus().toggleOrderedList().run();
      return;
    }
    if (!editor.isActive('orderedList')) {
      editor.chain().focus().toggleOrderedList().updateAttributes('orderedList', { listType }).run();
    } else {
      editor.chain().focus().updateAttributes('orderedList', { listType }).run();
    }
  };

  const convertSelectionToUppercase = () => {
    const { from, to, empty } = editor.state.selection;
    if (empty) return;
    const text = editor.state.doc.textBetween(from, to, ' ');
    editor.chain().focus().insertContentAt({ from, to }, text.toUpperCase()).run();
  };

  const handleSetLink = () => {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter URL (https://...)', prev);
    if (url === null) return;
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const safeUrl = /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    editor.chain().focus().setLink({ href: safeUrl }).run();
  };

  const btnCls = (active = false) =>
    `inline-flex items-center justify-center min-h-[32px] min-w-[32px] px-2 rounded-md text-xs font-semibold transition touch-manipulation ${
      active
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-700 hover:bg-slate-100 active:bg-slate-200'
    }`;

  return (
    <div
      className={`rounded-xl border bg-white overflow-hidden transition ${
        error ? 'border-rose-400 ring-1 ring-rose-400' : 'border-slate-300 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500'
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 border-b border-slate-200 bg-slate-50/80">
        {/* Headings */}
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={btnCls(editor.isActive('heading', { level: 1 }))} title="Heading 1">H1</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btnCls(editor.isActive('heading', { level: 2 }))} title="Heading 2">H2</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btnCls(editor.isActive('heading', { level: 3 }))} title="Heading 3">H3</button>
        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Basic formatting */}
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btnCls(editor.isActive('bold'))} title="Bold"><Bold className="h-3.5 w-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btnCls(editor.isActive('italic'))} title="Italic"><Italic className="h-3.5 w-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={btnCls(editor.isActive('underline'))} title="Underline"><UnderlineIcon className="h-3.5 w-3.5" /></button>
        <button type="button" onClick={convertSelectionToUppercase} className={btnCls(false)} title="Convert selected text to UPPERCASE">AA</button>
        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Text Alignment */}
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('left').run()} className={btnCls(editor.isActive({ textAlign: 'left' }))} title="Align Left"><AlignLeft className="h-3.5 w-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('center').run()} className={btnCls(editor.isActive({ textAlign: 'center' }))} title="Align Center"><AlignCenter className="h-3.5 w-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('right').run()} className={btnCls(editor.isActive({ textAlign: 'right' }))} title="Align Right"><AlignRight className="h-3.5 w-3.5" /></button>
        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Lists: Bullet, Decimal, Roman, Alpha */}
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btnCls(editor.isActive('bulletList'))} title="Bullet List"><List className="h-3.5 w-3.5" /></button>
        <button
          type="button"
          onClick={() => toggleNumberedList('decimal')}
          className={btnCls(editor.isActive('orderedList') && editor.getAttributes('orderedList').listType === 'decimal')}
          title="Numbered List (1, 2, 3)"
        >
          <ListOrdered className="h-3.5 w-3.5 mr-0.5" />123
        </button>
        <button
          type="button"
          onClick={() => toggleNumberedList('upper-roman')}
          className={btnCls(editor.isActive('orderedList') && editor.getAttributes('orderedList').listType === 'upper-roman')}
          title="Roman Numbering (I, II, III)"
        >
          I·II
        </button>
        <button
          type="button"
          onClick={() => toggleNumberedList('lower-alpha')}
          className={btnCls(editor.isActive('orderedList') && editor.getAttributes('orderedList').listType === 'lower-alpha')}
          title="Alphabetical List (a, b, c)"
        >
          a·b·c
        </button>
        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Text Color */}
        <div className="relative">
          <button type="button" onClick={() => setShowColors((v) => !v)} className={btnCls(showColors)} title="Text Color">
            <Palette className="h-3.5 w-3.5" />
          </button>
          {showColors && (
            <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-slate-200 rounded-lg shadow-lg p-2 flex items-center gap-1.5">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    editor.chain().focus().setColor(hex).run();
                    setShowColors(false);
                  }}
                  className="h-5 w-5 rounded-full border border-slate-200"
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().unsetColor().run();
                  setShowColors(false);
                }}
                className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        {/* Links */}
        <button type="button" onClick={handleSetLink} className={btnCls(editor.isActive('link'))} title="Insert Link"><LinkIcon className="h-3.5 w-3.5" /></button>
        {editor.isActive('link') && (
          <button type="button" onClick={() => editor.chain().focus().unsetLink().run()} className={btnCls(false)} title="Remove Link"><Unlink className="h-3.5 w-3.5" /></button>
        )}
        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Undo / Redo */}
        <button type="button" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} className={`${btnCls(false)} disabled:opacity-40`} title="Undo"><Undo2 className="h-3.5 w-3.5" /></button>
        <button type="button" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} className={`${btnCls(false)} disabled:opacity-40`} title="Redo"><Redo2 className="h-3.5 w-3.5" /></button>
      </div>

      {/* Editor Surface */}
      <div className="nexora-richtext px-3.5 py-3 text-sm text-slate-800">
        {placeholder && !value && (
          <div className="text-xs text-slate-400 pointer-events-none select-none mb-1">{placeholder}</div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};
