import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Image as ImageIcon,
  Italic,
  Printer,
  Save,
  Table as TableIcon,
  Underline,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { getChildren, ROOT_IDS } from '../core/FileSystemEngine';
import {
  prepareScreenInputFocus,
  setLastVirtualFocusedInput,
} from '../core/VirtualPointerEngine';

interface WriterAppProps {
  initialFileId?: string;
}

export const WriterApp: React.FC<WriterAppProps> = ({ initialFileId }) => {
  const language = useSimulatorStore((s) => s.language);
  const vfs = useSimulatorStore((s) => s.vfs);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const updateVfsFile = useSimulatorStore((s) => s.updateVfsFile);
  const markDocumentPrinted = useSimulatorStore((s) => s.markDocumentPrinted);
  const showToast = useSimulatorStore((s) => s.showToast);

  const existingNode = initialFileId ? vfs[initialFileId] : undefined;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [docId, setDocId] = useState<string | null>(existingNode?.id || null);
  const [fileName, setFileName] = useState(
    existingNode?.name ||
      (language === 'ar' ? 'مستند_جديد.doc' : 'New_Document.doc'),
  );
  const [text, setText] = useState<string>(existingNode?.content ?? '');
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [fontSize, setFontSize] = useState<number>(15);
  const [align, setAlign] = useState<'right' | 'center' | 'left'>(
    language === 'ar' ? 'right' : 'left',
  );
  const [textColor, setTextColor] = useState('#0F172A');
  const [tableData, setTableData] = useState<string[][] | null>(
    existingNode?.tableData || null,
  );
  const [embeddedImages, setEmbeddedImages] = useState<string[]>(
    existingNode?.embeddedImages || [],
  );
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [printPreview, setPrintPreview] = useState(false);

  const pictures = getChildren(vfs, ROOT_IDS.PICTURES).filter(
    (n) => n.type === 'image' && n.imageSrc,
  );

  // Auto-focus document area on open so 3D keyboard typing starts immediately
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    setLastVirtualFocusedInput(el);
    window.setTimeout(() => {
      if (el.isConnected) {
        prepareScreenInputFocus(el);
        el.focus({ preventScroll: true });
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // ignore
        }
      }
    }, 40);
  }, []);

  // Consume virtual keyboard events when active
  useEffect(() => {
    const onVirtualKey = (e: Event) => {
      const detail = (e as CustomEvent<{ key: string }>).detail;
      if (!detail) return;
      if (detail.key === 'Backspace') {
        setText((prev) => prev.slice(0, -1));
      } else if (detail.key === 'Enter') {
        setText((prev) => prev + '\n');
      } else if (detail.key.length === 1) {
        setText((prev) => prev + detail.key);
      }
    };
    window.addEventListener('pcmaster:virtual-key', onVirtualKey);
    return () => window.removeEventListener('pcmaster:virtual-key', onVirtualKey);
  }, []);

  const handleSave = () => {
    const cleanName = fileName.trim() || 'Document.doc';
    if (docId && vfs[docId]) {
      updateVfsFile(docId, {
        name: cleanName,
        content: text,
        tableData: tableData || undefined,
        embeddedImages,
      });
    } else {
      const created = createVfsFile(ROOT_IDS.DOCUMENTS, cleanName, 'document', text, {
        tableData: tableData || undefined,
        embeddedImages,
      });
      setDocId(created.id);
    }
    showToast(
      language === 'ar'
        ? `تم حفظ "${cleanName}" في مجلد المستندات.`
        : `Saved "${cleanName}" to Documents folder.`,
      'success',
    );
  };

  useEffect(() => {
    const onShortcut = (e: Event) => {
      const detail = (e as CustomEvent<{ action: string }>).detail;
      if (!detail) return;
      const winEl = rootRef.current?.closest('[data-pc-window-active="true"]');
      if (!winEl) return;
      if (detail.action === 'save') {
        handleSave();
      } else if (detail.action === 'selectAll' && textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.select();
      }
    };
    window.addEventListener('pcmaster:shortcut', onShortcut);
    return () => window.removeEventListener('pcmaster:shortcut', onShortcut);
  });

  const handleInsertTable = () => {
    setTableData([
      [language === 'ar' ? 'العنصر' : 'Item', language === 'ar' ? 'الوصف' : 'Notes'],
      ['PC MASTER', language === 'ar' ? 'تدريب عملي' : 'Hands-on training'],
    ]);
  };

  const handlePrint = () => {
    markDocumentPrinted();
    setPrintPreview(true);
    window.setTimeout(() => window.print(), 150);
  };

  return (
    <div ref={rootRef} className="h-full flex flex-col bg-slate-100 text-slate-900 text-xs relative">
      {/* Toolbar */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-1.5">
        <input
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 font-medium w-40"
        />
        <button
          type="button"
          onClick={handleSave}
          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'حفظ' : 'Save'}</span>
        </button>

        <div className="h-4 w-px bg-slate-300 mx-0.5" />

        <button
          type="button"
          onClick={() => setIsBold((v) => !v)}
          className={`p-1.5 rounded ${isBold ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-100'}`}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setIsItalic((v) => !v)}
          className={`p-1.5 rounded ${isItalic ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-100'}`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setIsUnderline((v) => !v)}
          className={`p-1.5 rounded ${isUnderline ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-100'}`}
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <select
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          className="px-1.5 py-1 rounded border border-slate-200 bg-white"
        >
          <option value={13}>13px</option>
          <option value={15}>15px</option>
          <option value={18}>18px</option>
          <option value={22}>22px</option>
        </select>

        <input
          type="color"
          value={textColor}
          onChange={(e) => setTextColor(e.target.value)}
          className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
          title={language === 'ar' ? 'لون النص' : 'Text Color'}
        />

        <div className="h-4 w-px bg-slate-300 mx-0.5" />

        <button
          type="button"
          onClick={() => setAlign('right')}
          className={`p-1.5 rounded ${align === 'right' ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-100'}`}
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setAlign('center')}
          className={`p-1.5 rounded ${align === 'center' ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-100'}`}
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setAlign('left')}
          className={`p-1.5 rounded ${align === 'left' ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-100'}`}
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-slate-300 mx-0.5" />

        <button
          type="button"
          onClick={handleInsertTable}
          className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center gap-1"
        >
          <TableIcon className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'جدول' : 'Table'}</span>
        </button>

        <button
          type="button"
          onClick={() => setImagePickerOpen(true)}
          className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center gap-1"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'صورة' : 'Image'}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center gap-1"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'طباعة' : 'Print'}</span>
        </button>
      </div>

      {/* Document Page Canvas */}
      <div className="flex-1 overflow-y-auto os-scroll p-4">
        <div
          id={printPreview ? 'printable-document' : undefined}
          className="max-w-xl mx-auto min-h-[300px] bg-white border border-slate-200 shadow-sm rounded-lg p-6 space-y-4"
        >
          <textarea
            ref={textareaRef}
            data-pc-preferred-input="true"
            value={text}
            onFocus={(e) => setLastVirtualFocusedInput(e.currentTarget)}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              language === 'ar'
                ? 'ابدأ الكتابة هنا من لوحة المفاتيح بالعربية أو الإنجليزية...'
                : 'Start typing here with the Arabic or English keyboard...'
            }
            rows={8}
            className="w-full resize-none focus:outline-none leading-relaxed placeholder:text-slate-400"
            style={{
              fontWeight: isBold ? 700 : 400,
              fontStyle: isItalic ? 'italic' : 'normal',
              textDecoration: isUnderline ? 'underline' : 'none',
              fontSize: `${fontSize}px`,
              textAlign: align,
              color: textColor,
            }}
          />

          {tableData && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <tbody>
                  {tableData.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="border border-slate-300 p-1.5 bg-slate-50/50"
                        >
                          <input
                            value={cell}
                            onChange={(e) => {
                              const next = tableData.map((r, ri) =>
                                ri === rIdx
                                  ? r.map((c, ci) =>
                                      ci === cIdx ? e.target.value : c,
                                    )
                                  : r,
                              );
                              setTableData(next);
                            }}
                            className="w-full bg-transparent focus:outline-none"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {embeddedImages.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {embeddedImages.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt="Embedded document graphic"
                  referrerPolicy="no-referrer"
                  className="w-full h-32 object-cover rounded-lg border border-slate-200"
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Image Picker Modal */}
      {imagePickerOpen && (
        <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-20">
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-4 shadow-xl space-y-3">
            <div className="font-semibold text-slate-900">
              {language === 'ar'
                ? 'اختر صورة من مجلد الصور'
                : 'Insert Image from Pictures'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {pictures.map((pic) => (
                <button
                  key={pic.id}
                  type="button"
                  onClick={() => {
                    if (pic.imageSrc) {
                      setEmbeddedImages((prev) => [...prev, pic.imageSrc!]);
                    }
                    setImagePickerOpen(false);
                  }}
                  className="border border-slate-200 rounded-lg p-1.5 hover:border-sky-500 text-start"
                >
                  <img
                    src={pic.imageSrc}
                    alt={pic.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-20 object-cover rounded"
                  />
                  <div className="mt-1 truncate text-[11px]">{pic.name}</div>
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setImagePickerOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              >
                {language === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
