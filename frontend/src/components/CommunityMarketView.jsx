import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users, Search, Sparkles, Tag, BookmarkCheck, Copy, Check, Plus,
  KeyRound, ExternalLink, MapPin, UserCheck, User, LogOut, Save, RefreshCw, ArrowRightLeft,
  Trash2, Ticket, Pencil, X
} from 'lucide-react';

function DiscordIcon({ size = 13, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export default function CommunityMarketView({ apiUrl, allCards = [], userRole, currentUsername, onOpenPublicSale = null }) {
  const handleOpenShowcase = (e, targetUsername) => {
    if (onOpenPublicSale && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      onOpenPublicSale(targetUsername);
    }
  };
  const isGuest = userRole === 'guest';
  const isAdmin = userRole === 'admin' || userRole === 'owner';

  const [subTab, setSubTab] = useState('members'); // 'members' | 'tracker' | 'matches'
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [communities, setCommunities] = useState([]);
  const [selectedCommunityId, setSelectedCommunityId] = useState('');
  const [loadingCommunities, setLoadingCommunities] = useState(false);
  const [communitiesLoaded, setCommunitiesLoaded] = useState(false);

  // Join / Create community modals
  const [showJoinBox, setShowJoinBox] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [showCreateBox, setShowCreateBox] = useState(false);
  const [newCommName, setNewCommName] = useState('');
  const [newCommCity, setNewCommCity] = useState('');
  const [newCommDesc, setNewCommDesc] = useState('');
  const [commActionMsg, setCommActionMsg] = useState('');
  const [commActionErr, setCommActionErr] = useState('');
  const [joiningCoruna, setJoiningCoruna] = useState(false);

  // Admin one-time registration invites
  const [showAdminInvites, setShowAdminInvites] = useState(false);
  const [invitesList, setInvitesList] = useState([]);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [newInviteLabel, setNewInviteLabel] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [inviteErr, setInviteErr] = useState('');
  const [copiedInviteId, setCopiedInviteId] = useState(null);

  // Card tracker state
  const [cardSearch, setCardSearch] = useState('');
  const [selectedCard, setSelectedCard] = useState(null);
  const [cardMarket, setCardMarket] = useState(null);
  const [loadingCardMarket, setLoadingCardMarket] = useState(false);
  const cardResultsRef = useRef(null);

  // Matches state
  const [matches, setMatches] = useState({ toBuy: [], toSell: [] });
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Members & Profile state
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [profile, setProfile] = useState({
    displayName: '',
    discordHandle: '',
    contactNotes: '',
    isPublic: true,
    avatarUrl: ''
  });
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [legendSearch, setLegendSearch] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [copiedDiscord, setCopiedDiscord] = useState('');

  // Admin password reset state
  const [adminResetTarget, setAdminResetTarget] = useState('');
  const [adminResetResult, setAdminResetResult] = useState(null);
  const [adminResetErr, setAdminResetErr] = useState('');
  const [adminResetLoading, setAdminResetLoading] = useState(false);
  const [copiedResetCode, setCopiedResetCode] = useState(false);

  // Own password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [pwChangeMsg, setPwChangeMsg] = useState('');
  const [pwChangeErr, setPwChangeErr] = useState('');

  const authHeaders = () => {
    const token = localStorage.getItem('riftbard_vault_token') || sessionStorage.getItem('riftbard_vault_token');
    return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  };

  const legendOptions = useMemo(() => {
    const seenImages = new Set();
    return allCards
      .filter((c) => {
        if (!c || !c.image_url) return false;
        if (String(c.card_type || '').toLowerCase() !== 'legend') return false;
        if (String(c.id || '').startsWith('tcg:')) return false;
        const name = String(c.name || '');
        if (/\((Metal|Signature)\)/i.test(name)) return false;
        if (seenImages.has(c.image_url)) return false;
        seenImages.add(c.image_url);
        return true;
      })
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }, [allCards]);

  const filteredLegendOptions = useMemo(() => {
    const q = legendSearch.trim().toLowerCase();
    if (!q) return legendOptions;
    return legendOptions.filter((c) => String(c.name || '').toLowerCase().includes(q));
  }, [legendOptions, legendSearch]);

  const selectedLegendName = useMemo(() => {
    if (!profile.avatarUrl) return '';
    const match = legendOptions.find((c) => c.image_url === profile.avatarUrl);
    return match ? match.name : 'Leyenda personalizada';
  }, [legendOptions, profile.avatarUrl]);

  const fetchCommunities = async () => {
    if (isGuest) return;
    setLoadingCommunities(true);
    try {
      const res = await fetch(`${apiUrl}/communities`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setCommunities(list);
        if (list.length === 1) {
          setSelectedCommunityId(list[0].id);
        } else if (list.length === 0) {
          setSelectedCommunityId('');
        }
      }
    } catch (err) {
      console.error('Error fetching communities:', err);
    } finally {
      setLoadingCommunities(false);
      setCommunitiesLoaded(true);
    }
  };

  const matchesCacheRef = useRef({});
  const membersCacheRef = useRef({});
  const profileLoadedRef = useRef(false);
  const CLIENT_MARKET_TTL_MS = 15000;

  const fetchMatches = async (commId = selectedCommunityId, forceRefresh = false) => {
    if (isGuest) return;
    const cacheKey = commId || 'all';
    const cachedEntry = matchesCacheRef.current[cacheKey];
    if (!forceRefresh && cachedEntry && (Date.now() - cachedEntry.at < CLIENT_MARKET_TTL_MS)) {
      setMatches(cachedEntry.data);
      return;
    }
    setLoadingMatches(true);
    try {
      const params = new URLSearchParams();
      if (commId) params.set('communityId', commId);
      if (forceRefresh) params.set('refresh', '1');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${apiUrl}/market/matches${qs}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        const normalized = { toBuy: data.toBuy || [], toSell: data.toSell || [] };
        matchesCacheRef.current[cacheKey] = { at: Date.now(), data: normalized };
        setMatches(normalized);
      }
    } catch (err) {
      console.error('Error fetching matches:', err);
    } finally {
      setLoadingMatches(false);
    }
  };

  const fetchMembers = async (commId = selectedCommunityId, forceRefresh = false) => {
    if (isGuest) return;
    const cacheKey = commId || 'all';
    const cachedEntry = membersCacheRef.current[cacheKey];
    if (!forceRefresh && cachedEntry && (Date.now() - cachedEntry.at < CLIENT_MARKET_TTL_MS)) {
      setMembers(cachedEntry.data);
      return;
    }
    setLoadingMembers(true);
    try {
      const params = new URLSearchParams();
      if (commId) params.set('communityId', commId);
      if (forceRefresh) params.set('refresh', '1');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${apiUrl}/market/members${qs}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        const normalized = Array.isArray(data) ? data : [];
        membersCacheRef.current[cacheKey] = { at: Date.now(), data: normalized };
        setMembers(normalized);
      }
    } catch (err) {
      console.error('Error fetching members:', err);
    } finally {
      setLoadingMembers(false);
    }
  };

  const fetchProfile = async () => {
    if (isGuest) return;
    try {
      const res = await fetch(`${apiUrl}/me`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        profileLoadedRef.current = true;
        setProfile({
          displayName: data.displayName || '',
          discordHandle: data.discordHandle || '',
          contactNotes: data.contactNotes || '',
          isPublic: data.isPublic !== false,
          avatarUrl: data.avatarUrl || ''
        });
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    }
  };

  useEffect(() => {
    if (!isGuest) {
      fetchCommunities();
      fetchProfile();
    }
  }, [isGuest]);

  useEffect(() => {
    if (isGuest || !communitiesLoaded) return;
    if (subTab === 'matches') fetchMatches(selectedCommunityId);
    if (subTab === 'members') fetchMembers(selectedCommunityId);
    if (subTab === 'tracker' && selectedCard) {
      loadCardMarket(selectedCard, selectedCommunityId);
    }
  }, [subTab, selectedCommunityId, communitiesLoaded]);

  const loadCardMarket = async (card, commId = selectedCommunityId, scrollToResults = false) => {
    if (!card || isGuest) return;
    setSelectedCard(card);
    setLoadingCardMarket(true);
    if (scrollToResults) {
      requestAnimationFrame(() => {
        cardResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    try {
      const q = commId ? `?communityId=${encodeURIComponent(commId)}` : '';
      const res = await fetch(`${apiUrl}/market/card/${encodeURIComponent(card.id)}${q}`, { headers: authHeaders() });
      if (res.ok) {
        setCardMarket(await res.json());
      }
    } catch (err) {
      console.error('Error loading card market:', err);
    } finally {
      setLoadingCardMarket(false);
    }
  };

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) return allCards.slice(0, 24);
    return allCards
      .filter(c =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.card_code || '').toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [allCards, cardSearch]);

  const handleJoinCommunity = async (e) => {
    e.preventDefault();
    setCommActionErr('');
    setCommActionMsg('');
    try {
      const res = await fetch(`${apiUrl}/communities/join`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ invite_code: joinCode.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        setCommActionErr(data.error || 'No se pudo unir a la comunidad');
        return;
      }
      setJoinCode('');
      setShowJoinBox(false);
      setCommActionMsg(`Te has unido a "${data.community.name}"`);
      await fetchCommunities();
    } catch {
      setCommActionErr('Error de conexión');
    }
  };

  const handleJoinCoruna = async () => {
    setCommActionErr('');
    setCommActionMsg('');
    setJoiningCoruna(true);
    try {
      const res = await fetch(`${apiUrl}/communities/join-coruna`, {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json();
      if (!res.ok) {
        setCommActionErr(data.error || 'No se pudo unir a Riftbound A Coruña');
        return;
      }
      setCommActionMsg(`Te has unido a "${data.community.name}"`);
      await fetchCommunities();
    } catch {
      setCommActionErr('Error de conexión');
    } finally {
      setJoiningCoruna(false);
    }
  };

  const fetchInvites = async () => {
    if (!isAdmin) return;
    setLoadingInvites(true);
    setInviteErr('');
    try {
      const res = await fetch(`${apiUrl}/admin/invites`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setInvitesList(Array.isArray(data) ? data : []);
      }
    } catch {
      setInviteErr('No se pudieron cargar las invitaciones');
    } finally {
      setLoadingInvites(false);
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    if (!newInviteLabel.trim()) return;
    setCreatingInvite(true);
    setInviteErr('');
    try {
      const res = await fetch(`${apiUrl}/admin/invites`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ label: newInviteLabel.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteErr(data.error || 'No se pudo generar la invitación');
        return;
      }
      setNewInviteLabel('');
      await fetchInvites();
    } catch {
      setInviteErr('Error de conexión');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleDeleteInvite = async (id) => {
    try {
      const res = await fetch(`${apiUrl}/admin/invites/${id}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      if (res.ok) {
        setInvitesList((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      setInviteErr('No se pudo eliminar la invitación');
    }
  };

  const handleCreateCommunity = async (e) => {
    e.preventDefault();
    setCommActionErr('');
    setCommActionMsg('');
    try {
      const res = await fetch(`${apiUrl}/communities`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: newCommName.trim(),
          city: newCommCity.trim(),
          description: newCommDesc.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setCommActionErr(data.error || 'No se pudo crear la comunidad');
        return;
      }
      setNewCommName('');
      setNewCommCity('');
      setNewCommDesc('');
      setShowCreateBox(false);
      setCommActionMsg(`Comunidad "${data.name}" creada. Código: ${data.invite_code}`);
      await fetchCommunities();
    } catch {
      setCommActionErr('Error de conexión');
    }
  };

  const handleLeaveCommunity = async (id, name) => {
    if (!window.confirm(`¿Salir de "${name}"? Dejarás de ver el mercado de esta comunidad.`)) return;
    try {
      const res = await fetch(`${apiUrl}/communities/${id}/leave`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      if (res.ok) {
        if (selectedCommunityId === id) setSelectedCommunityId('');
        await fetchCommunities();
      }
    } catch (err) {
      console.error('Error leaving community:', err);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg('');
    try {
      const res = await fetch(`${apiUrl}/me`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          display_name: profile.displayName,
          discord_handle: profile.discordHandle,
          contact_notes: profile.contactNotes,
          is_public: profile.isPublic,
          avatar_url: profile.avatarUrl
        })
      });
      if (res.ok) {
        setProfileSavedMsg('Perfil actualizado');
        setIsEditingProfile(false);
        setShowAvatarPicker(false);
        membersCacheRef.current = {};
        setTimeout(() => setProfileSavedMsg(''), 2500);
      }
    } catch (err) {
      console.error('Error saving profile:', err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleGenerateResetToken = async (identifier) => {
    const target = String(identifier || adminResetTarget || '').trim();
    if (!target) {
      setAdminResetErr('Escribe el nombre de usuario a recuperar.');
      return;
    }
    setAdminResetLoading(true);
    setAdminResetErr('');
    setAdminResetResult(null);
    setCopiedResetCode(false);
    try {
      const res = await fetch(`${apiUrl}/admin/users/${encodeURIComponent(target)}/reset-token`, {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAdminResetErr(data.error || 'No se pudo generar el código');
        return;
      }
      setAdminResetResult(data);
      setAdminResetTarget('');
    } catch {
      setAdminResetErr('Error de conexión al generar el código.');
    } finally {
      setAdminResetLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwChangeErr('');
    setPwChangeMsg('');
    if (!currentPassword.trim() || !newPassword.trim()) {
      setPwChangeErr('Rellena la contraseña actual y la nueva.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setPwChangeErr('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setPwChangeErr('Las nuevas contraseñas no coinciden.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch(`${apiUrl}/me/password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPwChangeErr(data.error || 'No se pudo cambiar la contraseña.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwChangeMsg('Contraseña actualizada correctamente.');
      setTimeout(() => setPwChangeMsg(''), 3000);
    } catch {
      setPwChangeErr('Error de conexión al cambiar la contraseña.');
    } finally {
      setChangingPassword(false);
    }
  };

  const copyText = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedDiscord(key);
    setTimeout(() => setCopiedDiscord(''), 2000);
  };

  if (isGuest) {
    return (
      <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-surface border border-line rounded-2xl p-6 text-center space-y-3">
          <Users className="w-10 h-10 text-[#B45309] mx-auto" />
          <h2 className="text-lg font-bold text-ink-primary">Comunidad y Mercado Local</h2>
          <p className="text-sm text-ink-secondary">
            Estás en modo invitado. Inicia sesión o crea una cuenta con el código de invitación de tu grupo para buscar cartas entre amigos y ver tus matches.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Always-Visible Top Profile Section */}
        <section className="bg-surface border border-line rounded-2xl p-4 sm:p-5 space-y-4">
          {!isEditingProfile ? (
            <div className="space-y-3 sm:space-y-0 sm:flex sm:items-stretch sm:gap-6">
              <div className="flex items-start gap-3.5 sm:contents">
                {/* Left: Large Avatar + Display Name */}
                <div className="flex flex-col items-center text-center gap-1.5 shrink-0 w-24 sm:w-32">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-subtle border-2 border-[#B45309]/50 overflow-hidden shrink-0 flex items-center justify-center shadow-sm">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName || currentUsername || 'Avatar'}
                        className="w-full h-full object-cover object-[50%_20%] scale-125"
                      />
                    ) : (
                      <User size={32} className="text-ink-muted" />
                    )}
                  </div>
                  <h2 className="text-sm sm:text-lg font-bold text-ink-primary leading-tight line-clamp-2 w-full">
                    {profile.displayName || currentUsername || 'Mi Perfil'}
                  </h2>
                </div>

                {/* Right (on mobile: top-right info; on sm+: full right column) */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 sm:gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      {currentUsername && (
                        <span className="text-xs sm:text-sm text-ink-muted font-semibold truncate">@{currentUsername}</span>
                      )}
                      {profile.isPublic && currentUsername && (
                        <a
                          href={`/u/${encodeURIComponent(currentUsername)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => handleOpenShowcase(e, currentUsername)}
                          className="text-xs font-semibold text-[#B45309] hover:underline flex items-center gap-1 shrink-0"
                        >
                          <span>/u/{currentUsername}</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>

                    <div className="p-2.5 sm:p-3 rounded-xl bg-subtle border border-line space-y-1 text-xs text-ink-secondary">
                      <div className="break-words">
                        <strong className="text-ink-primary font-semibold">Discord:</strong>{' '}
                        {profile.discordHandle ? profile.discordHandle : <span className="text-ink-muted italic">Sin especificar</span>}
                      </div>
                      <div className="break-words">
                        <strong className="text-ink-primary font-semibold">Notas de entrega:</strong>{' '}
                        {profile.contactNotes ? profile.contactNotes : <span className="text-ink-muted italic">Sin notas</span>}
                      </div>
                    </div>

                    {profileSavedMsg && (
                      <p className="text-xs font-medium text-emerald-600">{profileSavedMsg}</p>
                    )}
                  </div>

                  {/* Desktop action buttons */}
                  <div className="hidden sm:flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingProfile(true);
                        setShowAdminInvites(false);
                        setShowCreateBox(false);
                        setShowJoinBox(false);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-line bg-subtle hover:bg-line text-ink-primary flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil size={13} className="text-[#B45309]" />
                      <span>Editar perfil</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowJoinBox(!showJoinBox); setShowCreateBox(false); setShowAdminInvites(false); setCommActionErr(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                        showJoinBox
                          ? 'bg-[#FFFBEB] dark:bg-amber-950/50 border-[#B45309] text-[#92400E] dark:text-amber-300'
                          : 'border-line bg-subtle hover:bg-line text-ink-primary'
                      }`}
                    >
                      <KeyRound size={13} className="text-[#B45309]" />
                      <span>Unirse con código</span>
                    </button>
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !showAdminInvites;
                            setShowAdminInvites(next);
                            setShowJoinBox(false);
                            setShowCreateBox(false);
                            if (next) fetchInvites();
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                            showAdminInvites
                              ? 'bg-[#FFFBEB] dark:bg-amber-950/50 border-[#B45309] text-[#92400E] dark:text-amber-300'
                              : 'border-[#FDE68A] dark:border-amber-700/60 bg-subtle hover:bg-line text-ink-primary'
                          }`}
                        >
                          <Ticket size={13} className="text-[#B45309]" />
                          <span>Invitaciones (Admin)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowCreateBox(!showCreateBox); setShowJoinBox(false); setShowAdminInvites(false); setCommActionErr(''); }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={13} />
                          <span>Nueva comunidad</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Mobile action buttons: clean 2-column grid */}
              <div className="grid grid-cols-2 gap-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingProfile(true);
                    setShowAdminInvites(false);
                    setShowCreateBox(false);
                    setShowJoinBox(false);
                  }}
                  className="px-2.5 py-2 rounded-lg text-xs font-semibold border border-line bg-subtle hover:bg-line text-ink-primary flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={13} className="text-[#B45309] shrink-0" />
                  <span className="truncate">Editar perfil</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setShowJoinBox(!showJoinBox); setShowCreateBox(false); setShowAdminInvites(false); setCommActionErr(''); }}
                  className={`px-2.5 py-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer ${
                    showJoinBox
                      ? 'bg-[#FFFBEB] dark:bg-amber-950/50 border-[#B45309] text-[#92400E] dark:text-amber-300'
                      : 'border-line bg-subtle hover:bg-line text-ink-primary'
                  }`}
                >
                  <KeyRound size={13} className="text-[#B45309] shrink-0" />
                  <span className="truncate">Unirse con código</span>
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showAdminInvites;
                        setShowAdminInvites(next);
                        setShowJoinBox(false);
                        setShowCreateBox(false);
                        if (next) fetchInvites();
                      }}
                      className={`px-2.5 py-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        showAdminInvites
                          ? 'bg-[#FFFBEB] dark:bg-amber-950/50 border-[#B45309] text-[#92400E] dark:text-amber-300'
                          : 'border-[#FDE68A] dark:border-amber-700/60 bg-subtle hover:bg-line text-ink-primary'
                      }`}
                    >
                      <Ticket size={13} className="text-[#B45309] shrink-0" />
                      <span className="truncate">Invitaciones</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowCreateBox(!showCreateBox); setShowJoinBox(false); setShowAdminInvites(false); setCommActionErr(''); }}
                      className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={13} className="shrink-0" />
                      <span className="truncate">Nueva comunidad</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
                <h3 className="text-sm font-bold text-ink-primary">Editar Mi Perfil</h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingProfile(false);
                    setShowAvatarPicker(false);
                    setShowPasswordForm(false);
                    fetchProfile();
                  }}
                  className="px-2.5 py-1 rounded-lg border border-line bg-subtle hover:bg-line text-xs font-semibold text-ink-secondary hover:text-ink-primary flex items-center gap-1 cursor-pointer"
                >
                  <X size={13} />
                  <span>Cancelar</span>
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3">
                {/* Legend Profile Avatar */}
                <div className="p-3 rounded-xl bg-subtle border border-line space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-full bg-surface border-2 border-[#B45309]/40 overflow-hidden shrink-0 flex items-center justify-center">
                        {profile.avatarUrl ? (
                          <img
                            src={profile.avatarUrl}
                            alt={selectedLegendName || 'Avatar'}
                            className="w-full h-full object-cover object-[50%_20%] scale-125"
                          />
                        ) : (
                          <User size={22} className="text-ink-muted" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink-secondary">Foto de perfil (Leyenda)</div>
                        <div className="text-xs text-ink-primary font-medium truncate">
                          {selectedLegendName || 'Sin foto seleccionada'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {profile.avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setProfile({ ...profile, avatarUrl: '' })}
                          className="px-2.5 py-1.5 rounded-lg bg-surface border border-line hover:border-red-400 text-xs font-medium text-ink-secondary hover:text-red-500 cursor-pointer"
                        >
                          Quitar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAvatarPicker((v) => !v)}
                        className="px-3 py-1.5 rounded-lg bg-surface border border-line hover:border-[#B45309] text-xs font-semibold text-ink-primary cursor-pointer"
                      >
                        {showAvatarPicker ? 'Cerrar' : 'Elegir leyenda'}
                      </button>
                    </div>
                  </div>

                  {showAvatarPicker && (
                    <div className="pt-2 border-t border-line space-y-2">
                      <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
                        <input
                          type="text"
                          value={legendSearch}
                          onChange={(e) => setLegendSearch(e.target.value)}
                          placeholder="Buscar leyenda (ej. Ahri, Jinx, Yasuo)..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-line text-xs text-ink-primary outline-none focus:border-[#B45309]"
                        />
                      </div>
                      {filteredLegendOptions.length === 0 ? (
                        <p className="text-xs text-ink-muted py-2 text-center">No se encontraron leyendas.</p>
                      ) : (
                        <div className="max-h-60 overflow-y-auto grid grid-cols-4 sm:grid-cols-6 gap-2 pr-1">
                          {filteredLegendOptions.map((leg) => {
                            const isSelected = profile.avatarUrl === leg.image_url;
                            return (
                              <button
                                key={leg.id}
                                type="button"
                                onClick={() => {
                                  setProfile({ ...profile, avatarUrl: leg.image_url });
                                  setShowAvatarPicker(false);
                                }}
                                title={leg.name}
                                className={`group flex flex-col items-center gap-1 p-1 rounded-xl border transition-all cursor-pointer ${
                                  isSelected
                                    ? 'border-[#B45309] bg-[#B45309]/10 ring-2 ring-[#B45309]/40'
                                    : 'border-line bg-surface hover:border-[#B45309]/60'
                                }`}
                              >
                                <div className="w-12 h-12 rounded-full overflow-hidden bg-subtle shrink-0">
                                  <img
                                    src={leg.image_url}
                                    alt={leg.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover object-[50%_20%] scale-125 group-hover:scale-135 transition-transform"
                                  />
                                </div>
                                <span className="text-[10px] leading-tight text-ink-secondary text-center line-clamp-1 w-full">
                                  {leg.name.split(',')[0]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-ink-secondary">Nombre visible</label>
                    <input
                      type="text"
                      value={profile.displayName}
                      onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-subtle border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-ink-secondary">Discord (para que te contacten)</label>
                    <input
                      type="text"
                      value={profile.discordHandle}
                      onChange={(e) => setProfile({ ...profile, discordHandle: e.target.value })}
                      placeholder="Ej. xdavider"
                      className="w-full px-3 py-2 rounded-lg bg-subtle border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-ink-secondary">Notas de entrega / zona</label>
                    <input
                      type="text"
                      value={profile.contactNotes}
                      onChange={(e) => setProfile({ ...profile, contactNotes: e.target.value })}
                      placeholder="Ej. Entrega en mano en A Coruña"
                      className="w-full px-3 py-2 rounded-lg bg-subtle border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profile.isPublic}
                      onChange={(e) => setProfile({ ...profile, isPublic: e.target.checked })}
                      className="accent-[#B45309] w-4 h-4"
                    />
                    <span>Permitir ver mi escaparate público (/u/{currentUsername || 'usuario'})</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPasswordForm((v) => !v)}
                      className="px-3 py-2 rounded-lg text-xs font-semibold border border-line bg-subtle hover:bg-line text-ink-primary flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound size={13} className="text-[#B45309]" />
                      <span>{showPasswordForm ? 'Ocultar contraseña' : 'Cambiar contraseña'}</span>
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Save size={13} />
                      <span>{savingProfile ? 'Guardando...' : 'Guardar perfil'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {showPasswordForm && (
                <form onSubmit={handleChangePassword} className="p-3.5 rounded-xl bg-subtle border border-line space-y-3">
                  <div className="flex items-center gap-2">
                    <KeyRound size={14} className="text-[#B45309]" />
                    <h4 className="text-xs font-bold text-ink-primary">Cambiar mi contraseña</h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Contraseña actual"
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-line text-xs text-ink-primary outline-none focus:border-[#B45309]"
                    />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva contraseña (mín. 6)"
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-line text-xs text-ink-primary outline-none focus:border-[#B45309]"
                    />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repetir nueva contraseña"
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-line text-xs text-ink-primary outline-none focus:border-[#B45309]"
                    />
                  </div>
                  {pwChangeErr && <p className="text-xs font-medium text-[#B91C1C]">{pwChangeErr}</p>}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-emerald-600">{pwChangeMsg}</span>
                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Save size={12} />
                      <span>{changingPassword ? 'Actualizando...' : 'Actualizar contraseña'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {isAdmin && showCreateBox && (
            <form onSubmit={handleCreateCommunity} className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl bg-subtle border border-line">
              <input
                type="text"
                value={newCommName}
                onChange={(e) => setNewCommName(e.target.value)}
                placeholder="Nombre (ej. Riftbound Vilagarcía)"
                className="px-3 py-2 rounded-lg bg-surface border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                required
              />
              <input
                type="text"
                value={newCommCity}
                onChange={(e) => setNewCommCity(e.target.value)}
                placeholder="Ciudad (opcional)"
                className="px-3 py-2 rounded-lg bg-surface border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCommDesc}
                  onChange={(e) => setNewCommDesc(e.target.value)}
                  placeholder="Descripción breve"
                  className="flex-1 px-3 py-2 rounded-lg bg-surface border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                />
                <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#B45309] text-white hover:bg-[#92400E] cursor-pointer shrink-0">
                  Crear
                </button>
              </div>
            </form>
          )}

          {showAdminInvites && isAdmin && (
            <div className="p-3.5 rounded-xl bg-subtle border border-[#FDE68A] dark:border-amber-700/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-primary">
                    Invitaciones de registro (1 solo uso)
                  </h3>
                  <p className="text-[11px] text-ink-secondary">
                    El nombre que indiques se guardará en el campo <code className="font-mono">informacion</code> del usuario al registrarse.
                  </p>
                </div>
              </div>
              <form onSubmit={handleCreateInvite} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newInviteLabel}
                  onChange={(e) => setNewInviteLabel(e.target.value)}
                  placeholder="Nombre para identificarle (ej. JAVIER ZAPA)"
                  className="flex-1 px-3 py-2 rounded-lg bg-surface border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                  required
                />
                <button
                  type="submit"
                  disabled={creatingInvite}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#B45309] text-white hover:bg-[#92400E] cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {creatingInvite ? 'Generando...' : 'Generar invitación'}
                </button>
              </form>
              {inviteErr && <p className="text-xs font-medium text-[#B91C1C]">{inviteErr}</p>}
              {loadingInvites ? (
                <p className="text-xs text-ink-muted">Cargando invitaciones...</p>
              ) : invitesList.length === 0 ? (
                <p className="text-xs text-ink-muted">No hay invitaciones generadas todavía.</p>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {invitesList.map((inv) => {
                    const isUsed = Boolean(inv.used_at);
                    return (
                      <div
                        key={inv.id}
                        className={`px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                          isUsed
                            ? 'bg-surface/50 border-line opacity-70'
                            : 'bg-surface border-[#FDE68A] dark:border-amber-700/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-ink-primary">{inv.label}</span>
                          <span className="mx-2 font-mono font-semibold text-[#B45309]">{inv.code}</span>
                          {isUsed ? (
                            <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                              Usado por @{inv.used_by_username || 'usuario'}
                            </span>
                          ) : (
                            <span className="text-[11px] text-ink-muted">Disponible</span>
                          )}
                        </div>
                        {!isUsed && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(inv.code);
                                setCopiedInviteId(inv.id);
                                setTimeout(() => setCopiedInviteId(null), 1800);
                              }}
                              className="px-2 py-1 rounded border border-line bg-subtle hover:bg-line text-ink-primary flex items-center gap-1 cursor-pointer"
                            >
                              {copiedInviteId === inv.id ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                              <span>{copiedInviteId === inv.id ? 'Copiado' : 'Copiar'}</span>
                            </button>
                            <button
                              type="button"
                              title="Eliminar invitación"
                              onClick={() => handleDeleteInvite(inv.id)}
                              className="p-1 rounded border border-line hover:border-red-400 text-ink-muted hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {commActionMsg && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
              {commActionMsg}
            </div>
          )}
          {commActionErr && (
            <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium">
              {commActionErr}
            </div>
          )}

          {showJoinBox && (
            <form onSubmit={handleJoinCommunity} className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-subtle border border-line">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Código de invitación (ej. RB-XYZ-123)"
                className="flex-1 px-3 py-2 rounded-lg bg-surface border border-line text-sm text-ink-primary font-mono uppercase outline-none focus:border-[#B45309]"
                required
              />
              <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#B45309] text-white hover:bg-[#92400E] cursor-pointer">
                Unirme
              </button>
            </form>
          )}
        </section>

        {/* Community Selector */}
        {loadingCommunities ? (
          <div className="text-xs text-ink-muted px-1">Cargando comunidades...</div>
        ) : communities.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-ink-primary">Aún no perteneces a ninguna comunidad</h3>
              <p className="text-xs text-ink-secondary mt-0.5">
                Únete con un clic a la comunidad local para ver cartas a la venta, wishlists y matches.
              </p>
            </div>
            <button
              type="button"
              disabled={joiningCoruna}
              onClick={handleJoinCoruna}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <MapPin size={14} />
              <span>{joiningCoruna ? 'Uniéndote...' : 'Unirse a Riftbound A Coruña'}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {communities.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedCommunityId('')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${selectedCommunityId === ''
                    ? 'bg-[#B45309] text-white'
                    : 'bg-surface border border-line text-ink-secondary hover:text-ink-primary'
                  }`}
              >
                Todas ({communities.length})
              </button>
            )}
            {communities.map((comm) => (
              <div
                key={comm.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${selectedCommunityId === comm.id
                    ? 'bg-[#FFFBEB] dark:bg-amber-950/50 border-[#B45309] text-[#92400E] dark:text-amber-300'
                    : 'bg-surface border-line text-ink-secondary'
                  }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCommunityId(comm.id)}
                  className="cursor-pointer flex items-center gap-1"
                >
                  {comm.city && <MapPin size={11} />}
                  <span>{comm.name}</span>
                  <span className="opacity-70">({comm.member_count})</span>
                </button>
                {comm.my_role !== 'owner' && comm.slug !== 'riftbound-a-coruna' && comm.name?.toLowerCase() !== 'riftbound a coruña' && (
                  <button
                    type="button"
                    title="Salir de la comunidad"
                    onClick={() => handleLeaveCommunity(comm.id, comm.name)}
                    className="p-0.5 rounded hover:bg-red-50 text-ink-muted hover:text-red-600 cursor-pointer"
                  >
                    <LogOut size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Sub-Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <button
            type="button"
            onClick={() => setSubTab('members')}
            className={`px-2 py-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transition-colors ${subTab === 'members'
                ? 'bg-[#B45309] text-white'
                : 'bg-surface border border-line text-ink-secondary hover:text-ink-primary'
              }`}
          >
            <UserCheck size={14} className="shrink-0" />
            <span className="truncate">Miembros</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('tracker')}
            className={`px-2 py-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transition-colors ${subTab === 'tracker'
                ? 'bg-[#B45309] text-white'
                : 'bg-surface border border-line text-ink-secondary hover:text-ink-primary'
              }`}
          >
            <Search size={14} className="shrink-0" />
            <span className="truncate">Rastreador</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('matches')}
            className={`px-2 py-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transition-colors ${subTab === 'matches'
                ? 'bg-[#B45309] text-white'
                : 'bg-surface border border-line text-ink-secondary hover:text-ink-primary'
              }`}
          >
            <ArrowRightLeft size={14} className="shrink-0" />
            <span className="truncate">Matches</span>
          </button>
        </div>

        {/* TAB 1: CARD TRACKER */}
        {subTab === 'tracker' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Card Picker */}
            <div className="lg:col-span-5 bg-surface border border-line rounded-2xl p-4 space-y-3">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder="Busca una carta por nombre o código..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-subtle border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                />
              </div>
              <div className="max-h-[460px] overflow-y-auto grid grid-cols-3 gap-2 pr-1">
                {filteredCards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => loadCardMarket(c, selectedCommunityId, true)}
                    title={c.name}
                    aria-label={c.name}
                    className={`group relative aspect-[63/88] rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-subtle ${selectedCard?.id === c.id
                      ? 'border-[#B45309] ring-2 ring-[#B45309]/40'
                      : 'border-line hover:border-[#B45309]/60'
                      }`}
                  >
                    {c.image_url ? (
                      <img
                        src={c.image_url}
                        alt={c.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-1.5 text-center text-[11px] font-semibold text-ink-secondary">
                        {c.name}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Market Results for Selected Card */}
            <div ref={cardResultsRef} className="lg:col-span-7 bg-surface border border-line rounded-2xl p-4 sm:p-5">
              {!selectedCard ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-ink-muted gap-2">
                  <Sparkles className="w-8 h-8 text-[#B45309]/60" />
                  <p className="text-sm">
                    Selecciona una carta <span className="hidden lg:inline">a la izquierda</span><span className="lg:hidden">arriba</span> para ver quién la vende o la busca en tus comunidades.
                  </p>
                </div>
              ) : loadingCardMarket ? (
                <div className="h-full min-h-[260px] flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full border-4 border-[#B45309]/20 border-t-[#B45309] animate-spin" />
                </div>
              ) : cardMarket ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-3 pb-3 border-b border-line">
                    {cardMarket.card.image_url && (
                      <img src={cardMarket.card.image_url} alt={cardMarket.card.name} className="w-12 h-16 object-cover rounded-lg border border-line" />
                    )}
                    <div>
                      <h3 className="text-base font-bold text-ink-primary">{cardMarket.card.name}</h3>
                      <p className="text-xs text-ink-secondary">
                        {cardMarket.card.rarity} · {cardMarket.card.set_name}
                      </p>
                    </div>
                  </div>

                  {/* Sellers */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Tag size={13} /> A la venta ({cardMarket.sellers.length})
                    </h4>
                    {cardMarket.sellers.length === 0 ? (
                      <p className="text-xs text-ink-muted">Nadie en tus comunidades la tiene marcada a la venta ahora mismo.</p>
                    ) : (
                      <div className="space-y-2">
                        {cardMarket.sellers.map((s) => (
                          <div key={s.userId} className="p-3 rounded-xl bg-subtle border border-line flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-ink-primary">
                                {s.displayName} <span className="text-xs text-ink-muted font-normal">@{s.username}</span>
                              </div>
                              <div className="text-xs text-ink-secondary">
                                {s.saleTotal} ud(s) ({s.saleNormal > 0 ? `${s.saleNormal} N` : ''}{s.saleNormal > 0 && s.saleFoil > 0 ? ' · ' : ''}{s.saleFoil > 0 ? `${s.saleFoil} Foil` : ''})
                                {' · '}{s.sharedCommunities.join(', ')}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {s.discordHandle && (
                                <button
                                  type="button"
                                  onClick={() => copyText(s.discordHandle, `sell-${s.userId}`)}
                                  className="px-2.5 py-1 rounded-lg bg-surface border border-line text-xs font-medium text-ink-primary flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedDiscord === `sell-${s.userId}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                  <span>{s.discordHandle}</span>
                                </button>
                              )}
                              <a
                                href={`/u/${encodeURIComponent(s.username)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => handleOpenShowcase(e, s.username)}
                                className="px-2.5 py-1 rounded-lg bg-[#B45309] text-white text-xs font-semibold flex items-center gap-1"
                              >
                                <span>Escaparate</span>
                                <ExternalLink size={11} />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Buyers */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                      <BookmarkCheck size={13} /> La buscan ({cardMarket.buyers.length})
                    </h4>
                    {cardMarket.buyers.length === 0 ? (
                      <p className="text-xs text-ink-muted">Nadie en tus comunidades la tiene en su wishlist.</p>
                    ) : (
                      <div className="space-y-2">
                        {cardMarket.buyers.map((b) => (
                          <div key={b.userId} className="p-3 rounded-xl bg-subtle border border-line flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-ink-primary">
                                {b.displayName} <span className="text-xs text-ink-muted font-normal">@{b.username}</span>
                              </div>
                              <div className="text-xs text-ink-secondary">
                                Busca {b.quantity} ud(s){b.notes ? ` · "${b.notes}"` : ''} · {b.sharedCommunities.join(', ')}
                              </div>
                            </div>
                            {b.discordHandle && (
                              <button
                                type="button"
                                onClick={() => copyText(b.discordHandle, `buy-${b.userId}`)}
                                className="px-2.5 py-1 rounded-lg bg-surface border border-line text-xs font-medium text-ink-primary flex items-center gap-1 cursor-pointer"
                              >
                                {copiedDiscord === `buy-${b.userId}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                <span>{b.discordHandle}</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* TAB 2: AUTOMATIC MATCHES */}
        {subTab === 'matches' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => fetchMatches(selectedCommunityId, true)}
                disabled={loadingMatches}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-line bg-surface hover:bg-subtle text-ink-primary flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} className={loadingMatches ? 'animate-spin' : ''} />
                <span>Actualizar matches</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* To Buy */}
              <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                  <BookmarkCheck size={16} className="text-blue-600" />
                  <span>En tu Wishlist y amigos la venden ({matches.toBuy.length})</span>
                </h3>
                {loadingMatches ? (
                  <p className="text-xs text-ink-muted">Buscando coincidencias...</p>
                ) : matches.toBuy.length === 0 ? (
                  <p className="text-xs text-ink-muted">Sin coincidencias de compra ahora mismo.</p>
                ) : (
                  <div className="space-y-2">
                    {matches.toBuy.map((m, idx) => (
                      <div key={`${m.card.id}-${m.seller.userId}-${idx}`} className="p-3 rounded-xl bg-subtle border border-line flex items-center gap-3">
                        {m.card.image_url && (
                          <img src={m.card.image_url} alt={m.card.name} className="w-10 h-14 object-cover rounded border border-line shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-ink-primary truncate">{m.card.name}</div>
                          <div className="text-xs text-ink-secondary">
                            Buscas {m.wantedQty} · <b>{m.seller.displayName}</b> vende {m.seller.saleTotal}
                          </div>
                        </div>
                        <a
                          href={`/u/${encodeURIComponent(m.seller.username)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => handleOpenShowcase(e, m.seller.username)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#B45309] text-white text-xs font-semibold shrink-0"
                        >
                          Ver
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* To Sell */}
              <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                  <Tag size={16} className="text-emerald-600" />
                  <span>Tú la vendes y amigos la buscan ({matches.toSell.length})</span>
                </h3>
                {loadingMatches ? (
                  <p className="text-xs text-ink-muted">Buscando coincidencias...</p>
                ) : matches.toSell.length === 0 ? (
                  <p className="text-xs text-ink-muted">Sin coincidencias de venta ahora mismo.</p>
                ) : (
                  <div className="space-y-2">
                    {matches.toSell.map((m, idx) => (
                      <div key={`${m.card.id}-${m.buyer.userId}-${idx}`} className="p-3 rounded-xl bg-subtle border border-line flex items-center gap-3">
                        {m.card.image_url && (
                          <img src={m.card.image_url} alt={m.card.name} className="w-10 h-14 object-cover rounded border border-line shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-ink-primary truncate">{m.card.name}</div>
                          <div className="text-xs text-ink-secondary">
                            Vendes {m.mySaleTotal} · <b>{m.buyer.displayName}</b> busca {m.buyer.wantedQty}
                          </div>
                        </div>
                        {m.buyer.discordHandle && (
                          <button
                            type="button"
                            onClick={() => copyText(m.buyer.discordHandle, `ms-${idx}`)}
                            className="px-2.5 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-ink-primary flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedDiscord === `ms-${idx}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                            <span>{m.buyer.discordHandle}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MEMBERS */}
        {subTab === 'members' && (
          <div className="space-y-4">
            {/* Members Directory */}
            <div className="space-y-4">
              {isAdmin && (
                <div className="bg-surface border border-[#FDE68A] dark:border-amber-700/60 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <KeyRound size={15} className="text-[#B45309]" />
                    <h3 className="text-sm font-bold text-ink-primary">Admin: Generar código de recuperación</h3>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Si un jugador olvidó su contraseña, genera un código temporal de 30 minutos y pásaselo por Discord. No afecta a su colección.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={adminResetTarget}
                      onChange={(e) => setAdminResetTarget(e.target.value)}
                      placeholder="Usuario (ej. juan_tcg)"
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-subtle border border-line text-sm text-ink-primary outline-none focus:border-[#B45309]"
                    />
                    <button
                      type="button"
                      disabled={adminResetLoading}
                      onClick={() => handleGenerateResetToken(adminResetTarget)}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white cursor-pointer disabled:opacity-50"
                    >
                      {adminResetLoading ? 'Generando...' : 'Generar código'}
                    </button>
                  </div>
                  {adminResetErr && (
                    <p className="text-xs font-medium text-[#B91C1C]">{adminResetErr}</p>
                  )}
                  {adminResetResult && (
                    <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-700/60 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#92400E] dark:text-amber-200">
                        Código para <strong>@{adminResetResult.username}</strong>:{' '}
                        <span className="font-mono font-bold text-sm">{adminResetResult.code}</span>{' '}
                        <span className="opacity-80">(caduca en 30 min)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(adminResetResult.code);
                          setCopiedResetCode(true);
                          setTimeout(() => setCopiedResetCode(false), 2000);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-surface border border-line text-xs font-semibold text-ink-primary flex items-center gap-1 cursor-pointer"
                      >
                        {copiedResetCode ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        <span>{copiedResetCode ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-ink-primary">Miembros ({members.length})</h3>
              {loadingMembers ? (
                <p className="text-xs text-ink-muted">Cargando miembros...</p>
              ) : members.length === 0 ? (
                <p className="text-xs text-ink-muted">Todavía no hay otros miembros en tus comunidades. ¡Comparte el código de invitación!</p>
              ) : (
                <div className="space-y-2">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMember(m)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedMember(m);
                        }
                      }}
                      className="p-3 rounded-xl bg-subtle border border-line hover:border-[#B45309]/60 transition-colors flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-surface border border-line overflow-hidden shrink-0 flex items-center justify-center">
                          {m.avatarUrl ? (
                            <img
                              src={m.avatarUrl}
                              alt={m.displayName}
                              className="w-full h-full object-cover object-[50%_20%] scale-125"
                            />
                          ) : (
                            <User size={18} className="text-ink-muted" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-ink-primary truncate">
                            {m.displayName} <span className="text-xs text-ink-muted font-normal">@{m.username}</span>
                          </div>
                          <div className="text-xs text-ink-secondary">
                            {m.saleCount ?? m.manualSaleCount ?? 0} productos a la venta · {m.wishlistCount} en wishlist
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleGenerateResetToken(m.username)}
                            disabled={adminResetLoading}
                            title={`Generar código de recuperación para @${m.username}`}
                            className="px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-[#B45309] text-xs font-medium text-ink-primary flex items-center gap-1 cursor-pointer"
                          >
                            <KeyRound size={12} className="text-[#B45309]" />
                            <span>Reset clave</span>
                          </button>
                        )}
                        {m.discordHandle && (
                          <button
                            type="button"
                            onClick={() => copyText(m.discordHandle, `mem-${m.id}`)}
                            className="px-2.5 py-1 rounded-lg bg-surface border border-line text-xs font-medium text-ink-primary flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedDiscord === `mem-${m.id}` ? <Check size={12} className="text-emerald-600" /> : <DiscordIcon size={13} className="text-[#5865F2]" />}
                            <span>{m.discordHandle}</span>
                          </button>
                        )}
                        {m.isPublic && (
                          <a
                            href={`/u/${encodeURIComponent(m.username)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => handleOpenShowcase(e, m.username)}
                            className="px-2.5 py-1 rounded-lg bg-[#B45309] text-white text-xs font-semibold flex items-center gap-1"
                          >
                            <span>Escaparate</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Member Profile Modal */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="w-full max-w-md bg-surface border border-line rounded-2xl p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 rounded-full bg-subtle border-2 border-[#B45309]/40 overflow-hidden shrink-0 flex items-center justify-center">
                  {selectedMember.avatarUrl ? (
                    <img
                      src={selectedMember.avatarUrl}
                      alt={selectedMember.displayName}
                      className="w-full h-full object-cover object-[50%_20%] scale-125"
                    />
                  ) : (
                    <User size={24} className="text-ink-muted" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-ink-primary truncate">{selectedMember.displayName}</h3>
                  <p className="text-xs text-ink-muted truncate">@{selectedMember.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Cerrar perfil"
                className="p-1.5 rounded-lg border border-line bg-subtle hover:bg-line text-ink-secondary hover:text-ink-primary cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {Array.isArray(selectedMember.sharedCommunities) && selectedMember.sharedCommunities.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedMember.sharedCommunities.map((commName) => (
                  <span
                    key={commName}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-700/60 text-[#92400E] dark:text-amber-300 text-xs font-semibold"
                  >
                    <MapPin size={11} />
                    <span>{commName}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-2.5 p-3.5 rounded-xl bg-subtle border border-line text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink-secondary">Discord</span>
                {selectedMember.discordHandle ? (
                  <button
                    type="button"
                    onClick={() => copyText(selectedMember.discordHandle, `modal-mem-${selectedMember.id}`)}
                    className="px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-[#B45309] font-medium text-ink-primary flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedDiscord === `modal-mem-${selectedMember.id}` ? (
                      <Check size={12} className="text-emerald-600" />
                    ) : (
                      <DiscordIcon size={13} className="text-[#5865F2]" />
                    )}
                    <span>{selectedMember.discordHandle}</span>
                  </button>
                ) : (
                  <span className="text-ink-muted italic">Sin especificar</span>
                )}
              </div>

              <div className="space-y-1 pt-2 border-t border-line">
                <span className="font-semibold text-ink-secondary block">Notas de entrega / zona</span>
                <p className="text-ink-primary leading-relaxed">
                  {selectedMember.contactNotes ? selectedMember.contactNotes : <span className="text-ink-muted italic">Sin notas de entrega</span>}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="p-2.5 rounded-xl bg-subtle border border-line">
                <div className="text-base font-bold text-ink-primary">{selectedMember.saleCount ?? selectedMember.manualSaleCount ?? 0}</div>
                <div className="text-[11px] text-ink-secondary">Productos a la venta</div>
              </div>
              <div className="p-2.5 rounded-xl bg-subtle border border-line">
                <div className="text-base font-bold text-ink-primary">{selectedMember.wishlistCount ?? 0}</div>
                <div className="text-[11px] text-ink-secondary">En wishlist</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    handleGenerateResetToken(selectedMember.username);
                    setSelectedMember(null);
                  }}
                  disabled={adminResetLoading}
                  className="px-3 py-2 rounded-xl bg-subtle border border-line hover:border-[#B45309] text-xs font-semibold text-ink-primary flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound size={13} className="text-[#B45309]" />
                  <span>Reset clave</span>
                </button>
              )}
              {selectedMember.isPublic && (
                <a
                  href={`/u/${encodeURIComponent(selectedMember.username)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => handleOpenShowcase(e, selectedMember.username)}
                  className="px-4 py-2 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Ver escaparate público</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
