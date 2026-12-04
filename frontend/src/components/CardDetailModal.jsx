import React, { useEffect, useState, useRef } from 'react';
import { X, ExternalLink, ShoppingCart } from 'lucide-react';

export default function CardDetailModal({ card, onClose }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const cardRef = useRef(null);

  useEffect(() => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  }, [card]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  if (!card) return null;

  const isBattlefield = card.card_type?.toLowerCase() === 'battlefield';
  const hasFoil = Boolean(
    (card.foil_count && card.foil_count > 0) ||
    (card.saleFoil && card.saleFoil > 0) ||
    ['rare', 'epic', 'legend', 'promo'].includes((card.rarity || '').toLowerCase()) ||
    (card.card_type || '').toLowerCase() === 'legend' ||
    (card.tags || '').toLowerCase().includes('foil')
  );

  const cleanCardName = (card.name || '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[-–,]/g, ' ')
    .trim();

  const cmSpainUrl = `https://www.cardmarket.com/en/Riftbound/Products/Search?searchString=${encodeURIComponent(cleanCardName)}&idLanguage=1&sellerCountry=37&sortBy=price_asc`;

  const updateTilt = (clientX, clientY) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 28;
    const rx = (0.5 - py) * 28;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="fixed top-4 right-4 z-[210] min-w-[44px] min-h-[44px] rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center cursor-pointer transition-colors"
        aria-label="Cerrar"
      >
        <X size={20} />
      </button>

      <div
        className="flex flex-col items-center gap-3 select-none max-w-full"
        style={{ perspective: '950px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          ref={cardRef}
          onMouseMove={(e) => updateTilt(e.clientX, e.clientY)}
          onMouseLeave={resetTilt}
          onTouchMove={(e) => {
            if (e.touches[0]) updateTilt(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchEnd={resetTilt}
          className={`relative ${isBattlefield ? 'w-80 sm:w-96 aspect-[88/63]' : 'w-72 sm:w-80 aspect-[2.5/3.5]'} rounded-2xl overflow-hidden shadow-2xl border border-white/20 transition-transform duration-150 ease-out touch-none cursor-grab active:cursor-grabbing`}
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.02)`,
            transformStyle: 'preserve-3d'
          }}
        >
          {card.image_url ? (
            <img src={card.image_url} alt={card.name} className="w-full h-full object-cover pointer-events-none" />
          ) : (
            <div className="w-full h-full bg-subtle flex items-center justify-center text-sm text-ink-muted">Sin Imagen</div>
          )}

          {/* Foil holographic sheen for Rare+, Promo, or cards with foil copies */}
          {hasFoil && (
            <>
              <div className="absolute inset-0 foil-shimmer pointer-events-none opacity-65 mix-blend-color-dodge" />
              <div
                className="absolute inset-0 pointer-events-none opacity-55"
                style={{
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55) 0%, rgba(255,215,120,0.18) 30%, transparent 65%)`
                }}
              />
            </>
          )}
        </div>

        <span className="text-xs text-white/75 font-medium">
          Mueve el dedo o ratón para inspeccionar en 3D
        </span>

        {/* Cardmarket Quick Link */}
        <a
          href={cmSpainUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 min-h-[40px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-950/75 hover:bg-amber-900/85 border border-amber-500/40 text-amber-200 text-xs font-bold transition-colors backdrop-blur-md shadow-lg"
          title="Ver en Cardmarket (vendedores en España en Inglés)"
        >
          <ShoppingCart size={13} />
          <span>Cardmarket</span>
          <ExternalLink size={11} className="opacity-75 ml-0.5" />
        </a>
      </div>
    </div>
  );
}
