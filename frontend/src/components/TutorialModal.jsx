import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import {
  X, ChevronRight, ChevronLeft, Layers, Tag, BookmarkCheck,
  BookOpen, Users, Sparkles, Check, HelpCircle, Smartphone, Download
} from 'lucide-react';

export const TUTORIAL_STORAGE_KEY = 'riftbard_tutorial_completed_v1';

const TUTORIAL_STEPS = [
  {
    id: 'welcome',
    title: '¡Bienvenido a RiftBard!',
    badge: 'Inicio rápido',
    icon: Sparkles,
    accent: 'amber',
    mainTab: 'cards',
    viewMode: 'all',
    target: null,
    description:
      'Tu bóveda personal para Riftbound TCG. En menos de un minuto te enseñamos cómo gestionar tu colección, poner cartas en venta, armar mazos y conectar con tu comunidad.',
    tips: [
      'Puedes navegar con las flechas del teclado o cerrar el tutorial en cualquier momento.',
      'Siempre podrás volver a abrir esta guía desde el botón "?" en la barra superior.'
    ]
  },
  {
    id: 'database',
    title: 'Base de Datos de Cartas',
    badge: '1 · Cartas',
    icon: Layers,
    accent: 'amber',
    mainTab: 'cards',
    viewMode: 'all',
    target: 'search-filters',
    description:
      'Explora el catálogo completo de cartas. Usa el buscador y los Filtros avanzados para encontrar cartas por dominio, rareza, coste o expansión.',
    tips: [
      'En cada carta puedes sumar o restar tus copias Normales y Foil.',
      'Pulsa sobre cualquier carta para abrir su vista detallada, efectos y precios.',
      'Cambia entre "Todas" y "En Posesión" para ver solo tu colección y tu % de completado.'
    ]
  },
  {
    id: 'sale',
    title: 'Zona de Venta & Cambios',
    badge: '2 · Venta',
    icon: Tag,
    accent: 'green',
    mainTab: 'cards',
    viewMode: 'sale',
    target: 'view-sale',
    description:
      'Gestiona tus cartas repetidas para vender o intercambiar sin complicaciones.',
    tips: [
      'Por defecto todas las cartas se ponen en venta manualmente para que decidas cuántas copias conservar (ej. 1 o 2 playsets).',
      'Puedes activar el switch de auto-venta (>3x) para Common/Uncommon y elegir si priorizar quedarte con tus Foil.',
      'Usa "Compartir" o "Ver /venta" para enviar tu escaparate público a otros jugadores.'
    ]
  },
  {
    id: 'wishlist',
    title: 'WishList (Cartas Deseadas)',
    badge: '3 · WishList',
    icon: BookmarkCheck,
    accent: 'blue',
    mainTab: 'cards',
    viewMode: 'wishlist',
    target: 'view-wishlist',
    description:
      'Guarda aquí las cartas que estás buscando conseguir y cuántas copias necesitas.',
    tips: [
      'Pulsa el icono de marcador en cualquier carta o en su modal de detalle para añadirla.',
      'Tu WishList es visible en tu escaparate público para facilitar intercambios.',
      'La sección de Comunidad cruzará automáticamente tu WishList con las ventas de otros jugadores.'
    ]
  },
  {
    id: 'decks',
    title: 'Gestor de Mazos',
    badge: '4 · Mazos',
    icon: BookOpen,
    accent: 'amber',
    mainTab: 'decks',
    viewMode: 'all',
    target: 'tab-decks',
    description:
      'Construye, importa y analiza tus mazos de Riftbound en un solo lugar.',
    tips: [
      'Crea mazos desde cero, importa códigos oficiales de Riftbound o carga mazos de ejemplo.',
      'Compara cada mazo con tu colección para saber al instante qué cartas te faltan.',
      'Exporta tus listas en texto o código oficial para compartirlas o llevarlas a torneos.'
    ]
  },
  {
    id: 'community',
    title: 'Comunidad y Mercado Local',
    badge: '5 · Comunidad',
    icon: Users,
    accent: 'amber',
    mainTab: 'community',
    viewMode: 'all',
    target: 'tab-community',
    description:
      'Conecta con tu tienda o grupo de juego local para comprar, vender e intercambiar.',
    tips: [
      'Únete a una comunidad con su código de invitación o crea una nueva para tu grupo.',
      'En "Buscador" comprueba qué miembros tienen en venta una carta concreta.',
      'En "Matches" verás coincidencias automáticas entre tu WishList y las ventas de tu comunidad, y en "Miembros" podrás guardar tu Discord.'
    ]
  },
  {
    id: 'install',
    title: 'Instala RiftBard como App',
    badge: '6 · Instalar App',
    icon: Smartphone,
    accent: 'blue',
    mainTab: 'cards',
    viewMode: 'all',
    target: null,
    description:
      'Lleva RiftBard en tu pantalla de inicio o escritorio para abrirla al instante sin barras del navegador, como una app nativa.',
    tips: []
  }
];

