import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Layers, Plus, Trash2, ChevronLeft, ChevronRight, CheckCircle2, Edit2, X, Upload, Heart,
  LayoutGrid, List, BarChart2, Search, Sparkles, Download, Check, BookOpen
} from 'lucide-react';
import Card from './Card';
import ImportExportModal from './ImportExportModal';
import DeckComparator from './DeckComparator';
import { getDeckFromCode } from '@piltoverarchive/riftbound-deck-codes';
import { formatDeckForExport, copyTextToClipboard, copyAsyncTextToClipboard } from '../utils/deckExport';

const SAMPLE_DECKS_PRESETS = [
  {
    name: "Fiora - Spiritforged: Champion Deck",
    code: "CMAAAAAAAAAACAQAAB7NMAIAAAAQIAYAL5VWZIIBAIBAAAEIAHSQCCQDABOWCY3HNJXHDHABTUA2OAIBBABQA5FMAG2ADTIBZYA5KAO2AHOQCAAAAAAQGADO"
  },
  {
    name: "Rumble - Spiritforged: Champion Deck",
    code: "CMAAAAAAAAAACAQAAADVSAAAAIBAAAAQDACQGAAHHZAUKTACAIAAAU27AUBQAFI2IJDEOAQBAAAGSCADAAJRMWNVAG3ADVAB24A5YAIAAAAACAYALE"
  },
  {
    name: "Viktor - Origins: Champion Deck",
    code: "CMAAAAAAAAAACAQAABM5MAIAAAAQMAAAKRT5AAORAHMADXQBAEEQAACTKZNF2XS7MXHADVIBAEEAAADPOV3OSAMJAKJQFJICUYBAAAAAAEAAA5I"
  },
  {
    name: "Vi - Unleashed: Champion Deck",
    code: "CMAAAAAAAAAACAQAAAD5MAIAAAAQCBAAAIBACAYABEGAIAAGBAFAYDYRCKMQDGQBTQA2CANDAEBACAAAEQHAIAABBEMBUHU7AGXQDMABWAA3WAN4AHLQDWIB3IAQAAAAAECABMAB"
  },
  {
    name: "Vex - Unleashed: Champion Deck",
    code: "CMAAAAAAAAAACAQAAAVKMAIAAAAQEBAAFAVACCYEAAPSEJBGE4US6MD7QUAYMAICAEBQBEQBB4CAAIZLGI2DON36RAAY2AMWAHAQDQQBZ4A5KAOWAEAAAAABAQADO"
  },
  {
    name: "Lee Sin - Origins: Champion Deck",
    code: "CMAAAAAAAAAACAQAAAVH4AAAAEEAAABUG45EDAABQQAYQAMTAEAQMAAAFM2X3BYBREAY4AIBBAAAAPEXAGMADHIBQEBJQAU2AKQQEAAAAAAQAAEXAE"
  }
];

import { showHoverCard, hideHoverCard, showHoverDeck, hideHoverDeck } from '../utils/hoverEvents';
export { showHoverCard, hideHoverCard, showHoverDeck, hideHoverDeck };


const HoverCardPreviewSingleton = () => {
   const [card, setCard] = useState(null);
   const domRef = useRef(null);

   useEffect(() => {
     const show = (e) => {
       const newCard = e.detail.card;
       setCard(newCard);
       const ev = e.detail.mouseEvent;
       if (newCard && ev && domRef.current) {
         const isBattlefield = newCard?.card_type?.toLowerCase() === 'battlefield';
         const cardWidth = isBattlefield ? 384 : 280;
         const cardHeight = isBattlefield ? 275 : 391;
         
         const isRightHalf = ev.clientX > window.innerWidth / 2;
         const isBottomHalf = ev.clientY > window.innerHeight / 2;

         let x = isRightHalf ? ev.clientX - cardWidth - 20 : ev.clientX + 20;
         let y = isBottomHalf ? ev.clientY - cardHeight - 20 : ev.clientY + 20;
         
         if (x + cardWidth > window.innerWidth - 10) x = window.innerWidth - cardWidth - 10;
         if (x < 10) x = 10;
         if (y + cardHeight > window.innerHeight - 10) y = window.innerHeight - cardHeight - 10;
         if (y < 10) y = 10;
         
         domRef.current.style.left = `${x}px`;
         domRef.current.style.top = `${y}px`;
       }
     };

     const hide = () => setCard(null);

     window.addEventListener('show-hover-card', show);
     window.addEventListener('hide-hover-card', hide);
     return () => {
        window.removeEventListener('show-hover-card', show);
        window.removeEventListener('hide-hover-card', hide);
     };
   }, []);

   useEffect(() => {
     const handleMouseMove = (e) => {
       if (card && domRef.current) {
         const isBattlefield = card?.card_type?.toLowerCase() === 'battlefield';
         const cardWidth = isBattlefield ? 384 : 280;
         const cardHeight = isBattlefield ? 275 : 391;
         
         const isRightHalf = e.clientX > window.innerWidth / 2;
         const isBottomHalf = e.clientY > window.innerHeight / 2;

         let x = isRightHalf ? e.clientX - cardWidth - 20 : e.clientX + 20;
         let y = isBottomHalf ? e.clientY - cardHeight - 20 : e.clientY + 20;
         
         if (x + cardWidth > window.innerWidth - 10) x = window.innerWidth - cardWidth - 10;
         if (x < 10) x = 10;
         if (y + cardHeight > window.innerHeight - 10) y = window.innerHeight - cardHeight - 10;
         if (y < 10) y = 10;
         
         domRef.current.style.left = `${x}px`;
         domRef.current.style.top = `${y}px`;
       }
     };
     if (card) window.addEventListener('mousemove', handleMouseMove);
     return () => window.removeEventListener('mousemove', handleMouseMove);
   }, [card]);

   if (!card) return null;

   return (
      <div 
        ref={domRef}
        className={`hidden lg:block fixed z-[100] pointer-events-none ${card.card_type?.toLowerCase() === 'battlefield' ? 'w-[384px]' : 'w-[280px]'}`}
      >
         <div className={`animate-card-pop relative rounded-xl overflow-hidden shadow-2xl border border-line shadow-black/50 ${card.card_type?.toLowerCase() === 'battlefield' ? 'aspect-[88/63]' : 'aspect-[63/88]'}`}>
           <img src={card.image_url} alt={card.name} className="w-full h-full object-cover" />
         </div>
      </div>
   );
};

const HoverDeckPreviewSingleton = () => {
   const [visible, setVisible] = useState(false);
   const [deck, setDeck] = useState(null);
   const [rect, setRect] = useState(null);
   const scrollRef = useRef(null);

   useEffect(() => {
     const show = (e) => {
        const newDeck = e.detail.deck;
        const el = e.detail.domElement;
        if (newDeck && el) {
          setDeck(newDeck);
          setRect(el.getBoundingClientRect());
          setVisible(true);
        }
     };

     const hide = () => setVisible(false);

     window.addEventListener('show-hover-deck', show);
     window.addEventListener('hide-hover-deck', hide);
     return () => {
        window.removeEventListener('show-hover-deck', show);
        window.removeEventListener('hide-hover-deck', hide);
     };
   }, []);

   useEffect(() => {
     if (!visible || !scrollRef.current) return;
     
     const handleGlobalWheel = (e) => {
       e.preventDefault();
       scrollRef.current.scrollTop += e.deltaY;
     };

     window.addEventListener('wheel', handleGlobalWheel, { passive: false });
     return () => window.removeEventListener('wheel', handleGlobalWheel);
   }, [visible]);

   if (!deck || !rect) return null;

   const previewWidth = 480;
   let x = rect.right + 20;
   let y = rect.top;

   let isRight = true;
   if (x + previewWidth > window.innerWidth - 10) {
      x = rect.left - previewWidth - 20;
      isRight = false;
   }
   if (y + rect.height > window.innerHeight - 10) {
      y = window.innerHeight - rect.height - 10;
   }
   if (y < 10) y = 10;

   const arrowClass = isRight 
      ? "before:-left-[7px] before:top-10 before:border-l before:border-b" 
      : "before:-right-[7px] before:top-10 before:border-r before:border-t";

   return (
      <div 
        className={`hidden lg:block fixed z-[100] pointer-events-none transition-all duration-300 origin-center ${visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}
        style={{ left: x, top: y, width: previewWidth, height: rect.height }}
      >
         <div className={`h-full bg-surface border border-primary-500/50 shadow-2xl rounded-2xl p-5 shadow-black/80 flex flex-col gap-4 relative overflow-hidden before:content-[''] before:absolute before:w-3.5 before:h-3.5 before:bg-surface before:border-primary-500/50 before:rotate-45 ${arrowClass}`}>
            {deck.legend_image && <div className="absolute inset-0 opacity-10 bg-cover bg-center" style={{ backgroundImage: `url(${deck.legend_image})` }} />}
            <div className="relative z-10 flex items-start justify-between border-b border-line pb-3">
               <div className="flex gap-2">
                  {deck.battlefields && deck.battlefields.length > 0 ? (
                     deck.battlefields.map((c, idx) => (
                        <div key={idx} className="relative">
                           <img src={c.image_url} alt="Battlefield" className="w-24 aspect-[88/63] rounded-lg border border-line shadow-md object-cover relative z-10" />
                           {c.quantity > 1 && (
                              <div className="absolute -bottom-2 -right-1 z-20 bg-surface border border-primary-500 rounded px-1.5 py-0.5 text-[10px] font-black text-ink-primary shadow-lg">
                                x{c.quantity}
                              </div>
                           )}
                        </div>
                     ))
                  ) : (
                     <span className="text-sm font-bold text-ink-secondary italic flex items-center h-full">No Battlefields</span>
                  )}
               </div>
               {deck.rune_counts && (
                  <div className="flex gap-1 flex-wrap justify-end pl-4">
                     {Object.entries(deck.rune_counts).map(([domain, count]) => {
                        const dNorm = domain.charAt(0).toUpperCase() + domain.slice(1).toLowerCase();
                        return (
                           <div key={domain} className="flex items-center gap-1.5 bg-app px-2 py-1 rounded-lg border border-line shadow-inner">
                              <img src={`https://cdn.piltoverarchive.com/colors/${dNorm}.webp`} alt={domain} className="w-4 h-4 object-contain" onError={(e) => e.target.style.display = 'none'} />
                              <span className="text-sm font-black text-ink-primary">{count}</span>
                           </div>
                        );
                     })}
                  </div>
               )}
            </div>
            <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar pointer-events-auto">
               {(deck.card_list || []).map((card, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-app border border-line hover:bg-subtle transition-colors">
                     <div className="flex items-center gap-2 min-w-0">
                       {card.energy_cost !== undefined && card.energy_cost !== null && (
                         <span className="w-4 h-4 rounded-full bg-surface border border-white/20 text-[9px] font-black text-ink-primary flex items-center justify-center shrink-0">
                           {card.energy_cost}
                         </span>
                       )}
                       <span className="font-bold text-ink-primary truncate">{card.name}</span>
                       <span className="text-[9px] text-ink-secondary uppercase shrink-0 font-medium">{card.card_type}</span>
                     </div>
                     <span className="font-black text-primary-400 shrink-0 bg-primary-950/80 border border-primary-500/30 px-1.5 py-0.5 rounded text-[10px]">x{card.quantity}</span>
                  </div>
               ))}
            </div>
         </div>
      </div>
   );
};

