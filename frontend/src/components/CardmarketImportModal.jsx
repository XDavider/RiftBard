import React, { useState, useRef } from 'react';
import { X, Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, RefreshCw, PlusCircle, Loader2 } from 'lucide-react';
import { parseAndMatchCardmarketCsv } from '../utils/cardmarketCsv';

export default function CardmarketImportModal({
  isOpen,
  onClose,
  API_URL,
  allCards = [],
  onImportSuccess
}) {
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState('add'); // 'add' | 'sync'
  const [parsed, setParsed] = useState(null);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const resetState = () => {
    setFileName('');
    setParsed(null);
    setError('');
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const processFile = async (file) => {
    if (!file) return;
    setError('');
    setParsed(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const result = parseAndMatchCardmarketCsv(text, allCards);
      if (result.items.length === 0) {
        setError('No se ha podido emparejar ninguna carta del CSV con el catálogo actual.');
        setParsed(result);
        return;
      }
      setParsed(result);
    } catch (err) {
      setError(err.message || 'No se pudo leer el archivo CSV.');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleConfirmImport = async () => {
    if (!parsed || parsed.items.length === 0 || importing) return;

    setImporting(true);
    setError('');
    try {
      const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const payloadItems = parsed.items.map(({ card_id, normal_count, foil_count, sale_total }) => ({
        card_id,
        normal_count,
        foil_count,
        sale_total
      }));

      const res = await fetch(`${API_URL}/collection/import-cardmarket`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ mode, items: payloadItems })
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          res.status === 404
            ? 'El endpoint de importación no está disponible todavía (reinicia el servidor backend o despliega los últimos cambios).'
            : `Respuesta inesperada del servidor (${res.status}). Asegúrate de que el backend esté actualizado.`
        );
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al importar el inventario.');
      }

      if (onImportSuccess) {
        onImportSuccess(data);
      }
      resetState();
      onClose();
    } catch (err) {
      setError(err.message || 'Error al conectar con el servidor.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm sm:p-4"
      onClick={handleClose}
    >
      <div
        className="bg-surface border border-line w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#D0CEC6]" />
        </div>

        <header className="px-5 py-3.5 border-b border-line flex justify-between items-center bg-app">
          <h2 className="text-base sm:text-lg font-bold text-ink-primary font-display flex items-center gap-2">
            <FileSpreadsheet size={18} className="text-[#15803D]" />
            Importar CSV de Cardmarket
          </h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-ink-secondary hover:text-ink-primary transition-colors rounded-[10px] hover:bg-subtle"
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </header>

        <div className="p-5 space-y-4 flex-1 overflow-y-auto">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-[#15803D] bg-green-50/50 dark:bg-green-950/20'
                : 'border-line hover:border-[#15803D]/60 bg-app'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <Upload size={24} className="mx-auto text-[#15803D] mb-2" />
            <p className="text-sm font-semibold text-ink-primary">
              {fileName ? fileName : 'Selecciona o arrastra tu CSV de Cardmarket'}
            </p>
            <p className="text-xs text-ink-secondary mt-1">
              Compatible con &quot;Card market stock exporter&quot; (lupzn). Solo se procesan los campos necesarios en tu navegador.
            </p>
          </div>

          {/* Import Mode Selector */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider block">
              ¿Cómo quieres aplicar este CSV?
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('add')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  mode === 'add'
                    ? 'border-[#15803D] bg-green-50/60 dark:bg-green-950/30 ring-1 ring-[#15803D]'
                    : 'border-line bg-app hover:bg-subtle'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                  <PlusCircle size={15} className="text-[#15803D] shrink-0" />
                  <span>Añadir a mi colección</span>
                </div>
                <p className="text-[11px] text-ink-secondary mt-1 leading-snug">
                  Suma estas copias a tu stock actual y las añade a la venta.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('sync')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  mode === 'sync'
                    ? 'border-[#B45309] bg-amber-50/60 dark:bg-amber-950/30 ring-1 ring-[#B45309]'
                    : 'border-line bg-app hover:bg-subtle'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                  <RefreshCw size={15} className="text-[#B45309] shrink-0" />
                  <span>Sobreescribir / Sincronizar</span>
                </div>
                <p className="text-[11px] text-ink-secondary mt-1 leading-snug">
                  Iguala tu stock al CSV: solo actualiza cambios y elimina las cartas que ya no estén en el archivo.
                </p>
              </button>
            </div>
          </div>

          {/* Parsed Preview */}
          {parsed && parsed.items.length > 0 && (
            <div className="rounded-xl border border-line bg-app p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#15803D] dark:text-green-400">
                <CheckCircle2 size={15} />
                <span>Vista previa lista para importar</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-surface border border-line">
                  <div className="text-base font-extrabold text-ink-primary tabular-nums">{parsed.stats.matchedUniqueCards}</div>
                  <div className="text-[10px] text-ink-secondary uppercase">Modelos</div>
                </div>
                <div className="p-2 rounded-lg bg-surface border border-line">
                  <div className="text-base font-extrabold text-[#15803D] dark:text-green-400 tabular-nums">{parsed.stats.totalCopies}</div>
                  <div className="text-[10px] text-ink-secondary uppercase">Copias totales</div>
                </div>
                <div className="p-2 rounded-lg bg-surface border border-line">
                  <div className="text-base font-extrabold text-ink-primary tabular-nums">
                    {parsed.stats.totalNormal}N · <span className="text-[#B45309] dark:text-amber-400">{parsed.stats.totalFoil}F</span>
                  </div>
                  <div className="text-[10px] text-ink-secondary uppercase">Norm / Foil</div>
                </div>
              </div>

              {parsed.unmatched.length > 0 && (
                <div className="pt-2 border-t border-line">
                  <p className="text-[11px] font-semibold text-[#B45309] dark:text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle size={13} />
                    {parsed.unmatched.length} fila(s) no encontradas en el catálogo (se omitirán):
                  </p>
                  <ul className="mt-1 max-h-24 overflow-y-auto text-[11px] text-ink-secondary space-y-0.5 pl-4 list-disc">
                    {parsed.unmatched.slice(0, 30).map((u, idx) => (
                      <li key={`${u.line}-${idx}`}>
                        {u.name} {u.expansion ? `(${u.expansion})` : ''} ×{u.amount}
                      </li>
                    ))}
                    {parsed.unmatched.length > 30 && (
                      <li>...y {parsed.unmatched.length - 30} más</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Auto-sell notice */}
          <div className="rounded-xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800/60 p-3 text-[11px] text-[#92400E] dark:text-amber-300 leading-snug">
            <strong>Nota:</strong> Las cartas importadas se pondrán automáticamente a la venta y se desactivará el interruptor <em>&quot;Auto-vender Common/Uncommon (&gt;3x)&quot;</em> para que todo tu stock importado quede disponible.
          </div>

          {error && (
            <p className="text-[#B91C1C] text-xs font-semibold bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-2.5 rounded-lg">
              {error}
            </p>
          )}
        </div>

        <footer className="px-5 py-3.5 border-t border-line bg-app flex justify-end gap-2.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5">
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-ink-secondary hover:text-ink-primary bg-surface border border-line rounded-[10px] transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={importing || !parsed || parsed.items.length === 0}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-45 rounded-[10px] transition-colors flex items-center gap-2 cursor-pointer"
          >
            {importing ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            <span>{importing ? 'Importando...' : mode === 'sync' ? 'Sincronizar stock' : 'Importar y vender'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
