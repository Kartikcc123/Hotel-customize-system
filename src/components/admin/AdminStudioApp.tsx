import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  Building2,
  Calendar,
  Compass,
  ExternalLink,
  FileCode2,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Palette,
  Plug,
  Plus,
  Settings,
  Shield,
  Sparkles,
  Tag,
  Target,
  UserCheck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { api, type HotelSummary } from '../../lib/api';
import type { AuthSessionResponse, AuthUser, Hotel, HotelBundle, SitePage } from '../../types/platform';
import { AdminAuthGate } from './AdminAuthGate';
import { RegionalDesignStudio } from './RegionalDesignStudio';
import { VisualWebsiteBuilder } from './VisualWebsiteBuilder';
import {
  BookingManagementView,
  FrontDeskView,
  GuestCRMView,
  HousekeepingView,
  LeadManagementView,
  ReservationsCalendarView,
  RestaurantManagementView,
  RoomManagementView,
} from './OperationsAndCRMModules';
import {
  AnalyticsAndStrategyView,
  CreatePropertyWizardModal,
  IntegrationsAndSettingsView,
  MarketingAutomationView,
  MediaLibraryAIView,
  OffersAndCouponsView,
  ReviewsView,
  SeoAndLanguagesView,
  StaffManagementView,
} from './MarketingMediaAnalyticsAI';

type AdminModuleId =
  | 'dashboard'
  | 'website_studio'
  | 'regional_design'
  | 'theme_management'
  | 'page_builder'
  | 'rooms'
  | 'bookings'
  | 'calendar'
  | 'crm'
  | 'leads'
  | 'front_desk'
  | 'housekeeping'
  | 'restaurant'
  | 'offers'
  | 'marketing'
  | 'media'
  | 'reviews'
  | 'analytics'
  | 'staff'
  | 'seo'
  | 'integrations'
  | 'settings';

interface AdminStudioAppProps {
  activeHotelId: string;
  hotels: HotelSummary[];
  onSwitchHotel: (hotelId: string) => void;
  onHotelsChanged: (selectHotelId?: string) => Promise<void>;
  onPublishedLive: () => Promise<void>;
  onViewLiveSite: () => void;
}

