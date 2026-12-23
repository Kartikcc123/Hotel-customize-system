import React, { useEffect, useState } from 'react';
import {
  Compass,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { api, fileToBase64, type PublicHotelData } from '../../lib/api';
import type { CustomThemeConfig } from '../../types/platform';

interface GuestAIDrawersProps {
  open: boolean;
  initialTab?: 'matcher' | 'concierge';
  onClose: () => void;
  data: PublicHotelData;
  theme: CustomThemeConfig;
  onSelectRoomForBooking: (roomId: string) => void;
}

export const GuestAIDrawers: React.FC<GuestAIDrawersProps> = ({
  open,
  initialTab = 'matcher',
  onClose,
  data,
  theme,
  onSelectRoomForBooking,
}) => {
  const [tab, setTab] = useState<'matcher' | 'concierge'>(initialTab);

  // Semantic Matcher State (gemini-embedding-2)
  const [matchQuery, setMatchQuery] = useState(
    'Quiet heritage suite with carved arches, private balcony, and sunset courtyard views for a couple'
  );
  const [uploadedPhotoName, setUploadedPhotoName] = useState<string | null>(null);
  const [uploadedPhotoData, setUploadedPhotoData] = useState<{ base64: string; mimeType: string } | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<
    Array<{
      id: string;
      title: string;
      type: string;
      description: string;
      price?: number;
      imageUrl?: string;
      score: number;
    }>
  >([]);

  // Concierge & Search Grounding State (gemini-3.5-flash-lite + gemini-helium)
  const [conciergePrompt, setConciergePrompt] = useState('');
  const [useWebGrounding, setUseWebGrounding] = useState(false);
  const [conciergeLoading, setConciergeLoading] = useState(false);
  const [conciergeError, setConciergeError] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      sources?: Array<{ url: string; title?: string }>;
    }>
  >([
    {
      role: 'assistant',
      text: `Namaste! Welcome to ${data.hotel.name} in ${data.hotel.city}. Ask me about our suites, royal dining, check-in timings, or enable Live Local Search to discover upcoming festivals and events in ${data.hotel.state}.`,
    },
  ]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === 'assistant') {
        return [
          {
            role: 'assistant',
            text: `Namaste! Welcome to ${data.hotel.name} in ${data.hotel.city}. Ask me about our suites, royal dining, check-in timings, or enable Live Local Search to discover upcoming festivals and events in ${data.hotel.state}.`,
          },
        ];
      }
      return prev;
    });
  }, [data.hotel.name, data.hotel.city, data.hotel.state]);

  if (!open) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await fileToBase64(file);
      setUploadedPhotoData(parsed);
      setUploadedPhotoName(file.name);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Failed to read image');
    }
  };

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchQuery.trim() && !uploadedPhotoData) return;
    setMatchLoading(true);
    setMatchError(null);
    try {
      const res = await api.aiSemanticMatch({
        hotelId: data.hotel.id,
        queryText: matchQuery.trim() || undefined,
        imageBase64: uploadedPhotoData?.base64,
        imageMimeType: uploadedPhotoData?.mimeType,
      });
      setMatches(res.matches);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Semantic matching unavailable');
    } finally {
      setMatchLoading(false);
    }
  };

  const handleSendConcierge = async (promptOverride?: string, forceSearch?: boolean) => {
    const text = (promptOverride ?? conciergePrompt).trim();
    if (!text) return;
    const grounded = forceSearch ?? useWebGrounding;

    setMessages((prev) => [...prev, { role: 'user', text }]);
    setConciergePrompt('');
    setConciergeLoading(true);
    setConciergeError(null);

    try {
      if (grounded) {
        const res = await api.aiSearchGrounding({
          prompt: text,
          hotelContext: `${data.hotel.name} located in ${data.hotel.city}, ${data.hotel.state}`,
        });
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: res.text, sources: res.sources },
        ]);
      } else {
        const res = await api.aiConcierge({
          prompt: text,
          hotelName: data.hotel.name,
          city: data.hotel.city,
          state: data.hotel.state,
          mode: 'concierge',
        });
        setMessages((prev) => [...prev, { role: 'assistant', text: res.text }]);
      }
    } catch (err) {
      setConciergeError(err instanceof Error ? err.message : 'Concierge response failed');
    } finally {
      setConciergeLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
      <div
        className="w-full sm:max-w-lg h-[100dvh] flex flex-col border-l shadow-xl overflow-hidden"
        style={{ backgroundColor: theme.colors.background, borderColor: theme.colors.border }}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-6 py-3.5 sm:py-4 border-b flex items-center justify-between gap-3"
          style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
        >
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-widest truncate" style={{ color: theme.colors.accent }}>
              {data.hotel.name}
            </div>
            <h3
              className="text-lg sm:text-xl font-medium truncate"
              style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
            >
              Concierge & Smart Suite Finder
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 hover:opacity-70"
            style={{ color: theme.colors.ink }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="grid grid-cols-2 border-b text-xs font-medium uppercase tracking-wider"
          style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
        >
          <button
            type="button"
            onClick={() => setTab('matcher')}
            className="py-3 flex items-center justify-center gap-2 border-b-2 transition-colors"
            style={{
              borderColor: tab === 'matcher' ? theme.colors.primary : 'transparent',
              color: tab === 'matcher' ? theme.colors.primary : theme.colors.muted,
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Smart Suite Match
          </button>
          <button
            type="button"
            onClick={() => setTab('concierge')}
            className="py-3 flex items-center justify-center gap-2 border-b-2 transition-colors"
            style={{
              borderColor: tab === 'concierge' ? theme.colors.primary : 'transparent',
              color: tab === 'concierge' ? theme.colors.primary : theme.colors.muted,
            }}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Concierge & Festivals
          </button>
        </div>

        {/* Body */}
        {tab === 'matcher' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <p className="text-sm" style={{ color: theme.colors.muted }}>
              Describe your ideal stay or upload an inspiration photo. Semantic matching compares your vision against every
              suite and heritage package at {data.hotel.name}.
            </p>

            <form onSubmit={handleSemanticSearch} className="space-y-3">
              <textarea
                rows={3}
                value={matchQuery}
                onChange={(e) => setMatchQuery(e.target.value)}
                placeholder="Describe your ideal suite, mood, or celebration..."
                className="w-full p-3.5 text-sm border rounded-md bg-white"
                style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  className="cursor-pointer inline-flex items-center gap-2 text-xs px-3 py-2 border rounded-md"
                  style={{
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    color: theme.colors.ink,
                  }}
                >
                  <ImagePlus className="w-4 h-4" />
                  {uploadedPhotoName ? `Photo: ${uploadedPhotoName}` : 'Attach Inspiration Photo'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>

                <button
                  type="submit"
                  disabled={matchLoading}
                  className="px-5 py-2.5 text-xs font-medium uppercase tracking-wider text-white rounded-md flex items-center gap-2 disabled:opacity-60"
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  {matchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Find Best Match
                </button>
              </div>
            </form>

            {matchError ? (
              <div className="p-3.5 text-xs border border-red-300 bg-red-50 text-red-800 rounded-md">
                {matchError}
              </div>
            ) : null}

            <div className="space-y-3">
              {matches.map((item) => (
                <div
                  key={item.id}
                  className="p-4 border rounded-md flex gap-4"
                  style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-24 h-20 object-cover rounded shrink-0"
                    />
                  ) : null}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-wider" style={{ color: theme.colors.accent }}>
                        {item.type} · {Math.round(Math.max(0, item.score) * 100)}% Match
                      </span>
                      {item.price ? (
                        <span className="text-sm font-semibold tabular-nums" style={{ color: theme.colors.ink }}>
                          ₹{item.price.toLocaleString('en-IN')}
                        </span>
                      ) : null}
                    </div>
                    <h4
                      className="text-base font-medium mt-0.5"
                      style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                    >
                      {item.title}
                    </h4>
                    <p className="text-xs mt-1 line-clamp-2" style={{ color: theme.colors.muted }}>
                      {item.description}
                    </p>
                    {item.type === 'Suite' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRoomForBooking(item.id);
                          onClose();
                        }}
                        className="mt-2.5 text-xs font-medium underline"
                        style={{ color: theme.colors.primary }}
                      >
                        Book This Suite →
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleSendConcierge(
                      `What upcoming cultural festivals, exhibitions, and seasonal weather should guests know about in ${data.hotel.city}, ${data.hotel.state}?`,
                      true
                    )
                  }
                  className="text-xs px-3 py-1.5 border rounded-md flex items-center gap-1.5 hover:opacity-80"
                  style={{
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    color: theme.colors.ink,
                  }}
                >
                  <Compass className="w-3.5 h-3.5" />
                  Upcoming {data.hotel.city} Festivals (Live Search)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSendConcierge(
                      `Recommend a romantic 2-day heritage itinerary staying at ${data.hotel.name}.`,
                      false
                    )
                  }
                  className="text-xs px-3 py-1.5 border rounded-md hover:opacity-80"
                  style={{
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    color: theme.colors.ink,
                  }}
                >
                  2-Day Royal Itinerary
                </button>
              </div>

              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-md text-sm leading-relaxed ${
                    m.role === 'user' ? 'ml-8 text-white' : 'mr-4 border'
                  }`}
                  style={
                    m.role === 'user'
                      ? { backgroundColor: theme.colors.primary }
                      : {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.border,
                          color: theme.colors.ink,
                        }
                  }
                >
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.sources && m.sources.length > 0 ? (
                    <div className="mt-3 pt-2 border-t space-y-1" style={{ borderColor: theme.colors.border }}>
                      <div className="text-[11px] uppercase tracking-wider" style={{ color: theme.colors.muted }}>
                        Verified Sources
                      </div>
                      {m.sources.map((src, sIdx) => (
                        <a
                          key={sIdx}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-xs underline truncate"
                          style={{ color: theme.colors.primary }}
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          {src.title || src.url}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}

              {conciergeLoading ? (
                <div className="flex items-center gap-2 text-xs" style={{ color: theme.colors.muted }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Consulting concierge...
                </div>
              ) : null}

              {conciergeError ? (
                <div className="p-3 text-xs border border-red-300 bg-red-50 text-red-800 rounded-md">
                  {conciergeError}
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendConcierge();
              }}
              className="p-4 border-t space-y-2.5"
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: theme.colors.muted }}>
                <input
                  type="checkbox"
                  checked={useWebGrounding}
                  onChange={(e) => setUseWebGrounding(e.target.checked)}
                />
                Ground answer in live Google Search (festivals, train/flight tips, weather)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={conciergePrompt}
                  onChange={(e) => setConciergePrompt(e.target.value)}
                  placeholder="Ask our concierge anything..."
                  className="flex-1 px-3.5 py-2.5 text-sm border rounded-md bg-white"
                  style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                />
                <button
                  type="submit"
                  disabled={conciergeLoading || !conciergePrompt.trim()}
                  className="px-4 py-2.5 text-white rounded-md disabled:opacity-50"
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
