import React, { useState, useEffect, useRef, useMemo, useCallback, useDeferredValue, lazy, Suspense } from 'react';
import Card, { isAlwaysFoil, isAutoSurplusRarity, isCommonRune, getPlaysetTarget, isPromoCard } from './components/Card';
import VaultLockScreen from './components/VaultLockScreen';
import AddCustomItemModal from './components/AddCustomItemModal';
import LoopingCarousel from './components/LoopingCarousel';
import TutorialModal, { TUTORIAL_STORAGE_KEY } from './components/TutorialModal';
import appLogo from './assets/logo.webp';

const DeckManager = lazy(() => import('./components/DeckManager'));
const CardDetailModal = lazy(() => import('./components/CardDetailModal'));
const PublicSaleView = lazy(() => import('./components/PublicSaleView'));
const CommunityMarketView = lazy(() => import('./components/CommunityMarketView'));
const CardmarketImportModal = lazy(() => import('./components/CardmarketImportModal'));
const ChangelogModal = lazy(() => import('./components/ChangelogModal'));
const SyncReviewModal = lazy(() => import('./components/SyncReviewModal'));

const LazyFallback = () => (
  <div className="flex flex-1 min-h-[240px] w-full items-center justify-center bg-app">
    <div className="w-8 h-8 rounded-full border-4 border-[#B45309]/20 border-t-[#B45309] animate-spin" />
  </div>
);
import {
  Search, Filter, Layers, Database, X, Plus,
  ChevronDown, RotateCcw, Check, ArrowUpDown, Flame, BookOpen,
  Lock, Compass, Sparkles, Tag, ShoppingBag,
  Share2, ExternalLink, Bookmark, BookmarkCheck, Shield, Menu, Sun, Moon,
  Star, Eye, Users, HelpCircle, FileSpreadsheet, LogOut, History
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || (
  typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.startsWith('192.168.') ||
    window.location.hostname.startsWith('172.') ||
    window.location.hostname.startsWith('10.')
  )
    ? `${window.location.protocol}//${window.location.hostname}:3001/api`
    : '/api'
);

const DOMAIN_STYLES = {
  Mind: {
    border: 'hover:border-blue-400',
    activeBg: 'bg-[#1D4ED8] border-[#1D4ED8] text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-blue-50 hover:text-[#1D4ED8]',
    dot: 'bg-blue-500'
  },
  Order: {
    border: 'hover:border-amber-400',
    activeBg: 'bg-[#B45309] border-[#B45309] text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-amber-50 hover:text-[#B45309]',
    dot: 'bg-amber-500'
  },
  Body: {
    border: 'hover:border-orange-400',
    activeBg: 'bg-orange-600 border-orange-600 text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-orange-50 hover:text-orange-700',
    dot: 'bg-orange-500'
  },
  Chaos: {
    border: 'hover:border-purple-400',
    activeBg: 'bg-purple-700 border-purple-700 text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-purple-50 hover:text-purple-700',
    dot: 'bg-purple-500'
  },
  Fury: {
    border: 'hover:border-red-400',
    activeBg: 'bg-[#B91C1C] border-[#B91C1C] text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-red-50 hover:text-[#B91C1C]',
    dot: 'bg-red-500'
  },
  Calm: {
    border: 'hover:border-green-400',
    activeBg: 'bg-[#15803D] border-[#15803D] text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-green-50 hover:text-[#15803D]',
    dot: 'bg-green-500'
  },
  Colorless: {
    border: 'hover:border-slate-400',
    activeBg: 'bg-slate-600 border-slate-600 text-white',
    inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-slate-100 hover:text-slate-700',
    dot: 'bg-slate-400'
  }
};

const DEFAULT_DOMAIN_STYLE = {
  border: 'hover:border-slate-400',
  activeBg: 'bg-slate-700 border-slate-700 text-white',
  inactiveBg: 'bg-surface text-ink-primary border-line hover:bg-slate-100 hover:text-slate-700',
  dot: 'bg-slate-400'
};

const RARITY_COLOR_MAP = {
  Common: 'bg-slate-400',
  Uncommon: 'bg-emerald-500',
  Rare: 'bg-blue-500',
  Epic: 'bg-purple-500',
  Promo: 'bg-rose-500',
  Showcase: 'bg-amber-500'
};
const RARITY_ORDER = ['Common', 'Uncommon', 'Rare', 'Epic', 'Promo', 'Showcase'];
const TYPE_ORDER = ['Unit', 'Spell', 'Battlefield', 'Gear', 'Legend', 'Rune', 'Token', 'Producto'];
const DOMAIN_ORDER = ['Mind', 'Order', 'Body', 'Chaos', 'Fury', 'Calm', 'Colorless'];

