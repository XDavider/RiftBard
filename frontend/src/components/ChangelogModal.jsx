import React, { useEffect } from 'react';
import { X, Sparkles, Wrench, Zap, History } from 'lucide-react';
import { CHANGELOG } from '../data/changelog';

const CHANGE_BADGE = {
  feat: {
    label: 'Novedad',
    icon: Sparkles,
    className: 'bg-[#FFFBEB] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300 border-[#FDE68A] dark:border-amber-700/60'
  },
  fix: {
    label: 'Corrección',
    icon: Wrench,
    className: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60'
  },
  improvement: {
    label: 'Mejora',
    icon: Zap,
    className: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
  }
};

export default function ChangelogModal({ isOpen, onClose, currentVersion }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="changelog-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] flex flex-col bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line bg-subtle/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 flex items-center justify-center text-[#B45309] dark:text-amber-300">
              <History size={16} />
            </div>
            <div>
              <h2 id="changelog-modal-title" className="text-base font-display font-bold text-ink-primary leading-tight">
                Novedades de RiftBard
              </h2>
              <p className="text-xs text-ink-muted">
                Versión actual: <span className="font-semibold text-[#B45309] dark:text-amber-400">{currentVersion}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-line bg-surface hover:bg-subtle flex items-center justify-center text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer"
            aria-label="Cerrar historial de cambios"
          >
            <X size={16} />
          </button>
        </div>

        {/* Version List */}
        <div className="overflow-y-auto p-5 space-y-5">
          {CHANGELOG.map((release, idx) => {
            const isCurrent = release.version === currentVersion || idx === 0;
            return (
              <section
                key={release.version}
                className={`rounded-xl border p-4 ${
                  isCurrent
                    ? 'border-[#FDE68A] dark:border-amber-700/60 bg-[#FFFBEB]/40 dark:bg-amber-950/15'
                    : 'border-line bg-subtle/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FFFBEB] dark:bg-amber-950/50 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-700/60">
                      {release.version}
                    </span>
                    {idx === 0 && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#B45309] dark:text-amber-400">
                        Actual
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-ink-muted tabular-nums">{release.date}</span>
                </div>

                {release.title && (
                  <h3 className="text-sm font-semibold text-ink-primary mb-2.5">
                    {release.title}
                  </h3>
                )}

                <ul className="space-y-2">
                  {release.changes.map((change, cIdx) => {
                    const badge = CHANGE_BADGE[change.type] || CHANGE_BADGE.improvement;
                    const Icon = badge.icon;
                    return (
                      <li key={cIdx} className="flex items-start gap-2.5 text-xs text-ink-secondary leading-relaxed">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 mt-0.5 ${badge.className}`}
                        >
                          <Icon size={10} />
                          {badge.label}
                        </span>
                        <span>{change.text}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
