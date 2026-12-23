import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, Loader2, MapPin, Navigation, Search } from 'lucide-react';
import { api } from '../lib/api';

interface NearbyPlaceItem {
  id: string;
  name: string;
  address?: string;
  rating?: number;
  location: { lat: number; lng: number };
  googleMapsURI?: string;
}

interface HotelMapSectionProps {
  hotelName: string;
  city: string;
  state: string;
  address: string;
  coordinates: { lat: number; lng: number };
  primaryColor: string;
  accentColor: string;
}

const PlacesOverlay: React.FC<{
  hotelName: string;
  address: string;
  lat: number;
  lng: number;
  primaryColor: string;
  accentColor: string;
  searchCategory: string;
  onPlacesLoaded: (places: NearbyPlaceItem[]) => void;
}> = ({ hotelName, address, lat, lng, primaryColor, accentColor, searchCategory, onPlacesLoaded }) => {
  const placesLib = useMapsLibrary('places');
  const [nearby, setNearby] = useState<NearbyPlaceItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('hotel-pin');
  const onLoadedRef = useRef(onPlacesLoaded);
  onLoadedRef.current = onPlacesLoaded;
  const lastFetchedKeyRef = useRef<string>('');

  useEffect(() => {
    if (!placesLib || !placesLib.Place) return;
    const key = `${lat.toFixed(4)}:${lng.toFixed(4)}:${searchCategory}`;
    if (lastFetchedKeyRef.current === key) return;

    let cancelled = false;

    const fetchNearby = async () => {
      try {
        const res = await placesLib.Place.searchByText({
          textQuery: `${searchCategory} near ${lat},${lng}`,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'googleMapsURI'],
          locationBias: {
            center: { lat, lng },
            radius: 6000,
          },
          maxResultCount: 6,
        });
        if (cancelled) return;
        lastFetchedKeyRef.current = key;
        interface RawPlaceResult {
          id?: string;
          displayName?: string;
          formattedAddress?: string;
          rating?: number;
          location?: { lat: (() => number) | number; lng: (() => number) | number };
          googleMapsURI?: string;
        }
        const rawPlaces = ((res.places || []) as unknown as RawPlaceResult[]);
        const mapped: NearbyPlaceItem[] = rawPlaces
          .filter((p) => Boolean(p.location))
          .map((p) => ({
            id: p.id || Math.random().toString(36).slice(2),
            name: p.displayName || 'Local Landmark',
            address: p.formattedAddress || undefined,
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            location: {
              lat: typeof p.location!.lat === 'function' ? p.location!.lat() : Number(p.location!.lat),
              lng: typeof p.location!.lng === 'function' ? p.location!.lng() : Number(p.location!.lng),
            },
            googleMapsURI: p.googleMapsURI || undefined,
          }));
        setNearby(mapped);
        onLoadedRef.current(mapped);
      } catch (err) {
        if (cancelled) return;
        lastFetchedKeyRef.current = key;
        const msg = String(err);
        if (msg.includes('OVER_QUERY_LIMIT') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      }
    };

    void fetchNearby();
    return () => {
      cancelled = true;
    };
  }, [placesLib, lat, lng, searchCategory]);

  const activePlace = nearby.find((p) => p.id === selectedId);

  return (
    <>
      <AdvancedMarker
        position={{ lat, lng }}
        title={hotelName}
        onClick={() => setSelectedId('hotel-pin')}
      >
        <Pin background={primaryColor} borderColor="#ffffff" glyphColor="#ffffff" />
      </AdvancedMarker>

      {selectedId === 'hotel-pin' && (
        <InfoWindow position={{ lat, lng }} onCloseClick={() => setSelectedId(null)}>
          <div className="p-1 max-w-[220px]">
            <p className="font-semibold text-stone-900 text-sm">{hotelName}</p>
            <p className="text-xs text-stone-600 mt-0.5">{address}</p>
          </div>
        </InfoWindow>
      )}

      {nearby.map((place) => (
        <AdvancedMarker
          key={place.id}
          position={place.location}
          title={place.name}
          onClick={() => setSelectedId(place.id)}
        >
          <Pin background={accentColor} borderColor="#ffffff" glyphColor="#ffffff" scale={0.85} />
        </AdvancedMarker>
      ))}

      {activePlace && (
        <InfoWindow position={activePlace.location} onCloseClick={() => setSelectedId(null)}>
          <div className="p-1 max-w-[220px]">
            <p className="font-semibold text-stone-900 text-sm">{activePlace.name}</p>
            {activePlace.address && <p className="text-xs text-stone-600 mt-0.5">{activePlace.address}</p>}
            {activePlace.rating && (
              <p className="text-xs text-amber-700 font-medium mt-1">Rating {activePlace.rating.toFixed(1)} / 5</p>
            )}
            {activePlace.googleMapsURI && (
              <a
                href={activePlace.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mt-1.5"
              >
                Open in Google Maps <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const HotelMapSection: React.FC<HotelMapSectionProps> = ({
  hotelName,
  city,
  state,
  address,
  coordinates,
  primaryColor,
  accentColor,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [searchCategory, setSearchCategory] = useState('heritage landmarks');
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlaceItem[]>([]);

  // Gemini Maps Grounding conversational guide
  const [guideQuery, setGuideQuery] = useState(`Best heritage forts, craft markets, and sunset dining near ${city}`);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [guideResult, setGuideResult] = useState<{
    text: string;
    places: Array<{ name?: string; url: string }>;
  } | null>(null);

  const handleAskMapsGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guideQuery.trim()) return;
    setGuideLoading(true);
    setGuideError(null);
    try {
      const res = await api.aiMapsGrounding({
        prompt: guideQuery,
        latitude: coordinates.lat,
        longitude: coordinates.lng,
        city: `${city}, ${state}`,
      });
      setGuideResult({ text: res.text, places: res.places });
    } catch (err) {
      setGuideError(err instanceof Error ? err.message : 'Unable to fetch Maps grounded guide.');
    } finally {
      setGuideLoading(false);
    }
  };

  const categories = [
    { id: 'heritage landmarks', label: 'Heritage Landmarks' },
    { id: 'local craft markets', label: 'Artisan Markets' },
    { id: 'fine dining restaurants', label: 'Regional Dining' },
    { id: 'temples and gardens', label: 'Gardens & Temples' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
      {/* Left: Interactive Google Map with Advanced Markers & Places API (New) */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-stone-600 min-w-0">
            <MapPin className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
            <span className="truncate">{address}</span>
          </div>
          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-lg overflow-x-auto max-w-full">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSearchCategory(cat.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  searchCategory === cat.id
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full h-[300px] sm:h-[380px] md:h-[420px] rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
          {apiKey ? (
            <APIProvider apiKey={apiKey} language="en" region="IN">
              <GoogleMap
                defaultCenter={coordinates}
                center={coordinates}
                defaultZoom={13}
                mapId="DEMO_MAP_ID"
                gestureHandling="cooperative"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <PlacesOverlay
                  hotelName={hotelName}
                  address={address}
                  lat={coordinates.lat}
                  lng={coordinates.lng}
                  primaryColor={primaryColor}
                  accentColor={accentColor}
                  searchCategory={searchCategory}
                  onPlacesLoaded={setNearbyPlaces}
                />
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-stone-600">
              <Navigation className="w-8 h-8 mb-3 opacity-60" />
              <p className="font-medium text-stone-800">{hotelName} · {city}, {state}</p>
              <p className="text-xs mt-1 max-w-md">
                Coordinates: {coordinates.lat.toFixed(4)}° N, {coordinates.lng.toFixed(4)}° E. Enable Google Maps Platform to display live vector map tiles and nearby places.
              </p>
            </div>
          )}
        </div>

        {nearbyPlaces.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {nearbyPlaces.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-2 p-3 rounded-lg border border-stone-200 bg-white"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-stone-900 truncate">{p.name}</p>
                  {p.address && <p className="text-xs text-stone-500 truncate mt-0.5">{p.address}</p>}
                  {p.rating && <p className="text-xs text-stone-600 mt-1 tabular-nums">Rating {p.rating.toFixed(1)} · Google Maps</p>}
                </div>
                {p.googleMapsURI && (
                  <a
                    href={p.googleMapsURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-stone-500 hover:text-stone-900 shrink-0"
                    title="View on Google Maps"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: AI Destination Guide powered by Gemini Maps Grounding */}
      <div className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-4 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
            <Compass className="w-4 h-4" style={{ color: accentColor }} />
            <span>Live Local Concierge · Grounded with Google Maps</span>
          </div>
          <h3 className="text-xl font-semibold text-stone-900 mt-2">
            Explore {city} with Real-Time Map Intelligence
          </h3>
          <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
            Ask about nearby monuments, artisan streets, airport travel times, or regional dining verified against live Google Maps listings.
          </p>

          <form onSubmit={handleAskMapsGuide} className="mt-4 flex gap-2">
            <input
              type="text"
              value={guideQuery}
              onChange={(e) => setGuideQuery(e.target.value)}
              placeholder={`Ask about ${city} attractions...`}
              className="flex-1 min-w-0 rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2"
            />
            <button
              type="submit"
              disabled={guideLoading}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              {guideLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Ask
            </button>
          </form>

          {guideError && (
            <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {guideError}
            </p>
          )}

          {guideResult && (
            <div className="mt-4 space-y-4">
              <div className="text-sm text-stone-700 leading-relaxed whitespace-pre-line max-h-60 overflow-y-auto pr-1">
                {guideResult.text}
              </div>
              {guideResult.places.length > 0 && (
                <div className="pt-3 border-t border-stone-200">
                  <p className="text-xs font-medium text-stone-500 mb-2">Verified Google Maps Places</p>
                  <div className="flex flex-col gap-1.5">
                    {guideResult.places.map((pl) => (
                      <a
                        key={pl.url}
                        href={pl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between text-xs font-medium text-stone-800 hover:underline py-1 px-2 rounded bg-stone-50 border border-stone-200"
                      >
                        <span className="truncate">{pl.name || pl.url}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 ml-2 text-stone-500" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-stone-100 text-xs text-stone-500">
          Coordinates {coordinates.lat.toFixed(4)}° N · {coordinates.lng.toFixed(4)}° E · Chauffeur transfers available 24/7 via Front Desk.
        </div>
      </div>
    </div>
  );
};