function detectInstallPlatform() {
  if (typeof navigator === 'undefined') return 'pc';
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'iphone';
  if (/Android/i.test(ua)) return 'android';
  if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) return 'mac';
  return 'pc';
}

const INSTALL_GUIDES = [
  {
    id: 'android',
    label: 'Android',
    steps: [
      'En Chrome, pulsa el botón "Instalar RiftBard" de arriba (si aparece) o abre el menú ⋮ (arriba a la derecha).',
      'Toca en "Instalar aplicación" o "Añadir a pantalla de inicio".',
      'Confirma y aparecerá el icono de RiftBard junto a tus apps.'
    ]
  },
  {
    id: 'iphone',
    label: 'iPhone / iPad',
    steps: [
      'Abre RiftBard en Safari (si estás en otro navegador, abre el enlace en Safari).',
      'Pulsa el botón Compartir (cuadrado con flecha hacia arriba) en la barra inferior o superior.',
      'Desliza hacia abajo, elige "Añadir a pantalla de inicio" y pulsa "Añadir".'
    ]
  },
  {
    id: 'pc',
    label: 'PC',
    steps: [
      'En Chrome o Edge, pulsa el botón "Instalar RiftBard" de arriba o el icono de instalar a la derecha de la barra de direcciones.',
      'Confirma en "Instalar" para abrirla en su propia ventana y crear un acceso directo en el escritorio.'
    ]
  },
  {
    id: 'mac',
    label: 'Mac',
    steps: [
      'En Safari (macOS Sonoma o superior): ve al menú Archivo → "Añadir al Dock..." para tenerla como app en el Dock.',
      'En Chrome o Edge: pulsa el icono de instalar en la barra de direcciones (o menú ⋮ → Guardar y compartir → Instalar página como aplicación).',
      'También puedes arrastrar el enlace de la barra de direcciones al Escritorio para crear un acceso directo rápido.'
    ]
  }
];

