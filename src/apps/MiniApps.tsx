import React, { useState } from 'react';
import { RotateCw, Save, ShieldCheck } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { getChildren, ROOT_IDS } from '../core/FileSystemEngine';

export const CalculatorApp: React.FC = () => {
  const [expr, setExpr] = useState('0');

  const press = (val: string) => {
    if (val === 'C') {
      setExpr('0');
      return;
    }
    if (val === '=') {
      try {
        // Safe arithmetic evaluation for digits and +-*/.
        if (/^[0-9+\-*/.() ]+$/.test(expr)) {
          const result = Function(`"use strict"; return (${expr})`)();
          setExpr(String(Number(result.toFixed(6))));
        }
      } catch {
        setExpr('Error');
      }
      return;
    }
    setExpr((prev) => (prev === '0' || prev === 'Error' ? val : prev + val));
  };

  const keys = [
    '7', '8', '9', '/',
    '4', '5', '6', '*',
    '1', '2', '3', '-',
    '0', '.', 'C', '+',
  ];

  return (
    <div dir="ltr" className="h-full bg-slate-900 text-white p-4 flex flex-col gap-3">
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-right text-2xl font-mono-tabular truncate">
        {expr}
      </div>
      <div className="grid grid-cols-4 gap-2 flex-1">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold text-base"
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => press('=')}
          className="col-span-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-base"
        >
          =
        </button>
      </div>
    </div>
  );
};

export const PhotoStudioApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const vfs = useSimulatorStore((s) => s.vfs);
  const pictures = getChildren(vfs, ROOT_IDS.PICTURES).filter(
    (n) => n.type === 'image' && n.imageSrc,
  );
  const [selected, setSelected] = useState(pictures[0]?.imageSrc || '');
  const [brightness, setBrightness] = useState(100);
  const [rotation, setRotation] = useState(0);

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100 text-xs">
      <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span>{language === 'ar' ? 'السطوع' : 'Brightness'}</span>
          <input
            type="range"
            min={50}
            max={150}
            value={brightness}
            onChange={(e) => setBrightness(Number(e.target.value))}
            className="accent-sky-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setRotation((r) => (r + 90) % 360)}
          className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center gap-1"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'تدوير 90°' : 'Rotate 90°'}</span>
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        {selected && (
          <img
            src={selected}
            alt="Photo Studio Preview"
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full rounded-lg object-contain transition-transform"
            style={{
              filter: `brightness(${brightness}%)`,
              transform: `rotate(${rotation}deg)`,
            }}
          />
        )}
      </div>
      <div className="p-2 bg-slate-900 border-t border-slate-800 flex gap-2 overflow-x-auto">
        {pictures.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelected(p.imageSrc || '')}
            className={`p-1 rounded border ${
              selected === p.imageSrc ? 'border-sky-500' : 'border-slate-700'
            }`}
          >
            <img
              src={p.imageSrc}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="w-14 h-10 object-cover rounded"
            />
          </button>
        ))}
      </div>
    </div>
  );
};

export const CodePadApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const showToast = useSimulatorStore((s) => s.showToast);
  const [code, setCode] = useState('// PC MASTER Code Pad\nconsole.log("Hello PC MASTER");');
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const editorRef = React.useRef<HTMLTextAreaElement | null>(null);

  const handleSave = () => {
    createVfsFile(ROOT_IDS.DOCUMENTS, 'Code_Snippet.txt', 'text', code);
    showToast(
      language === 'ar' ? 'تم الحفظ في المستندات' : 'Saved to Documents',
      'success',
    );
  };

  React.useEffect(() => {
    const onShortcut = (e: Event) => {
      const detail = (e as CustomEvent<{ action: string }>).detail;
      if (!detail) return;
      if (!rootRef.current?.closest('[data-pc-window-active="true"]')) return;
      if (detail.action === 'save') handleSave();
      if (detail.action === 'selectAll' && editorRef.current) {
        editorRef.current.focus();
        editorRef.current.select();
      }
    };
    window.addEventListener('pcmaster:shortcut', onShortcut);
    return () => window.removeEventListener('pcmaster:shortcut', onShortcut);
  });

  return (
    <div ref={rootRef} className="h-full flex flex-col bg-slate-950 text-slate-100 text-xs">
      <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex justify-between items-center">
        <span className="font-mono-tabular text-sky-400">snippet.txt</span>
        <button
          type="button"
          onClick={handleSave}
          className="px-3 py-1 rounded bg-sky-600 text-white flex items-center gap-1"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'حفظ (Ctrl+S)' : 'Save (Ctrl+S)'}</span>
        </button>
      </div>
      <textarea
        ref={editorRef}
        dir="ltr"
        data-pc-preferred-input="true"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className="flex-1 p-4 bg-slate-950 text-emerald-300 font-mono-tabular focus:outline-none resize-none"
      />
    </div>
  );
};

export const SecurityShieldApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const runMaintenanceScan = useSimulatorStore((s) => s.runMaintenanceScan);
  const lastScan = useSimulatorStore((s) => s.desktop.lastMaintenanceScanAt);

  return (
    <div className="h-full bg-white text-slate-900 p-6 flex flex-col items-center justify-center text-center gap-4 text-xs">
      <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
        <ShieldCheck className="w-7 h-7 text-emerald-600" />
      </div>
      <h4 className="text-base font-bold">
        {language === 'ar' ? 'درع حماية PC MASTER' : 'PC MASTER Security Shield'}
      </h4>
      <p className="text-slate-600 max-w-xs">
        {lastScan
          ? language === 'ar'
            ? 'النظام محمي ولا توجد ملفات ضارة.'
            : 'Your virtual system is protected and clean.'
          : language === 'ar'
          ? 'قم بتشغيل الفحص السريع للتحقق من أمان جهازك.'
          : 'Run a quick scan to verify virtual system integrity.'}
      </p>
      <button
        type="button"
        onClick={runMaintenanceScan}
        className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold"
      >
        {language === 'ar' ? 'فحص النظام الآن' : 'Scan System Now'}
      </button>
    </div>
  );
};
