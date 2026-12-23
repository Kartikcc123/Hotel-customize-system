import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { api, type HotelSummary, type PublicHotelData } from './lib/api';
import { StorefrontApp } from './components/storefront/StorefrontApp';
import { AdminStudioApp } from './components/admin/AdminStudioApp';

export default function App() {
  const [routeMode, setRouteMode] = useState<'storefront' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'storefront'
  );
  const [hotels, setHotels] = useState<HotelSummary[]>([]);
  const [activeHotelId, setActiveHotelId] = useState<string>('');
  const [publicData, setPublicData] = useState<PublicHotelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Tier 1 Google Maps Demo Key Quota Banner listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Sync browser back/forward navigation between `/` and `/admin`
  useEffect(() => {
    const onPopState = () => {
      setRouteMode(window.location.pathname.startsWith('/admin') ? 'admin' : 'storefront');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateMode = useCallback((mode: 'storefront' | 'admin') => {
    const targetPath = mode === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRouteMode(mode);
    window.scrollTo({ top: 0 });
  }, []);

  const fetchPublicHotel = useCallback(async (hotelId: string) => {
    if (!hotelId) return;
    const data = await api.getPublicHotel(hotelId);
    setPublicData(data);
  }, []);

  const fetchHotelsList = useCallback(
    async (selectId?: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.listHotels();
        setHotels(res.hotels);
        const chosenId =
          selectId ||
          (activeHotelId && res.hotels.some((h) => h.id === activeHotelId) ? activeHotelId : null) ||
          res.hotels.find((h) => h.id === 'hotel-suryagarh-jaipur')?.id ||
          res.hotels[0]?.id ||
          '';
        if (chosenId) {
          setActiveHotelId(chosenId);
          await fetchPublicHotel(chosenId);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to AtithiOS hospitality server');
      } finally {
        setLoading(false);
      }
    },
    [activeHotelId, fetchPublicHotel]
  );

  useEffect(() => {
    fetchHotelsList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSwitchHotel = async (newHotelId: string) => {
    setActiveHotelId(newHotelId);
    setLoading(true);
    try {
      await fetchPublicHotel(newHotelId);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact Sticky Amber Top Bar when Google Maps demo quota is reached */}
      {mapsQuotaExceeded ? (
        <div className="sticky top-0 z-50 bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              This Google Maps Platform demo key has reached its quota. To remove this limit, add your own Google Cloud
              API key.{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noreferrer"
                className="underline font-semibold"
              >
                Learn how to switch to your own key
              </a>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            aria-label="Dismiss Maps quota notice"
            className="p-1 hover:bg-amber-200 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      {routeMode === 'admin' ? (
        <AdminStudioApp
          activeHotelId={activeHotelId}
          hotels={hotels}
          onSwitchHotel={handleSwitchHotel}
          onHotelsChanged={fetchHotelsList}
          onPublishedLive={async () => {
            if (activeHotelId) await fetchPublicHotel(activeHotelId);
          }}
          onViewLiveSite={() => navigateMode('storefront')}
        />
      ) : loadError ? (
        <div className="flex-1 flex items-center justify-center p-6 bg-stone-50">
          <div className="max-w-md w-full bg-white border border-stone-200 rounded-lg p-6 text-center space-y-3">
            <h1 className="text-xl font-semibold text-stone-900">Starting Hospitality Server</h1>
            <p className="text-sm text-stone-600">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchHotelsList()}
              className="px-5 py-2 bg-stone-900 text-white text-xs font-medium rounded-md"
            >
              Retry Connection
            </button>
          </div>
        </div>
      ) : loading || !publicData ? (
        <div className="flex-1 flex items-center justify-center bg-[#FAF7F2] text-stone-700 gap-2.5 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          Preparing your heritage property experience...
        </div>
      ) : (
        <StorefrontApp
          key={publicData.hotel.id + publicData.hotel.updatedAt}
          data={publicData}
          hotels={hotels}
          onSwitchHotel={handleSwitchHotel}
          onOpenAdmin={() => navigateMode('admin')}
        />
      )}
    </div>
  );
}