export default function DeckManager({
  cards, allCards, collection, API_URL, setType, setDomain, setSearch, onClickCard, onEditDeck, onPreviewDeck, 
  deckSearch, setDeckSearch, deckDomain, deckLegend,
  groupedCards, groupBy, displayedCards, visibleCount, setVisibleCount,
  userRole = 'owner'
}) {
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentDeck, setCurrentDeck] = useState(null); 
  const [previewDeck, setPreviewDeck] = useState(null); 
  const [previewData, setPreviewData] = useState(null);

  // Deck builder state
  const [deckName, setDeckName] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [deckCards, setDeckCards] = useState([]);
  const [targetSection, setTargetSection] = useState('main');

  // Editor Filter & Catalog state
  const [editorSearch, setEditorSearch] = useState('');
  const [editorDomain, setEditorDomain] = useState('all');
  const [editorType, setEditorType] = useState('all');
  const [editorCost, setEditorCost] = useState('all');
  const [filterByLegendDomains, setFilterByLegendDomains] = useState(true);
  const [editorVisibleCount, setEditorVisibleCount] = useState(60);
  
  // UI States
  const [sidebarTab, setSidebarTab] = useState('deck'); 
  const [previewSidebarTab, setPreviewSidebarTab] = useState('deck'); 
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showImportExport, setShowImportExport] = useState(false);
  const [importExportInitialMode, setImportExportInitialMode] = useState('import');
  const [deckToDelete, setDeckToDelete] = useState(null);

  // Mobile navigation tabs inside preview and editor
  const [mobilePreviewTab, setMobilePreviewTab] = useState('visual'); 
  const [mobileEditorTab, setMobileEditorTab] = useState('catalog'); 
  const [mainFilterCategory, setMainFilterCategory] = useState('all');

  // Deck comparison
  const [isComparing, setIsComparing] = useState(false);
  const [decksToCompare, setDecksToCompare] = useState([]);
  const [dropTargetDeckId, setDropTargetDeckId] = useState(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [exportingDeckId, setExportingDeckId] = useState(null);
  const [exportedDeckId, setExportedDeckId] = useState(null);
  const copiedToastTimerRef = useRef(null);
  const exportedDeckTimerRef = useRef(null);
  const [loadingSampleDecks, setLoadingSampleDecks] = useState(false);
  const [sampleDecksToast, setSampleDecksToast] = useState(false);

  // Mobile Quick Preview (Long-Press)
  const [mobileQuickDeck, setMobileQuickDeck] = useState(null);
  const touchTimerRef = useRef(null);
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    return () => {
      if (copiedToastTimerRef.current) clearTimeout(copiedToastTimerRef.current);
      if (exportedDeckTimerRef.current) clearTimeout(exportedDeckTimerRef.current);
    };
  }, []);

  const triggerCopiedToast = () => {
    if (copiedToastTimerRef.current) clearTimeout(copiedToastTimerRef.current);
    setCopiedToast(true);
    copiedToastTimerRef.current = setTimeout(() => {
      setCopiedToast(false);
      copiedToastTimerRef.current = null;
    }, 2000);
  };

  useEffect(() => {
    hideHoverDeck();
    hideHoverCard();
    if (onEditDeck) onEditDeck(currentDeck !== null);
  }, [currentDeck, onEditDeck]);

  useEffect(() => {
    hideHoverDeck();
    hideHoverCard();
    if (onPreviewDeck) onPreviewDeck(previewDeck !== null);
  }, [previewDeck, onPreviewDeck]);

  // Guest Decks Session Helpers
  const getGuestDecksFromStorage = () => {
    try {
      const stored = sessionStorage.getItem('riftbard_guest_decks');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  };

  const saveGuestDecksToStorage = (decksList) => {
    try {
      sessionStorage.setItem('riftbard_guest_decks', JSON.stringify(decksList));
    } catch (e) {
      console.error('Error saving guest decks:', e);
    }
  };

  const handleImportSampleDecks = async () => {
    try {
      setLoadingSampleDecks(true);
      let pool = (allCards && allCards.length > 0) ? allCards : (cards || []);
      if (!pool || pool.length === 0) {
        try {
          const res = await fetch(`${API_URL}/cards?limit=10000`);
          if (res.ok) {
            pool = await res.json();
          }
        } catch (e) {
          console.warn('Could not fetch cards from API, using fallback', e);
        }
      }

      const cardMapByCode = new Map();
      const cardMapById = new Map();
      (pool || []).forEach(c => {
        if (c.card_code) cardMapByCode.set(String(c.card_code).toUpperCase(), c);
        if (c.id) cardMapById.set(String(c.id).toLowerCase(), c);
      });

      const findCard = (code) => {
        if (!code) return null;
        const norm = String(code).trim().toUpperCase();
        if (cardMapByCode.has(norm)) return cardMapByCode.get(norm);
        if (cardMapById.has(norm.toLowerCase())) return cardMapById.get(norm.toLowerCase());
        return null;
      };

      const newSampleDecks = [];

      for (let i = 0; i < SAMPLE_DECKS_PRESETS.length; i++) {
        const preset = SAMPLE_DECKS_PRESETS[i];
        const deckId = `sample_deck_${Date.now()}_${i}`;
        
        let deckData;
        try {
          deckData = getDeckFromCode(preset.code);
        } catch (err) {
          console.error('Error decoding deck code for', preset.name, err);
          continue;
        }

        const deckCardsList = [];

        // 1. Process main deck
        (deckData.mainDeck || []).forEach(item => {
          const cardObj = findCard(item.cardCode) || {
            id: item.cardCode.toLowerCase(),
            card_code: item.cardCode,
            name: item.cardCode,
            card_type: 'Unit',
            image_url: `https://cdn.piltoverarchive.com/cards/${item.cardCode}.webp`
          };

          let sec = 'main';
          if (deckData.chosenChampion && item.cardCode.toUpperCase() === deckData.chosenChampion.toUpperCase()) {
            sec = 'champion';
          } else {
            const t = (cardObj.card_type || '').toLowerCase();
            if (t === 'legend') sec = 'legend';
            else if (t === 'rune') sec = 'rune';
            else if (t === 'battlefield') sec = 'battlefield';
          }

          deckCardsList.push({ card: cardObj, section: sec, quantity: item.count });
        });

        // 2. Process sideboard
        (deckData.sideboard || []).forEach(item => {
          const cardObj = findCard(item.cardCode) || {
            id: item.cardCode.toLowerCase(),
            card_code: item.cardCode,
            name: item.cardCode,
            card_type: 'Unit',
            image_url: `https://cdn.piltoverarchive.com/cards/${item.cardCode}.webp`
          };
          deckCardsList.push({ card: cardObj, section: 'sideboard', quantity: item.count });
        });

        // 3. Fallback champion assignment if missing
        let legend = deckCardsList.find(c => c.section === 'legend')?.card;
        let champion = deckCardsList.find(c => c.section === 'champion')?.card;

        if (legend && !champion) {
          const legBaseName = legend.name.split(/[-–,]/)[0].trim().toLowerCase();
          const potentialChamp = deckCardsList.find(c => 
            c.section === 'main' && 
            c.card?.card_type?.toLowerCase() === 'unit' && 
            c.card?.name?.toLowerCase().startsWith(legBaseName)
          );
          if (potentialChamp) {
            if (potentialChamp.quantity > 1) {
              potentialChamp.quantity -= 1;
            } else {
              const idx = deckCardsList.indexOf(potentialChamp);
              if (idx > -1) deckCardsList.splice(idx, 1);
            }
            deckCardsList.push({ card: potentialChamp.card, section: 'champion', quantity: 1 });
            champion = potentialChamp.card;
          }
        }

        // 4. Calculate runes and domains
        const runeCounts = {};
        const runeDomains = [];
        deckCardsList.forEach(c => {
          const cardType = (c.card?.card_type || '').toLowerCase();
          if (cardType.includes('rune') && c.card?.element) {
            runeCounts[c.card.element] = (runeCounts[c.card.element] || 0) + c.quantity;
            if (!runeDomains.includes(c.card.element)) runeDomains.push(c.card.element);
          }
        });

        // 5. Calculate card breakdown & owned stats
        let totalCards = 0;
        let ownedCards = 0;
        let mainTotalCards = 0;
        let mainOwnedCards = 0;
        let sideboardTotalCards = 0;
        let sideboardOwnedCards = 0;

        const mappedCards = deckCardsList.map(c => {
          const cardObj = c.card || {};
          const cardId = cardObj.id || cardObj.card_code;
          const userHas = collection[cardId] ? (collection[cardId].normal_count || 0) + (collection[cardId].foil_count || 0) : 0;
          const ownedForThis = Math.min(c.quantity, userHas);

          const cardType = (cardObj.card_type || '').toLowerCase();
          if (!cardType.includes('rune')) {
            totalCards += c.quantity;
            ownedCards += ownedForThis;
          }
          if (c.section === 'main' || c.section === 'champion') {
            mainTotalCards += c.quantity;
            mainOwnedCards += ownedForThis;
          } else if (c.section === 'sideboard') {
            sideboardTotalCards += c.quantity;
            sideboardOwnedCards += ownedForThis;
          }

          return {
            deck_id: deckId,
            card_id: cardId,
            section: c.section,
            quantity: c.quantity,
            name: cardObj.name,
            set_name: cardObj.set_name,
            card_type: cardObj.card_type,
            energy_cost: cardObj.energy_cost,
            element: cardObj.element,
            rarity: cardObj.rarity,
            image_url: cardObj.image_url,
            card_code: cardObj.card_code
          };
        });

        const deckObj = {
          id: deckId,
          name: preset.name,
          description: `Mazo de prueba oficial (${preset.name}) importado por código.`,
          legend_id: legend?.id || null,
          champion_id: champion?.id || null,
          legend_name: legend?.name || null,
          legend_image: legend?.image_url || null,
          champion_image: champion?.image_url || null,
          rune_counts: runeCounts,
          rune_domains: runeDomains,
          total_cards: totalCards,
          owned_cards: ownedCards,
          main_total_cards: mainTotalCards,
          main_owned_cards: mainOwnedCards,
          sideboard_total_cards: sideboardTotalCards,
          sideboard_owned_cards: sideboardOwnedCards,
          cards: mappedCards,
          card_list: mappedCards,
          favorite: false,
          created_at: new Date(Date.now() - i * 1000).toISOString()
        };

        newSampleDecks.push(deckObj);
      }

      if (userRole === 'guest') {
        const currentGuestDecks = getGuestDecksFromStorage();
        const existingNames = new Set(currentGuestDecks.map(d => d.name));
        const filteredNew = newSampleDecks.filter(d => !existingNames.has(d.name));
        const finalGuestDecks = [...currentGuestDecks, ...(filteredNew.length > 0 ? filteredNew : newSampleDecks)];
        saveGuestDecksToStorage(finalGuestDecks);
        setDecks(finalGuestDecks);
      } else {
        const existingNames = new Set(decks.map(d => d.name));
        const filteredNew = newSampleDecks.filter(d => !existingNames.has(d.name));
        const toSave = filteredNew.length > 0 ? filteredNew : newSampleDecks;

        const results = await Promise.all(
          toSave.map(async (deckObj) => {
            try {
              const payload = {
                name: deckObj.name,
                description: deckObj.description,
                legend_id: deckObj.legend_id,
                champion_id: deckObj.champion_id,
                cards: (deckObj.cards || []).map(c => ({
                  card_id: c.card_id,
                  section: c.section,
                  quantity: c.quantity
                }))
              };
              const res = await fetch(`${API_URL}/decks`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              return res.ok;
            } catch (saveErr) {
              console.error('Error saving sample deck to backend:', deckObj.name, saveErr);
              return false;
            }
          })
        );
        const savedAny = results.some(Boolean);

        if (savedAny) {
          await fetchDecks();
        } else {
          setDecks(prev => [...prev, ...toSave]);
        }
      }

      setSampleDecksToast(true);
      setTimeout(() => setSampleDecksToast(false), 3500);
    } catch (err) {
      console.error('Error importing sample decks:', err);
      alert('Hubo un error al procesar los mazos de prueba.');
    } finally {
      setLoadingSampleDecks(false);
    }
  };

  useEffect(() => {
    fetchDecks();
  }, [userRole]);

  const fetchDecks = async () => {
    setLoading(true);
    if (userRole === 'guest') {
      setDecks(getGuestDecksFromStorage());
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/decks`);
      if (!res.ok) throw new Error('Error al cargar mazos');
      const data = await res.json();
      setDecks(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDeckDetails = async (id) => {
    if (userRole === 'guest') {
      const gDecks = getGuestDecksFromStorage();
      const found = gDecks.find(d => String(d.id) === String(id));
      return found || null;
    }
    if (String(id).startsWith('sample_deck_')) {
      const found = decks.find(d => String(d.id) === String(id));
      return found || null;
    }
    try {
      const res = await fetch(`${API_URL}/decks/${id}`);
      if (!res.ok) throw new Error('Error al cargar mazo');
      return await res.json();
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  const openPreview = async (id) => {
    setLoading(true);
    const data = await fetchDeckDetails(id);
    if (data) {
      setPreviewData(data);
      setPreviewDeck(id);
      setMobilePreviewTab('visual');
      setPreviewSidebarTab('deck');
      setMainFilterCategory('all');
    }
    setLoading(false);
  };

  const loadDeckForEdit = async (id, existingData = null) => {
    setLoading(true);
    const data = existingData || await fetchDeckDetails(id);
    if (data) {
      setCurrentDeck(data.id);
      setDeckName(data.name || '');
      setDeckDescription(data.description || '');
      
      const mappedCards = (data.cards || []).map(c => ({
        card: { ...c, id: c.card_id },
        section: c.section,
        quantity: c.quantity
      }));
      setDeckCards(mappedCards);
      setPreviewDeck(null);
      setMobileEditorTab('catalog');
      setSidebarTab('deck');
      setTargetSection('main');
      setEditorSearch('');
      setEditorDomain('all');
      setEditorType('all');
      setEditorCost('all');
      setFilterByLegendDomains(true);
      setEditorVisibleCount(60);
    }
    setLoading(false);
  };

  const saveDeck = async () => {
    try {
      const legend = deckCards.find(c => c.section === 'legend')?.card;
      const champion = deckCards.find(c => c.section === 'champion')?.card;
      
      let finalName = deckName.trim();
      if (!finalName) {
        finalName = legend ? `${legend.name.split(/[-–,]/)[0].trim()} Deck` : 'Nuevo Mazo';
      }

      if (userRole === 'guest') {
        const gDecks = getGuestDecksFromStorage();
        const deckId = (currentDeck && currentDeck !== 'new') ? currentDeck : `guest_deck_${Date.now()}`;
        
        // Calculate rune domains & counts
        const runeCounts = {};
        const runeDomains = [];
        deckCards.forEach(c => {
          const cardType = (c.card?.card_type || '').toLowerCase();
          if (cardType.includes('rune') && c.card?.element) {
            runeCounts[c.card.element] = (runeCounts[c.card.element] || 0) + c.quantity;
            if (!runeDomains.includes(c.card.element)) runeDomains.push(c.card.element);
          }
        });

        // Calculate card breakdown and owned counts using guest collection
        let totalCards = 0;
        let ownedCards = 0;
        let mainTotalCards = 0;
        let mainOwnedCards = 0;
        let sideboardTotalCards = 0;
        let sideboardOwnedCards = 0;

        const mappedCards = deckCards.map(c => {
          const cardObj = c.card || {};
          const cardId = cardObj.id;
          const userHas = collection[cardId] ? (collection[cardId].normal_count || 0) + (collection[cardId].foil_count || 0) : 0;
          const ownedForThis = Math.min(c.quantity, userHas);

          const cardType = (cardObj.card_type || '').toLowerCase();
          if (!cardType.includes('rune')) {
            totalCards += c.quantity;
            ownedCards += ownedForThis;
          }
          if (c.section === 'main' || c.section === 'champion') {
            mainTotalCards += c.quantity;
            mainOwnedCards += ownedForThis;
          } else if (c.section === 'sideboard') {
            sideboardTotalCards += c.quantity;
            sideboardOwnedCards += ownedForThis;
          }

          return {
            deck_id: deckId,
            card_id: cardId,
            section: c.section,
            quantity: c.quantity,
            name: cardObj.name,
            set_name: cardObj.set_name,
            card_type: cardObj.card_type,
            energy_cost: cardObj.energy_cost,
            element: cardObj.element,
            rarity: cardObj.rarity,
            image_url: cardObj.image_url,
            card_code: cardObj.card_code
          };
        });

        const newOrUpdatedDeck = {
          id: deckId,
          name: finalName,
          description: deckDescription || '',
          legend_id: legend?.id || null,
          champion_id: champion?.id || null,
          legend_name: legend?.name || null,
          legend_image: legend?.image_url || null,
          champion_image: champion?.image_url || null,
          rune_counts: runeCounts,
          rune_domains: runeDomains,
          total_cards: totalCards,
          owned_cards: ownedCards,
          main_total_cards: mainTotalCards,
          main_owned_cards: mainOwnedCards,
          sideboard_total_cards: sideboardTotalCards,
          sideboard_owned_cards: sideboardOwnedCards,
          cards: mappedCards,
          favorite: false,
          created_at: new Date().toISOString()
        };

        const existingIdx = gDecks.findIndex(d => String(d.id) === String(deckId));
        let updatedList;
        if (existingIdx >= 0) {
          updatedList = [...gDecks];
          updatedList[existingIdx] = { ...updatedList[existingIdx], ...newOrUpdatedDeck };
        } else {
          updatedList = [newOrUpdatedDeck, ...gDecks];
        }

        saveGuestDecksToStorage(updatedList);
        setDecks(updatedList);
        setCurrentDeck(null);
        setPreviewDeck(null);
        setShowSaveModal(false);
        return;
      }
      
      const payload = {
        id: currentDeck === 'new' ? undefined : currentDeck,
        name: finalName,
        description: deckDescription,
        legend_id: legend?.id || null,
        champion_id: champion?.id || null,
        cards: deckCards.map(c => ({
          card_id: c.card.id,
          section: c.section,
          quantity: c.quantity
        }))
      };

      const res = await fetch(`${API_URL}/decks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setCurrentDeck(null);
        setPreviewDeck(null);
        setShowSaveModal(false);
        fetchDecks();
      }
    } catch (err) {
      console.error(err);
      alert('Error al guardar el mazo');
    }
  };

  const deleteDeck = (id) => {
    setDeckToDelete(id);
  };

  const confirmDeleteDeck = async () => {
    if (!deckToDelete) return;
    if (userRole === 'guest') {
      const gDecks = getGuestDecksFromStorage().filter(d => String(d.id) !== String(deckToDelete));
      saveGuestDecksToStorage(gDecks);
      setDecks(gDecks);
      if (previewDeck === deckToDelete) {
        setPreviewDeck(null);
        setPreviewData(null);
      }
      setDeckToDelete(null);
      return;
    }
    try {
      await fetch(`${API_URL}/decks/${deckToDelete}`, { method: 'DELETE' });
      if (previewDeck === deckToDelete) {
        setPreviewDeck(null);
        setPreviewData(null);
      }
      setDeckToDelete(null);
      fetchDecks();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleFavoriteDeck = async (id, currentFavorite) => {
    if (userRole === 'guest') {
      const gDecks = getGuestDecksFromStorage().map(d => {
        if (String(d.id) === String(id)) return { ...d, favorite: !currentFavorite };
        return d;
      });
      saveGuestDecksToStorage(gDecks);
      setDecks(gDecks);
      return;
    }
    try {
      setDecks(prev => prev.map(d => d.id === id ? { ...d, favorite: !currentFavorite } : d).sort((a, b) => {
        if (a.id === id) a = { ...a, favorite: !currentFavorite };
        if (b.id === id) b = { ...b, favorite: !currentFavorite };
        if (a.favorite && !b.favorite) return -1;
        if (!a.favorite && b.favorite) return 1;
        return (a.position || 0) - (b.position || 0);
      }));

      const res = await fetch(`${API_URL}/decks/${id}/favorite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: !currentFavorite })
      });
      if (!res.ok) fetchDecks();
    } catch (err) {
      console.error(err);
      fetchDecks();
    }
  };

  const startNewDeck = () => {
    setPreviewDeck(null);
    setPreviewData(null);
    setCurrentDeck('new');
    setDeckName('');
    setDeckDescription('');
    setDeckCards([]);
    setTargetSection('legend');
    setMobileEditorTab('catalog');
    setEditorSearch('');
    setEditorDomain('all');
    setEditorType('all');
    setEditorCost('all');
    setFilterByLegendDomains(true);
    setEditorVisibleCount(60);
  };

  // Deck Builder Card Mutation
  const addCardToDeck = (card, explicitSection = null) => {
    let section = explicitSection || targetSection;
    if (!section) {
      const type = card.card_type?.toLowerCase();
      if (type === 'legend') section = 'legend';
      else if (type === 'rune') section = 'rune';
      else if (type === 'battlefield') section = 'battlefield';
      else section = 'main';
    }

    setDeckCards(prev => {
      const isRune = card.card_type?.toLowerCase() === 'rune';
      const isBattlefield = card.card_type?.toLowerCase() === 'battlefield';
      const isLegend = card.card_type?.toLowerCase() === 'legend';
      
      const totalCopiesInDeck = prev
        .filter(c => c.card.id === card.id)
        .reduce((sum, c) => sum + c.quantity, 0);

      const existing = prev.find(c => c.card.id === card.id && c.section === section);

      if (section === 'legend') {
        if (!isLegend) {
          alert('Solo cartas tipo Leyenda pueden ir aquí.');
          return prev;
        }
        return prev.filter(c => c.section !== 'legend').concat({ card, section: 'legend', quantity: 1 });
      }

      if (section === 'champion') {
        if (card.card_type?.toLowerCase() !== 'unit') {
          alert('Solo cartas tipo Unidad pueden ser Campeón.');
          return prev;
        }
        if (totalCopiesInDeck >= 3) {
          alert('Máximo 3 copias de esta carta en todo el mazo.');
          return prev;
        }
        return prev.filter(c => c.section !== 'champion').concat({ card, section: 'champion', quantity: 1 });
      }
      
      let maxCopies = 3;
      if (isRune) maxCopies = 12;
      if (isBattlefield) maxCopies = 1; 
      
      const sectionTotal = prev.filter(c => c.section === section).reduce((sum, c) => sum + c.quantity, 0);
      const championInDeck = prev.find(c => c.section === 'champion');
      const maxMain = 40;
      
      if (existing) {
        if (totalCopiesInDeck >= maxCopies) return prev;
        if (section === 'main' && sectionTotal >= maxMain) return prev;
        if (section === 'rune' && sectionTotal >= 12) return prev;
        if (section === 'battlefield' && sectionTotal >= 3) return prev;
        if (section === 'sideboard' && sectionTotal >= 10) return prev;
        
        return prev.map(c => c === existing ? { ...c, quantity: c.quantity + 1 } : c);
      } else {
        if (totalCopiesInDeck >= maxCopies) return prev;
        if (section === 'main' && sectionTotal >= maxMain) return prev;
        if (section === 'rune' && sectionTotal >= 12) return prev;
        if (section === 'battlefield' && sectionTotal >= 3) return prev;
        if (section === 'sideboard' && sectionTotal >= 10) return prev;
      }
      
      return [...prev, { card, section, quantity: 1 }];
    });

    // Auto-advance target section when selecting from catalog
    if (!explicitSection) {
      if (section === 'legend') {
        setTargetSection('champion');
        setEditorSearch('');
      } else if (section === 'champion') {
        setTargetSection('main');
        setEditorSearch('');
      }
    }
  };

  const removeCardFromDeck = (cardId, section) => {
    setDeckCards(prev => {
      const existing = prev.find(c => c.card.id === cardId && c.section === section);
      if (!existing) return prev;
      if (existing.quantity > 1) {
        return prev.map(c => c === existing ? { ...c, quantity: c.quantity - 1 } : c);
      }
      return prev.filter(c => c !== existing);
    });
  };

  const copyDecklistToClipboard = async (deckOrCards) => {
    if (!deckOrCards) return;
    const cards = Array.isArray(deckOrCards) ? deckOrCards : (deckOrCards.cards || []);
    const text = formatDeckForExport(cards);
    if (!text) return;
    try {
      await copyTextToClipboard(text);
      triggerCopiedToast();
    } catch (err) {
      console.error('Error copying exported deck:', err);
    }
  };

  const handleExportDeckFromList = async (deck) => {
    if (!deck) return;
    const markDeckExported = () => {
      triggerCopiedToast();
      if (exportedDeckTimerRef.current) clearTimeout(exportedDeckTimerRef.current);
      setExportedDeckId(deck.id);
      exportedDeckTimerRef.current = setTimeout(() => {
        setExportedDeckId(null);
        exportedDeckTimerRef.current = null;
      }, 2000);
    };

    try {
      if (Array.isArray(deck.cards) && deck.cards.length > 0) {
        const text = formatDeckForExport(deck.cards);
        if (!text) return;
        await copyTextToClipboard(text);
        markDeckExported();
        return;
      }

      setExportingDeckId(deck.id);
      const textPromise = fetchDeckDetails(deck.id).then(fullDeck => {
        const formatted = formatDeckForExport(fullDeck?.cards || []);
        if (!formatted) throw new Error('No hay cartas para exportar');
        return formatted;
      });
      await copyAsyncTextToClipboard(textPromise);
      markDeckExported();
    } catch (err) {
      console.error('Error exporting deck from list:', err);
    } finally {
      setExportingDeckId(null);
    }
  };

  const validation = useMemo(() => {
    const v = { errors: [], warnings: [] };
    const legend = deckCards.find(c => c.section === 'legend');
    if (!legend) v.errors.push('Falta Leyenda');

    const runes = deckCards.filter(c => c.section === 'rune');
    const totalRunes = runes.reduce((sum, c) => sum + c.quantity, 0);
    if (totalRunes !== 12) v.errors.push(`Runas: ${totalRunes}/12`);
    
    const runeDomains = new Set(runes.map(r => r.card.element).filter(Boolean));
    if (runeDomains.size > 2) v.errors.push(`Máx 2 dominios para Runas`);

    const battlefields = deckCards.filter(c => c.section === 'battlefield');
    const totalBF = battlefields.reduce((sum, c) => sum + c.quantity, 0);
    if (totalBF !== 3) v.errors.push(`Campos de Batalla: ${totalBF}/3`);

    const main = deckCards.filter(c => c.section === 'main');
    const champion = deckCards.find(c => c.section === 'champion');
    const totalMain = main.reduce((sum, c) => sum + c.quantity, 0);
    
    const totalWithChamp = totalMain + (champion ? 1 : 0);
    if (totalWithChamp !== 40) v.errors.push(`Mazo: ${totalWithChamp}/40`);
    if (!champion) v.errors.push('Falta Campeón');

    return v;
  }, [deckCards]);

  // Active legend and domains in editor
  const activeLegend = useMemo(() => {
    return deckCards.find(c => c.section === 'legend')?.card;
  }, [deckCards]);

  const legendDomains = useMemo(() => {
    if (!activeLegend?.element) return [];
    return activeLegend.element
      .split(',')
      .map(d => d.trim().toLowerCase())
      .filter(Boolean);
  }, [activeLegend]);

  const cardCatalog = useMemo(() => {
    return (allCards && allCards.length > 0) ? allCards : (cards || []);
  }, [allCards, cards]);

  const legendPrefixes = useMemo(() => {
    return new Set(
      (cardCatalog || [])
        .filter(c => (c.card_type || '').toLowerCase() === 'legend')
        .map(c => c.name.split(/[-–,]/)[0].trim().toLowerCase())
    );
  }, [cardCatalog]);

  // Reactive editor catalog filter
  const editorCatalogCards = useMemo(() => {
    if (!cardCatalog || cardCatalog.length === 0) return [];
    const activeSec = targetSection || 'main';

    return cardCatalog.filter(c => {
      const cType = (c.card_type || '').toLowerCase();
      const cName = (c.name || '').toLowerCase();
      const cText = (c.effect_raw || c.effect || '').toLowerCase();
      const cElement = (c.element || '').toLowerCase();
      const cCardDomains = cElement ? cElement.split(',').map(d => d.trim().toLowerCase()).filter(Boolean) : [];
      const isNeutral = cCardDomains.length === 0 || cCardDomains.includes('neutral');

      // 1. Target section category filtering
      if (activeSec === 'legend') {
        if (cType !== 'legend') return false;
      } else if (activeSec === 'champion') {
        const isChampType = cType === 'unit' || cType === 'champion';
        if (!isChampType) return false;

        // Only show cards of the same champion as the active legend
        if (activeLegend?.name) {
          const charName = activeLegend.name.split(/[-–,]/)[0].trim().toLowerCase();
          const cardBaseName = cName.split(/[-–,]/)[0].trim().toLowerCase();
          const isSameChamp = cName.startsWith(charName) || cardBaseName === charName;
          if (!isSameChamp) return false;
        } else {
          const cardBaseName = cName.split(/[-–,]/)[0].trim().toLowerCase();
          if (!legendPrefixes.has(cardBaseName)) return false;
        }

        if (filterByLegendDomains && legendDomains.length > 0) {
          if (!isNeutral && !cCardDomains.some(d => legendDomains.includes(d))) return false;
        }
      } else if (activeSec === 'rune') {
        if (cType !== 'rune') return false;
        if (filterByLegendDomains && legendDomains.length > 0) {
          if (!cCardDomains.some(d => legendDomains.includes(d))) return false;
        }
      } else if (activeSec === 'battlefield') {
        if (cType !== 'battlefield') return false;
      } else if (activeSec === 'main' || activeSec === 'sideboard') {
        if (!['unit', 'spell', 'gear'].includes(cType)) return false;

        // Sub-filter by card type
        if (editorType !== 'all' && cType !== editorType.toLowerCase()) return false;

        // Legend domains legality
        if (filterByLegendDomains && legendDomains.length > 0) {
          const isLegal = isNeutral || cCardDomains.every(d => legendDomains.includes(d));
          if (!isLegal) return false;
        }
      }

      // 2. Search query filter
      if (editorSearch.trim()) {
        const q = editorSearch.trim().toLowerCase();
        if (!cName.includes(q) && !cText.includes(q)) return false;
      }

      // 3. Domain filter
      if (editorDomain !== 'all') {
        if (editorDomain.toLowerCase() === 'neutral') {
          if (!isNeutral) return false;
        } else {
          if (!cCardDomains.includes(editorDomain.toLowerCase())) return false;
        }
      }

      // 4. Energy cost filter
      if (editorCost !== 'all') {
        const costNum = Number(editorCost);
        if (costNum === 7) {
          if ((c.energy_cost ?? -1) < 7) return false;
        } else {
          if (c.energy_cost !== costNum) return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (activeSec === 'champion' && activeLegend?.name) {
        const charName = activeLegend.name.split(/[-–,]/)[0].trim().toLowerCase();
        const aIsChamp = a.name.toLowerCase().startsWith(charName);
        const bIsChamp = b.name.toLowerCase().startsWith(charName);
        if (aIsChamp && !bIsChamp) return -1;
        if (!aIsChamp && bIsChamp) return 1;
      }
      const costA = a.energy_cost ?? 99;
      const costB = b.energy_cost ?? 99;
      if (costA !== costB) return costA - costB;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [cardCatalog, targetSection, activeLegend, legendDomains, legendPrefixes, filterByLegendDomains, editorSearch, editorDomain, editorType, editorCost]);

  const getDomainGradients = (domains) => {
    const dList = (domains || []).filter(Boolean);
    if (dList.length === 0) return 'from-dark-800 to-dark-900';
    
    const colorMapFrom = {
      'chaos': 'from-purple-900/90', 'order': 'from-yellow-900/90', 'mind': 'from-blue-900/90',
      'body': 'from-orange-900/90', 'fury': 'from-red-900/90', 'calm': 'from-emerald-900/90'
    };
    const colorMapTo = {
      'chaos': 'to-purple-950/90', 'order': 'to-yellow-950/90', 'mind': 'to-blue-950/90',
      'body': 'to-orange-950/90', 'fury': 'to-red-950/90', 'calm': 'to-emerald-950/90'
    };
    
    const d1 = dList[0]?.toLowerCase();
    const d2 = dList[1]?.toLowerCase();
    
    if (dList.length === 1) return `${colorMapFrom[d1] || 'from-dark-800'} to-dark-950`;
    return `${colorMapFrom[d1] || 'from-dark-800'} ${colorMapTo[d2] || 'to-dark-950'}`;
  };

  const getDomainBorderGradient = (domainString) => {
    if (!domainString) return 'bg-line';
    const domains = domainString.split(',').map(d => d.trim().toLowerCase());
    
    const gradientMap = {
      mind: { single: 'bg-blue-500', from: 'from-blue-500', to: 'to-blue-500' },
      order: { single: 'bg-yellow-400', from: 'from-yellow-400', to: 'to-yellow-400' },
      body: { single: 'bg-orange-500', from: 'from-orange-500', to: 'to-orange-500' },
      chaos: { single: 'bg-purple-500', from: 'from-purple-500', to: 'to-purple-500' },
      fury: { single: 'bg-red-500', from: 'from-red-500', to: 'to-red-500' },
      calm: { single: 'bg-emerald-500', from: 'from-emerald-500', to: 'to-emerald-500' }
    };

    const d1 = gradientMap[domains[0]] || { single: 'bg-line', from: 'from-dark-700', to: 'to-dark-700' };
    
    if (domains.length > 1) {
       const d2 = gradientMap[domains[1]] || { single: 'bg-line', from: 'from-dark-700', to: 'to-dark-700' };
       return `bg-gradient-to-br ${d1.from} from-50% ${d2.to} to-50%`;
    }
    
    return d1.single;
  };

  const sharedModals = (
    <>
      <HoverCardPreviewSingleton />
      <HoverDeckPreviewSingleton />

      {copiedToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[300] bg-primary-600 text-white text-xs font-black px-4 py-2 rounded-full shadow-2xl backdrop-blur-xl animate-card-pop flex items-center gap-2">
          <Check size={14} /> Mazo exportado al portapapeles
        </div>
      )}
      
      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="glass-panel p-5 sm:p-6 rounded-2xl max-w-md w-full border border-line space-y-4">
             <h3 className="text-lg font-black text-ink-primary">Guardar Mazo</h3>
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-ink-secondary">Nombre del mazo</label>
               <input 
                 type="text" 
                 value={deckName} 
                 onChange={e => setDeckName(e.target.value)} 
                 placeholder="Ej. Ahri Control"
                 className="w-full glass-input"
                 autoFocus
               />
             </div>
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-ink-secondary">Descripción (Opcional)</label>
               <textarea 
                 value={deckDescription} 
                 onChange={e => setDeckDescription(e.target.value)} 
                 placeholder="Estrategia, notas..."
                 className="w-full glass-input min-h-[80px]"
               />
             </div>
             <div className="flex gap-2 pt-2">
               <button onClick={() => setShowSaveModal(false)} className="flex-1 py-2 rounded-xl font-bold text-xs bg-subtle hover:bg-line text-ink-primary">
                 Cancelar
               </button>
               <button onClick={saveDeck} className="flex-1 py-2 rounded-xl font-bold text-xs btn-primary shadow-glow-primary">
                 Guardar Mazo
               </button>
             </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deckToDelete && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
           <div className="glass-panel p-5 sm:p-6 rounded-2xl max-w-sm w-full border border-red-500/30 space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 mx-auto flex items-center justify-center">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-ink-primary">¿Eliminar este mazo?</h3>
                <p className="text-xs text-ink-secondary mt-1">Esta acción es permanente y no se puede deshacer.</p>
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setDeckToDelete(null)} className="flex-1 py-2 rounded-xl font-bold text-xs bg-subtle text-ink-primary hover:bg-line">
                  Cancelar
                </button>
                <button onClick={confirmDeleteDeck} className="flex-1 py-2 rounded-xl font-bold text-xs bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-500/20">
                  Eliminar
                </button>
              </div>
           </div>
        </div>
      )}

      {/* Mobile Quick Preview Modal (Triggered by Long-Press) */}
      {mobileQuickDeck && (
        <div 
          className="fixed inset-0 z-[250] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => setMobileQuickDeck(null)}
        >
          <div 
            className="bg-surface border border-primary-500/40 rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl overflow-hidden relative animate-card-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Drag Handle (Mobile) */}
            <div className="w-12 h-1 bg-surface rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0" />

            {/* Header */}
            <div className="p-4 border-b border-line flex items-center justify-between shrink-0 bg-app">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-ink-primary truncate">{mobileQuickDeck.name}</h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-primary-950/80 border border-primary-500/40 text-primary-300">
                    {mobileQuickDeck.main_total_cards || 0}/40
                  </span>
                </div>
                <p className="text-[10px] text-ink-secondary truncate">
                  {mobileQuickDeck.rune_domains ? mobileQuickDeck.rune_domains.join(' • ') : 'Neutral'}
                </p>
              </div>
              <button 
                type="button"
                onClick={() => setMobileQuickDeck(null)}
                className="w-8 h-8 rounded-full bg-subtle text-ink-secondary hover:text-ink-primary flex items-center justify-center shrink-0 border border-white/10"
              >
                <X size={16} />
              </button>
            </div>

            {/* Battlefields & Runes Strip */}
            <div className="p-3 bg-app border-b border-line flex items-center justify-between gap-2 overflow-x-auto custom-scrollbar shrink-0">
              {/* Battlefields */}
              <div className="flex items-center gap-2">
                {mobileQuickDeck.battlefields && mobileQuickDeck.battlefields.length > 0 ? (
                  mobileQuickDeck.battlefields.map((bf, idx) => (
                    <div key={idx} className="relative shrink-0">
                      <img 
                        src={bf.image_url} 
                        alt="Battlefield" 
                        className="w-20 aspect-[88/63] rounded-lg border border-line shadow object-cover" 
                      />
                      {bf.quantity > 1 && (
                        <span className="absolute -bottom-1 -right-1 bg-surface border border-primary-500 rounded px-1 text-[9px] font-black text-ink-primary">
                          x{bf.quantity}
                        </span>
                      )}
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-ink-secondary italic">Sin campos</span>
                )}
              </div>

              {/* Runes */}
              {mobileQuickDeck.rune_counts && (
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {Object.entries(mobileQuickDeck.rune_counts).map(([dom, count]) => {
                    const dNorm = dom.charAt(0).toUpperCase() + dom.slice(1).toLowerCase();
                    return (
                      <div key={dom} className="flex items-center gap-1 bg-surface px-2 py-1 rounded-lg border border-line text-xs font-black text-ink-primary">
                        <img src={`https://cdn.piltoverarchive.com/colors/${dNorm}.webp`} alt={dom} className="w-3.5 h-3.5 object-contain" onError={(e) => e.target.style.display = 'none'} />
                        <span>{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Card List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 custom-scrollbar touch-pan-y">
              <div className="text-[10px] font-bold text-ink-secondary uppercase tracking-wider mb-1">
                Cartas del Mazo ({mobileQuickDeck.card_list ? mobileQuickDeck.card_list.reduce((a,c)=>a+c.quantity, 0) : 0})
              </div>
              {(mobileQuickDeck.card_list || []).map((c, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-app border border-line text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.energy_cost !== undefined && c.energy_cost !== null && (
                      <span className="w-5 h-5 rounded-full bg-surface border border-white/20 text-[10px] font-black text-ink-primary flex items-center justify-center shrink-0">
                        {c.energy_cost}
                      </span>
                    )}
                    <span className="font-bold text-ink-primary truncate">{c.name}</span>
                    <span className="text-[10px] text-ink-secondary shrink-0 uppercase">{c.card_type}</span>
                  </div>
                  <span className="text-xs font-black text-primary-400 bg-primary-950/80 border border-primary-500/30 px-2 py-0.5 rounded-lg shrink-0">
                    x{c.quantity}
                  </span>
                </div>
              ))}
            </div>

            {/* Footer CTA */}
            <div className="p-3 border-t border-line bg-app flex gap-2 shrink-0">
              <button 
                type="button"
                onClick={() => setMobileQuickDeck(null)}
                className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-subtle text-ink-primary hover:text-ink-primary transition-colors"
              >
                Cerrar
              </button>
              <button 
                type="button"
                onClick={() => {
                  const deckId = mobileQuickDeck.id;
                  setMobileQuickDeck(null);
                  openPreview(deckId);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold text-xs btn-primary shadow-glow-primary flex items-center justify-center gap-1.5"
              >
                <span>Abrir Mazo Completo</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // --- VIEW: DECK COMPARATOR ---
  if (decksToCompare.length === 2) {
    const handleCreateMergedDeck = (mergedCards) => {
      setDecksToCompare([]);
      setIsComparing(false);
      setCurrentDeck('new');
      setDeckName('Merged Deck');
      setDeckDescription('Creado desde comparación de mazos.');
      
      const mappedCards = mergedCards.map(c => ({
        card: { ...c, id: c.card_id },
        section: c.section,
        quantity: c.quantity
      }));
      setDeckCards(mappedCards);
    };

    return (
      <DeckComparator 
        deck1Id={decksToCompare[0]} 
        deck2Id={decksToCompare[1]} 
        API_URL={API_URL} 
        collection={collection} 
        onBack={() => { setDecksToCompare([]); setIsComparing(false); }} 
        onCreateMergedDeck={handleCreateMergedDeck}
      />
    );
  }

  // --- VIEW: RE-IMAGINED DECK PREVIEW ---
  if (previewDeck && previewData) {
    const pLegend = previewData.cards.find(c => c.section === 'legend');
    const pChampion = previewData.cards.find(c => c.section === 'champion');
    const pRunes = previewData.cards.filter(c => c.section === 'rune');
    const pBattlefields = previewData.cards.filter(c => c.section === 'battlefield');
    
    // Main deck cards: sort cleanly by energy cost, then name
    const pMainCards = previewData.cards
      .filter(c => c.section === 'main' || (c.section !== 'legend' && c.section !== 'champion' && c.section !== 'battlefield' && c.section !== 'rune' && c.section !== 'sideboard'))
      .sort((a, b) => {
        const costA = a.energy_cost ?? 99;
        const costB = b.energy_cost ?? 99;
        if (costA !== costB) return costA - costB;
        return (a.name || '').localeCompare(b.name || '');
      });

    const pSideboard = previewData.cards.filter(c => c.section === 'sideboard');

    // Categorized groups for Main Deck
    const mainUnits = pMainCards.filter(c => c.card_type?.toLowerCase() === 'unit');
    const mainSpells = pMainCards.filter(c => c.card_type?.toLowerCase() === 'spell');
    const mainGears = pMainCards.filter(c => c.card_type?.toLowerCase() === 'gear');
    const mainOthers = pMainCards.filter(c => !['unit', 'spell', 'gear'].includes(c.card_type?.toLowerCase()));

    const mainCategorySections = [
      { id: 'units', label: 'Unidades', icon: '⚔️', cards: mainUnits },
      { id: 'spells', label: 'Hechizos', icon: '✨', cards: mainSpells },
      { id: 'gears', label: 'Equipos', icon: '🛡️', cards: mainGears },
      { id: 'others', label: 'Otros', icon: '📜', cards: mainOthers },
    ].filter(cat => cat.cards.length > 0);

    const totalMainCardsCount = pMainCards.reduce((acc, c) => acc + c.quantity, 0) + (pChampion ? 1 : 0);
    const totalPreviewCards = previewData.cards.reduce((acc, c) => acc + c.quantity, 0);

    // Group Runes by Domain for a compact, neat display
    const runesByDomain = {};
    pRunes.forEach(r => {
      const d = r.element || 'Neutral';
      if (!runesByDomain[d]) runesByDomain[d] = [];
      runesByDomain[d].push(r);
    });

    const renderCardTile = (c, i) => {
      const isRune = c.section === 'rune' || (c.card_type && c.card_type.toLowerCase().includes('rune'));
      const isBattlefield = c.card_type && c.card_type.toLowerCase().includes('battlefield');
      const owned = (collection[c.card_id]?.normal_count || 0) + (collection[c.card_id]?.foil_count || 0);
      const isMissingAll = !isRune && owned === 0;
      const isPartial = !isRune && owned > 0 && owned < c.quantity;
      const badgeColor = isRune ? 'text-primary-300' : isMissingAll ? 'text-rose-400 bg-rose-950/80 border-rose-500/40' : isPartial ? 'text-amber-400 bg-amber-950/80 border-amber-500/40' : 'text-emerald-400 bg-emerald-950/80 border-emerald-500/40';

      return (
        <div 
          key={c.card_id + '-' + i} 
          className={`relative group rounded-xl overflow-hidden glass-panel-elevated cursor-pointer transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-primary-500/20 hover:border-primary-500/50 w-full h-full ${
            isBattlefield ? 'aspect-[88/63]' : 'aspect-[2.5/3.5]'
          } ${isMissingAll ? 'grayscale-[40%] opacity-85' : ''}`}
          onClick={() => onClickCard && onClickCard({ ...c, id: c.card_id })}
          onMouseEnter={(e) => showHoverCard({ ...c, id: c.card_id }, e)}
          onMouseLeave={hideHoverCard}
        >
          {/* Energy cost top left */}
          {c.energy_cost !== undefined && c.energy_cost !== null && !isBattlefield && (
            <div className="absolute top-1.5 left-1.5 z-20 w-5 h-5 rounded-full bg-app border border-white/20 text-[10px] font-black text-ink-primary flex items-center justify-center shadow-md">
              {c.energy_cost}
            </div>
          )}

          {/* Quantity badge top right */}
          <div className="absolute top-1.5 right-1.5 z-20">
            <div className={`px-1.5 py-0.5 rounded-full text-[10px] font-black border shadow-lg flex items-center gap-1 ${badgeColor}`}>
              <span>{c.quantity}x</span>
            </div>
          </div>

          <img 
            src={c.image_url} 
            alt={c.name} 
            className="w-full h-full object-cover"
            loading="lazy" 
          />

          {/* Bottom title gradient */}
          <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/85 via-black/50 to-transparent pointer-events-none"><p className="text-[11px] font-semibold text-white truncate">{c.name}</p></div>
        </div>
      );
    };

    return (
      <div className="flex-1 flex flex-col h-full bg-app overflow-hidden relative">
        {/* Hero Deck Header */}
        <header className="sticky top-0 z-40 glass-panel border-b border-line px-3 sm:px-6 py-2.5 sm:py-3.5 flex justify-between items-center bg-surface backdrop-blur-xl shadow-xl shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <button 
              type="button"
              onClick={() => { setPreviewDeck(null); setPreviewData(null); }} 
              className="p-2 hover:bg-line rounded-xl text-ink-primary hover:text-ink-primary transition-colors shrink-0 bg-subtle border border-white/10"
              title="Volver a la lista de mazos"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-xl font-black text-ink-primary drop-shadow-sm truncate">{previewData.name}</h2>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                  totalMainCardsCount === 40 
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                }`}>
                  {totalMainCardsCount === 40 ? 'Legal (40/40)' : `${totalMainCardsCount}/40`}
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-ink-secondary truncate">
                {totalPreviewCards} cartas en total • {pRunes.length} Runas • {pBattlefields.length} Campos
              </p>
            </div>
          </div>
          
          {/* Action Toolbar */}
          <div className="flex items-center gap-2 shrink-0">
            <button 
              type="button"
              onClick={() => copyDecklistToClipboard(previewData)} 
              className="min-h-[42px] px-3 sm:px-4 rounded-[10px] text-xs sm:text-sm font-semibold bg-subtle hover:bg-line text-ink-primary border border-line transition-colors flex items-center justify-center gap-1.5"
              title="Exportar mazo al portapapeles"
            >
              {copiedToast ? <Check size={15} className="text-[#15803D]" /> : <Download size={15} />}
              <span className="hidden sm:inline">{copiedToast ? 'Copiado' : 'Exportar'}</span>
            </button>
            <button 
              type="button"
              onClick={() => loadDeckForEdit(previewData.id, previewData)} 
              className="min-h-[42px] px-3.5 sm:px-4 rounded-[10px] bg-[#B45309] hover:bg-[#92400E] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Edit2 size={14} /> <span>Editar</span>
            </button>
          </div>
        </header>

        {/* View Tabs Switcher (Visual vs Decklist vs Stats) */}
        <div className="flex bg-surface border-b border-line p-1.5 gap-1 shrink-0 z-30">
          <button 
            type="button"
            onClick={() => setMobilePreviewTab('visual')} 
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobilePreviewTab === 'visual' 
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-glow-primary' 
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <LayoutGrid size={13} /> Visual
          </button>
          <button 
            type="button"
            onClick={() => { setMobilePreviewTab('list'); setPreviewSidebarTab('deck'); }} 
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobilePreviewTab === 'list' 
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-glow-primary' 
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <List size={13} /> Lista ({totalPreviewCards})
          </button>
          <button 
            type="button"
            onClick={() => { setMobilePreviewTab('stats'); setPreviewSidebarTab('stats'); }} 
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobilePreviewTab === 'stats' 
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-glow-primary' 
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <BarChart2 size={13} /> Estadísticas
          </button>
        </div>

        {/* Body Area */}
        <div className="flex-1 overflow-hidden relative">
          
          {/* TAB 1: VISUAL (Reimagined contiguous grid with ZERO empty gaps) */}
          {mobilePreviewTab === 'visual' && (
            <div className="h-full overflow-y-auto p-3 sm:p-6 space-y-6 custom-scrollbar pb-24 touch-pan-y">
              
              {/* Shelf 1: Command Zone & Runes & Battlefields (Scales gracefully to fill wide desktop screens) */}
              <div className="bg-surface border border-line p-3 sm:p-5 rounded-2xl space-y-4">
                <div className="text-[11px] font-black text-ink-secondary uppercase tracking-widest flex items-center gap-2">
                  <Sparkles size={13} className="text-primary-400" />
                  <span>Zona de Mando & Fundamentos</span>
                </div>

                <div className="flex flex-col lg:flex-row items-start gap-4 lg:gap-8">
                  {/* Legend & Champion Cards */}
                  <div className="flex items-start gap-3 sm:gap-5 shrink-0">
                    {pLegend && (
                      <div className="w-28 sm:w-36 md:w-44 lg:w-48 xl:w-56 space-y-1.5 shrink-0">
                        <span className="text-[10px] sm:text-xs font-black text-amber-400 uppercase tracking-wider block text-center">Leyenda</span>
                        <div className="w-full aspect-[63/88]">
                          {renderCardTile(pLegend, 'leg')}
                        </div>
                      </div>
                    )}

                    {pChampion && (
                      <div className="w-28 sm:w-36 md:w-44 lg:w-48 xl:w-56 space-y-1.5 shrink-0">
                        <span className="text-[10px] sm:text-xs font-black text-primary-400 uppercase tracking-wider block text-center">Campeón</span>
                        <div className="w-full aspect-[63/88]">
                          {renderCardTile(pChampion, 'champ')}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Battlefields */}
                  {pBattlefields.length > 0 && (
                    <div className="space-y-1.5 flex-1 min-w-0 max-w-full">
                      <span className="text-[10px] sm:text-xs font-black text-ink-secondary uppercase tracking-wider block">
                        Campos de Batalla ({pBattlefields.reduce((a,c)=>a+c.quantity, 0)})
                      </span>
                      <div className="flex gap-2.5 sm:gap-4 overflow-x-auto pb-2 custom-scrollbar touch-pan-x">
                        {pBattlefields.map((bf, idx) => (
                          <div key={idx} className="w-44 sm:w-56 md:w-64 lg:w-72 xl:w-80 aspect-[88/63] shrink-0">
                            {renderCardTile(bf, `bf-${idx}`)}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Runes Affinity Clusters */}
                {pRunes.length > 0 && (
                  <div className="pt-3 border-t border-line flex items-center gap-2.5 flex-wrap">
                    <span className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider">Runas (12):</span>
                    {Object.entries(runesByDomain).map(([domain, rCards]) => {
                      const count = rCards.reduce((a, c) => a + c.quantity, 0);
                      const dNorm = domain.charAt(0).toUpperCase() + domain.slice(1).toLowerCase();
                      return (
                        <div 
                          key={domain} 
                          className="flex items-center gap-2 bg-app px-3 py-1.5 rounded-xl border border-white/10 text-xs font-bold text-ink-primary shadow-inner cursor-pointer hover:border-primary-500/50 transition-colors"
                          onClick={() => onClickCard && onClickCard({ ...rCards[0], id: rCards[0].card_id })}
                          title={`Ver Runa ${domain}`}
                        >
                          <img src={`https://cdn.piltoverarchive.com/colors/${dNorm}.webp`} alt={domain} className="w-4 h-4 object-contain" onError={(e) => e.target.style.display = 'none'} />
                          <span>{count}x {domain}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Shelf 2: Main Deck Single Flow With Visual Dividers (Units, Spells, Gears) */}
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-black text-ink-primary uppercase tracking-wider flex items-center gap-2">
                    <span>Mazo Principal</span>
                    <span className="text-xs font-black text-primary-400 bg-primary-950/70 border border-primary-500/30 px-2.5 py-0.5 rounded-full">
                      {totalMainCardsCount}/40
                    </span>
                  </h3>
                </div>

                {mainCategorySections.map(sec => (
                  <div key={sec.id} className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-line pb-2">
                      <span className="text-base">{sec.icon}</span>
                      <h4 className="text-xs sm:text-sm font-black text-ink-primary uppercase tracking-wider">
                        {sec.label}
                      </h4>
                      <span className="text-xs font-black text-primary-400 bg-primary-950/70 border border-primary-500/30 px-2 py-0.5 rounded-full">
                        {sec.cards.reduce((sum, c) => sum + c.quantity, 0)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))] gap-1.5 sm:gap-3.5 md:gap-4">
                      {sec.cards.map((c, i) => renderCardTile(c, `${sec.id}-${i}`))}
                    </div>
                  </div>
                ))}

                {/* Shelf 3: Sideboard (if any) */}
                {pSideboard.length > 0 && (
                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="flex items-center gap-2 border-b border-line pb-2">
                      <span className="text-base">🎒</span>
                      <h4 className="text-xs sm:text-sm font-black text-ink-primary uppercase tracking-wider">
                        Banquillo
                      </h4>
                      <span className="text-xs font-black text-amber-400 bg-amber-950/70 border border-amber-500/30 px-2 py-0.5 rounded-full">
                        {pSideboard.reduce((a,c)=>a+c.quantity, 0)}/10
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))] gap-1.5 sm:gap-3.5 md:gap-4">
                      {pSideboard.map((c, i) => renderCardTile(c, `sb-${i}`))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 2: DECKLIST (List rows grouped by section) */}
          {mobilePreviewTab === 'list' && (
            <div className="h-full overflow-y-auto p-3 sm:p-6 space-y-4 custom-scrollbar pb-24">
              {['legend', 'champion', 'rune', 'battlefield', 'main', 'sideboard'].map(sec => {
                const secCards = previewData.cards.filter(c => c.section === sec);
                if (secCards.length === 0) return null;
                const secTotal = secCards.reduce((acc, c) => acc + c.quantity, 0);

                return (
                  <div key={sec} className="bg-surface p-3 rounded-2xl border border-line space-y-2">
                    <div className="flex items-center justify-between text-xs font-black uppercase text-ink-secondary border-b border-line pb-1.5">
                      <span>{sec === 'main' ? 'Mazo Principal' : sec.toUpperCase()}</span>
                      <span className="text-primary-400 font-bold">{secTotal}</span>
                    </div>
                    <div className="space-y-1">
                      {secCards.map((c, i) => {
                        const isRune = sec === 'rune';
                        const owned = (collection[c.card_id]?.normal_count || 0) + (collection[c.card_id]?.foil_count || 0);
                        const isMissing = !isRune && owned < c.quantity;

                        return (
                          <div 
                            key={i}
                            className="flex items-center justify-between p-2 rounded-xl bg-app hover:bg-subtle border border-line transition-colors cursor-pointer group"
                            onClick={() => onClickCard && onClickCard({ ...c, id: c.card_id })}
                            onMouseEnter={(e) => showHoverCard({ ...c, id: c.card_id }, e)}
                            onMouseLeave={hideHoverCard}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {/* Card image visual thumbnail */}
                              <div className="w-11 h-8 sm:w-14 sm:h-9 rounded-lg overflow-hidden border border-white/10 shrink-0 bg-surface shadow-sm relative">
                                {c.image_url ? (
                                  <img src={c.image_url} alt={c.name} className="w-full h-full object-cover object-[center_20%]" />
                                ) : (
                                  <div className="w-full h-full bg-subtle" />
                                )}
                              </div>

                              {c.energy_cost !== undefined && c.energy_cost !== null && (
                                <span className="w-5 h-5 rounded-full bg-surface text-ink-primary font-black text-[10px] flex items-center justify-center border border-white/10 shrink-0">
                                  {c.energy_cost}
                                </span>
                              )}
                              <span className="text-xs sm:text-sm font-bold text-ink-primary truncate group-hover:text-primary-300 transition-colors">{c.name}</span>
                              <span className="text-[10px] text-ink-secondary hidden sm:inline">{c.card_type}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {isMissing && (
                                <span className="text-[9px] font-black text-rose-400 bg-rose-950/80 px-1.5 py-0.5 rounded border border-rose-500/30">
                                  Falta {c.quantity - owned}
                                </span>
                              )}
                              <span className="text-xs font-black text-primary-400 bg-primary-950/60 px-2 py-0.5 rounded-lg border border-primary-500/30">
                                x{c.quantity}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: STATS (Mana curve & domains) */}
          {mobilePreviewTab === 'stats' && (
            <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar pb-24 max-w-2xl mx-auto">
              {(() => {
                const mainCards = previewData.cards.filter(c => c.section === 'main' || c.section === 'champion');
                const totalCards = mainCards.reduce((acc, c) => acc + c.quantity, 0);
                
                let totalEnergy = 0;
                let energyCounts = { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0 }; 
                let domainCounts = {};
                let typeCounts = { Unit:0, Spell:0, Gear:0 };

                mainCards.forEach(c => {
                   const q = c.quantity;
                   if (c.energy_cost !== undefined && c.energy_cost !== null) {
                      totalEnergy += c.energy_cost * q;
                      const eCost = Math.min(7, c.energy_cost);
                      energyCounts[eCost] = (energyCounts[eCost] || 0) + q;
                   }
                   
                   const cType = c.card_type ? c.card_type.split(' - ')[0].trim() : 'Other';
                   if (typeCounts[cType] !== undefined) typeCounts[cType] += q;

                   const doms = c.element ? c.element.split(',').map(d => d.trim()) : ['Neutral'];
                   doms.forEach(d => {
                      domainCounts[d] = (domainCounts[d] || 0) + q;
                   });
                });

                const avgEnergy = totalCards > 0 ? (totalEnergy / totalCards).toFixed(1) : '0.0';
                const maxE = Math.max(...Object.values(energyCounts), 1);

                return (
                  <div className="space-y-4">
                     {/* Summary pills */}
                     <div className="grid grid-cols-2 gap-3">
                        <div className="bg-surface p-3 rounded-2xl border border-line flex flex-col items-center">
                          <span className="text-2xl font-black text-ink-primary">{totalCards}</span>
                          <span className="text-[10px] uppercase font-bold text-ink-secondary">Cartas Principales</span>
                        </div>
                        <div className="bg-surface p-3 rounded-2xl border border-line flex flex-col items-center">
                          <span className="text-2xl font-black text-primary-400">{avgEnergy}</span>
                          <span className="text-[10px] uppercase font-bold text-ink-secondary">Coste Promedio</span>
                        </div>
                     </div>

                     {/* Energy Curve */}
                     <div className="bg-surface p-4 rounded-2xl border border-line space-y-3">
                       <h4 className="text-xs uppercase font-bold text-ink-primary flex items-center justify-between">
                          <span>Curva de Energía</span>
                          <span className="text-primary-400 bg-primary-950/60 px-2 py-0.5 rounded text-[10px]">Media {avgEnergy}</span>
                       </h4>
                       <div className="flex items-end justify-between h-28 gap-1.5 pt-4">
                         {[0,1,2,3,4,5,6,7].map(cost => {
                           const count = energyCounts[cost] || 0;
                           const height = (count / maxE) * 100;
                           return (
                             <div key={cost} className="flex flex-col items-center flex-1 h-full gap-1">
                               <div className="w-full bg-app rounded-t-lg h-full flex items-end justify-center">
                                  <div className="w-full bg-gradient-to-t from-primary-600 to-primary-400 rounded-t-lg transition-all relative" style={{ height: `${height}%` }}>
                                     {count > 0 && <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] font-black text-ink-primary">{count}</span>}
                                  </div>
                               </div>
                               <span className="text-[10px] font-bold text-ink-secondary">{cost}{cost===7?'+':''}</span>
                             </div>
                           );
                         })}
                       </div>
                     </div>

                     {/* Types */}
                     <div className="bg-surface p-4 rounded-2xl border border-line space-y-2">
                       <h4 className="text-xs uppercase font-bold text-ink-primary">Tipos de Cartas</h4>
                       <div className="flex gap-2">
                         {Object.entries(typeCounts).map(([type, count]) => (
                           <div key={type} className="flex items-center gap-2 bg-app px-3 py-2 rounded-xl border border-line flex-1 justify-center">
                             <span className="text-sm font-black text-ink-primary">{count}</span>
                             <span className="text-[10px] uppercase text-ink-secondary font-bold">{type}</span>
                           </div>
                         ))}
                       </div>
                     </div>
                     
                     {/* Domains */}
                     <div className="bg-surface p-4 rounded-2xl border border-line space-y-2">
                       <h4 className="text-xs uppercase font-bold text-ink-primary">Dominios</h4>
                       <div className="flex flex-wrap gap-2">
                         {Object.entries(domainCounts).map(([domain, count]) => (
                           <div key={domain} className="flex items-center gap-2 bg-app px-3 py-1.5 rounded-xl border border-line">
                             <span className="text-sm font-black text-primary-400">{count}</span>
                             <span className="text-[10px] uppercase text-ink-primary font-bold">{domain}</span>
                           </div>
                         ))}
                       </div>
                     </div>
                  </div>
                );
              })()}
            </div>
          )}

        </div>

        {sharedModals}
      </div>
    );
  }

  // --- VIEW: DECK BUILDER / EDITOR ---
  if (currentDeck !== null) {
    const hasChampion = Boolean(deckCards.find(c => c.section === 'champion'));
    const totalMainCards = deckCards.filter(c => c.section === 'main').reduce((sum, c) => sum + c.quantity, 0);
    const totalDeckCards = totalMainCards + (hasChampion ? 1 : 0);

    return (
      <div className="flex-1 flex flex-col h-full bg-app overflow-hidden relative">
        {/* Top Header */}
        <header className="glass-panel border-b border-line px-3 sm:px-6 py-2.5 sm:py-3.5 flex justify-between items-center bg-surface backdrop-blur-xl z-30 shrink-0 shadow-lg">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button 
              type="button"
              onClick={() => {
                setCurrentDeck(null);
                if (setType) setType([]);
                if (setDomain) setDomain([]);
              }} 
              className="p-2 hover:bg-line rounded-xl text-ink-primary hover:text-ink-primary transition-colors shrink-0 bg-subtle border border-white/10" 
              title="Volver a la lista de mazos"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0 flex-1 max-w-sm">
              <input 
                type="text" 
                value={deckName}
                onChange={e => setDeckName(e.target.value)}
                placeholder="Nombre del Mazo..."
                className="w-full bg-app border border-white/10 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold text-ink-primary focus:outline-none focus:border-primary-500"
              />
            </div>
            <div className="hidden sm:flex items-center">
              <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                validation.errors.length === 0 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              }`}>
                {validation.errors.length === 0 ? 'Mazo Legal (40/40)' : `${totalDeckCards}/40 • ${validation.errors.length} pendiente(s)`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button 
              type="button"
              onClick={() => copyDecklistToClipboard(deckCards)}
              disabled={deckCards.length === 0}
              className="min-h-[42px] px-3 sm:px-4 rounded-[10px] text-xs sm:text-sm font-semibold bg-subtle hover:bg-line text-ink-primary border border-line transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              title="Exportar mazo al portapapeles"
            >
              {copiedToast ? <Check size={15} className="text-[#15803D]" /> : <Download size={15} />}
              <span className="hidden sm:inline">{copiedToast ? 'Copiado' : 'Exportar'}</span>
            </button>
            <button 
              type="button"
              onClick={() => setShowSaveModal(true)} 
              className="min-h-[42px] px-3.5 sm:px-4 rounded-[10px] bg-[#B45309] hover:bg-[#92400E] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <CheckCircle2 size={15} /> <span>Guardar</span>
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher */}
        <div className="flex lg:hidden bg-surface border-b border-line p-1.5 gap-1 shrink-0 z-30">
          <button 
            type="button"
            onClick={() => setMobileEditorTab('catalog')} 
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobileEditorTab === 'catalog' 
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-glow-primary' 
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Layers size={13} /> Catálogo
          </button>
          <button 
            type="button"
            onClick={() => setMobileEditorTab('deck')} 
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobileEditorTab === 'deck' 
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-glow-primary' 
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <CheckCircle2 size={13} /> Mazo ({totalDeckCards}/40)
          </button>
        </div>

        {/* Builder Content: Left Catalog, Right Decklist */}
        <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden relative">
          
          {/* CATALOG SECTION */}
          <div className={`flex-1 flex flex-col h-full overflow-hidden ${
            mobileEditorTab !== 'catalog' ? 'hidden lg:flex' : 'flex'
          }`}>
            {/* Header: Destino Selector Pills */}
            <div className="p-2 sm:p-3 bg-surface border-b border-line flex items-center gap-1.5 overflow-x-auto shrink-0 custom-scrollbar">
              <span className="text-[10px] font-bold text-ink-secondary uppercase tracking-wider shrink-0 mr-1">Destino:</span>
              {[
                { id: 'legend', label: '👑 Leyenda', max: 1, count: deckCards.filter(c => c.section === 'legend').length },
                { id: 'champion', label: '⚔️ Campeón', max: 1, count: deckCards.filter(c => c.section === 'champion').length },
                { id: 'main', label: '🎴 Principal', max: hasChampion ? 39 : 40, count: totalMainCards },
                { id: 'rune', label: '🔮 Runas', max: 12, count: deckCards.filter(c => c.section === 'rune').reduce((a,c)=>a+c.quantity, 0) },
                { id: 'battlefield', label: '🏛️ Campos', max: 3, count: deckCards.filter(c => c.section === 'battlefield').reduce((a,c)=>a+c.quantity, 0) },
                { id: 'sideboard', label: '🎒 Banquillo', max: 10, count: deckCards.filter(c => c.section === 'sideboard').reduce((a,c)=>a+c.quantity, 0) },
              ].map(sec => {
                const isActive = (targetSection === sec.id) || (!targetSection && sec.id === 'main');
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setTargetSection(sec.id);
                      setEditorVisibleCount(60);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 border shrink-0 ${
                      isActive 
                        ? 'bg-gradient-to-r from-primary-600 to-primary-500 border-primary-400 text-white shadow-glow-primary' 
                        : 'bg-app text-ink-primary border-line hover:text-white hover:border-white/20'
                    }`}
                  >
                    <span>{sec.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      sec.count > sec.max 
                        ? 'bg-rose-500/20 text-rose-300 font-black' 
                        : isActive ? 'bg-black/30 text-white font-extrabold' : 'bg-subtle text-ink-secondary'
                    }`}>
                      {sec.count}/{sec.max}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Sub-Header: Active Legend & Domain Filtering Info */}
            <div className="px-3 py-2 bg-app border-b border-line flex items-center justify-between gap-2 flex-wrap text-xs">
              {activeLegend ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-bold text-ink-secondary shrink-0">Leyenda:</span>
                  <span className="font-black text-amber-400 truncate">{activeLegend.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {legendDomains.map(d => {
                      const dNorm = d.charAt(0).toUpperCase() + d.slice(1).toLowerCase();
                      return (
                        <span key={d} className="px-2 py-0.5 rounded-md bg-surface border border-white/10 text-[10px] font-bold text-ink-primary flex items-center gap-1">
                          <img src={`https://cdn.piltoverarchive.com/colors/${dNorm}.webp`} alt={d} className="w-3 h-3 object-contain" onError={e => e.target.style.display = 'none'} />
                          <span>{dNorm}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-ink-secondary text-[11px]">
                  <span>⚠️ No has seleccionado Leyenda todavía.</span>
                  {targetSection !== 'legend' && (
                    <button 
                      type="button" 
                      onClick={() => setTargetSection('legend')}
                      className="text-primary-400 hover:text-primary-300 font-bold underline"
                    >
                      Elegir Leyenda ahora
                    </button>
                  )}
                </div>
              )}

              {/* Legend Domain filter toggle */}
              {legendDomains.length > 0 && ['main', 'champion', 'rune', 'sideboard'].includes(targetSection || 'main') && (
                <button
                  type="button"
                  onClick={() => setFilterByLegendDomains(!filterByLegendDomains)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold border transition-all flex items-center gap-1.5 shrink-0 ${
                    filterByLegendDomains
                      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900/80 shadow-sm'
                      : 'bg-subtle text-ink-secondary border-white/10 hover:text-white'
                  }`}
                  title="Filtra cartas según los dominios legales de la Leyenda"
                >
                  <span>🛡️ Dominios de Leyenda:</span>
                  <span className={filterByLegendDomains ? 'text-emerald-400 font-black' : 'text-ink-secondary'}>
                    {filterByLegendDomains ? 'FILTRADOS' : 'TODOS'}
                  </span>
                </button>
              )}
            </div>

            {/* Filter Bar: Search + Types + Domains + Cost */}
            <div className="p-2 sm:p-2.5 bg-surface border-b border-line space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Search input */}
                <div className="relative flex-1 min-w-[170px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary pointer-events-none" />
                  <input 
                    type="text" 
                    value={editorSearch}
                    onChange={e => { setEditorSearch(e.target.value); setEditorVisibleCount(60); }}
                    placeholder="Buscar por nombre o efecto..."
                    className="w-full bg-app border border-white/10 rounded-xl pl-8 pr-7 py-1.5 text-xs text-ink-primary placeholder-slate-500 focus:outline-none focus:border-primary-500"
                  />
                  {editorSearch && (
                    <button 
                      type="button" 
                      onClick={() => setEditorSearch('')} 
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-secondary hover:text-ink-primary"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* Type selector (Main & Sideboard) */}
                {['main', 'sideboard'].includes(targetSection || 'main') && (
                  <div className="flex items-center gap-1 bg-app p-1 rounded-xl border border-line text-[10px] font-bold shrink-0">
                    {[
                      { id: 'all', label: 'Todas' },
                      { id: 'unit', label: 'Unidades' },
                      { id: 'spell', label: 'Hechizos' },
                      { id: 'gear', label: 'Equipos' },
                    ].map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => { setEditorType(t.id); setEditorVisibleCount(60); }}
                        className={`px-2 py-0.5 rounded-lg transition-all ${
                          editorType === t.id ? 'bg-primary-600 text-white' : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Row 2: Domains & Energy Cost filters */}
              <div className="flex items-center justify-between gap-2 overflow-x-auto custom-scrollbar pb-0.5 text-[10px] font-bold">
                {/* Domain selector pills */}
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-ink-secondary uppercase tracking-wider text-[9px] mr-1 shrink-0">Dominio:</span>
                  {[
                    { id: 'all', label: 'Todos' },
                    { id: 'calm', label: 'Calm' },
                    { id: 'order', label: 'Order' },
                    { id: 'mind', label: 'Mind' },
                    { id: 'body', label: 'Body' },
                    { id: 'chaos', label: 'Chaos' },
                    { id: 'fury', label: 'Fury' },
                    { id: 'neutral', label: 'Neutral' },
                  ].map(d => {
                    const isSelected = editorDomain === d.id;
                    const isDeckDomain = legendDomains.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => { setEditorDomain(d.id); setEditorVisibleCount(60); }}
                        className={`px-2 py-0.5 rounded-lg transition-all border whitespace-nowrap flex items-center gap-1 ${
                          isSelected
                            ? 'bg-primary-600 border-primary-500 text-white'
                            : isDeckDomain 
                            ? 'bg-app text-amber-300 border-amber-500/30 hover:border-amber-500/60'
                            : 'bg-app text-ink-secondary border-line hover:text-white'
                        }`}
                      >
                        {d.id !== 'all' && d.id !== 'neutral' && (
                          <img src={`https://cdn.piltoverarchive.com/colors/${d.label}.webp`} alt="" className="w-2.5 h-2.5 object-contain" onError={e=>e.target.style.display='none'} />
                        )}
                        <span>{d.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Energy Cost Selector */}
                {['main', 'sideboard', 'champion'].includes(targetSection || 'main') && (
                  <div className="flex items-center gap-1 shrink-0 ml-auto">
                    <span className="text-ink-secondary uppercase tracking-wider text-[9px] mr-1 shrink-0">Coste:</span>
                    {['all', '0', '1', '2', '3', '4', '5', '6', '7'].map(cost => (
                      <button
                        key={cost}
                        type="button"
                        onClick={() => { setEditorCost(cost); setEditorVisibleCount(60); }}
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] transition-all border ${
                          editorCost === cost
                            ? 'bg-primary-600 border-primary-500 text-white font-black'
                            : 'bg-app text-ink-secondary border-line hover:text-white'
                        }`}
                      >
                        {cost === 'all' ? '∞' : cost === '7' ? '7+' : cost}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Counter status line */}
              <div className="flex items-center justify-between text-[10px] text-ink-secondary pt-0.5 px-0.5">
                <span>
                  Mostrando <strong className="text-ink-primary">{Math.min(editorVisibleCount, editorCatalogCards.length)}</strong> de <strong className="text-ink-primary">{editorCatalogCards.length}</strong> cartas
                </span>
                {(editorSearch || editorDomain !== 'all' || editorType !== 'all' || editorCost !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditorSearch('');
                      setEditorDomain('all');
                      setEditorType('all');
                      setEditorCost('all');
                    }}
                    className="text-primary-400 hover:text-primary-300 font-bold"
                  >
                    Restablecer filtros
                  </button>
                )}
              </div>
            </div>

            {/* Catalog Grid */}
            <div 
              className="flex-1 overflow-y-auto p-2.5 sm:p-4 custom-scrollbar touch-pan-y"
              onScroll={(e) => {
                const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
                if (scrollHeight - scrollTop - clientHeight < 500) {
                  if (editorCatalogCards.length > editorVisibleCount) {
                    setEditorVisibleCount(prev => prev + 50);
                  }
                }
              }}
            >
              {editorCatalogCards.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-center p-4">
                  <div className="w-14 h-14 rounded-2xl bg-surface border border-white/10 flex items-center justify-center text-ink-secondary mb-3">
                    <Search size={24} />
                  </div>
                  <p className="text-sm font-bold text-ink-primary">No se encontraron cartas</p>
                  <p className="text-xs text-ink-secondary mt-1 max-w-sm">
                    No hay cartas disponibles para la sección actual con los filtros seleccionados.
                  </p>
                  {filterByLegendDomains && legendDomains.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilterByLegendDomains(false)}
                      className="mt-4 px-3 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-bold transition-colors"
                    >
                      Mostrar cartas de todos los dominios
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))] gap-1.5 sm:gap-3.5 md:gap-4 pb-24 transition-all duration-300 select-none">
                  {editorCatalogCards.slice(0, editorVisibleCount).map(card => {
                    const activeSec = targetSection || 'main';
                    const inDeck = deckCards.filter(c => c.card.id === card.id).reduce((a, c) => a + c.quantity, 0);
                    
                    const isRune = card.card_type?.toLowerCase() === 'rune';
                    const isBattlefield = card.card_type?.toLowerCase() === 'battlefield';
                    const isLegend = card.card_type?.toLowerCase() === 'legend';
                    const isChamp = activeSec === 'champion';
                    
                    const maxAllowed = isRune ? 12 : (isBattlefield || isLegend || isChamp) ? 1 : 3;
                    const isMax = isChamp || isLegend ? inDeck >= 1 : isBattlefield ? inDeck >= 1 : inDeck >= maxAllowed;

                    return (
                      <div 
                        key={card.id}
                        className="relative group cursor-pointer"
                        onClick={() => addCardToDeck(card)}
                        onMouseEnter={(e) => showHoverCard(card, e)}
                        onMouseLeave={hideHoverCard}
                      >
                        <div className="pointer-events-none">
                          <Card card={card} collection={collection ? collection[card.id] : null} onUpdate={() => {}} imageOnly={true} />
                        </div>

                        {/* In-deck badge */}
                        {inDeck > 0 && (
                          <div className="absolute bottom-2 right-2 z-30">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border shadow-lg ${
                              isMax 
                                ? 'bg-amber-500 text-dark-950 border-amber-300 font-extrabold' 
                                : 'bg-primary-600 text-white border-primary-400'
                            }`}>
                              {isMax ? 'MAX' : `${inDeck} en mazo`}
                            </span>
                          </div>
                        )}

                        {/* Click overlay */}
                        <div className="absolute inset-0 bg-primary-500/0 hover:bg-primary-500/20 rounded-2xl transition-colors flex items-center justify-center opacity-0 hover:opacity-100 backdrop-blur-[1px]">
                          <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform">
                            <Plus size={24} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Floating Mobile Jump to Decklist Pill */}
            {mobileEditorTab === 'catalog' && (
              <button 
                type="button"
                onClick={() => setMobileEditorTab('deck')}
                className="lg:hidden fixed bottom-6 right-5 z-40 btn-primary py-2.5 px-4 rounded-full shadow-[0_8px_30px_rgba(0,0,0,0.8),0_0_20px_rgba(139,92,246,0.5)] text-xs font-bold flex items-center gap-2 animate-hud-bounce cursor-pointer"
              >
                <span>Ver Mazo ({totalDeckCards}/40)</span>
                <ChevronRight size={15} />
              </button>
            )}
          </div>

          {/* DECKLIST TRAY (Right on desktop, tab on mobile) */}
          <div className={`w-full lg:w-[24rem] xl:w-[26rem] flex flex-col bg-app border-t lg:border-t-0 lg:border-l border-line relative z-20 shadow-2xl h-full ${
            mobileEditorTab !== 'deck' ? 'hidden lg:flex' : 'flex'
          }`}>
            <div className="p-3 border-b border-line bg-surface flex items-center justify-between shrink-0">
              <span className="text-xs font-black text-ink-primary uppercase tracking-wider">
                Cartas en Mazo ({deckCards.reduce((a,c)=>a+c.quantity, 0)})
              </span>
              <div className="text-[11px] font-bold">
                {validation.errors.length === 0 ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 size={13} /> Legal
                  </span>
                ) : (
                  <span className="text-amber-400">
                    {validation.errors.length} pendiente(s)
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar pb-24">
              {['legend', 'champion', 'rune', 'battlefield', 'main', 'sideboard'].map(sec => {
                const secCards = deckCards.filter(c => c.section === sec);
                const secTotal = secCards.reduce((a, c) => a + c.quantity, 0);

                const renderDeckCardRow = (c) => {
                  const owned = (collection && collection[c.card.id]?.normal_count || 0) + (collection && collection[c.card.id]?.foil_count || 0);
                  const isRune = c.section === 'rune';
                  const missing = !isRune ? Math.max(0, c.quantity - owned) : 0;

                  return (
                    <div 
                      key={c.card.id + c.section}
                      className="flex items-center justify-between p-1.5 rounded-lg bg-app hover:bg-app border border-line text-xs transition-colors group"
                      onMouseEnter={(e) => showHoverCard(c.card, e)}
                      onMouseLeave={hideHoverCard}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {/* Card visual thumbnail */}
                        <div className="w-10 h-7 rounded-md overflow-hidden border border-white/10 shrink-0 bg-surface shadow-sm relative">
                          {c.card?.image_url ? (
                            <img src={c.card.image_url} alt={c.card.name} className="w-full h-full object-cover object-[center_20%]" />
                          ) : (
                            <div className="w-full h-full bg-subtle" />
                          )}
                        </div>

                        {c.card?.energy_cost !== undefined && c.card?.energy_cost !== null && c.section !== 'battlefield' && (
                          <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-surface border border-white/20 text-[9px] sm:text-[10px] font-black text-ink-primary flex items-center justify-center shrink-0">
                            {c.card.energy_cost}
                          </span>
                        )}
                        <span 
                          className="font-bold text-ink-primary truncate max-w-[120px] sm:max-w-[150px] cursor-pointer hover:text-primary-300 transition-colors"
                          title={c.card?.name}
                          onClick={() => onClickCard && onClickCard(c.card)}
                        >
                          {c.card?.name}
                        </span>
                        {missing > 0 && (
                          <span className="text-[9px] text-rose-400 font-bold bg-rose-950/80 px-1 rounded shrink-0">
                            -{missing}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => removeCardFromDeck(c.card.id, c.section)}
                          className="w-6 h-6 rounded bg-subtle text-ink-primary hover:text-rose-400 flex items-center justify-center active:scale-90 transition-transform"
                          title="Restar 1 copia"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-black text-ink-primary">{c.quantity}</span>
                        <button
                          type="button"
                          onClick={() => addCardToDeck(c.card, c.section)}
                          className="w-6 h-6 rounded bg-subtle text-ink-primary hover:text-primary-400 flex items-center justify-center active:scale-90 transition-transform"
                          title="Añadir 1 copia"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeckCards(prev => prev.filter(x => !(x.card.id === c.card.id && x.section === c.section)));
                          }}
                          className="w-6 h-6 rounded text-ink-secondary hover:text-rose-400 flex items-center justify-center ml-0.5 active:scale-90 transition-transform"
                          title="Eliminar del mazo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                };

                if (sec === 'main') {
                  const sortByCost = (a, b) => {
                    const costA = a.card.energy_cost ?? 99;
                    const costB = b.card.energy_cost ?? 99;
                    if (costA !== costB) return costA - costB;
                    return (a.card.name || '').localeCompare(b.card.name || '');
                  };

                  const units = secCards.filter(c => c.card.card_type?.toLowerCase() === 'unit').sort(sortByCost);
                  const spells = secCards.filter(c => c.card.card_type?.toLowerCase() === 'spell').sort(sortByCost);
                  const gears = secCards.filter(c => c.card.card_type?.toLowerCase() === 'gear').sort(sortByCost);
                  const others = secCards.filter(c => {
                    const t = c.card.card_type?.toLowerCase();
                    return t !== 'unit' && t !== 'spell' && t !== 'gear';
                  }).sort(sortByCost);

                  const mainCategories = [
                    { id: 'units', label: 'Unidades', items: units },
                    { id: 'spells', label: 'Hechizos', items: spells },
                    { id: 'gears', label: 'Equipos', items: gears },
                    { id: 'others', label: 'Otras', items: others },
                  ].filter(cat => cat.items.length > 0);

                  return (
                    <div key={sec} className="bg-surface p-2.5 rounded-xl border border-white/[0.05] space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-ink-secondary border-b border-line pb-1">
                        <span className="uppercase font-black text-ink-primary">Mazo Principal</span>
                        <span className="text-primary-400 font-black">{secTotal + (hasChampion ? 1 : 0)}/40</span>
                      </div>

                      {mainCategories.length === 0 ? (
                        <p className="text-[11px] text-ink-secondary italic py-1 text-center">No hay cartas en el mazo principal</p>
                      ) : (
                        mainCategories.map(cat => (
                          <div key={cat.id} className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-ink-secondary px-1 pt-0.5">
                              <span>{cat.label}</span>
                              <span className="text-primary-400 font-bold">{cat.items.reduce((a, c) => a + c.quantity, 0)}</span>
                            </div>
                            {cat.items.map(c => renderDeckCardRow(c))}
                          </div>
                        ))
                      )}
                    </div>
                  );
                }

                // Non-main sections
                const sortedNonMain = [...secCards].sort((a, b) => {
                  const costA = a.card.energy_cost ?? 99;
                  const costB = b.card.energy_cost ?? 99;
                  if (costA !== costB) return costA - costB;
                  return (a.card.name || '').localeCompare(b.card.name || '');
                });

                return (
                  <div key={sec} className="bg-surface p-2.5 rounded-xl border border-white/[0.05] space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-ink-secondary border-b border-line pb-1">
                      <span className="uppercase">
                        {sec === 'battlefield' ? 'Campos' : sec === 'rune' ? 'Runas' : sec === 'champion' ? 'Campeón' : sec === 'legend' ? 'Leyenda' : sec === 'sideboard' ? 'Banquillo' : sec}
                      </span>
                      <span className="text-primary-400 font-bold">{secTotal}</span>
                    </div>

                    {sortedNonMain.map(c => renderDeckCardRow(c))}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {sharedModals}
      </div>
    );
  }

  // --- VIEW: DECK LIST (`currentDeck === null && previewDeck === null`) ---
  
  return (
    <div className="flex-1 flex flex-col h-full bg-app overflow-y-auto custom-scrollbar touch-pan-y">
      
      {/* Deck Action Header Bar */}
      <header className="border-b border-line px-3 sm:px-6 py-3 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 sticky top-0 z-30 bg-surface/95 backdrop-blur-md min-w-0">
        
        {/* Left: Title & Quick Search */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="shrink-0">
            <h2 className="text-base sm:text-xl font-extrabold text-ink-primary font-display">Tus Mazos</h2>
            <p className="text-[11px] text-ink-secondary">{decks.length} mazos</p>
          </div>

          <div className="relative flex-1 min-w-0 max-w-xs ml-auto sm:ml-4">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
            <input 
              type="text"
              placeholder="Buscar mazo..."
              value={deckSearch || ''}
              onChange={(e) => setDeckSearch && setDeckSearch(e.target.value)}
              className="w-full min-h-[44px] bg-app border border-line rounded-[10px] pl-9 pr-8 py-2 text-base sm:text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-[#B45309]"
            />
            {deckSearch && (
              <button 
                type="button" 
                onClick={() => setDeckSearch && setDeckSearch('')} 
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-secondary hover:text-ink-primary"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Right: Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button 
            type="button"
            onClick={startNewDeck}
            className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-[10px] bg-[#B45309] hover:bg-[#92400E] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            title="Crear un nuevo mazo"
          >
            <Plus size={15} /> <span>Nuevo Mazo</span>
          </button>

          <button 
            type="button"
            onClick={() => { setImportExportInitialMode('import'); setShowImportExport(true); }}
            className="min-h-[44px] px-3.5 rounded-[10px] bg-app hover:bg-subtle text-ink-primary border border-line font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            title="Importar mazo desde código o texto"
          >
            <Upload size={14} /> <span>Importar</span>
          </button>

          <button 
            type="button"
            onClick={() => {
              setIsComparing(!isComparing);
              setDecksToCompare([]);
            }} 
            className={`min-h-[44px] px-3.5 rounded-[10px] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors border cursor-pointer ${
              isComparing 
                ? 'bg-[#B45309] border-[#B45309] text-white' 
                : 'bg-app text-ink-primary border-line hover:bg-subtle'
            }`}
          >
            <Layers size={14} /> <span>{isComparing ? 'Cancelar' : 'Comparar'}</span>
          </button>
        </div>

      </header>

      {/* Comparison Instruction Banner */}
      {isComparing && (
        <div className="mx-3 sm:mx-6 mt-3 p-3 bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 rounded-xl flex items-center justify-between text-xs font-semibold text-[#92400E] dark:text-amber-300">
          <span>Selecciona 2 mazos para compararlos ({decksToCompare.length}/2)</span>
          <button type="button" onClick={() => { setIsComparing(false); setDecksToCompare([]); }} className="min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-secondary hover:text-ink-primary">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Decks Grid — Structured Editorial Cards (Clean Art Strip + Solid Body) */}
      <div 
        className="p-2.5 sm:p-6 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 pb-24 select-none"
      >
        {loading ? (
          <div className="col-span-full flex justify-center py-20">
            <div className="w-10 h-10 rounded-full border-4 border-[#B45309]/20 border-t-[#B45309] animate-spin"></div>
          </div>
        ) : decks.filter(deck => {
            if (deckSearch && !deck.name?.toLowerCase().includes(deckSearch.toLowerCase())) return false;
            return true;
          }).length === 0 ? (
          <div className="col-span-full min-h-[50vh] flex flex-col items-center justify-center text-center p-6 sm:p-10 select-none">
            <div className="w-16 h-16 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 flex items-center justify-center mb-4">
              <BookOpen className="w-8 h-8 text-[#B45309] dark:text-amber-400" />
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#FFFBEB] dark:bg-amber-950/50 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-700/60 mb-2.5">
              {userRole === 'guest' ? 'Modo Invitado · Mazos de Sesión' : 'Gestor de Mazos'}
            </span>

            <h3 className="text-xl sm:text-2xl font-extrabold text-ink-primary font-display tracking-tight max-w-md">
              {userRole === 'guest' ? 'No tienes mazos en esta sesión' : 'Aún no has creado ningún mazo'}
            </h3>

            <p className="mt-2 text-xs sm:text-sm text-ink-secondary max-w-md leading-relaxed">
              {userRole === 'guest' 
                ? 'En modo invitado puedes crear o importar tus propios mazos para testearlos con el constructor y comparador.'
                : 'Crea tu primer mazo de Riftbound combinando Leyendas, Campeones, Runas y Campos de batalla, o importa un mazo.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startNewDeck}
                className="min-h-[44px] px-5 py-2.5 rounded-[10px] font-semibold text-xs sm:text-sm bg-[#B45309] hover:bg-[#92400E] text-white transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Plus size={16} />
                <span>Crear Nuevo Mazo</span>
              </button>

              <button
                type="button"
                onClick={() => { setImportExportInitialMode('import'); setShowImportExport(true); }}
                className="min-h-[44px] px-4 py-2.5 rounded-[10px] font-semibold text-xs sm:text-sm bg-surface hover:bg-subtle text-ink-primary border border-line transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Upload size={15} />
                <span>Importar Mazo</span>
              </button>

              <button
                type="button"
                onClick={handleImportSampleDecks}
                disabled={loadingSampleDecks}
                className="min-h-[44px] px-4 py-2.5 rounded-[10px] font-semibold text-xs sm:text-sm bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/50 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-700/60 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles size={15} className={loadingSampleDecks ? 'animate-spin' : ''} />
                <span>{loadingSampleDecks ? 'Importando Mazos...' : 'Importar Mazos de Prueba'}</span>
              </button>
            </div>
          </div>
        ) : (
          decks.filter(deck => {
            if (deckSearch && !deck.name?.toLowerCase().includes(deckSearch.toLowerCase())) return false;
            return true;
          }).map(deck => {
            const mainOwned = (deck.cards && collection)
              ? deck.cards
                  .filter(c => c.section === 'main' || c.section === 'champion')
                  .reduce((sum, c) => {
                    const id = c.card_id || c.card?.id || c.id;
                    const userHas = collection[id] ? (collection[id].normal_count || 0) + (collection[id].foil_count || 0) : 0;
                    return sum + Math.min(c.quantity || 1, userHas);
                  }, 0)
              : Number(deck.main_owned_cards ?? deck.owned_cards ?? 0);
            const mainTotal = Number(deck.main_total_cards || 40);
            const sbTotal = Number(deck.sideboard_total_cards || 0);
            const progressPct = Math.min(100, Math.round((mainOwned / Math.max(1, mainTotal)) * 100));

            return (
              <article
                key={deck.id}
                className={`group cursor-pointer rounded-xl overflow-hidden bg-surface border transition-colors flex flex-col select-none ${
                  decksToCompare.includes(deck.id)
                    ? 'border-[#B45309] ring-2 ring-[#B45309]/40'
                    : 'border-line hover:border-[#B45309]/60'
                }`}
                onTouchStart={(e) => {
                  const touch = e.touches[0];
                  touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
                  longPressFiredRef.current = false;
                  if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
                  touchTimerRef.current = setTimeout(() => {
                    longPressFiredRef.current = true;
                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                      try { navigator.vibrate(50); } catch (_) {}
                    }
                    setMobileQuickDeck(deck);
                  }, 450);
                }}
                onTouchMove={(e) => {
                  if (!touchTimerRef.current) return;
                  const touch = e.touches[0];
                  const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
                  const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
                  if (dx > 10 || dy > 10) {
                    clearTimeout(touchTimerRef.current);
                    touchTimerRef.current = null;
                  }
                }}
                onTouchEnd={() => {
                  if (touchTimerRef.current) {
                    clearTimeout(touchTimerRef.current);
                    touchTimerRef.current = null;
                  }
                }}
                onClick={(e) => {
                  if (longPressFiredRef.current) {
                    longPressFiredRef.current = false;
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                  if (isComparing) {
                    if (decksToCompare.includes(deck.id)) {
                      setDecksToCompare(decksToCompare.filter(d => d !== deck.id));
                    } else if (decksToCompare.length < 2) {
                      setDecksToCompare([...decksToCompare, deck.id]);
                    }
                  } else {
                    openPreview(deck.id);
                  }
                }}
                onMouseEnter={(e) => showHoverDeck(deck, e.currentTarget)}
                onMouseLeave={hideHoverDeck}
              >
                {/* Clean Artwork Strip — Zero text overlaid on image */}
                <div className="relative h-20 sm:h-32 w-full bg-subtle overflow-hidden shrink-0">
                  {deck.legend_image ? (
                    <img
                      src={deck.legend_image}
                      alt={deck.name}
                      className="w-full h-full object-cover object-[center_20%] group-hover:scale-[1.03] transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-ink-muted">
                      <BookOpen size={24} className="sm:w-7 sm:h-7" />
                    </div>
                  )}
                </div>

                {/* Solid Editorial Body */}
                <div className="p-2.5 sm:p-3.5 flex flex-col gap-2 sm:gap-3 flex-1 justify-between bg-surface border-t border-line">
                  <div className="space-y-1 sm:space-y-1.5">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-2">
                      <h3 className="text-xs sm:text-base font-bold text-ink-primary leading-snug line-clamp-1 group-hover:text-[#B45309] transition-colors">
                        {deck.name}
                      </h3>
                      <span className="text-[10px] sm:text-[11px] font-medium text-ink-muted shrink-0">
                        {new Date(deck.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Domains + Legality Badges */}
                    <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                      {(deck.rune_domains && deck.rune_domains.length > 0 ? deck.rune_domains : ['Neutral']).map((dom) => {
                        const dNorm = dom.charAt(0).toUpperCase() + dom.slice(1).toLowerCase();
                        return (
                          <span
                            key={dom}
                            className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-app border border-line text-[10px] sm:text-[11px] font-semibold text-ink-primary"
                          >
                            {dom !== 'Neutral' && (
                              <img
                                src={`https://cdn.piltoverarchive.com/colors/${dNorm}.webp`}
                                alt={dom}
                                className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain"
                                onError={(e) => { e.target.style.display = 'none'; }}
                              />
                            )}
                            <span>{dom}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Progress & Counts */}
                  <div className="space-y-1 sm:space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold">
                      <span className="text-ink-secondary tabular-nums">
                        MD <strong className="text-ink-primary">{mainOwned}/{mainTotal}</strong>
                      </span>
                      <span className="text-ink-secondary tabular-nums">
                        SB <strong className="text-ink-primary">{sbTotal}/10</strong>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          progressPct === 100 ? 'bg-[#15803D]' : 'bg-[#B45309]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Touch-friendly Actions Row */}
                  <div
                    className="flex items-center gap-1 sm:gap-1.5 pt-1.5 sm:pt-2 border-t border-line"
                    onTouchStart={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFavoriteDeck(deck.id, deck.favorite); }}
                      className={`min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                        deck.favorite
                          ? 'bg-red-50 dark:bg-red-950/50 text-[#B91C1C] dark:text-red-400 border-red-200 dark:border-red-800'
                          : 'bg-app text-ink-secondary hover:text-[#B91C1C] border-line'
                      }`}
                      title={deck.favorite ? 'Quitar de favoritos' : 'Favorito'}
                    >
                      <Heart size={14} className={deck.favorite ? 'fill-current' : ''} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleExportDeckFromList(deck); }}
                      disabled={exportingDeckId === deck.id}
                      className={`min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                        exportedDeckId === deck.id
                          ? 'bg-green-50 dark:bg-green-950/50 text-[#15803D] dark:text-green-400 border-green-200 dark:border-green-800'
                          : 'bg-app text-ink-secondary hover:text-ink-primary border-line'
                      }`}
                      title="Exportar mazo"
                    >
                      {exportedDeckId === deck.id ? <Check size={14} /> : <Download size={14} />}
                    </button>

                    <div className="flex-1" />

                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteDeck(deck.id); }}
                      className="min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg bg-app hover:bg-red-50 dark:hover:bg-red-950/50 text-ink-secondary hover:text-[#B91C1C] dark:hover:text-red-400 border border-line flex items-center justify-center transition-colors cursor-pointer"
                      title="Eliminar mazo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {sharedModals}

      <ImportExportModal 
        isOpen={showImportExport}
        onClose={() => setShowImportExport(false)}
        deckCards={deckCards}
        deckName={deckName}
        setDeckCards={setDeckCards}
        setDeckName={setDeckName}
        API_URL={API_URL}
        allCards={(allCards && allCards.length > 0) ? allCards : cards}
        initialMode={importExportInitialMode}
        onImportSuccess={() => setCurrentDeck('new')}
      />

      {sampleDecksToast && (
        <div className="fixed bottom-6 right-6 z-[120] bg-purple-950/95 border border-purple-500/50 text-purple-100 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs sm:text-sm font-bold backdrop-blur animate-fadeIn">
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          <span>¡6 mazos de prueba importados con éxito a tu sesión!</span>
        </div>
      )}
    </div>
  );
}