const SIDEBAR_GROUPS: Array<{
  group: string;
  items: Array<{ id: AdminModuleId; label: string; icon: React.FC<{ className?: string }> }>;
}> = [
  {
    group: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'analytics', label: 'Analytics & AI Strategy', icon: BarChart3 },
    ],
  },
  {
    group: 'Design & Website',
    items: [
      { id: 'regional_design', label: 'Regional Design Studio', icon: Compass },
      { id: 'website_studio', label: 'Website Studio', icon: Layers },
      { id: 'theme_management', label: 'Theme Management', icon: Palette },
      { id: 'page_builder', label: 'Page Builder', icon: FileCode2 },
      { id: 'media', label: 'Media & AI Studio', icon: ImageIcon },
    ],
  },
  {
    group: 'Reservations & Operations',
    items: [
      { id: 'rooms', label: 'Room Management', icon: BedDouble },
      { id: 'bookings', label: 'Booking Management', icon: FolderKanban },
      { id: 'calendar', label: 'Reservations Calendar', icon: Calendar },
      { id: 'front_desk', label: 'Front Desk', icon: UserCheck },
      { id: 'housekeeping', label: 'Housekeeping', icon: Building2 },
      { id: 'restaurant', label: 'Restaurant Management', icon: Utensils },
    ],
  },
  {
    group: 'CRM & Growth',
    items: [
      { id: 'crm', label: 'Guest CRM', icon: Users },
      { id: 'leads', label: 'Lead Management', icon: Target },
      { id: 'offers', label: 'Offers & Packages', icon: Tag },
      { id: 'marketing', label: 'Marketing Automation', icon: Mail },
      { id: 'reviews', label: 'Reviews & Feedback', icon: MessageSquare },
    ],
  },
  {
    group: 'System & Multi-Tenant',
    items: [
      { id: 'staff', label: 'Staff & Permissions', icon: Shield },
      { id: 'seo', label: 'SEO & Languages', icon: Globe },
      { id: 'integrations', label: 'Integrations', icon: Plug },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const AdminStudioApp: React.FC<AdminStudioAppProps> = ({
  activeHotelId,
  hotels,
  onSwitchHotel,
  onHotelsChanged,
  onPublishedLive,
  onViewLiveSite,
}) => {
  const [session, setSession] = useState<AuthSessionResponse | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeModule, setActiveModule] = useState<AdminModuleId>('dashboard');
  const [bundle, setBundle] = useState<HotelBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickRenameOpen, setQuickRenameOpen] = useState(false);
  const [quickRenameValue, setQuickRenameValue] = useState('');
  const [quickCityValue, setQuickCityValue] = useState('');
  const [quickRenameNotice, setQuickRenameNotice] = useState<string | null>(null);

  const loadSession = async () => {
    setLoading(true);
    try {
      const sess = await api.getSession();
      setSession(sess);
      setUser(sess.authenticated ? sess.user : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check auth session');
    } finally {
      setLoading(false);
    }
  };

  const loadBundle = async (hotelId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAdminBundle(hotelId);
      setBundle(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load hotel admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  useEffect(() => {
    if (user && activeHotelId) {
      loadBundle(activeHotelId);
    }
  }, [user, activeHotelId]);

  useEffect(() => {
    if (bundle?.hotel?.name) {
      document.title = `${bundle.hotel.name} — Admin Studio`;
    }
  }, [bundle?.hotel?.name]);

  const handleSaveHotel = async (patch: Partial<Hotel>) => {
    if (!bundle) return;
    setSaving(true);
    try {
      const res = await api.updateHotel(bundle.hotel.id, patch as Record<string, unknown>);
      await loadBundle(bundle.hotel.id);
      await onHotelsChanged();
      await onPublishedLive();
      if (res.renamed || res.cityChanged) {
        const parts: string[] = [];
        if (res.renamed) parts.push(`hotel name to "${res.hotel.name}"`);
        if (res.cityChanged) parts.push(`city to "${res.hotel.city}"`);
        setQuickRenameNotice(
          `Updated ${parts.join(' and ')} across header, footer, main sections, address, SEO, and all ${res.hotel.publishedPages.length} pages (${res.replacedCount ?? 0} updates).`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraftPages = async (pages: SitePage[]) => {
    await handleSaveHotel({ draftPages: pages });
  };

  const handlePublish = async (label: string) => {
    if (!bundle) return;
    setSaving(true);
    try {
      await api.publishHotel(bundle.hotel.id, label);
      await loadBundle(bundle.hotel.id);
      await onPublishedLive();
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!bundle) return;
    setSaving(true);
    try {
      await api.restoreVersion(bundle.hotel.id, versionId);
      await loadBundle(bundle.hotel.id);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await api.signOut();
    setUser(null);
    await loadSession();
  };

  if (loading && !session) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center text-sm text-stone-600 gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Verifying Auth.js session...
      </div>
    );
  }

  if (session && !user) {
    return (
      <AdminAuthGate
        session={session}
        onAuthenticated={(authUser) => {
          setUser(authUser);
          setSession({ ...session, authenticated: true, needsAdminSetup: false, user: authUser });
        }}
        onBackToSite={onViewLiveSite}
      />
    );
  }

  const renderDashboardOverview = (b: HotelBundle) => {
    const activeRes = b.reservations.filter((r) => r.status !== 'Cancelled');
    const revenue = activeRes.reduce((s, r) => s + r.totalAmount, 0);
    const readyRooms = b.housekeeping.filter((h) => h.status === 'Ready').length;
    const newLeads = b.leads.filter((l) => l.status === 'New' || l.status === 'Follow-up').length;

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest text-amber-800 font-medium">
                {b.hotel.state} Cultural Theme Active · {b.hotel.category}
              </div>
              <h1 className="text-2xl font-semibold text-stone-900 mt-0.5">{b.hotel.name} Command Center</h1>
              <p className="text-xs text-stone-500 mt-1">
                {b.hotel.city}, {b.hotel.state} · Domain: <span className="font-mono">{b.hotel.domain}</span> ·{' '}
                {b.hotel.publishedPages.length} live pages
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuickRenameValue(b.hotel.name);
                  setQuickCityValue(b.hotel.city);
                  setQuickRenameNotice(null);
                  setQuickRenameOpen((v) => !v);
                }}
                className="px-4 py-2 text-xs font-medium border border-amber-300 bg-amber-50 text-amber-950 rounded-md inline-flex items-center gap-1.5 hover:bg-amber-100"
              >
                <Settings className="w-3.5 h-3.5" />
                Change Hotel Name / City
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('regional_design')}
                className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md inline-flex items-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" />
                Open Regional Design Studio
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('website_studio')}
                className="px-4 py-2 text-xs font-medium border border-stone-300 text-stone-800 rounded-md inline-flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                Edit Website Sections
              </button>
            </div>
          </div>

          {quickRenameOpen ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmedName = quickRenameValue.trim();
                const trimmedCity = quickCityValue.trim();
                const nameChanged = Boolean(trimmedName && trimmedName !== b.hotel.name);
                const cityChanged = Boolean(trimmedCity && trimmedCity !== b.hotel.city);
                if (!nameChanged && !cityChanged) return;
                await handleSaveHotel({
                  ...(nameChanged ? { name: trimmedName } : {}),
                  ...(cityChanged ? { city: trimmedCity } : {}),
                });
                setQuickRenameOpen(false);
              }}
              className="p-4 bg-stone-50 border border-stone-200 rounded-md grid grid-cols-1 md:grid-cols-12 items-end gap-3 text-xs"
            >
              <div className="md:col-span-5">
                <label className="block font-medium text-stone-700 mb-1">
                  Hotel Name (Syncs Header, Footer, Hero & All Pages)
                </label>
                <input
                  required
                  type="text"
                  value={quickRenameValue}
                  onChange={(e) => setQuickRenameValue(e.target.value)}
                  placeholder="Enter hotel name..."
                  className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white text-stone-900"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block font-medium text-stone-700 mb-1">
                  City (Replaces Old City Across Whole Website)
                </label>
                <input
                  required
                  type="text"
                  value={quickCityValue}
                  onChange={(e) => setQuickCityValue(e.target.value)}
                  placeholder="Enter city name..."
                  className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white text-stone-900"
                />
              </div>
              <div className="md:col-span-3 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={
                    saving ||
                    ((!quickRenameValue.trim() || quickRenameValue.trim() === b.hotel.name) &&
                      (!quickCityValue.trim() || quickCityValue.trim() === b.hotel.city))
                  }
                  className="flex-1 px-4 py-2 bg-stone-900 text-white rounded-md font-medium disabled:opacity-50"
                >
                  {saving ? 'Updating...' : 'Update Everywhere'}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickRenameOpen(false)}
                  className="px-3 py-2 border border-stone-300 rounded-md text-stone-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {quickRenameNotice ? (
            <div className="px-4 py-2.5 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md">
              {quickRenameNotice}
            </div>
          ) : null}
        </div>

        {/* 4 Core KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-lg p-5">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Confirmed Revenue</div>
            <div className="text-2xl font-semibold text-stone-900 mt-1 tabular-nums">
              ₹{revenue.toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-stone-500 mt-1">{activeRes.length} active bookings</div>
          </div>
          <div className="bg-white border border-stone-200 rounded-lg p-5">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Suites Ready</div>
            <div className="text-2xl font-semibold text-stone-900 mt-1 tabular-nums">
              {readyRooms} / {b.housekeeping.length}
            </div>
            <div className="text-xs text-stone-500 mt-1">Housekeeping live board</div>
          </div>
          <div className="bg-white border border-stone-200 rounded-lg p-5">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Guest Profiles</div>
            <div className="text-2xl font-semibold text-stone-900 mt-1 tabular-nums">{b.guests.length}</div>
            <div className="text-xs text-stone-500 mt-1">8 CRM segments tracked</div>
          </div>
          <div className="bg-white border border-stone-200 rounded-lg p-5">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Open Event Leads</div>
            <div className="text-2xl font-semibold text-stone-900 mt-1 tabular-nums">{newLeads}</div>
            <div className="text-xs text-stone-500 mt-1">Weddings, Corporate & Direct</div>
          </div>
        </div>

        {/* Recent Reservations & Audit Trail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">Latest Reservations</h3>
              <button
                type="button"
                onClick={() => setActiveModule('bookings')}
                className="text-xs underline text-stone-600"
              >
                Manage All
              </button>
            </div>
            <div className="divide-y divide-stone-100 text-xs">
              {b.reservations.slice(0, 5).map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-stone-900">
                      {r.guestName} · <span className="text-stone-500">{r.roomTypeName}</span>
                    </div>
                    <div className="text-stone-500 tabular-nums">
                      {r.bookingRef} · {r.checkIn} → {r.checkOut} · {r.paymentMethod}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-semibold text-stone-900">₹{r.totalAmount.toLocaleString('en-IN')}</div>
                    <div className="text-stone-500">{r.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-stone-900">Recent Admin Activity</h3>
            <div className="space-y-2 text-xs">
              {b.auditLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="p-2.5 bg-stone-50 border border-stone-100 rounded">
                  <div className="font-medium text-stone-800">{log.action}</div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    {log.module} · {log.actor} · {new Date(log.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderModule = () => {
    if (!bundle) return null;
    const refresh = async () => {
      await loadBundle(bundle.hotel.id);
      await onPublishedLive();
    };

    switch (activeModule) {
      case 'dashboard':
        return renderDashboardOverview(bundle);
      case 'regional_design':
      case 'theme_management':
        return (
          <RegionalDesignStudio
            key={bundle.hotel.id + bundle.hotel.updatedAt}
            bundle={bundle}
            onSaveDraftHotel={handleSaveHotel}
            onPublish={handlePublish}
            saving={saving}
          />
        );
      case 'website_studio':
      case 'page_builder':
        return (
          <VisualWebsiteBuilder
            key={bundle.hotel.id + bundle.hotel.updatedAt}
            bundle={bundle}
            onSaveDraftPages={handleSaveDraftPages}
            onPublish={handlePublish}
            onRestoreVersion={handleRestoreVersion}
            saving={saving}
          />
        );
      case 'rooms':
        return <RoomManagementView bundle={bundle} onRefresh={refresh} />;
      case 'bookings':
        return <BookingManagementView bundle={bundle} onRefresh={refresh} />;
      case 'calendar':
        return <ReservationsCalendarView bundle={bundle} onRefresh={refresh} />;
      case 'crm':
        return <GuestCRMView bundle={bundle} onRefresh={refresh} />;
      case 'leads':
        return <LeadManagementView bundle={bundle} onRefresh={refresh} />;
      case 'front_desk':
        return <FrontDeskView bundle={bundle} onRefresh={refresh} />;
      case 'housekeeping':
        return <HousekeepingView bundle={bundle} onRefresh={refresh} />;
      case 'restaurant':
        return <RestaurantManagementView bundle={bundle} onRefresh={refresh} />;
      case 'offers':
        return <OffersAndCouponsView bundle={bundle} onRefresh={refresh} />;
      case 'marketing':
        return <MarketingAutomationView bundle={bundle} onRefresh={refresh} />;
      case 'media':
        return <MediaLibraryAIView bundle={bundle} onRefresh={refresh} />;
      case 'reviews':
        return <ReviewsView bundle={bundle} onRefresh={refresh} />;
      case 'analytics':
        return <AnalyticsAndStrategyView bundle={bundle} onRefresh={refresh} />;
      case 'staff':
        return <StaffManagementView bundle={bundle} onRefresh={refresh} />;
      case 'seo':
        return (
          <SeoAndLanguagesView
            key={bundle.hotel.id + bundle.hotel.updatedAt}
            bundle={bundle}
            onRefresh={refresh}
            onSaveHotel={handleSaveHotel}
          />
        );
      case 'integrations':
        return (
          <IntegrationsAndSettingsView
            key={bundle.hotel.id + bundle.hotel.updatedAt + 'integrations'}
            bundle={bundle}
            onRefresh={refresh}
            onSaveHotel={handleSaveHotel}
            mode="integrations"
          />
        );
      case 'settings':
        return (
          <IntegrationsAndSettingsView
            key={bundle.hotel.id + bundle.hotel.updatedAt + 'settings'}
            bundle={bundle}
            onRefresh={refresh}
            onSaveHotel={handleSaveHotel}
            mode="settings"
          />
        );
      default:
        return renderDashboardOverview(bundle);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 flex">
      {/* Mobile / Tablet Sidebar Backdrop */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Responsive Sidebar with All 22 Super Admin Modules */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-stone-950 text-stone-200 flex flex-col border-r border-stone-800 h-[100dvh] transition-transform duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-[0.2em] text-amber-400 font-medium">
              AtithiOS Super Admin
            </div>
            <div className="text-sm font-semibold text-white mt-0.5 truncate">
              {bundle?.hotel.name || 'Hospitality OS'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded text-stone-400 hover:text-white hover:bg-stone-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {SIDEBAR_GROUPS.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <div className="px-2.5 text-[10px] uppercase tracking-widest text-stone-500 font-semibold">
                {grp.group}
              </div>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-md text-xs flex items-center gap-2.5 transition-colors ${
                      active
                        ? 'bg-stone-800 text-white font-medium'
                        : 'text-stone-400 hover:text-white hover:bg-stone-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-stone-800 text-xs space-y-2">
          <div className="px-2 text-stone-400 truncate">
            {user?.name} · <span className="text-stone-500">{user?.role}</span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full px-2.5 py-1.5 rounded text-stone-300 hover:bg-stone-900 flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Multi-Tenant Property Switcher Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-stone-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 border border-stone-300 rounded-md text-stone-700 hover:bg-stone-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <label className="inline-flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-stone-500 font-medium">Active Property:</span>
              <select
                value={activeHotelId}
                onChange={(e) => onSwitchHotel(e.target.value)}
                className="px-2.5 sm:px-3 py-1.5 border border-stone-300 rounded-md bg-white font-medium text-stone-900 max-w-[180px] sm:max-w-[260px] truncate"
              >
                {hotels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} — {h.city}, {h.state}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="px-2.5 sm:px-3 py-1.5 border border-stone-300 rounded-md hover:bg-stone-50 inline-flex items-center gap-1 font-medium text-stone-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Property</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveModule('analytics')}
              className="px-2.5 sm:px-3 py-1.5 border border-amber-300 bg-amber-50 text-amber-900 rounded-md inline-flex items-center gap-1.5 font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Studio</span>
            </button>
            <button
              type="button"
              onClick={onViewLiveSite}
              className="px-3 sm:px-3.5 py-1.5 bg-stone-900 text-white rounded-md hover:bg-stone-800 inline-flex items-center gap-1.5 font-medium"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Live Hotel Website</span>
              <span className="sm:hidden">Live Site</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {error ? (
            <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-sm rounded-md mb-4">
              {error}
            </div>
          ) : null}
          {loading && !bundle ? (
            <div className="py-24 flex items-center justify-center gap-2 text-sm text-stone-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading hotel workspace...
            </div>
          ) : (
            renderModule()
          )}
        </main>
      </div>

      <CreatePropertyWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onCreated={async (newId) => {
          await onHotelsChanged(newId);
          setActiveModule('regional_design');
        }}
      />
    </div>
  );
};
