import React, { useEffect, useMemo, useState } from 'react';
import { X, Check, Search, Sparkles, RefreshCw, Trash2, Database, ArrowRight } from 'lucide-react';

const FIELD_LABELS = {
  id: 'ID',
  name: 'Nombre',
  set_name: 'Set',
  card_type: 'Tipo',
  energy_cost: 'Coste',
  element: 'Elemento',
  rarity: 'Rareza',
  ability_text: 'Texto',
  image_url: 'Imagen',
  card_code: 'Código',
  tags: 'Tags'
};

function formatDiffValue(val) {
  const str = String(val ?? '');
  if (!str) return '(vacío)';
  if (str.length > 60) return str.slice(0, 57) + '...';
  return str;
}

export default function SyncReviewModal({ isOpen, previewData, onClose, onApply, applying }) {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'new' | 'updated' | 'obsolete'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUpsertIds, setSelectedUpsertIds] = useState(() => new Set());
  const [selectedDeleteIds, setSelectedDeleteIds] = useState(() => new Set());

  useEffect(() => {
    if (!isOpen || !previewData) return;
    const defaultUpserts = new Set([
      ...(previewData.newCards || []).map(c => c.id),
      ...(previewData.updatedCards || []).map(c => c.id)
    ]);
    setSelectedUpsertIds(defaultUpserts);
    setSelectedDeleteIds(new Set());
    setActiveTab('all');
    setSearchTerm('');
  }, [isOpen, previewData]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !applying) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, applying, onClose]);

  const allItems = useMemo(() => {
    if (!previewData) return [];
    const news = (previewData.newCards || []).map(c => ({ ...c, _kind: 'new' }));
    const updates = (previewData.updatedCards || []).map(c => ({ ...c, _kind: 'updated' }));
    const obsoletes = (previewData.obsoleteCards || []).map(c => ({ ...c, _kind: 'obsolete' }));
    return [...news, ...updates, ...obsoletes];
  }, [previewData]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allItems.filter(item => {
      if (activeTab !== 'all' && item._kind !== activeTab) return false;
      if (!q) return true;
      return (
        (item.name || '').toLowerCase().includes(q) ||
        (item.set_name || '').toLowerCase().includes(q) ||
        (item.card_code || '').toLowerCase().includes(q) ||
        (item.id || '').toLowerCase().includes(q)
      );
    });
  }, [allItems, activeTab, searchTerm]);

  if (!isOpen || !previewData) return null;

  const newCount = previewData.newCards?.length || 0;
  const updatedCount = previewData.updatedCards?.length || 0;
  const obsoleteCount = previewData.obsoleteCards?.length || 0;

  const isSelected = (item) =>
    item._kind === 'obsolete' ? selectedDeleteIds.has(item.id) : selectedUpsertIds.has(item.id);

  const toggleItem = (item) => {
    if (item._kind === 'obsolete') {
      setSelectedDeleteIds(prev => {
        const next = new Set(prev);
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
        return next;
      });
    } else {
      setSelectedUpsertIds(prev => {
        const next = new Set(prev);
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
        return next;
      });
    }
  };

  const selectVisible = (checked) => {
    const nextUpsert = new Set(selectedUpsertIds);
    const nextDelete = new Set(selectedDeleteIds);
    for (const item of filteredItems) {
      if (item._kind === 'obsolete') {
        if (checked) nextDelete.add(item.id);
        else nextDelete.delete(item.id);
      } else {
        if (checked) nextUpsert.add(item.id);
        else nextUpsert.delete(item.id);
      }
    }
    setSelectedUpsertIds(nextUpsert);
    setSelectedDeleteIds(nextDelete);
  };

  const totalSelected = selectedUpsertIds.size + selectedDeleteIds.size;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => !applying && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-review-modal-title"
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line bg-canvas/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Database size={18} />
            </div>
            <div>
              <h2 id="sync-review-modal-title" className="text-base font-bold text-ink-primary">
                Revisión de sincronización (RiftHunt API)
              </h2>
              <p className="text-xs text-ink-secondary">
                {previewData.totalRemote} cartas en API · {previewData.unchangedCount} sin cambios · Elige qué cambios aplicar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={applying}
            className="p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-hover transition-colors disabled:opacity-50"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs & Controls */}
        <div className="px-5 py-3 border-b border-line flex flex-col gap-3 bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: `Todas (${allItems.length})` },
                { key: 'new', label: `Nuevas (${newCount})`, badge: 'text-emerald-600 dark:text-emerald-400' },
                { key: 'updated', label: `Actualizaciones (${updatedCount})`, badge: 'text-amber-600 dark:text-amber-400' },
                { key: 'obsolete', label: `Obsoletas (${obsoleteCount})`, badge: 'text-rose-600 dark:text-rose-400' }
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                    activeTab === tab.key
                      ? 'bg-ink-primary text-canvas border-ink-primary'
                      : 'bg-canvas text-ink-secondary border-line hover:text-ink-primary'
                  }`}
                >
                  <span className={activeTab === tab.key ? '' : (tab.badge || '')}>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectVisible(true)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-line bg-canvas text-ink-primary hover:bg-surface-hover transition-colors"
              >
                Marcar visibles
              </button>
              <button
                type="button"
                onClick={() => selectVisible(false)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-line bg-canvas text-ink-secondary hover:text-ink-primary hover:bg-surface-hover transition-colors"
              >
                Desmarcar visibles
              </button>
            </div>
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por nombre, código (ej. VEN-R06B), set o ID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-canvas border border-line text-ink-primary placeholder:text-ink-secondary/70 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-ink-secondary">
              No hay cartas que coincidan con este filtro.
            </div>
          ) : (
            filteredItems.map(item => {
              const checked = isSelected(item);
              const kindBadge =
                item._kind === 'new'
                  ? { label: 'NUEVA', icon: Sparkles, cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' }
                  : item._kind === 'updated'
                    ? { label: 'ACTUALIZACIÓN', icon: RefreshCw, cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30' }
                    : { label: 'OBSOLETA', icon: Trash2, cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30' };
              const BadgeIcon = kindBadge.icon;

              return (
                <label
                  key={`${item._kind}-${item.id}`}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-canvas border-amber-500/40'
                      : 'bg-canvas/40 border-line opacity-75 hover:opacity-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(item)}
                    className="mt-1 h-4 w-4 accent-amber-600 rounded cursor-pointer shrink-0"
                  />

                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-10 h-14 object-cover rounded-md border border-line shrink-0 bg-surface"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-10 h-14 rounded-md border border-line bg-surface shrink-0" />
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-ink-primary truncate">{item.name}</span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${kindBadge.cls}`}>
                        <BadgeIcon size={10} />
                        {kindBadge.label}
                      </span>
                      {item.card_code && (
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface border border-line text-ink-secondary">
                          {item.card_code}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-ink-secondary mt-0.5 flex flex-wrap gap-x-2">
                      <span>{item.set_name}</span>
                      <span>·</span>
                      <span>{item.card_type}</span>
                      <span>·</span>
                      <span>{item.rarity}</span>
                      <span className="font-mono opacity-70">({item.id})</span>
                    </div>

                    {item._kind === 'updated' && item.diffs?.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {item.diffs.map((d, idx) => (
                          <div
                            key={idx}
                            className="flex flex-wrap items-center gap-1.5 text-[11px] bg-surface/80 border border-line/70 rounded-md px-2 py-1"
                          >
                            <span className="font-semibold text-ink-primary">
                              {FIELD_LABELS[d.field] || d.field}:
                            </span>
                            <span className="text-rose-600 dark:text-rose-400 line-through" title={String(d.oldValue)}>
                              {formatDiffValue(d.oldValue)}
                            </span>
                            <ArrowRight size={11} className="text-ink-secondary shrink-0" />
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium" title={String(d.newValue)}>
                              {formatDiffValue(d.newValue)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-line bg-canvas/50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-ink-secondary">
            Seleccionados: <strong className="text-ink-primary">{selectedUpsertIds.size}</strong> añadir/actualizar
            {selectedDeleteIds.size > 0 && (
              <> · <strong className="text-rose-600 dark:text-rose-400">{selectedDeleteIds.size}</strong> eliminar</>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={applying}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-line bg-surface text-ink-secondary hover:text-ink-primary transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onApply(Array.from(selectedUpsertIds), Array.from(selectedDeleteIds))}
              disabled={applying || totalSelected === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {applying ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  Aplicando...
                </>
              ) : (
                <>
                  <Check size={14} />
                  Aplicar {totalSelected} {totalSelected === 1 ? 'cambio' : 'cambios'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