const ACCENT_STYLES = {
  amber: {
    pill: 'bg-[#FFFBEB] dark:bg-amber-950/60 text-[#92400E] dark:text-amber-300 border-[#FDE68A] dark:border-amber-700/60',
    iconBox: 'bg-[#FFFBEB] dark:bg-amber-950/60 border-[#FDE68A] dark:border-amber-700/60 text-[#B45309] dark:text-amber-400',
    dot: 'bg-[#B45309]',
    button: 'bg-[#B45309] hover:bg-[#92400E] text-white',
    ring: 'rgba(180, 83, 9, 0.9)'
  },
  green: {
    pill: 'bg-green-50 dark:bg-green-950/60 text-[#15803D] dark:text-green-300 border-green-200 dark:border-green-800',
    iconBox: 'bg-green-50 dark:bg-green-950/60 border-green-200 dark:border-green-800 text-[#15803D] dark:text-green-400',
    dot: 'bg-[#15803D]',
    button: 'bg-[#15803D] hover:bg-[#166534] text-white',
    ring: 'rgba(21, 128, 61, 0.9)'
  },
  blue: {
    pill: 'bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800',
    iconBox: 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-[#1D4ED8] dark:text-blue-400',
    dot: 'bg-[#1D4ED8]',
    button: 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white',
    ring: 'rgba(29, 78, 216, 0.9)'
  }
};

export default function TutorialModal({
  isOpen,
  onClose,
  onNavigateStep
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [cardPos, setCardPos] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(() => (typeof window !== 'undefined' ? window.__riftbardInstallPrompt : null));
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator?.standalone === true;
  });
  const [installPlatform, setInstallPlatform] = useState(() => detectInstallPlatform());
  const cardRef = useRef(null);

  useEffect(() => {
    const onPrompt = () => setInstallPrompt(window.__riftbardInstallPrompt || null);
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
    };
    window.addEventListener('riftbard:installprompt', onPrompt);
    window.addEventListener('riftbard:appinstalled', onInstalled);
    return () => {
      window.removeEventListener('riftbard:installprompt', onPrompt);
      window.removeEventListener('riftbard:appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = useCallback(async () => {
    const promptEvent = installPrompt || window.__riftbardInstallPrompt;
    if (!promptEvent) return;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
      }
    } catch {
      // ignore prompt errors
    } finally {
      window.__riftbardInstallPrompt = null;
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  const currentStep = TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;
  const styles = ACCENT_STYLES[currentStep.accent] || ACCENT_STYLES.amber;
  const StepIcon = currentStep.icon || HelpCircle;

  const measureTarget = useCallback(() => {
    if (!isOpen || !currentStep?.target) {
      setTargetRect(null);
      return;
    }

    const candidates = Array.from(
      document.querySelectorAll(`[data-tutorial="${currentStep.target}"]`)
    );
    const visibleEl = candidates.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });

    if (!visibleEl) {
      setTargetRect(null);
      return;
    }

    visibleEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });

    const rect = visibleEl.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height
    });
  }, [isOpen, currentStep]);

  // Reset to first step whenever reopened
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Sync app tab/view with current tutorial step
  useEffect(() => {
    if (!isOpen || !currentStep) return;
    onNavigateStep?.({
      mainTab: currentStep.mainTab,
      viewMode: currentStep.viewMode
    });

    const timer = setTimeout(measureTarget, 80);
    return () => clearTimeout(timer);
  }, [isOpen, stepIndex, currentStep, onNavigateStep, measureTarget]);

  // Re-measure on resize/scroll
  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, measureTarget]);

  // Position the tutorial card next to the highlighted target
  useLayoutEffect(() => {
    if (!isOpen || !targetRect || !cardRef.current) {
      setCardPos(null);
      return;
    }

    const padding = 12;
    const gap = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardRect = cardRef.current.getBoundingClientRect();
    const cardW = cardRect.width || Math.min(460, vw - padding * 2);
    const cardH = cardRect.height || 320;

    const spaceBelow = vh - (targetRect.top + targetRect.height) - padding;
    const spaceAbove = targetRect.top - padding;

    let top;
    if (spaceBelow >= cardH + gap || spaceBelow >= spaceAbove) {
      top = Math.min(vh - cardH - padding, targetRect.top + targetRect.height + gap);
    } else {
      top = Math.max(padding, targetRect.top - cardH - gap);
    }
    top = Math.max(padding, top);

    const targetCenterX = targetRect.left + targetRect.width / 2;
    let left = targetCenterX - cardW / 2;
    left = Math.max(padding, Math.min(vw - cardW - padding, left));

    setCardPos({ top, left });
  }, [isOpen, targetRect, stepIndex]);

  const handleFinish = useCallback(() => {
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    onNavigateStep?.({ mainTab: 'cards', viewMode: 'all' });
    onClose?.();
  }, [onClose, onNavigateStep]);

  const handleNext = useCallback(() => {
    if (isLast) {
      handleFinish();
    } else {
      setStepIndex((prev) => Math.min(TUTORIAL_STEPS.length - 1, prev + 1));
    }
  }, [isLast, handleFinish]);

  const handlePrev = useCallback(() => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleFinish();
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleFinish, handleNext, handlePrev]);

  if (!isOpen) return null;

  const progressPct = Math.round(((stepIndex + 1) / TUTORIAL_STEPS.length) * 100);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-step-title"
    >
      {/* Backdrop (no blur so highlighted area stays crisp) */}
      <div
        className={`fixed inset-0 transition-colors duration-300 ${
          targetRect ? 'bg-transparent' : 'bg-black/45'
        }`}
        onClick={handleFinish}
      />

      {/* Spotlight highlight around target element */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-xl transition-all duration-300 ease-out z-[91]"
          style={{
            top: Math.max(4, targetRect.top - 5),
            left: Math.max(4, targetRect.left - 5),
            width: targetRect.width + 10,
            height: targetRect.height + 10,
            boxShadow: `0 0 0 3px ${styles.ring}, 0 0 0 9999px rgba(0, 0, 0, 0.45)`
          }}
        />
      )}

      {/* Tutorial Card */}
      <div
        ref={cardRef}
        style={
          cardPos
            ? { position: 'fixed', top: `${cardPos.top}px`, left: `${cardPos.left}px`, margin: 0 }
            : undefined
        }
        className={`z-[92] w-[calc(100vw-24px)] sm:w-full max-w-md bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden transition-[top,left] duration-300 ease-out ${
          cardPos ? '' : 'relative'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top progress bar */}
        <div className="h-1 w-full bg-subtle">
          <div
            className={`h-full transition-all duration-300 ${styles.dot}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${styles.iconBox}`}>
                <StepIcon size={22} />
              </div>
              <div className="min-w-0">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${styles.pill}`}>
                  {currentStep.badge}
                </span>
                <h2
                  id="tutorial-step-title"
                  className="text-lg sm:text-xl font-extrabold font-display text-ink-primary mt-1 leading-tight"
                >
                  {currentStep.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFinish}
              className="w-9 h-9 rounded-lg border border-line bg-subtle hover:bg-line text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Cerrar tutorial"
              aria-label="Cerrar tutorial"
            >
              <X size={16} />
            </button>
          </div>

          {/* Description */}
          <p className="mt-4 text-sm text-ink-primary leading-relaxed font-medium">
            {currentStep.description}
          </p>

          {/* Tips list or Install guide */}
          {currentStep.id === 'install' ? (
            <div className="mt-4 space-y-3">
              {isInstalled ? (
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-green-50 dark:bg-green-950/50 border border-green-200 dark:border-green-800 text-[#15803D] dark:text-green-300 text-xs sm:text-[13px] font-semibold">
                  <Check size={16} className="shrink-0" />
                  <span>¡Ya estás usando RiftBard como aplicación instalada!</span>
                </div>
              ) : installPrompt ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Download size={16} />
                  <span>Instalar RiftBard ahora</span>
                </button>
              ) : null}

              <div className="bg-app border border-line rounded-xl p-3">
                <div className="grid grid-cols-4 gap-1 bg-subtle p-1 rounded-lg mb-3">
                  {INSTALL_GUIDES.map((g) => {
                    const active = g.id === installPlatform;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setInstallPlatform(g.id)}
                        className={`px-1.5 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer truncate ${
                          active
                            ? 'bg-surface text-ink-primary shadow-sm border border-line'
                            : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>

                <ol className="space-y-2">
                  {(INSTALL_GUIDES.find((g) => g.id === installPlatform) || INSTALL_GUIDES[0]).steps.map((stepText, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-ink-secondary leading-snug">
                      <span className="w-4 h-4 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[#1D4ED8] dark:text-blue-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <ul className="mt-4 space-y-2 bg-app border border-line rounded-xl p-3.5">
              {currentStep.tips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-ink-secondary leading-snug">
                  <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${styles.dot}`} />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Step dots */}
          <div className="mt-5 flex items-center justify-center gap-1.5">
            {TUTORIAL_STEPS.map((step, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`Ir al paso ${idx + 1}: ${step.title}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    active ? `w-6 ${styles.dot}` : 'w-2 bg-line-strong hover:bg-ink-muted'
                  }`}
                />
              );
            })}
          </div>

          {/* Footer controls */}
          <div className="mt-5 pt-4 border-t border-line flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleFinish}
              className="px-3 py-2 rounded-[10px] text-xs font-semibold text-ink-secondary hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer"
            >
              Saltar guía
            </button>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="min-h-[40px] px-3.5 py-2 rounded-[10px] text-xs font-semibold border border-line bg-surface hover:bg-subtle text-ink-primary flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={14} />
                  <span>Anterior</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className={`min-h-[40px] px-4 py-2 rounded-[10px] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${styles.button}`}
              >
                {isLast ? (
                  <>
                    <Check size={14} />
                    <span>¡Empezar!</span>
                  </>
                ) : (
                  <>
                    <span>Siguiente</span>
                    <ChevronRight size={14} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