const MultiSelectDropdown = ({ title, options, selected, onChange, defaultText = "Any" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleOption = (opt) => {
    if (selected.includes(opt)) onChange(selected.filter(o => o !== opt));
    else onChange([...selected, opt]);
  };

  const hasSelection = selected.length > 0;

  return (
    <div className="space-y-1.5 relative" ref={dropdownRef}>
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider">{title}</label>
        {hasSelection && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-[#B45309] hover:text-[#92400E] dark:text-amber-300 font-semibold transition-colors"
          >
            Limpiar ({selected.length})
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full min-h-[44px] flex items-center justify-between bg-surface border ${hasSelection
          ? 'border-[#B45309] text-ink-primary'
          : isOpen
            ? 'border-[#B45309] text-ink-primary'
            : 'border-line text-ink-primary hover:border-line-strong'
          } rounded-[10px] px-3.5 py-2 text-xs font-medium focus:outline-none transition-colors`}
      >
        <span className="truncate pr-2">
          {hasSelection ? `${selected.length} seleccionado${selected.length > 1 ? 's' : ''}` : defaultText}
        </span>
        <ChevronDown size={14} className={`transform transition-transform duration-200 text-ink-secondary ${isOpen ? 'rotate-180 text-[#B45309]' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1.5 bg-surface border border-line rounded-xl shadow-lg overflow-hidden flex flex-col max-h-64">
          <div className="p-2 border-b border-line bg-app">
            <button
              type="button"
              onClick={() => { onChange([]); setIsOpen(false); }}
              className="text-xs font-semibold text-ink-secondary hover:text-ink-primary w-full text-left px-2 py-1.5 rounded-lg hover:bg-subtle transition-colors"
            >
              Cualquiera (Limpiar)
            </button>
          </div>
          <div className="overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
            {options.map(([optName, count]) => (
              <label
                key={optName}
                className="flex items-center justify-between px-2.5 py-2 hover:bg-app rounded-lg cursor-pointer transition-colors"
              >
                <span className="text-xs text-ink-primary truncate pr-2">{optName}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {count !== '' && (
                    <span className="text-[10px] font-bold text-ink-secondary bg-subtle px-2 py-0.5 rounded-full">
                      {count}
                    </span>
                  )}
                  <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${selected.includes(optName)
                    ? 'bg-[#B45309] border-[#B45309] text-white'
                    : 'border-line-strong bg-surface'
                    }`}>
                    {selected.includes(optName) && <Check size={12} strokeWidth={3} />}
                  </div>
                </div>
                <input type="checkbox" className="hidden" checked={selected.includes(optName)} onChange={() => toggleOption(optName)} />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

function App() {
  const [allCards, setAllCards] = useState([]);
  const [collection, setCollection] = useState({});
  const [loading, setLoading] = useState(true);

  // Card Filters
  const [search, setSearch] = useState('');
  const [rarity, setRarity] = useState('');
  const [cost, setCost] = useState('');
  const [type, setType] = useState([]);
  const [domain, setDomain] = useState([]);
  const [superTypes, setSuperTypes] = useState([]);
  const [expansions, setExpansions] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [sortBy, setSortBy] = useState('Name');
  const [groupBy, setGroupBy] = useState('None');

  // Deck Filters
  const [deckSearch, setDeckSearch] = useState('');
  const [deckDomain, setDeckDomain] = useState([]);
  const [deckLegend, setDeckLegend] = useState('');

  const [visibleCount, setVisibleCount] = useState(50);
  const [domainMatchMode, setDomainMatchMode] = useState('OR');

  const [viewMode, setViewMode] = useState('all'); // 'all', 'collection', 'sale', 'wishlist'
  const [wishlist, setWishlist] = useState(() => {
    try {
      const role = localStorage.getItem('riftbard_user_role') || sessionStorage.getItem('riftbard_user_role');
      if (role === 'guest') {
        const stored = sessionStorage.getItem('riftbard_guest_wishlist');
        return stored ? JSON.parse(stored) : {};
      }
      return {};
    } catch {
      return {};
    }
  });
  const [saleSubFilter, setSaleSubFilter] = useState('all'); // 'all', 'activeOnly', 'autoOnly', 'specialOnly'
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [showCardmarketImportModal, setShowCardmarketImportModal] = useState(false);
  const [importFeedback, setImportFeedback] = useState(null);
  const [isPublicSaleMode, setIsPublicSaleMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    return path.startsWith('/venta') || path.startsWith('/u/') || search.includes('view=venta') || search.includes('share=venta') || hash.includes('venta');
  });
  const [publicSaleUsername, setPublicSaleUsername] = useState(() => {
    if (typeof window === 'undefined') return null;
    const match = window.location.pathname.match(/^\/u\/([^/]+)/i);
    return match ? decodeURIComponent(match[1]) : null;
  });

  useEffect(() => {
    const handleUrlChange = () => {
      const path = window.location.pathname;
      const lower = path.toLowerCase();
      const search = window.location.search.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const userMatch = path.match(/^\/u\/([^/]+)/i);
      if (userMatch) {
        setPublicSaleUsername(decodeURIComponent(userMatch[1]));
        setIsPublicSaleMode(true);
      } else if (lower.startsWith('/venta') || search.includes('view=venta') || search.includes('share=venta') || hash.includes('venta')) {
        setPublicSaleUsername(null);
        setIsPublicSaleMode(true);
      } else {
        setIsPublicSaleMode(false);
        setPublicSaleUsername(null);
      }
    };
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  const openPublicSale = useCallback((targetUsername) => {
    const nextPath = targetUsername ? `/u/${encodeURIComponent(targetUsername)}` : '/venta';
    if (window.history.pushState) {
      window.history.pushState({}, '', nextPath);
    }
    setPublicSaleUsername(targetUsername || null);
    setIsPublicSaleMode(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  const [manualSales, setManualSales] = useState(() => {
    try {
      const role = localStorage.getItem('riftbard_user_role') || sessionStorage.getItem('riftbard_user_role');
      if (role === 'guest') {
        const stored = sessionStorage.getItem('riftbard_guest_manual_sales');
        return stored ? JSON.parse(stored) : {};
      }
      const saved = localStorage.getItem('riftbard_manual_sales');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [saleSettings, setSaleSettings] = useState(() => {
    try {
      const role = localStorage.getItem('riftbard_user_role') || sessionStorage.getItem('riftbard_user_role');
      const key = role === 'guest' ? 'riftbard_guest_sale_settings' : 'riftbard_sale_settings';
      const storage = role === 'guest' ? sessionStorage : localStorage;
      const saved = storage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          autoSellSurplus: Boolean(parsed.autoSellSurplus),
          keepFoilPriority: parsed.keepFoilPriority !== false
        };
      }
    } catch {
      // ignore storage errors
    }
    return { autoSellSurplus: false, keepFoilPriority: true };
  });
  const autoSellSurplus = saleSettings.autoSellSurplus;
  const keepFoilPriority = saleSettings.keepFoilPriority;

  const collectionRef = useRef(collection);
  collectionRef.current = collection;
  const allCardsRef = useRef(allCards);
  allCardsRef.current = allCards;
  const wishlistRef = useRef(wishlist);
  wishlistRef.current = wishlist;
  const collectionDebounceTimers = useRef({});
  const wishlistDebounceTimers = useRef({});
  const manualSaleDebounceTimers = useRef({});

  useEffect(() => {
    return () => {
      Object.values(collectionDebounceTimers.current).forEach(t => clearTimeout(t));
      Object.values(wishlistDebounceTimers.current).forEach(t => clearTimeout(t));
      Object.values(manualSaleDebounceTimers.current).forEach(t => clearTimeout(t));
    };
  }, []);
  const [mainTab, setMainTab] = useState('cards'); // 'cards' | 'decks' | 'community'
  const [visitedTabs, setVisitedTabs] = useState({ cards: true, decks: false, community: false });
  useEffect(() => {
    setVisitedTabs(prev => (prev[mainTab] ? prev : { ...prev, [mainTab]: true }));
  }, [mainTab]);
  const [isEditingDeck, setIsEditingDeck] = useState(false);
  const [isPreviewingDeck, setIsPreviewingDeck] = useState(false);

  // Top expandable filter tray (Card filters accordion in header)
  const [showCardFilters, setShowCardFilters] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [menuDragY, setMenuDragY] = useState(0);
  const [isDraggingMenu, setIsDraggingMenu] = useState(false);
  const menuDragRef = useRef({ active: false, startY: 0, moved: false, suppressClick: false });

  const closeMobileMenu = () => {
    setShowMobileMenu(false);
    setMenuDragY(0);
    setIsDraggingMenu(false);
    menuDragRef.current = { active: false, startY: 0, moved: false, suppressClick: false };
  };
  const [showAddCustomModal, setShowAddCustomModal] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const currentVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'v3.1.0';
  const [hasUnseenChangelog, setHasUnseenChangelog] = useState(() => {
    try {
      return localStorage.getItem('riftbard_last_seen_version') !== currentVersion;
    } catch {
      return false;
    }
  });

  const openChangelog = useCallback(() => {
    setShowChangelog(true);
    setHasUnseenChangelog(false);
    try {
      localStorage.setItem('riftbard_last_seen_version', currentVersion);
    } catch {
      // ignore storage errors
    }
  }, [currentVersion]);

  const renderVersionButton = () => (
    <button
      type="button"
      onClick={openChangelog}
      title={hasUnseenChangelog ? '¡Nuevas novedades disponibles! Pulsa para verlas' : 'Ver novedades de la versión'}
      aria-label="Ver novedades de la versión"
      className={`relative inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFFBEB] dark:bg-amber-950/50 hover:bg-[#FEF3C7] dark:hover:bg-amber-900/60 text-[#92400E] dark:text-amber-300 border shrink-0 cursor-pointer transition-all ${hasUnseenChangelog
        ? 'border-[#B45309] dark:border-amber-400 ring-2 ring-[#B45309]/40 dark:ring-amber-400/35 shadow-[0_0_10px_rgba(180,83,9,0.35)] animate-pulse'
        : 'border-[#FDE68A] dark:border-amber-700/60'
        }`}
    >
      {hasUnseenChangelog && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B45309] dark:bg-amber-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#B45309] dark:bg-amber-400" />
        </span>
      )}
      <span>{currentVersion}</span>
    </button>
  );

  const handleTutorialNavigate = useCallback(({ mainTab: nextTab, viewMode: nextView }) => {
    setShowCardFilters(false);
    setShowMobileMenu(false);
    if (nextTab) setMainTab(nextTab);
    if (nextView) setViewMode(nextView);
  }, []);
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('riftbard_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#191B20' : '#FFFFFF');
    try {
      localStorage.setItem('riftbard_theme', theme);
    } catch { }
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  const [selectedCardForModal, setSelectedCardForModal] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncPreviewData, setSyncPreviewData] = useState(null);
  const [applyingSync, setApplyingSync] = useState(false);

  // Filter options extraction
  const filterOptions = useMemo(() => {
    const expansionCounts = {};
    const keywordCounts = {};
    const raritySet = new Set();
    const typeSet = new Set();
    const domainSet = new Set();
    let maxEnergyCost = 7;
    const superTypeCounts = {
      'Signature': 0,
      'Basic': 0,
      'Token': 0,
      'Champion': 0
    };
    const legendPrefixes = new Set();

    const excludedKeywords = [
      'ENERGY', 'POWER', 'HEALTH', 'MIGHT', 'PAY', 'DRAW', 'DISCARD', 'HEAL', 'DAMAGE',
      'KILL', 'SPEND', 'COST', 'TARGET', 'CHOOSE', 'ALLY', 'ALLIES', 'ENEMY', 'ENEMIES', 'OPPONENT',
      'BOARD', 'DECK', 'HAND', 'GRAVEYARD', 'DISCARD PILE', 'RUNE POOL',
      'BATTLEFIELD', 'ZONE', 'START', 'END', 'TURN', 'ROUND', 'PHASE',
      'ENTER', 'LEAVE', 'PLAY', 'CAST', 'RESOLVE', 'TRIGGER', 'ATTACK', 'DEFEND',
      'STRIKE', 'BLOCK', 'COMBAT', 'TRANSFORM', 'CREATE', 'SUMMON',
      'ATTACH', 'COPY', 'REVEAL', 'SEARCH', 'SHUFFLE', 'GAIN', 'DRAIN', 'ADD'
    ];

    allCards.forEach(c => {
      if (c.card_type === 'Legend' && c.name) {
        legendPrefixes.add(c.name.split(/[-–,]/)[0].trim());
      }

      if (c.set_name) {
        const exp = c.set_name.trim();
        if (exp) {
          expansionCounts[exp] = (expansionCounts[exp] || 0) + 1;
        }
      }

      if (c.rarity) {
        const r = c.rarity.trim();
        if (r) raritySet.add(r);
      }

      if (c.card_type) {
        const t = c.card_type.trim();
        if (t) typeSet.add(t);
      }

      if (c.element) {
        c.element.split(',').forEach(part => {
          const d = part.trim();
          if (d && d !== 'Neutral') domainSet.add(d);
        });
      }

      if (c.energy_cost !== null && c.energy_cost !== undefined && !Number.isNaN(Number(c.energy_cost))) {
        const numCost = Number(c.energy_cost);
        if (numCost > maxEnergyCost) maxEnergyCost = numCost;
      }

      const textToScan = c.ability_text || c.effect;
      if (textToScan) {
        const kwMatches = textToScan.match(/\[(.*?)\]/g) || [];
        kwMatches.forEach(kwMatch => {
          let kw = kwMatch.replace(/\[|\]/g, '').trim();
          kw = kw.replace(/ \d+$/, '');
          if (
            kw &&
            kw.length > 1 &&
            !kw.includes('&') &&
            !kw.includes('<') &&
            !kw.includes('>') &&
            kw !== 'NO TEXT' &&
            !excludedKeywords.includes(kw.toUpperCase())
          ) {
            kw = kw.charAt(0).toUpperCase() + kw.slice(1);
            keywordCounts[kw] = (keywordCounts[kw] || 0) + 1;
          }
        });
      }

      if (c.name.includes('(Signature)')) superTypeCounts['Signature'] = (superTypeCounts['Signature'] || 0) + 1;
      if (c.name.includes('Basic') || c.rarity === 'Basic') superTypeCounts['Basic'] = (superTypeCounts['Basic'] || 0) + 1;
      if (c.card_type === 'Token' || c.rarity === 'Token') superTypeCounts['Token'] = (superTypeCounts['Token'] || 0) + 1;
      if (c.card_type === 'Unit' && legendPrefixes.has(c.name.split(/[-–,]/)[0].trim())) superTypeCounts['Champion'] = (superTypeCounts['Champion'] || 0) + 1;
    });

    const sortByOrder = (items, orderList) =>
      Array.from(items).sort((a, b) => {
        const ia = orderList.indexOf(a);
        const ib = orderList.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b);
      });

    return {
      expansions: Object.entries(expansionCounts).sort((a, b) => b[1] - a[1]),
      keywords: Object.entries(keywordCounts).sort((a, b) => b[1] - a[1]),
      superTypes: Object.entries(superTypeCounts).sort((a, b) => b[1] - a[1]),
      legends: Array.from(legendPrefixes).sort(),
      rarities: sortByOrder(raritySet, RARITY_ORDER),
      cardTypes: sortByOrder(typeSet, TYPE_ORDER),
      domains: sortByOrder(domainSet, DOMAIN_ORDER),
      maxEnergyCost
    };
  }, [allCards]);

  const deferredSearch = useDeferredValue(search);

  const cards = useMemo(() => {
    const legendPrefixes = new Set(allCards.filter(c => c.card_type === 'Legend').map(c => c.name.split(/[-–,]/)[0].trim()));
    const searchLower = deferredSearch.toLowerCase();

    return allCards.filter(c => {
      if (searchLower && !c.name.toLowerCase().includes(searchLower)) return false;
      if (rarity && c.rarity?.toLowerCase() !== rarity.toLowerCase()) return false;
      if (cost && c.energy_cost !== parseInt(cost)) return false;
      if (type.length > 0 && !type.some(t => c.card_type?.includes(t))) return false;
      if (domain.length > 0) {
        if (domainMatchMode === 'AND') {
          if (!domain.every(d => c.element?.includes(d))) return false;
        } else {
          if (!domain.some(d => c.element?.includes(d))) return false;
        }
      }

      if (superTypes.length > 0) {
        let isMatch = false;
        if (superTypes.includes('Signature') && c.name.includes('(Signature)')) isMatch = true;
        if (superTypes.includes('Basic') && (c.name.includes('Basic') || c.rarity === 'Basic')) isMatch = true;
        if (superTypes.includes('Token') && (c.card_type === 'Token' || c.rarity === 'Token')) isMatch = true;
        if (superTypes.includes('Champion') && c.card_type === 'Unit' && legendPrefixes.has(c.name.split(/[-–,]/)[0].trim())) isMatch = true;
        if (!isMatch) return false;
      }

      if (expansions.length > 0 && !expansions.includes(c.set_name)) return false;

      if (keywords.length > 0) {
        const textToScan = c.ability_text || c.effect || '';
        const cardKws = (textToScan.match(/\[(.*?)\]/g) || []).map(k => k.replace(/\[|\]/g, '').replace(/ \d+$/, '').trim().toLowerCase());
        if (!keywords.some(k => cardKws.includes(k.toLowerCase()))) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'Name') return a.name.localeCompare(b.name);
      if (sortBy === 'Cost') {
        const costA = a.energy_cost !== null && a.energy_cost !== undefined ? a.energy_cost : 999;
        const costB = b.energy_cost !== null && b.energy_cost !== undefined ? b.energy_cost : 999;
        return costA - costB;
      }
      return 0;
    });
  }, [allCards, deferredSearch, rarity, cost, type, domain, domainMatchMode, superTypes, expansions, keywords, sortBy]);

  const getCardSaleData = (card, userCard) => {
    if (!card || !userCard) return null;

    // Common runes are strictly excluded from sale as players need many copies
    if (isCommonRune(card)) return null;

    const isAlwaysFoilCard = isAlwaysFoil(card);
    const normalCount = isAlwaysFoilCard ? 0 : (userCard.normal_count || 0);
    const foilCount = isAlwaysFoilCard
      ? ((userCard.foil_count || 0) + (userCard.normal_count || 0))
      : (userCard.foil_count || 0);
    const totalOwned = normalCount + foilCount;
    if (totalOwned === 0) return null;

    const isAuto = autoSellSurplus && isAutoSurplusRarity(card);
    const targetKeep = getPlaysetTarget(card); // 1 for Battlefields, 3 for other cards
    const splitSaleCopies = (qty) => {
      if (keepFoilPriority) {
        const saleNormal = Math.min(normalCount, qty);
        return { saleNormal, saleFoil: qty - saleNormal };
      }
      const saleFoil = Math.min(foilCount, qty);
      return { saleNormal: qty - saleFoil, saleFoil };
    };

    if (isAuto) {
      if (totalOwned <= targetKeep) {
        return {
          isAuto: true,
          hasSurplus: false,
          onSale: false,
          featured: Boolean(manualSales[card.id]?.featured),
          totalOwned,
          normalCount,
          foilCount,
          saleTotal: 0,
          saleNormal: 0,
          saleFoil: 0,
          keepNormal: normalCount,
          keepFoil: foilCount,
          playsetKept: totalOwned,
          targetKeep
        };
      }

      const surplus = totalOwned - targetKeep;
      const { saleNormal, saleFoil } = splitSaleCopies(surplus);
      const keepNormal = normalCount - saleNormal;
      const keepFoil = foilCount - saleFoil;

      return {
        isAuto: true,
        hasSurplus: true,
        onSale: true,
        featured: Boolean(manualSales[card.id]?.featured),
        totalOwned,
        normalCount,
        foilCount,
        saleTotal: surplus,
        saleNormal,
        saleFoil,
        keepNormal,
        keepFoil,
        playsetKept: targetKeep,
        targetKeep
      };
    } else {
      const saved = manualSales[card.id];
      const onSale = saved?.onSale === true;
      const featured = Boolean(saved?.featured);
      const defaultQty = totalOwned > targetKeep ? (totalOwned - targetKeep) : 1;
      let configuredSaleTotal = saved?.saleTotal !== undefined ? saved.saleTotal : defaultQty;
      configuredSaleTotal = Math.max(1, Math.min(totalOwned, configuredSaleTotal));

      const effectiveSaleQty = onSale ? configuredSaleTotal : 0;
      const { saleNormal, saleFoil } = splitSaleCopies(effectiveSaleQty);
      const keepNormal = normalCount - saleNormal;
      const keepFoil = foilCount - saleFoil;

      return {
        isAuto: false,
        hasSurplus: totalOwned > targetKeep,
        onSale,
        featured: onSale ? featured : false,
        totalOwned,
        normalCount,
        foilCount,
        saleTotal: effectiveSaleQty,
        configuredSaleTotal,
        saleNormal,
        saleFoil,
        keepNormal,
        keepFoil,
        playsetKept: totalOwned - effectiveSaleQty,
        targetKeep
      };
    }
  };

  const saleStats = useMemo(() => {
    let totalCopiesOnSale = 0;
    let normalCopiesOnSale = 0;
    let foilCopiesOnSale = 0;
    let uniqueCardsOnSale = 0;
    let autoCardsCount = 0;
    let specialCardsOnSaleCount = 0;
    let totalSpecialCardsOwned = 0;
    let totalEligibleCount = 0;
    let featuredCardsCount = 0;

    allCards.forEach(card => {
      const userCard = collection[card.id];
      if (!userCard) return;
      const saleData = getCardSaleData(card, userCard);
      if (!saleData) return;

      if (saleData.onSale && saleData.featured) {
        featuredCardsCount += 1;
      }

      if (saleData.isAuto) {
        if (saleData.hasSurplus) {
          totalCopiesOnSale += saleData.saleTotal;
          normalCopiesOnSale += saleData.saleNormal;
          foilCopiesOnSale += saleData.saleFoil;
          uniqueCardsOnSale += 1;
          autoCardsCount += 1;
          totalEligibleCount += 1;
        }
      } else {
        totalSpecialCardsOwned += 1;
        totalEligibleCount += 1;
        if (saleData.onSale && saleData.saleTotal > 0) {
          totalCopiesOnSale += saleData.saleTotal;
          normalCopiesOnSale += saleData.saleNormal;
          foilCopiesOnSale += saleData.saleFoil;
          uniqueCardsOnSale += 1;
          specialCardsOnSaleCount += 1;
        }
      }
    });

    return {
      totalCopiesOnSale,
      normalCopiesOnSale,
      foilCopiesOnSale,
      uniqueCardsOnSale,
      autoCardsCount,
      specialCardsOnSaleCount,
      totalSpecialCardsOwned,
      totalEligibleCount,
      featuredCardsCount
    };
  }, [allCards, collection, manualSales, autoSellSurplus, keepFoilPriority]);

  const displayedCards = useMemo(() => {
    if (viewMode === 'collection') {
      return cards.filter(card => {
        const userCard = collection[card.id];
        return userCard && (userCard.normal_count > 0 || userCard.foil_count > 0);
      });
    }
    if (viewMode === 'wishlist') {
      return cards.filter(card => {
        const val = wishlist[card.id];
        return typeof val === 'number' ? val > 0 : Boolean(val);
      });
    }
    if (viewMode === 'sale') {
      return cards.filter(card => {
        const userCard = collection[card.id];
        if (!userCard) return false;
        const saleData = getCardSaleData(card, userCard);
        if (!saleData) return false;

        if (saleSubFilter === 'activeOnly') {
          return saleData.onSale && saleData.saleTotal > 0;
        }
        if (saleSubFilter === 'featuredOnly') {
          return saleData.onSale && saleData.featured;
        }
        if (saleSubFilter === 'autoOnly') {
          return saleData.isAuto && saleData.hasSurplus;
        }
        if (saleSubFilter === 'specialOnly') {
          return !saleData.isAuto;
        }
        return (saleData.isAuto && saleData.hasSurplus) || !saleData.isAuto;
      });
    }
    return cards;
  }, [cards, viewMode, collection, manualSales, saleSubFilter, wishlist, autoSellSurplus, keepFoilPriority]);

  const wishlistCount = useMemo(() => {
    return Object.keys(wishlist).filter(id => {
      const val = wishlist[id];
      return typeof val === 'number' ? val > 0 : Boolean(val);
    }).length;
  }, [wishlist]);

  const wishlistTotalCopies = useMemo(() => {
    return Object.values(wishlist).reduce((acc, val) => {
      if (typeof val === 'number') return acc + val;
      return acc + (val ? 1 : 0);
    }, 0);
  }, [wishlist]);

  const [featuredCarouselOrder, setFeaturedCarouselOrder] = useState(() => {
    try {
      const saved = localStorage.getItem('riftbard_featured_carousel_order');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlistCarouselOrder, setWishlistCarouselOrder] = useState(() => {
    try {
      const saved = localStorage.getItem('riftbard_wishlist_carousel_order');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const featuredSaleCards = useMemo(() => {
    const list = cards.filter(card => {
      const userCard = collection[card.id];
      if (!userCard) return false;
      const saleData = getCardSaleData(card, userCard);
      return saleData && saleData.onSale && saleData.featured;
    }).map(card => {
      const userCard = collection[card.id];
      const saleData = getCardSaleData(card, userCard);
      return {
        ...card,
        saleTotal: saleData?.saleTotal || 1,
        saleNormal: saleData?.saleNormal || 0,
        saleFoil: saleData?.saleFoil || 0
      };
    });

    if (featuredCarouselOrder.length > 0) {
      const orderMap = new Map(featuredCarouselOrder.map((id, index) => [id, index]));
      return list.slice().sort((a, b) => {
        const idxA = orderMap.has(a.id) ? orderMap.get(a.id) : 9999;
        const idxB = orderMap.has(b.id) ? orderMap.get(b.id) : 9999;
        if (idxA !== idxB) return idxA - idxB;
        return (a.name || '').localeCompare(b.name || '');
      });
    }
    return list;
  }, [cards, collection, manualSales, featuredCarouselOrder]);

  const orderedWishlistCards = useMemo(() => {
    const list = cards.filter(card => {
      const val = wishlist[card.id];
      return typeof val === 'number' ? val > 0 : Boolean(val);
    }).map(card => {
      const val = wishlist[card.id];
      const qty = typeof val === 'number' ? val : 1;
      return {
        ...card,
        quantity: qty
      };
    });

    if (wishlistCarouselOrder.length > 0) {
      const orderMap = new Map(wishlistCarouselOrder.map((id, index) => [id, index]));
      return list.slice().sort((a, b) => {
        const idxA = orderMap.has(a.id) ? orderMap.get(a.id) : 9999;
        const idxB = orderMap.has(b.id) ? orderMap.get(b.id) : 9999;
        if (idxA !== idxB) return idxA - idxB;
        return (a.name || '').localeCompare(b.name || '');
      });
    }
    return list;
  }, [cards, wishlist, wishlistCarouselOrder]);

  const handleReorderFeatured = (newItems) => {
    const ids = newItems.map(c => c.id);
    setFeaturedCarouselOrder(ids);
    try {
      localStorage.setItem('riftbard_featured_carousel_order', JSON.stringify(ids));
    } catch (e) {
      console.warn('Could not save featured carousel order', e);
    }
  };

  const handleReorderWishlist = (newItems) => {
    const ids = newItems.map(c => c.id);
    setWishlistCarouselOrder(ids);
    try {
      localStorage.setItem('riftbard_wishlist_carousel_order', JSON.stringify(ids));
    } catch (e) {
      console.warn('Could not save wishlist carousel order', e);
    }
  };

  const renderCarouselCard = (card, mode = 'sale') => {
    const isBattlefield = card.card_type?.toLowerCase() === 'battlefield';
    const countBadge = mode === 'sale'
      ? `${card.saleTotal || 1}x`
      : `${card.quantity || (typeof wishlist[card.id] === 'number' ? wishlist[card.id] : 1)}x`;
    const isPromo = isPromoCard(card);

    return (
      <article
        onClick={() => setSelectedCardForModal(card)}
        className={`relative group rounded-xl overflow-hidden bg-subtle border border-line hover:border-[#B45309] cursor-pointer select-none transition-all duration-200 active:scale-[0.98] ${isBattlefield ? 'aspect-[88/63]' : 'aspect-[2.5/3.5]'
          }`}
        title="Toca para ver detalles o arrastra para reordenar"
      >
        {/* Top-Right Badges: PROMO Stamp & Count Badge */}
        <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
          {isPromo && (
            <span
              className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-600 text-white border border-rose-300/50 shadow-sm leading-none flex items-center justify-center select-none"
              title="Carta Promocional"
            >
              PROMO
            </span>
          )}
          <div className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold border shadow-sm tabular-nums text-white ${mode === 'sale' ? 'bg-black/75 border-white/20' : 'bg-[#1D4ED8] border-blue-300/40'
            }`}>
            {countBadge}
          </div>
        </div>

        {/* Quick Eye View Button */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedCardForModal(card);
          }}
          className="absolute top-1.5 left-1.5 z-30 min-w-[28px] min-h-[28px] rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer shadow"
          title="Ver carta en 3D"
        >
          <Eye size={13} />
        </button>

        {card.image_url ? (
          <img src={card.image_url} alt={card.name} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-ink-muted">Sin Imagen</div>
        )}

        {/* Bottom Title Gradient Overlay */}
        <div className="absolute inset-x-0 bottom-0 px-2 pb-1.5 pt-6 bg-gradient-to-t from-black/85 via-black/45 to-transparent pointer-events-none">
          <p className="text-[11px] font-semibold text-white truncate drop-shadow-sm">{card.name}</p>
        </div>
      </article>
    );
  };

  const groupedCards = useMemo(() => {
    if (groupBy === 'None') return { 'All Cards': displayedCards.slice(0, visibleCount) };

    const groups = {};
    displayedCards.slice(0, visibleCount).forEach(c => {
      let key = 'Other';
      if (groupBy === 'Type') key = c.card_type || 'Unknown';
      else if (groupBy === 'Domain') key = c.element || 'Neutral';
      else if (groupBy === 'Cost') key = c.energy_cost !== null && c.energy_cost !== undefined ? `Cost ${c.energy_cost}` : 'No Cost';

      if (!groups[key]) groups[key] = [];
      groups[key].push(c);
    });
    return groups;
  }, [displayedCards, groupBy, visibleCount]);

  const fetchCards = async () => {
    try {
      const res = await fetch(`${API_URL}/cards`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      setAllCards(data);
      try {
        localStorage.removeItem('riftbard_cards_cache');
      } catch {
        // ignore
      }
    } catch (error) {
      console.error("Error fetching cards:", error);
    } finally {
      setLoading(false);
    }
  };

  const [userRole, setUserRole] = useState(() => {
    return localStorage.getItem('riftbard_user_role') || sessionStorage.getItem('riftbard_user_role') || 'user';
  });
  const [currentUsername, setCurrentUsername] = useState(() => {
    return localStorage.getItem('riftbard_username') || sessionStorage.getItem('riftbard_username') || '';
  });
  const isAdmin = userRole === 'admin' || userRole === 'owner';

  const fetchCollection = async () => {
    if (userRole === 'guest') {
      try {
        const stored = sessionStorage.getItem('riftbard_guest_collection');
        setCollection(stored ? JSON.parse(stored) : {});
      } catch {
        setCollection({});
      }
      return;
    }

    try {
      const res = await fetch(`${API_URL}/collection`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();

      const colMap = {};
      data.forEach(item => {
        colMap[item.id] = { normal_count: item.normal_count, foil_count: item.foil_count };
      });
      setCollection(colMap);
    } catch (error) {
      console.error("Error fetching collection:", error);
    }
  };

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!(localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token'));
  });
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    if (isPublicSaleMode) {
      setCheckingAuth(false);
      return;
    }

    const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
    if (!token) {
      setIsAuthenticated(false);
    } else {
      // Token validity & user role/username are verified by /api/bootstrap (and 401 interceptor)
      setIsAuthenticated(true);
    }
    setCheckingAuth(false);

    const handleVaultLockedEvent = () => handleLockVault();
    window.addEventListener('vault_locked', handleVaultLockedEvent);
    return () => window.removeEventListener('vault_locked', handleVaultLockedEvent);
  }, [isPublicSaleMode]);

  const applyManualSalesPayload = (serverMap, cardsList) => {
    if (userRole === 'guest') {
      try {
        const stored = sessionStorage.getItem('riftbard_guest_manual_sales');
        setManualSales(stored ? JSON.parse(stored) : {});
      } catch {
        setManualSales({});
      }
      return;
    }

    // Server is the single source of truth for authenticated accounts;
    // never merge/re-upload localStorage from a potentially different user.
    const validCardIdSet = new Set((cardsList || []).map(c => c.id));
    const sanitizedServer = {};
    Object.entries(serverMap || {}).forEach(([id, data]) => {
      if (validCardIdSet.size === 0 || validCardIdSet.has(id)) {
        sanitizedServer[id] = data;
      }
    });

    setManualSales(sanitizedServer);
    try {
      localStorage.setItem('riftbard_manual_sales', JSON.stringify(sanitizedServer));
    } catch { }
  };

  const fetchBootstrap = async () => {
    try {
      let cachedCardsPayload = null;
      try {
        const raw = localStorage.getItem('riftbard_cards_cache');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.version && Array.isArray(parsed.cards) && parsed.cards.length > 0) {
            cachedCardsPayload = parsed;
          }
        }
      } catch {
        // ignore corrupted cache
      }

      const qs = cachedCardsPayload ? `?cardsVersion=${encodeURIComponent(cachedCardsPayload.version)}` : '';
      const res = await fetch(`${API_URL}/bootstrap${qs}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();

      if (data.user) {
        const currentRole = data.user.role || 'user';
        setUserRole(currentRole);
        if (data.user.username) {
          setCurrentUsername(data.user.username);
        }
        if (currentRole === 'guest') {
          sessionStorage.setItem('riftbard_user_role', 'guest');
        }
      }

      const cardsList = (data.cardsCached && cachedCardsPayload)
        ? cachedCardsPayload.cards
        : (Array.isArray(data.cards) ? data.cards : []);
      setAllCards(cardsList);

      if (!data.cardsCached && data.cardsVersion && cardsList.length > 0) {
        try {
          localStorage.setItem('riftbard_cards_cache', JSON.stringify({
            version: data.cardsVersion,
            cards: cardsList
          }));
        } catch {
          // ignore storage quota errors
        }
      }

      if ((data.user?.role || userRole) === 'guest') {
        try {
          const storedCol = sessionStorage.getItem('riftbard_guest_collection');
          setCollection(storedCol ? JSON.parse(storedCol) : {});
          const storedSales = sessionStorage.getItem('riftbard_guest_manual_sales');
          setManualSales(storedSales ? JSON.parse(storedSales) : {});
          const storedWish = sessionStorage.getItem('riftbard_guest_wishlist');
          setWishlist(storedWish ? JSON.parse(storedWish) : {});
        } catch {
          setCollection({});
          setManualSales({});
          setWishlist({});
        }
        return;
      }

      const colMap = {};
      (data.collection || []).forEach(item => {
        colMap[item.id] = { normal_count: item.normal_count, foil_count: item.foil_count };
      });
      setCollection(colMap);

      applyManualSalesPayload(data.manualSales || {}, cardsList);

      const wishMap = {};
      (data.wishlist || []).forEach(item => {
        wishMap[item.id] = parseInt(item.quantity, 10) || 1;
      });
      setWishlist(wishMap);

      if (data.saleSettings) {
        const nextSettings = {
          autoSellSurplus: Boolean(data.saleSettings.autoSellSurplus),
          keepFoilPriority: data.saleSettings.keepFoilPriority !== false
        };
        setSaleSettings(nextSettings);
        try {
          localStorage.setItem('riftbard_sale_settings', JSON.stringify(nextSettings));
        } catch {
          // ignore storage errors
        }
      }
    } catch (err) {
      console.error('Error fetching bootstrap data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSetWishlistCount = useCallback((cardId, newCount) => {
    const qty = Math.max(0, parseInt(newCount, 10) || 0);
    const updated = { ...wishlistRef.current };
    if (qty === 0) {
      delete updated[cardId];
    } else {
      updated[cardId] = qty;
    }
    wishlistRef.current = updated;
    setWishlist(updated);

    if (userRole === 'guest') {
      try {
        sessionStorage.setItem('riftbard_guest_wishlist', JSON.stringify(updated));
      } catch (err) {
        console.warn("Failed to save guest wishlist:", err);
      }
      return;
    }

    if (wishlistDebounceTimers.current[cardId]) {
      clearTimeout(wishlistDebounceTimers.current[cardId]);
    }
    wishlistDebounceTimers.current[cardId] = setTimeout(async () => {
      try {
        const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        await fetch(`${API_URL}/wishlist`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ card_id: cardId, desired: qty > 0, quantity: qty })
        });
      } catch (err) {
        console.warn("Failed to sync wishlist to backend:", err);
      } finally {
        delete wishlistDebounceTimers.current[cardId];
      }
    }, 350);
  }, [userRole]);

  const handleToggleSaleSetting = async (settingKey) => {
    const nextSettings = {
      ...saleSettings,
      [settingKey]: !saleSettings[settingKey]
    };
    setSaleSettings(nextSettings);

    if (userRole === 'guest') {
      try {
        sessionStorage.setItem('riftbard_guest_sale_settings', JSON.stringify(nextSettings));
      } catch {
        // ignore storage errors
      }
      return;
    }

    try {
      localStorage.setItem('riftbard_sale_settings', JSON.stringify(nextSettings));
    } catch {
      // ignore storage errors
    }

    try {
      const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`${API_URL}/me`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          auto_sell_surplus: nextSettings.autoSellSurplus,
          keep_foil_priority: nextSettings.keepFoilPriority
        })
      });
    } catch (err) {
      console.warn('Failed to sync sale settings to backend:', err);
    }
  };

  const handleCardmarketImportSuccess = (data) => {
    if (!data) return;

    setCollection(prev => {
      const next = { ...prev };
      if (Array.isArray(data.removedCardIds)) {
        for (const id of data.removedCardIds) {
          delete next[id];
        }
      }
      if (Array.isArray(data.updatedCollection)) {
        for (const row of data.updatedCollection) {
          next[row.card_id] = {
            normal_count: row.normal_count || 0,
            foil_count: row.foil_count || 0
          };
        }
      }
      return next;
    });

    setManualSales(prev => {
      const next = { ...prev };
      if (Array.isArray(data.removedCardIds)) {
        for (const id of data.removedCardIds) {
          delete next[id];
        }
      }
      if (Array.isArray(data.updatedSales)) {
        for (const row of data.updatedSales) {
          next[row.card_id] = {
            onSale: Boolean(row.on_sale),
            saleTotal: row.sale_total || 1,
            featured: Boolean(row.featured)
          };
        }
      }
      return next;
    });

    if (data.autoSellSurplus === false) {
      setSaleSettings(prev => {
        const nextSettings = { ...prev, autoSellSurplus: false };
        try {
          localStorage.setItem('riftbard_sale_settings', JSON.stringify(nextSettings));
        } catch {
          // ignore storage errors
        }
        return nextSettings;
      });
    }

    const msg = data.mode === 'sync'
      ? `Sincronizado: ${data.importedCount || 0} modelos en stock${data.deletedCount ? ` · ${data.deletedCount} eliminados` : ''}.`
      : `Importadas ${data.importedCount || 0} cartas a tu colección y puestas a la venta.`;
    setImportFeedback(msg);
    setTimeout(() => setImportFeedback(null), 4500);
  };

  const handleToggleWishlist = useCallback((cardId) => {
    const curVal = wishlistRef.current[cardId];
    const cur = typeof curVal === 'number' ? curVal : (curVal ? 1 : 0);
    if (cur > 0) {
      handleSetWishlistCount(cardId, 0);
    } else {
      handleSetWishlistCount(cardId, 1);
    }
  }, [handleSetWishlistCount]);

  const handleUnlockSuccess = (token, role = 'user', username = '') => {
    setIsAuthenticated(true);
    setUserRole(role);
    setCurrentUsername(username || '');
    if (role === 'guest') {
      sessionStorage.setItem('riftbard_user_role', 'guest');
      sessionStorage.removeItem('riftbard_guest_collection');
      sessionStorage.removeItem('riftbard_guest_decks');
      sessionStorage.removeItem('riftbard_guest_manual_sales');
      sessionStorage.removeItem('riftbard_guest_wishlist');
      setCollection({});
      setManualSales({});
      setWishlist({});
    }
  };

  const handleLockVault = () => {
    localStorage.removeItem('riftbard_vault_token');
    localStorage.removeItem('riftbard_user_role');
    localStorage.removeItem('riftbard_username');
    localStorage.removeItem('riftbard_manual_sales');
    localStorage.removeItem('riftbard_sale_settings');
    sessionStorage.removeItem('riftbard_vault_token');
    sessionStorage.removeItem('riftbard_user_role');
    sessionStorage.removeItem('riftbard_username');
    sessionStorage.removeItem('riftbard_guest_collection');
    sessionStorage.removeItem('riftbard_guest_decks');
    sessionStorage.removeItem('riftbard_guest_manual_sales');
    sessionStorage.removeItem('riftbard_guest_wishlist');
    sessionStorage.removeItem('riftbard_guest_sale_settings');
    setIsAuthenticated(false);
    setUserRole('user');
    setCurrentUsername('');
    setCollection({});
    setManualSales({});
    setWishlist({});
    setSaleSettings({ autoSellSurplus: false, keepFoilPriority: true });
    setMainTab('cards');
    setVisitedTabs({ cards: true, decks: false, community: false });
  };

  useEffect(() => {
    if (isAuthenticated && !isPublicSaleMode) {
      fetchBootstrap();
    }
  }, [isAuthenticated, isPublicSaleMode]);

  // Auto-open interactive tutorial for first-time users
  useEffect(() => {
    if (!isAuthenticated || isPublicSaleMode) return;
    try {
      const completed = localStorage.getItem(TUTORIAL_STORAGE_KEY);
      if (!completed) {
        const timer = setTimeout(() => setShowTutorial(true), 350);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, [isAuthenticated, isPublicSaleMode]);

  const handleUpdateCollection = useCallback((cardId, normalCount, foilCount) => {
    const updated = {
      ...collectionRef.current,
      [cardId]: { normal_count: normalCount, foil_count: foilCount }
    };
    collectionRef.current = updated;
    setCollection(updated);

    if (userRole === 'guest') {
      try {
        sessionStorage.setItem('riftbard_guest_collection', JSON.stringify(updated));
      } catch (err) {
        console.error("Error saving guest collection:", err);
      }
      return;
    }

    // Debounced backend sync: 350ms per cardId to allow lightning-fast repeated clicks
    if (collectionDebounceTimers.current[cardId]) {
      clearTimeout(collectionDebounceTimers.current[cardId]);
    }
    collectionDebounceTimers.current[cardId] = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/collection/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ card_id: cardId, normal_count: normalCount, foil_count: foilCount })
        });
        if (!res.ok) throw new Error('Update failed');
      } catch (error) {
        console.error("Error updating collection:", error);
        fetchCollection();
      } finally {
        delete collectionDebounceTimers.current[cardId];
      }
    }, 350);
  }, [userRole]);

  const handleToggleManualSale = useCallback((cardId, onSale) => {
    setManualSales(prev => {
      const userCard = collectionRef.current[cardId] || { normal_count: 0, foil_count: 0 };
      const card = allCardsRef.current.find(c => c.id === cardId);
      const targetKeep = getPlaysetTarget(card);
      const total = (userCard.normal_count || 0) + (userCard.foil_count || 0);
      const defaultQty = total > targetKeep ? (total - targetKeep) : 1;
      const current = prev[cardId] || {};
      const nextSaleTotal = current.saleTotal !== undefined ? current.saleTotal : defaultQty;
      const nextFeatured = onSale ? (current.featured || false) : false;
      const updated = {
        ...prev,
        [cardId]: {
          ...current,
          onSale: Boolean(onSale),
          saleTotal: nextSaleTotal,
          featured: nextFeatured
        }
      };
      if (userRole === 'guest') {
        try {
          sessionStorage.setItem('riftbard_guest_manual_sales', JSON.stringify(updated));
        } catch (err) {
          console.error("Error saving guest manual sales:", err);
        }
      } else {
        try {
          localStorage.setItem('riftbard_manual_sales', JSON.stringify(updated));
        } catch (err) {
          console.error("Error saving manual sales:", err);
        }

        const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        fetch(`${API_URL}/sales/manual`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            card_id: cardId,
            on_sale: Boolean(onSale),
            sale_total: nextSaleTotal,
            featured: nextFeatured
          })
        }).catch(err => console.warn("Failed to sync manual sale to backend:", err));
      }

      return updated;
    });
  }, [userRole]);

  const handleToggleFeaturedSale = useCallback((cardId, featured) => {
    setManualSales(prev => {
      const userCard = collectionRef.current[cardId] || { normal_count: 0, foil_count: 0 };
      const card = allCardsRef.current.find(c => c.id === cardId);
      const targetKeep = getPlaysetTarget(card);
      const isAuto = isAutoSurplusRarity(card);
      const total = (userCard.normal_count || 0) + (userCard.foil_count || 0);
      const defaultQty = total > targetKeep ? (total - targetKeep) : 1;
      const current = prev[cardId] || {};
      const nextSaleTotal = current.saleTotal !== undefined ? current.saleTotal : defaultQty;
      const nextOnSale = isAuto ? true : (featured ? true : (current.onSale ?? false));

      const updated = {
        ...prev,
        [cardId]: {
          ...current,
          onSale: nextOnSale,
          saleTotal: nextSaleTotal,
          featured: Boolean(featured)
        }
      };

      if (userRole === 'guest') {
        try {
          sessionStorage.setItem('riftbard_guest_manual_sales', JSON.stringify(updated));
        } catch (err) {
          console.error("Error saving guest manual sales:", err);
        }
      } else {
        try {
          localStorage.setItem('riftbard_manual_sales', JSON.stringify(updated));
        } catch (err) {
          console.error("Error saving manual sales:", err);
        }

        const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        fetch(`${API_URL}/sales/manual`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            card_id: cardId,
            on_sale: nextOnSale,
            sale_total: nextSaleTotal,
            featured: Boolean(featured)
          })
        }).catch(err => console.warn("Failed to sync featured sale to backend:", err));
      }

      return updated;
    });
  }, [userRole]);

  const handleAdjustManualSale = useCallback((cardId, delta) => {
    setManualSales(prev => {
      const userCard = collectionRef.current[cardId] || { normal_count: 0, foil_count: 0 };
      const card = allCardsRef.current.find(c => c.id === cardId);
      const targetKeep = getPlaysetTarget(card);
      const total = (userCard.normal_count || 0) + (userCard.foil_count || 0);
      const current = prev[cardId] || { onSale: true, saleTotal: 1 };
      const curQty = current.saleTotal !== undefined ? current.saleTotal : (total > targetKeep ? total - targetKeep : 1);
      const nextQty = Math.max(1, Math.min(total, curQty + delta));
      const nextFeatured = current.featured || false;
      const updated = {
        ...prev,
        [cardId]: {
          ...current,
          onSale: true,
          saleTotal: nextQty,
          featured: nextFeatured
        }
      };
      if (userRole === 'guest') {
        try {
          sessionStorage.setItem('riftbard_guest_manual_sales', JSON.stringify(updated));
        } catch (err) {
          console.error("Error saving guest manual sales:", err);
        }
      } else {
        try {
          localStorage.setItem('riftbard_manual_sales', JSON.stringify(updated));
        } catch (err) {
          console.error("Error saving manual sales:", err);
        }

        if (manualSaleDebounceTimers.current[cardId]) {
          clearTimeout(manualSaleDebounceTimers.current[cardId]);
        }
        manualSaleDebounceTimers.current[cardId] = setTimeout(() => {
          const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
          const headers = { 'Content-Type': 'application/json' };
          if (token) headers['Authorization'] = `Bearer ${token}`;

          fetch(`${API_URL}/sales/manual`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              card_id: cardId,
              on_sale: true,
              sale_total: nextQty,
              featured: nextFeatured
            })
          }).catch(err => console.warn("Failed to sync manual sale to backend:", err))
            .finally(() => {
              delete manualSaleDebounceTimers.current[cardId];
            });
        }, 350);
      }

      return updated;
    });
  }, [userRole]);

  const handleShareSaleLink = () => {
    const sharePath = currentUsername ? `/u/${encodeURIComponent(currentUsername)}` : '/venta';
    const shareUrl = `${window.location.origin}${sharePath}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2500);
  };

  const syncDatabase = async () => {
    setSyncing(true);
    try {
      const res = await fetch(`${API_URL}/sync/preview`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        const totalChanges = (data.newCards?.length || 0) + (data.updatedCards?.length || 0) + (data.obsoleteCards?.length || 0);
        if (totalChanges === 0) {
          alert(`¡El catálogo ya está al día! (${data.totalRemote} cartas comprobadas, sin cambios)`);
        } else {
          setSyncPreviewData(data);
        }
      } else {
        alert("Error al comprobar cambios: " + (data.error || "Desconocido"));
      }
    } catch (err) {
      alert("Error conectando al servidor para sincronizar.");
      console.error(err);
    } finally {
      setSyncing(false);
    }
  };

  const handleApplySyncChanges = async (upsertIds, deleteIds) => {
    setApplyingSync(true);
    try {
      const res = await fetch(`${API_URL}/sync/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upsertIds, deleteIds })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSyncPreviewData(null);
        await fetchCards();
        alert(data.message || "¡Cambios aplicados con éxito!");
      } else {
        alert("Error al aplicar cambios: " + (data.error || "Desconocido"));
      }
    } catch (err) {
      alert("Error conectando al servidor para aplicar los cambios.");
      console.error(err);
    } finally {
      setApplyingSync(false);
    }
  };

  const clearAllFilters = () => {
    setSearch('');
    setRarity('');
    setCost('');
    setType([]);
    setDomain([]);
    setSuperTypes([]);
    setExpansions([]);
    setKeywords([]);
    setSortBy('Name');
    setGroupBy('None');
  };

  const uniqueCardsOwned = Object.keys(collection).filter(id => {
    const item = collection[id];
    return item && (item.normal_count > 0 || item.foil_count > 0);
  }).length;

  const completionPercentage = allCards.length > 0 ? ((uniqueCardsOwned / allCards.length) * 100).toFixed(1) : 0;

  const advancedFiltersCount = (rarity ? 1 : 0) + (cost ? 1 : 0) + type.length + domain.length + superTypes.length + expansions.length + keywords.length + (sortBy !== 'Name' ? 1 : 0) + (groupBy !== 'None' ? 1 : 0);

  if (isPublicSaleMode) {
    return (
      <Suspense fallback={<LazyFallback />}>
        <PublicSaleView
          username={publicSaleUsername}
          onExitPublicMode={() => {
            setIsPublicSaleMode(false);
            setPublicSaleUsername(null);
            if (window.history.pushState) {
              window.history.pushState({}, '', '/');
            }
          }}
        />
      </Suspense>
    );
  }

  if (checkingAuth) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-app">
        <div className="w-10 h-10 rounded-full border-4 border-[#B45309]/20 border-t-[#B45309] animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <VaultLockScreen API_URL={API_URL} onUnlockSuccess={handleUnlockSuccess} />;
  }

  return (
    <div className="flex h-screen w-full max-w-full overflow-hidden bg-app font-sans text-ink-primary select-none">



      {/* Main Content Area (keep visited tabs mounted so switching never refetches) */}
      <main className={`w-full min-w-0 flex-1 flex-col h-screen overflow-hidden relative pb-16 md:pb-0 ${mainTab === 'cards' ? 'flex' : 'hidden'}`}>

          {/* Topbar Header */}
          <header className="border-b border-line px-3 sm:px-6 py-2.5 sm:py-3 sticky top-0 z-30 flex flex-col gap-2.5 bg-surface/95 backdrop-blur-md">

            {/* Top Row: Brand & Main Navigation (Cards vs Decks) & Stats & Lock */}
            <div className="flex items-center justify-between gap-2 sm:gap-4">

              {/* Brand & Main Tab Switcher */}
              <div className="flex items-center gap-2 sm:gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[10px] bg-subtle border border-line flex items-center justify-center overflow-hidden p-0.5 shrink-0">
                    <img src={appLogo} alt="RiftBard Logo" className="w-full h-full object-contain rounded-lg" />
                  </div>
                  <span className="text-base sm:text-xl font-display font-extrabold text-ink-primary tracking-tight">
                    RiftBard
                  </span>
                  {renderVersionButton()}
                </div>

                {/* Desktop Tab Switcher: Cards vs Decks vs Community */}
                <div className="hidden md:flex items-center gap-1 bg-subtle border border-line p-1 rounded-[10px]">
                  <button
                    type="button"
                    onClick={() => setMainTab('cards')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${mainTab === 'cards'
                      ? 'bg-[#B45309] text-white'
                      : 'text-ink-secondary hover:text-ink-primary hover:bg-surface/60'
                      }`}
                  >
                    <Layers size={14} /> <span>Cartas</span>
                  </button>
                  <button
                    type="button"
                    data-tutorial="tab-decks"
                    onClick={() => { setMainTab('decks'); setShowCardFilters(false); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${mainTab === 'decks'
                      ? 'bg-[#B45309] text-white'
                      : 'text-ink-secondary hover:text-ink-primary hover:bg-surface/60'
                      }`}
                  >
                    <BookOpen size={14} /> <span>Mazos</span>
                  </button>
                  <button
                    type="button"
                    data-tutorial="tab-community"
                    onClick={() => { setMainTab('community'); setShowCardFilters(false); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${mainTab === 'community'
                      ? 'bg-[#B45309] text-white'
                      : 'text-ink-secondary hover:text-ink-primary hover:bg-surface/60'
                      }`}
                  >
                    <Users size={14} /> <span>Comunidad</span>
                  </button>
                </div>
              </div>

              {/* Topbar Right Stats & Actions */}
              <div className="flex items-center gap-2">
                {userRole === 'guest' && (
                  <div
                    title="Modo Invitado: Colección de prueba independiente"
                    className="h-8 sm:h-9 bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 text-[#92400E] dark:text-amber-300 rounded-lg px-2.5 flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <Compass size={13} className="text-[#B45309]" />
                    <span className="hidden sm:inline">Invitado</span>
                  </div>
                )}

                {/* Stats Pill */}
                <div
                  className="h-8 sm:h-9 bg-subtle border border-line rounded-lg px-2.5 flex items-center gap-1.5 text-xs"
                  title={`Colección: ${uniqueCardsOwned} / ${allCards.length} (${completionPercentage}%)`}
                >
                  <span className="text-[#B45309] font-bold tabular-nums">{completionPercentage}%</span>
                  <span className="hidden sm:inline text-ink-secondary font-medium">
                    ({uniqueCardsOwned}/{allCards.length})
                  </span>
                </div>

                {/* Tutorial Button */}
                <button
                  type="button"
                  onClick={() => setShowTutorial(true)}
                  className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-subtle text-ink-secondary hover:text-[#B45309] transition-colors cursor-pointer shrink-0"
                  title="Ver guía / tutorial de RiftBard"
                  aria-label="Abrir tutorial"
                >
                  <HelpCircle size={15} />
                </button>

                {/* Theme Toggle Button */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-subtle text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer shrink-0"
                  title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                  aria-label="Cambiar tema"
                >
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>

                {/* Desktop-only quick actions (in mobile they live in the Menú Action Sheet) */}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowAddCustomModal(true)}
                      title="Añadir carta o producto manual"
                      aria-label="Añadir carta o producto manual"
                      className="hidden md:flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white transition-colors cursor-pointer shrink-0"
                    >
                      <Plus size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={syncDatabase}
                      disabled={syncing}
                      title={syncing ? 'Sincronizando catálogo...' : 'Sincronizar cartas con RiftHunt API'}
                      aria-label="Sincronizar cartas con RiftHunt API"
                      className="hidden md:flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-line bg-surface hover:bg-subtle text-ink-primary transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <Database size={15} className={syncing ? 'animate-spin text-[#B45309]' : 'text-ink-secondary'} />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleLockVault}
                  className="hidden md:flex h-8 sm:h-9 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border border-line bg-surface hover:bg-red-50 dark:hover:bg-red-950/40 text-ink-secondary hover:text-[#B91C1C] dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800 transition-colors cursor-pointer"
                  title={userRole === 'guest' ? 'Salir de Modo Invitado' : 'Cerrar sesión'}
                >
                  <LogOut size={13} />
                  <span>{userRole === 'guest' ? 'Salir' : 'Cerrar sesión'}</span>
                </button>
              </div>
            </div>

            {/* Bottom Row: Direct Search Bar, Filters Accordion Toggle, and View Mode */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 min-w-0 w-full">

              {/* Search input (Always visible outside the panel!) */}
              <div data-tutorial="search-filters" className="flex items-center gap-2 flex-1 min-w-0">
                <div className="relative flex-1 max-w-full sm:max-w-md">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Buscar cartas por nombre, tipo..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full min-h-[44px] bg-surface border border-line text-ink-primary rounded-[10px] pl-10 pr-10 py-2 text-base sm:text-sm font-medium placeholder:text-ink-muted focus:outline-none focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/15 transition-all"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-ink-secondary hover:text-ink-primary rounded-lg transition-colors"
                      title="Limpiar búsqueda"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {/* Open Filters Button (with active filter count badge and chevron) */}
                <button
                  type="button"
                  onClick={() => setShowCardFilters(prev => !prev)}
                  className={`px-3 py-2 min-h-[44px] rounded-[10px] text-xs font-semibold transition-colors flex items-center gap-1.5 border shrink-0 ${advancedFiltersCount > 0
                    ? 'bg-[#B45309] border-[#B45309] text-white'
                    : showCardFilters
                      ? 'bg-subtle border-[#B45309]/50 text-ink-primary'
                      : 'bg-surface border-line text-ink-primary hover:bg-subtle'
                    }`}
                  title="Filtros avanzados de cartas"
                >
                  <Filter size={14} className={advancedFiltersCount > 0 ? 'text-white' : 'text-[#B45309]'} />
                  <span>Filtros</span>
                  {advancedFiltersCount > 0 && (
                    <span className="w-4 h-4 rounded-full bg-surface text-[#B45309] text-[10px] font-bold flex items-center justify-center">
                      {advancedFiltersCount}
                    </span>
                  )}
                  <ChevronDown size={13} className={`transition-transform duration-200 ${showCardFilters ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* View Mode Switcher: Todas vs En Posesión vs Venta vs Deseadas */}
              <div className="flex items-center gap-1 bg-subtle border border-line p-1 rounded-[10px] w-full sm:w-auto overflow-x-auto no-scrollbar max-w-full">
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer shrink-0 ${viewMode === 'all'
                    ? 'bg-[#B45309] text-white'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-surface/60'
                    }`}
                >
                  Todas ({allCards.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('collection')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer shrink-0 ${viewMode === 'collection'
                    ? 'bg-[#B45309] text-white'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-surface/60'
                    }`}
                >
                  <span className="sm:hidden">Posesión ({uniqueCardsOwned})</span>
                  <span className="hidden sm:inline">En Posesión ({uniqueCardsOwned})</span>
                </button>
                <button
                  type="button"
                  data-tutorial="view-sale"
                  onClick={() => setViewMode('sale')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap text-center flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${viewMode === 'sale'
                    ? 'bg-[#15803D] text-white'
                    : 'text-ink-secondary hover:text-[#15803D] hover:bg-surface/60'
                    }`}
                >
                  <Tag size={12} className={viewMode === 'sale' ? 'text-white' : 'text-[#15803D]'} />
                  <span>Venta ({saleStats.uniqueCardsOnSale})</span>
                </button>
                <button
                  type="button"
                  data-tutorial="view-wishlist"
                  onClick={() => setViewMode('wishlist')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap text-center flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${viewMode === 'wishlist'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-ink-secondary hover:text-[#1D4ED8] hover:bg-surface/60'
                    }`}
                >
                  <BookmarkCheck size={12} className={viewMode === 'wishlist' ? 'text-white' : 'text-[#1D4ED8]'} />
                  <span>WishList ({wishlistCount})</span>
                </button>
              </div>
            </div>

          </header>

          {/* Filters Bottom-Sheet (Mobile) / Right Drawer (Desktop) */}
          {showCardFilters && (
            <div
              className="fixed inset-0 z-[60] flex items-end sm:items-stretch sm:justify-end bg-black/40 backdrop-blur-sm"
              onClick={() => setShowCardFilters(false)}
            >
              <div
                className="w-full sm:max-w-md bg-surface border-t sm:border-t-0 sm:border-l border-line rounded-t-2xl sm:rounded-none flex flex-col max-h-[88vh] sm:max-h-full sm:h-full overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sm:hidden flex justify-center pt-2.5 pb-1">
                  <div className="w-10 h-1 rounded-full bg-[#D0CEC6]" />
                </div>

                <div className="px-4 py-3 border-b border-line bg-app flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                    <Filter size={15} className="text-[#B45309]" />
                    <span>{advancedFiltersCount > 0 ? `Filtros (${advancedFiltersCount} activos)` : 'Filtros de Colección'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {advancedFiltersCount > 0 && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="text-xs font-semibold text-[#B45309] hover:text-[#92400E] dark:text-amber-300 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60"
                      >
                        <RotateCcw size={12} /> Limpiar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCardFilters(false)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-subtle"
                      aria-label="Cerrar filtros"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
                  {/* Rareza */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider">Rareza</label>
                      {rarity && (
                        <button type="button" onClick={() => setRarity('')} className="text-[11px] text-[#B45309] font-semibold">Limpiar</button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { label: 'Todas', value: '' },
                        ...filterOptions.rarities.map(r => ({
                          label: r,
                          value: r,
                          color: RARITY_COLOR_MAP[r] || 'bg-slate-500'
                        }))
                      ].map(r => (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => setRarity(r.value)}
                          className={`min-h-[40px] flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors border ${rarity === r.value
                            ? 'bg-[#B45309] border-[#B45309] text-white'
                            : 'bg-surface text-ink-primary border-line hover:bg-app'
                            }`}
                        >
                          {r.color && <span className={`w-2 h-2 rounded-full ${r.color}`} />}
                          <span className="truncate">{r.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Coste de Energía */}
                  <div className="space-y-2.5 pt-3 border-t border-line">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider flex items-center gap-1.5">
                        <Flame size={12} className="text-[#B45309]" /> Coste de Energía
                      </label>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-bold border ${cost !== ''
                          ? 'bg-[#B45309] border-[#B45309] text-white'
                          : 'bg-subtle border-line text-ink-secondary'
                          }`}>
                          {cost === '' ? 'All' : cost}
                        </span>
                        {cost !== '' && (
                          <button type="button" onClick={() => setCost('')} className="text-[11px] text-[#B45309] font-semibold">Limpiar</button>
                        )}
                      </div>
                    </div>
                    <div className="px-1 pt-1">
                      <input
                        type="range"
                        min={-1}
                        max={filterOptions.maxEnergyCost}
                        step={1}
                        value={cost === '' ? -1 : Number(cost)}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setCost(val < 0 ? '' : String(val));
                        }}
                        aria-label="Coste de Energía"
                        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-subtle accent-[#B45309]"
                      />
                      <div className="flex items-center justify-between mt-1.5 gap-0.5">
                        {[-1, ...Array.from({ length: filterOptions.maxEnergyCost + 1 }, (_, i) => i)].map(val => {
                          const isSelected = (cost === '' && val === -1) || (cost !== '' && Number(cost) === val);
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setCost(val < 0 ? '' : String(val))}
                              className={`text-[10px] leading-none py-1 px-0.5 rounded transition-colors cursor-pointer ${isSelected
                                ? 'font-extrabold text-[#B45309]'
                                : 'font-medium text-ink-muted hover:text-ink-primary'
                                }`}
                            >
                              {val < 0 ? 'All' : val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Tipos de Carta */}
                  <div className="space-y-2 pt-3 border-t border-line">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider">Tipo de Carta</label>
                      {type.length > 0 && (
                        <button type="button" onClick={() => setType([])} className="text-[11px] text-[#B45309] font-semibold">Limpiar ({type.length})</button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {filterOptions.cardTypes.map(t => {
                        const isSelected = type.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setType(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])}
                            className={`min-h-[40px] flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors border ${isSelected
                              ? 'bg-[#B45309] border-[#B45309] text-white'
                              : 'bg-surface text-ink-primary border-line hover:bg-app'
                              }`}
                          >
                            <img src={`https://cdn.piltoverarchive.com/types/${t.toLowerCase()}.webp`} alt={t} className="w-4 h-4 object-contain" onError={(e) => e.target.style.display = 'none'} />
                            <span className="truncate">{t}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dominios */}
                  <div className="space-y-2 pt-3 border-t border-line">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider">Dominios</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDomainMatchMode(prev => prev === 'OR' ? 'AND' : 'OR')}
                          className={`text-[11px] font-bold px-2 py-0.5 rounded border transition-colors ${domainMatchMode === 'AND'
                            ? 'bg-[#B45309] border-[#B45309] text-white'
                            : 'bg-subtle text-ink-secondary border-line'
                            }`}
                        >
                          {domainMatchMode}
                        </button>
                        {domain.length > 0 && (
                          <button type="button" onClick={() => setDomain([])} className="text-[11px] text-[#B45309] font-semibold">Limpiar</button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {filterOptions.domains.map(d => {
                        const style = DOMAIN_STYLES[d] || DEFAULT_DOMAIN_STYLE;
                        const isSelected = domain.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDomain(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])}
                            className={`min-h-[40px] flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors border ${isSelected ? style.activeBg : style.inactiveBg
                              }`}
                          >
                            <img src={`https://cdn.piltoverarchive.com/colors/${d}.webp`} alt={d} className="w-4 h-4 object-contain" onError={(e) => e.target.style.display = 'none'} />
                            <span className="truncate">{d}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Avanzados y Ordenación */}
                  <div className="space-y-3 pt-3 border-t border-line">
                    <MultiSelectDropdown title="Super Tipo" options={filterOptions.superTypes} selected={superTypes} onChange={setSuperTypes} defaultText="Cualquiera" />
                    <MultiSelectDropdown title="Expansión" options={filterOptions.expansions} selected={expansions} onChange={setExpansions} defaultText="Todas las expansiones" />
                    <MultiSelectDropdown title="Palabra Clave" options={filterOptions.keywords} selected={keywords} onChange={setKeywords} defaultText="Cualquier Keyword" />

                    <div className="grid grid-cols-2 gap-2.5 pt-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider flex items-center gap-1">
                          <ArrowUpDown size={11} className="text-[#B45309]" /> Ordenar
                        </label>
                        <select
                          className="w-full min-h-[44px] bg-surface border border-line text-ink-primary rounded-[10px] px-3 text-sm sm:text-xs font-medium focus:outline-none focus:border-[#B45309]"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value)}
                        >
                          <option value="Name">Nombre</option>
                          <option value="Cost">Coste</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-ink-secondary uppercase tracking-wider flex items-center gap-1">
                          <Filter size={11} className="text-[#B45309]" /> Agrupar
                        </label>
                        <select
                          className="w-full min-h-[44px] bg-surface border border-line text-ink-primary rounded-[10px] px-3 text-sm sm:text-xs font-medium focus:outline-none focus:border-[#B45309]"
                          value={groupBy}
                          onChange={(e) => setGroupBy(e.target.value)}
                        >
                          <option value="None">Ninguno</option>
                          <option value="Type">Tipo</option>
                          <option value="Domain">Dominio</option>
                          <option value="Cost">Coste</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-line bg-app pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4">
                  <button
                    type="button"
                    onClick={() => setShowCardFilters(false)}
                    className="w-full min-h-[44px] bg-[#B45309] hover:bg-[#92400E] text-white font-semibold text-sm rounded-[10px] transition-colors"
                  >
                    Ver {displayedCards.length} cartas
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Cards Grid Container */}
          <div
            className="flex-1 overflow-y-auto p-2.5 sm:p-6 custom-scrollbar touch-pan-y"
            onScroll={(e) => {
              const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
              if (scrollHeight - scrollTop - clientHeight < 500) {
                if (displayedCards.length > visibleCount) {
                  setVisibleCount(prev => prev + 50);
                }
              }
            }}
          >
            {/* Venta Mode Top Dashboard Banner */}
            {viewMode === 'sale' && !loading && (
              <div className="mb-4 p-3 sm:p-5 rounded-xl bg-surface border border-line border-l-4 border-l-[#15803D] flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-[10px] bg-green-50 dark:bg-green-950/50 border border-green-200 dark:border-green-800 flex items-center justify-center text-[#15803D] dark:text-green-400 shrink-0">
                      <ShoppingBag size={18} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-lg font-extrabold text-ink-primary font-display flex flex-wrap items-center gap-1.5">
                        <span>Zona de Venta & Cambios</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-50 dark:bg-green-950/50 text-[#15803D] dark:text-green-300 border border-green-200 dark:border-green-800">
                          {autoSellSurplus ? 'Auto >3x activo' : 'Control manual'}
                        </span>
                      </h2>
                      <p className="text-[11px] sm:text-xs text-ink-secondary mt-0.5 leading-snug">
                        {autoSellSurplus
                          ? 'Common/Uncommon venden excedente (>3x). Raras y Promos son manuales.'
                          : 'Elige manualmente qué cartas y cuántas copias vender (ideal si guardas varios playsets).'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                    {userRole !== 'guest' ? (
                      <>
                        <button
                          type="button"
                          onClick={handleShareSaleLink}
                          className={`min-h-[42px] px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border cursor-pointer ${copiedShareLink
                            ? 'bg-[#B45309] text-white border-[#B45309]'
                            : 'bg-[#FFFBEB] dark:bg-amber-950/50 hover:bg-[#FEF3C7] text-[#92400E] dark:text-amber-300 border-[#FDE68A] dark:border-amber-700/60'
                            }`}
                        >
                          {copiedShareLink ? <Check size={14} /> : <Share2 size={14} />}
                          <span className="truncate">{copiedShareLink ? '¡Copiado!' : 'Compartir'}</span>
                        </button>

                        <a
                          href={currentUsername ? `/u/${encodeURIComponent(currentUsername)}` : '/venta'}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              openPublicSale(currentUsername);
                            }
                          }}
                          className="min-h-[42px] px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border bg-app hover:bg-subtle text-ink-primary border-line"
                        >
                          <ExternalLink size={13} />
                          <span>Vista previa</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => setShowCardmarketImportModal(true)}
                          className="col-span-2 sm:col-span-1 min-h-[42px] px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800 cursor-pointer"
                        >
                          <FileSpreadsheet size={14} />
                          <span>Importar Cardmarket</span>
                        </button>
                      </>
                    ) : (
                      <div className="col-span-2 px-3 py-2 rounded-[10px] text-xs font-semibold bg-[#FFFBEB] dark:bg-amber-950/50 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-700/60 flex items-center justify-center gap-1.5">
                        <Shield size={13} />
                        <span>Sesión de invitado</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-[10px] bg-app border border-line flex flex-col">
                    <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider">A la venta</span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-lg font-extrabold text-[#15803D] dark:text-green-400 tabular-nums">{saleStats.totalCopiesOnSale}</span>
                      <span className="text-[11px] text-ink-secondary">copias</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-[10px] bg-app border border-line flex flex-col justify-between">
                    <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider">Norm / Foil</span>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-lg font-extrabold text-ink-primary tabular-nums leading-none">
                        {saleStats.normalCopiesOnSale}
                        <span className="text-xs font-bold text-ink-secondary ml-0.5">N</span>
                      </span>
                      <span className="text-ink-muted text-sm font-bold">·</span>
                      <span className="text-lg font-extrabold text-[#B45309] dark:text-amber-400 tabular-nums leading-none">
                        {saleStats.foilCopiesOnSale}
                        <span className="text-xs font-bold ml-0.5">F</span>
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-[10px] bg-app border border-line flex flex-col">
                    <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider">Modelos</span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-lg font-extrabold text-ink-primary tabular-nums">{saleStats.uniqueCardsOnSale}</span>
                      <span className="text-[11px] text-ink-secondary">cartas</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-[10px] bg-app border border-line flex flex-col">
                    <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider">Especiales</span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-lg font-extrabold text-[#B45309] dark:text-amber-400 tabular-nums">{saleStats.specialCardsOnSaleCount}</span>
                      <span className="text-[11px] text-ink-secondary">de {saleStats.totalSpecialCardsOwned}</span>
                    </div>
                  </div>
                </div>

                {/* Sale Rules Switches */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-line">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSellSurplus}
                    onClick={() => handleToggleSaleSetting('autoSellSurplus')}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-[10px] bg-app hover:bg-subtle border border-line text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-ink-primary">
                        Auto-vender Common/Uncommon (&gt;3x)
                      </div>
                      <div className="text-[11px] text-ink-secondary leading-snug mt-0.5">
                        {autoSellSurplus
                          ? 'Activo: vende automáticamente copias por encima de 3x.'
                          : 'Desactivado: tú eliges cuántas vender (ej. guardar 2 playsets).'}
                      </div>
                    </div>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${autoSellSurplus ? 'bg-[#15803D]' : 'bg-line-strong'
                        }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${autoSellSurplus ? 'translate-x-[18px]' : 'translate-x-[3px]'
                          }`}
                      />
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={keepFoilPriority}
                    onClick={() => handleToggleSaleSetting('keepFoilPriority')}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-[10px] bg-app hover:bg-subtle border border-line text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-ink-primary">
                        Priorizar quedarse con las Foil
                      </div>
                      <div className="text-[11px] text-ink-secondary leading-snug mt-0.5">
                        {keepFoilPriority
                          ? 'Activo: vende primero las copias no-foil y reserva tus Foil.'
                          : 'Desactivado: vende primero tus copias Foil.'}
                      </div>
                    </div>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${keepFoilPriority ? 'bg-[#B45309]' : 'bg-line-strong'
                        }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${keepFoilPriority ? 'translate-x-[18px]' : 'translate-x-[3px]'
                          }`}
                      />
                    </span>
                  </button>
                </div>

                {/* Sub-Filters */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs font-semibold pt-2 border-t border-line">
                  <button
                    type="button"
                    onClick={() => setSaleSubFilter('all')}
                    className={`min-h-[36px] px-2.5 rounded-lg transition-colors shrink-0 cursor-pointer border ${saleSubFilter === 'all'
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-app hover:bg-subtle text-ink-secondary border-line'
                      }`}
                  >
                    Todas ({saleStats.totalEligibleCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleSubFilter('activeOnly')}
                    className={`min-h-[36px] px-2.5 rounded-lg transition-colors shrink-0 cursor-pointer border ${saleSubFilter === 'activeOnly'
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-app hover:bg-subtle text-ink-secondary border-line'
                      }`}
                  >
                    Activas ({saleStats.uniqueCardsOnSale})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleSubFilter('featuredOnly')}
                    className={`min-h-[36px] px-2.5 rounded-lg transition-colors shrink-0 cursor-pointer border ${saleSubFilter === 'featuredOnly'
                      ? 'bg-[#B45309] text-white border-[#B45309]'
                      : 'bg-app hover:bg-subtle text-ink-secondary border-line'
                      }`}
                  >
                    Destacadas ({saleStats.featuredCardsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleSubFilter('autoOnly')}
                    className={`min-h-[36px] px-2.5 rounded-lg transition-colors shrink-0 cursor-pointer border ${saleSubFilter === 'autoOnly'
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-app hover:bg-subtle text-ink-secondary border-line'
                      }`}
                  >
                    Auto ({saleStats.autoCardsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleSubFilter('specialOnly')}
                    className={`min-h-[36px] px-2.5 rounded-lg transition-colors shrink-0 cursor-pointer border ${saleSubFilter === 'specialOnly'
                      ? 'bg-[#B45309] text-white border-[#B45309]'
                      : 'bg-app hover:bg-subtle text-ink-secondary border-line'
                      }`}
                  >
                    Especiales ({saleStats.totalSpecialCardsOwned})
                  </button>
                </div>
              </div>
            )}

            {/* Featured Sale Looping Carousel (Interactive & Reorderable via Drag & Drop) */}
            {viewMode === 'sale' && !loading && featuredSaleCards.length > 0 && (
              <section className="mb-4 p-3.5 sm:p-5 rounded-2xl bg-surface border border-line border-l-4 border-l-[#B45309] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 flex items-center justify-center text-[#B45309] dark:text-amber-400 shrink-0">
                    <Star size={18} className="fill-current" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-ink-primary font-display flex items-center gap-2">
                      <span>Ventas Destacadas</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFFBEB] dark:bg-amber-950/50 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-700/60">
                        {featuredSaleCards.length}
                      </span>
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Arrastra las cartas para cambiar su orden de aparición en <b>/venta</b>
                    </p>
                  </div>
                </div>

                <LoopingCarousel
                  items={featuredSaleCards}
                  renderItem={(card) => renderCarouselCard(card, 'sale')}
                  onReorder={handleReorderFeatured}
                />
              </section>
            )}

            {/* Wishlist Mode Top Dashboard Banner */}
            {viewMode === 'wishlist' && !loading && (
              <div className="mb-4 p-3 sm:p-5 rounded-xl bg-surface border border-line border-l-4 border-l-[#1D4ED8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-[10px] bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[#1D4ED8] dark:text-blue-400 shrink-0">
                    <BookmarkCheck size={18} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-lg font-extrabold text-ink-primary font-display flex flex-wrap items-center gap-1.5">
                      <span>WishList</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        {wishlistCount} {wishlistCount === 1 ? 'carta' : 'cartas'}
                        {wishlistTotalCopies > wishlistCount ? ` (${wishlistTotalCopies} copias)` : ''}
                      </span>
                    </h2>
                    <p className="text-[11px] sm:text-xs text-ink-secondary mt-0.5">
                      {userRole === 'guest'
                        ? 'Cartas que buscas conseguir en esta sesión.'
                        : <>Aparecen en el escaparate de <b>/venta</b> para cambios.</>}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className="min-h-[42px] px-3 py-2 rounded-[10px] text-xs font-semibold bg-app hover:bg-subtle text-ink-primary border border-line transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Search size={13} />
                    <span>Explorar</span>
                  </button>
                  {userRole !== 'guest' && (
                    <a
                      href={currentUsername ? `/u/${encodeURIComponent(currentUsername)}` : '/venta'}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          openPublicSale(currentUsername);
                        }
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800"
                    >
                      <ExternalLink size={13} />
                      <span>Vista previa</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* WishList Looping Carousel (Interactive & Reorderable via Drag & Drop) */}
            {viewMode === 'wishlist' && !loading && orderedWishlistCards.length > 0 && (
              <section className="mb-4 p-3.5 sm:p-5 rounded-2xl bg-surface border border-line border-l-4 border-l-[#1D4ED8] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[#1D4ED8] dark:text-blue-400 shrink-0">
                    <BookmarkCheck size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-ink-primary font-display flex items-center gap-2">
                      <span>WishList Destacada</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        {orderedWishlistCards.length}
                      </span>
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Arrastra las cartas para cambiar su orden de aparición en <b>/venta</b>
                    </p>
                  </div>
                </div>

                <LoopingCarousel
                  items={orderedWishlistCards}
                  renderItem={(card) => renderCarouselCard(card, 'wishlist')}
                  onReorder={handleReorderWishlist}
                />
              </section>
            )}

            {loading ? (
              <div className="w-full h-full min-h-[50vh] flex flex-col items-center justify-center gap-4">
                <div className="w-10 h-10 rounded-full border-4 border-[#B45309]/20 border-t-[#B45309] animate-spin" />
                <p className="text-sm font-medium text-ink-secondary">Cargando colección...</p>
              </div>
            ) : displayedCards.length === 0 ? (
              viewMode === 'wishlist' ? (
                <div className="w-full min-h-[50vh] flex flex-col items-center justify-center text-center p-6 select-none">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1D4ED8] mb-4">
                    <BookmarkCheck size={26} />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-ink-primary">No tienes cartas en tu WishList</h3>
                  <p className="mt-1 text-xs text-ink-secondary max-w-sm">
                    Explora el catálogo en <b>"Todas"</b> o pulsa el icono de marcador en cualquier carta para añadirla.
                  </p>
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className="mt-5 min-h-[44px] px-5 py-2 rounded-[10px] text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-colors cursor-pointer"
                  >
                    Explorar catálogo
                  </button>
                </div>
              ) : viewMode === 'sale' ? (
                <div className="w-full min-h-[40vh] flex flex-col items-center justify-center text-center p-6 select-none">
                  <div className="w-14 h-14 rounded-2xl bg-green-50 border border-green-200 flex items-center justify-center text-[#15803D] mb-4">
                    <ShoppingBag size={26} />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-ink-primary">No hay cartas para venta</h3>
                  <p className="mt-1 text-xs text-ink-secondary max-w-sm">
                    {saleSubFilter === 'activeOnly'
                      ? 'No tienes cartas activas para venta con los filtros actuales.'
                      : 'Common y Uncommon con más de 3 copias aparecen aquí automáticamente. Raras y Promos se activan manualmente.'}
                  </p>
                  <div className="mt-4 flex items-center gap-2 flex-wrap justify-center">
                    {saleSubFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSaleSubFilter('all')}
                        className="min-h-[44px] px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white transition-colors cursor-pointer"
                      >
                        Ver elegibles ({saleStats.totalEligibleCount})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode('all')}
                      className="min-h-[44px] px-4 py-2 rounded-[10px] text-xs font-semibold bg-surface hover:bg-subtle text-ink-primary border border-line transition-colors cursor-pointer"
                    >
                      Explorar catálogo
                    </button>
                  </div>
                </div>
              ) : viewMode === 'collection' ? (
                <div className="w-full min-h-[55vh] flex flex-col items-center justify-center text-center p-6 select-none">
                  <div className="w-16 h-16 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 flex items-center justify-center mb-4">
                    <Sparkles className="w-8 h-8 text-[#B45309]" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#FFFBEB] dark:bg-amber-950/50 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-700/60 mb-3">
                    {userRole === 'guest' ? 'Modo Invitado' : 'Tu Colección'}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-ink-primary font-display max-w-md">
                    {userRole === 'guest' ? 'Tu colección de prueba está vacía' : 'Aún no tienes cartas en tu colección'}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-ink-secondary max-w-md leading-relaxed">
                    Cambia a la pestaña "Todas" y pulsa + en las cartas que consigas para añadirlas.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setViewMode('all')}
                      className="min-h-[44px] px-5 py-2.5 rounded-[10px] font-semibold text-xs sm:text-sm bg-[#B45309] hover:bg-[#92400E] text-white transition-colors flex items-center gap-2 cursor-pointer"
                    >
                      <Layers size={15} />
                      <span>Explorar todas ({allCards.length})</span>
                    </button>
                    {advancedFiltersCount > 0 && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="min-h-[44px] px-4 py-2.5 rounded-[10px] font-semibold text-xs sm:text-sm bg-surface hover:bg-subtle text-ink-primary border border-line transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Limpiar filtros</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="w-full min-h-[50vh] flex flex-col items-center justify-center text-center p-6 select-none">
                  <div className="w-14 h-14 rounded-2xl bg-surface border border-line flex items-center justify-center text-ink-muted mb-4">
                    <Search size={24} />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-ink-primary">No se encontraron cartas</h3>
                  <p className="mt-1 text-xs text-ink-secondary max-w-xs">
                    Ninguna carta coincide con los filtros seleccionados.
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-4 min-h-[44px] px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={13} /> Limpiar filtros
                  </button>
                </div>
              )
            ) : (
              <div className="flex flex-col gap-8 pb-20 md:pb-12">
                {Object.entries(groupedCards).map(([groupName, groupCards]) => (
                  <div key={groupName} className="space-y-4">
                    {groupBy !== 'None' && (
                      <div className="flex items-center gap-3">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]"></span>
                        <h3 className="text-base sm:text-lg font-extrabold text-ink-primary font-display">{groupName}</h3>
                        <div className="h-px bg-line flex-1"></div>
                        <span className="text-xs font-semibold text-ink-secondary bg-surface px-3 py-1 rounded-full border border-line">
                          {groupCards.length} cartas
                        </span>
                      </div>
                    )}

                    {/* Responsive Grid: 3 columns on mobile, auto-fill on desktop */}
                    <div className="grid grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(175px,1fr))] gap-1.5 sm:gap-3.5 md:gap-4 select-none">
                      {groupCards.map(card => (
                        <Card
                          key={card.id}
                          card={card}
                          collection={collection[card.id]}
                          onUpdate={handleUpdateCollection}
                          onClickCard={setSelectedCardForModal}
                          viewMode={viewMode}
                          saleData={viewMode === 'sale' ? getCardSaleData(card, collection[card.id]) : null}
                          onToggleManualSale={handleToggleManualSale}
                          onAdjustManualSale={handleAdjustManualSale}
                          onToggleFeaturedSale={handleToggleFeaturedSale}
                          isWishlisted={Boolean(wishlist[card.id] && (typeof wishlist[card.id] === 'number' ? wishlist[card.id] > 0 : true))}
                          wishlistQty={typeof wishlist[card.id] === 'number' ? wishlist[card.id] : (wishlist[card.id] ? 1 : 0)}
                          onToggleWishlist={handleToggleWishlist}
                          onSetWishlistCount={handleSetWishlistCount}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </main>

      {/* Comunidad y Mercado Local */}
      {visitedTabs.community && (
        <div className={`w-full min-w-0 flex-1 flex-col h-screen overflow-hidden relative pb-16 md:pb-0 ${mainTab === 'community' ? 'flex' : 'hidden'}`}>
          <header className="border-b border-line px-3 sm:px-6 py-2.5 sm:py-3 sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-4 bg-surface/95 backdrop-blur-md">
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-[10px] bg-subtle border border-line flex items-center justify-center overflow-hidden p-0.5 shrink-0">
                  <img src={appLogo} alt="RiftBard Logo" className="w-full h-full object-contain rounded-lg" />
                </div>
                <span className="text-base sm:text-xl font-display font-extrabold text-ink-primary tracking-tight">
                  RiftBard
                </span>
                {renderVersionButton()}
              </div>

              <div className="hidden md:flex items-center gap-1 bg-subtle border border-line p-1 rounded-[10px]">
                <button
                  type="button"
                  onClick={() => setMainTab('cards')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 text-ink-secondary hover:text-ink-primary hover:bg-surface/60 cursor-pointer"
                >
                  <Layers size={14} /> <span>Cartas</span>
                </button>
                <button
                  type="button"
                  data-tutorial="tab-decks"
                  onClick={() => setMainTab('decks')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 text-ink-secondary hover:text-ink-primary hover:bg-surface/60 cursor-pointer"
                >
                  <BookOpen size={14} /> <span>Mazos</span>
                </button>
                <button
                  type="button"
                  data-tutorial="tab-community"
                  onClick={() => setMainTab('community')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 bg-[#B45309] text-white cursor-pointer"
                >
                  <Users size={14} /> <span>Comunidad</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {currentUsername && (
                <span className="hidden sm:inline-flex h-8 sm:h-9 items-center px-2.5 rounded-lg bg-subtle border border-line text-xs font-semibold text-ink-secondary">
                  @{currentUsername}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg border border-line bg-surface hover:bg-subtle flex items-center justify-center text-ink-secondary hover:text-[#B45309] transition-colors cursor-pointer shrink-0"
                title="Ver guía / tutorial de RiftBard"
                aria-label="Abrir tutorial"
              >
                <HelpCircle size={15} />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg border border-line bg-surface hover:bg-subtle flex items-center justify-center text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer shrink-0"
                aria-label="Cambiar tema"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              <button
                type="button"
                onClick={handleLockVault}
                className="hidden md:flex h-8 sm:h-9 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border border-line bg-surface hover:bg-red-50 dark:hover:bg-red-950/40 text-ink-secondary hover:text-[#B91C1C] dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800 transition-colors cursor-pointer"
                title={userRole === 'guest' ? 'Salir de Modo Invitado' : 'Cerrar sesión'}
              >
                <LogOut size={13} />
                <span>{userRole === 'guest' ? 'Salir' : 'Cerrar sesión'}</span>
              </button>
            </div>
          </header>

          <Suspense fallback={<LazyFallback />}>
            <CommunityMarketView
              apiUrl={API_URL}
              allCards={allCards}
              userRole={userRole}
              currentUsername={currentUsername}
              onOpenPublicSale={openPublicSale}
            />
          </Suspense>
        </div>
      )}

      {/* Mazos Section */}
      {visitedTabs.decks && (
        <div className={`w-full min-w-0 flex-1 flex-col h-screen overflow-hidden relative pb-16 md:pb-0 ${mainTab === 'decks' ? 'flex' : 'hidden'}`}>

          {/* Topbar Header for Decks (Only Row 1 Brand & Tab Switcher) */}
          <header className="border-b border-line px-3 sm:px-6 py-2.5 sm:py-3 sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-4 bg-surface/95 backdrop-blur-md">
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-[10px] bg-subtle border border-line flex items-center justify-center overflow-hidden p-0.5 shrink-0">
                  <img src={appLogo} alt="RiftBard Logo" className="w-full h-full object-contain rounded-lg" />
                </div>
                <span className="text-base sm:text-xl font-display font-extrabold text-ink-primary tracking-tight">
                  RiftBard
                </span>
                {renderVersionButton()}
              </div>

              {/* Desktop Tab Switcher */}
              <div className="hidden md:flex items-center gap-1 bg-subtle border border-line p-1 rounded-[10px]">
                <button
                  type="button"
                  onClick={() => setMainTab('cards')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 text-ink-secondary hover:text-ink-primary hover:bg-surface/60 cursor-pointer"
                >
                  <Layers size={14} /> <span>Cartas</span>
                </button>
                <button
                  type="button"
                  data-tutorial="tab-decks"
                  onClick={() => setMainTab('decks')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 bg-[#B45309] text-white cursor-pointer"
                >
                  <BookOpen size={14} /> <span>Mazos</span>
                </button>
                <button
                  type="button"
                  data-tutorial="tab-community"
                  onClick={() => setMainTab('community')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 text-ink-secondary hover:text-ink-primary hover:bg-surface/60 cursor-pointer"
                >
                  <Users size={14} /> <span>Comunidad</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {userRole === 'guest' && (
                <div
                  title="Modo Invitado"
                  className="h-8 sm:h-9 bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700/60 text-[#92400E] dark:text-amber-300 rounded-lg px-2.5 flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Compass size={13} className="text-[#B45309] dark:text-amber-400" />
                  <span className="hidden sm:inline">Invitado</span>
                </div>
              )}

              <div
                className="h-8 sm:h-9 bg-subtle border border-line rounded-lg px-2.5 flex items-center gap-1.5 text-xs"
                title={`Colección: ${uniqueCardsOwned} / ${allCards.length} (${completionPercentage}%)`}
              >
                <span className="text-[#B45309] font-bold tabular-nums">{completionPercentage}%</span>
              </div>

              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-subtle text-ink-secondary hover:text-[#B45309] transition-colors cursor-pointer shrink-0"
                title="Ver guía / tutorial de RiftBard"
                aria-label="Abrir tutorial"
              >
                <HelpCircle size={15} />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-subtle text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer shrink-0"
                title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                aria-label="Cambiar tema"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>

              <button
                type="button"
                onClick={handleLockVault}
                className="hidden md:flex h-8 sm:h-9 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border border-line bg-surface hover:bg-red-50 dark:hover:bg-red-950/40 text-ink-secondary hover:text-[#B91C1C] dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800 transition-colors cursor-pointer"
                title={userRole === 'guest' ? "Salir de Modo Invitado" : "Cerrar sesión"}
              >
                <LogOut size={13} />
                <span>{userRole === 'guest' ? 'Salir' : 'Cerrar sesión'}</span>
              </button>
            </div>
          </header>

          <Suspense fallback={<LazyFallback />}>
            <DeckManager
              cards={allCards}
              allCards={allCards}
              groupedCards={groupedCards}
              groupBy={groupBy}
              loading={loading}
              displayedCards={displayedCards}
              visibleCount={visibleCount}
              setVisibleCount={setVisibleCount}
              collection={collection}
              API_URL={API_URL}
              setType={setType}
              setDomain={setDomain}
              setSearch={setSearch}
              onClickCard={setSelectedCardForModal}
              onEditDeck={setIsEditingDeck}
              onPreviewDeck={setIsPreviewingDeck}
              deckSearch={deckSearch}
              setDeckSearch={setDeckSearch}
              deckDomain={deckDomain}
              deckLegend={deckLegend}
              userRole={userRole}
            />
          </Suspense>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegación principal"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line px-3 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] flex items-center gap-1"
      >
        <button
          type="button"
          onClick={() => { setMainTab('cards'); setShowMobileMenu(false); }}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs font-semibold transition-colors ${mainTab === 'cards' && !showMobileMenu
            ? 'text-[#B45309] bg-[#FFFBEB] dark:bg-amber-950/50'
            : 'text-ink-secondary hover:text-ink-primary'
            }`}
        >
          <Layers size={18} />
          <span>Cartas</span>
        </button>
        <button
          type="button"
          data-tutorial="tab-decks"
          onClick={() => { setMainTab('decks'); setShowCardFilters(false); setShowMobileMenu(false); }}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs font-semibold transition-colors ${mainTab === 'decks' && !showMobileMenu
            ? 'text-[#B45309] bg-[#FFFBEB] dark:bg-amber-950/50'
            : 'text-ink-secondary hover:text-ink-primary'
            }`}
        >
          <BookOpen size={18} />
          <span>Mazos</span>
        </button>
        <button
          type="button"
          data-tutorial="tab-community"
          onClick={() => { setMainTab('community'); setShowCardFilters(false); setShowMobileMenu(false); }}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs font-semibold transition-colors ${mainTab === 'community' && !showMobileMenu
            ? 'text-[#B45309] bg-[#FFFBEB] dark:bg-amber-950/50'
            : 'text-ink-secondary hover:text-ink-primary'
            }`}
        >
          <Users size={18} />
          <span>Comunidad</span>
        </button>
        <button
          type="button"
          onClick={() => setShowMobileMenu(true)}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs font-semibold transition-colors ${showMobileMenu
            ? 'text-[#B45309] bg-[#FFFBEB] dark:bg-amber-950/50'
            : 'text-ink-secondary hover:text-ink-primary'
            }`}
        >
          <Menu size={18} />
          <span>Menú</span>
        </button>
      </nav>

      {/* Mobile Action Sheet Menu */}
      {showMobileMenu && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-sm transition-opacity"
          style={{ opacity: menuDragY > 0 ? Math.max(0.15, 1 - menuDragY / 350) : 1 }}
          onClick={closeMobileMenu}
        >
          <div
            className="w-full bg-surface border-t border-line rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-2 select-none"
            style={{
              transform: `translateY(${menuDragY}px)`,
              transition: isDraggingMenu ? 'none' : 'transform 0.2s ease-out',
              touchAction: 'none'
            }}
            onClick={(e) => e.stopPropagation()}
            onClickCapture={(e) => {
              if (menuDragRef.current.suppressClick) {
                e.stopPropagation();
                e.preventDefault();
                menuDragRef.current.suppressClick = false;
              }
            }}
            onPointerDown={(e) => {
              if (e.button !== undefined && e.button !== 0) return;
              menuDragRef.current = { active: true, startY: e.clientY, moved: false, suppressClick: false };
            }}
            onPointerMove={(e) => {
              const drag = menuDragRef.current;
              if (!drag.active) return;
              const dy = e.clientY - drag.startY;
              if (!drag.moved && dy > 8) {
                drag.moved = true;
                setIsDraggingMenu(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {}
              }
              if (drag.moved) {
                setMenuDragY(Math.max(0, dy));
              }
            }}
            onPointerUp={(e) => {
              const drag = menuDragRef.current;
              if (!drag.active) return;
              const dy = e.clientY - drag.startY;
              const shouldClose = drag.moved && dy > 90;
              const wasMoved = drag.moved;
              drag.active = false;
              drag.moved = false;
              if (wasMoved) {
                drag.suppressClick = true;
                setTimeout(() => { menuDragRef.current.suppressClick = false; }, 50);
              }
              try {
                if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {}
              if (shouldClose) {
                closeMobileMenu();
              } else {
                setIsDraggingMenu(false);
                setMenuDragY(0);
              }
            }}
            onPointerCancel={() => {
              menuDragRef.current.active = false;
              menuDragRef.current.moved = false;
              setIsDraggingMenu(false);
              setMenuDragY(0);
            }}
          >
            <div className="flex justify-center pb-2 cursor-grab active:cursor-grabbing">
              <div className="w-10 h-1.5 rounded-full bg-[#D0CEC6]" />
            </div>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-line cursor-grab active:cursor-grabbing">
              <span className="text-sm font-bold text-ink-primary">Opciones de RiftBard</span>
              <span className="text-xs font-semibold text-[#B45309]">{completionPercentage}% completado</span>
            </div>

            <button
              type="button"
              onClick={() => { setShowMobileMenu(false); setShowTutorial(true); }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-app hover:bg-subtle border border-line text-ink-primary text-sm font-semibold flex items-center gap-3"
            >
              <HelpCircle size={18} className="text-[#B45309]" />
              <span>Ver tutorial de la app</span>
            </button>

            <button
              type="button"
              onClick={() => { setShowMobileMenu(false); openChangelog(); }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-app hover:bg-subtle border border-line text-ink-primary text-sm font-semibold flex items-center justify-between"
            >
              <span className="flex items-center gap-3">
                <History size={18} className="text-[#B45309]" />
                <span>Notas de parche ({currentVersion})</span>
              </span>
              {hasUnseenChangelog && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#B45309] text-white">
                  Nuevo
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="w-full min-h-[48px] px-4 rounded-xl bg-app hover:bg-subtle border border-line text-ink-primary text-sm font-semibold flex items-center justify-between"
            >
              <span className="flex items-center gap-3">
                {theme === 'dark' ? <Sun size={18} className="text-[#B45309]" /> : <Moon size={18} className="text-[#B45309]" />}
                <span>Apariencia</span>
              </span>
              <span className="text-xs font-medium text-ink-secondary">
                {theme === 'dark' ? 'Modo Oscuro' : 'Modo Claro'}
              </span>
            </button>

            {userRole !== 'guest' && (
              <>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => { setShowMobileMenu(false); setShowAddCustomModal(true); }}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/40 hover:bg-[#FEF3C7] border border-[#FDE68A] dark:border-amber-700/60 text-[#92400E] dark:text-amber-300 text-sm font-semibold flex items-center gap-3"
                    >
                      <Plus size={18} className="text-[#B45309] dark:text-amber-400" />
                      <span>Añadir carta o producto manual</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowMobileMenu(false); syncDatabase(); }}
                      disabled={syncing}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-app hover:bg-subtle border border-line text-ink-primary text-sm font-semibold flex items-center gap-3"
                    >
                      <Database size={18} className={syncing ? 'animate-spin text-[#B45309]' : 'text-[#B45309]'} />
                      <span>{syncing ? 'Sincronizando catálogo...' : 'Sincronizar catálogo (RiftHunt)'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => { setShowMobileMenu(false); setShowCardmarketImportModal(true); }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 text-[#1D4ED8] dark:text-blue-300 text-sm font-semibold flex items-center gap-3"
                >
                  <FileSpreadsheet size={18} />
                  <span>Importar Cardmarket</span>
                </button>
                <a
                  href={currentUsername ? `/u/${encodeURIComponent(currentUsername)}` : '/venta'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    setShowMobileMenu(false);
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      openPublicSale(currentUsername);
                    }
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-app hover:bg-subtle border border-line text-ink-primary text-sm font-semibold flex items-center gap-3"
                >
                  <ExternalLink size={18} className="text-[#15803D]" />
                  <span>Abrir mi escaparate público</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={() => { setShowMobileMenu(false); handleLockVault(); }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-900/60 text-[#B91C1C] dark:text-red-300 text-sm font-semibold flex items-center gap-3"
            >
              <LogOut size={18} />
              <span>{userRole === 'guest' ? 'Salir de Modo Invitado' : 'Cerrar sesión'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Add Custom Card / Product Modal */}
      <AddCustomItemModal
        isOpen={showAddCustomModal}
        onClose={() => setShowAddCustomModal(false)}
        API_URL={API_URL}
        existingExpansions={filterOptions.expansions.map(([name]) => name)}
        onItemCreated={(newCard, col) => {
          setAllCards(prev => [newCard, ...prev]);
          if (col && (col.normal_count > 0 || col.foil_count > 0)) {
            setCollection(prev => ({ ...prev, [newCard.id]: col }));
          }
        }}
      />

      {/* Cardmarket CSV Import Modal */}
      {showCardmarketImportModal && (
        <Suspense fallback={null}>
          <CardmarketImportModal
            isOpen={showCardmarketImportModal}
            onClose={() => setShowCardmarketImportModal(false)}
            API_URL={API_URL}
            allCards={allCards}
            onImportSuccess={handleCardmarketImportSuccess}
          />
        </Suspense>
      )}

      {importFeedback && (
        <div className="fixed bottom-5 right-5 z-[110] flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#15803D] text-white text-xs sm:text-sm font-semibold shadow-lg border border-green-400/30">
          <Check size={16} className="shrink-0" />
          <span>{importFeedback}</span>
        </div>
      )}

      {/* Card Detail Modal */}
      {selectedCardForModal && (
        <Suspense fallback={null}>
          <CardDetailModal
            card={selectedCardForModal}
            onClose={() => setSelectedCardForModal(null)}
            isWishlisted={Boolean(selectedCardForModal && wishlist[selectedCardForModal.id] && (typeof wishlist[selectedCardForModal.id] === 'number' ? wishlist[selectedCardForModal.id] > 0 : true))}
            wishlistQty={selectedCardForModal ? (typeof wishlist[selectedCardForModal.id] === 'number' ? wishlist[selectedCardForModal.id] : (wishlist[selectedCardForModal.id] ? 1 : 0)) : 0}
            onToggleWishlist={handleToggleWishlist}
            onSetWishlistCount={handleSetWishlistCount}
          />
        </Suspense>
      )}

      {/* Interactive Onboarding Tutorial */}
      <TutorialModal
        isOpen={showTutorial}
        onClose={() => setShowTutorial(false)}
        onNavigateStep={handleTutorialNavigate}
      />

      {/* Release Notes / Changelog Modal */}
      {showChangelog && (
        <Suspense fallback={null}>
          <ChangelogModal
            isOpen={showChangelog}
            onClose={() => setShowChangelog(false)}
            currentVersion={currentVersion}
          />
        </Suspense>
      )}

      {/* Selective Sync Review Modal */}
      {Boolean(syncPreviewData) && (
        <Suspense fallback={null}>
          <SyncReviewModal
            isOpen={Boolean(syncPreviewData)}
            previewData={syncPreviewData}
            onClose={() => setSyncPreviewData(null)}
            onApply={handleApplySyncChanges}
            applying={applyingSync}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
