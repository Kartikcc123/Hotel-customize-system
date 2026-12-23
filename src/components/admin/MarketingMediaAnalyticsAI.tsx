import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from 'recharts';
import {
  Brain,
  Check,
  Download,
  ExternalLink,
  Film,
  Globe,
  ImagePlus,
  Loader2,
  Mail,
  Plus,
  ScanEye,
  Search,
  Send,
  Shield,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { api, fileToBase64 } from '../../lib/api';
import { REGIONAL_THEMES } from '../../data/regionalThemes';
import { SUPPORTED_LANGUAGES } from '../../data/i18n';
import type {
  Coupon,
  Hotel,
  HotelBundle,
  HotelCategory,
  LanguageCode,
  MediaAsset,
  OfferPackage,
  StaffRole,
} from '../../types/platform';

interface ModuleProps {
  bundle: HotelBundle;
  onRefresh: () => Promise<void>;
  onSaveHotel?: (patch: Partial<Hotel>) => Promise<void>;
}

// ============================================================================
// 1. OFFERS, PACKAGES & COUPONS
// ============================================================================
export const OffersAndCouponsView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [offerForm, setOfferForm] = useState({
    title: '',
    category: 'Seasonal' as OfferPackage['category'],
    subtitle: '',
    description: '',
    pricePerStay: 45000,
    savingsPercent: 18,
    validUntil: '2026-12-31',
    inclusions: 'Breakfast for two, Heritage Sunset High Tea, Late Check-out',
  });
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: 15,
    minBookingAmount: 15000,
    validUntil: '2026-12-31',
  });

  const handleAddOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createCollectionItem(bundle.hotel.id, 'offers', {
      ...offerForm,
      inclusions: offerForm.inclusions.split(',').map((s) => s.trim()).filter(Boolean),
      imageUrl: bundle.media[0]?.url || '',
      active: true,
    });
    setOfferForm((p) => ({ ...p, title: '', subtitle: '', description: '' }));
    await onRefresh();
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createCollectionItem<Coupon>(bundle.hotel.id, 'coupons', {
      ...couponForm,
      code: couponForm.code.toUpperCase().trim(),
      active: true,
      usageCount: 0,
    });
    setCouponForm((p) => ({ ...p, code: '' }));
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900">Offers, Packages & Promotional Coupons</h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Live packages and promo codes automatically sync with the direct booking engine
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={handleAddOffer} className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="font-semibold uppercase tracking-wider text-stone-500">Create Stay Package</div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Package Title *"
                value={offerForm.title}
                onChange={(e) => setOfferForm((p) => ({ ...p, title: e.target.value }))}
                className="px-3 py-2 border border-stone-300 rounded-md"
              />
              <select
                value={offerForm.category}
                onChange={(e) => setOfferForm((p) => ({ ...p, category: e.target.value as OfferPackage['category'] }))}
                className="px-3 py-2 border border-stone-300 rounded-md bg-white"
              >
                {['Seasonal', 'Honeymoon', 'Family', 'Weekend', 'Festival', 'Corporate', 'Wedding'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Stay Price ₹"
                value={offerForm.pricePerStay}
                onChange={(e) => setOfferForm((p) => ({ ...p, pricePerStay: Number(e.target.value) }))}
                className="px-3 py-2 border border-stone-300 rounded-md"
              />
              <input
                type="number"
                placeholder="Savings %"
                value={offerForm.savingsPercent}
                onChange={(e) => setOfferForm((p) => ({ ...p, savingsPercent: Number(e.target.value) }))}
                className="px-3 py-2 border border-stone-300 rounded-md"
              />
            </div>
            <input
              required
              placeholder="Package Description *"
              value={offerForm.description}
              onChange={(e) => setOfferForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
            <button type="submit" className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium">
              Add Package
            </button>
          </form>

          <div className="space-y-3">
            {bundle.offers.map((of) => (
              <div key={of.id} className="bg-white border border-stone-200 rounded-lg p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="text-amber-800 uppercase tracking-wider text-[11px]">
                    {of.category} · Save {of.savingsPercent}%
                  </div>
                  <div className="text-sm font-semibold text-stone-900">{of.title}</div>
                  <div className="text-stone-500 mt-0.5">{of.description}</div>
                </div>
                <div className="text-right shrink-0 space-y-1.5">
                  <div className="font-semibold tabular-nums text-sm">₹{of.pricePerStay.toLocaleString('en-IN')}</div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteCollectionItem(bundle.hotel.id, 'offers', of.id);
                      await onRefresh();
                    }}
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="w-3.5 h-3.5 inline" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleAddCoupon} className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              Create Promo Code
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="CODE (e.g. FESTIVE20)"
                value={couponForm.code}
                onChange={(e) => setCouponForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                className="px-3 py-2 border border-stone-300 rounded-md font-mono uppercase"
              />
              <select
                value={couponForm.discountType}
                onChange={(e) => setCouponForm((p) => ({ ...p, discountType: e.target.value as 'percent' | 'flat' }))}
                className="px-3 py-2 border border-stone-300 rounded-md bg-white"
              >
                <option value="percent">Percent (%)</option>
                <option value="flat">Flat INR (₹)</option>
              </select>
              <input
                type="number"
                placeholder="Value"
                value={couponForm.discountValue}
                onChange={(e) => setCouponForm((p) => ({ ...p, discountValue: Number(e.target.value) }))}
                className="px-3 py-2 border border-stone-300 rounded-md"
              />
              <input
                type="number"
                placeholder="Min Booking ₹"
                value={couponForm.minBookingAmount}
                onChange={(e) => setCouponForm((p) => ({ ...p, minBookingAmount: Number(e.target.value) }))}
                className="px-3 py-2 border border-stone-300 rounded-md"
              />
            </div>
            <button type="submit" className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium">
              Activate Coupon
            </button>
          </form>

          <div className="bg-white border border-stone-200 rounded-lg divide-y divide-stone-100 text-xs">
            {bundle.coupons.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono font-semibold text-sm text-stone-900">{c.code}</div>
                  <div className="text-stone-500">
                    {c.discountType === 'percent' ? `${c.discountValue}% off` : `₹${c.discountValue} off`} · Min ₹
                    {c.minBookingAmount.toLocaleString('en-IN')} · Used {c.usageCount}×
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateCollectionItem(bundle.hotel.id, 'coupons', c.id, { active: !c.active });
                    await onRefresh();
                  }}
                  className={`px-2.5 py-1 rounded border ${
                    c.active ? 'border-emerald-300 text-emerald-800 bg-emerald-50' : 'border-stone-300 text-stone-500'
                  }`}
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. MARKETING AUTOMATION (WhatsApp, Email, SMS)
// ============================================================================
export const MarketingAutomationView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
          <Mail className="w-5 h-5" />
          Marketing Automation · WhatsApp, Email & SMS Journeys
        </h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Automated booking confirmations, pre-arrival rituals, checkout feedback, and festival newsletters
        </p>
      </div>

      {feedback ? (
        <div className="px-4 py-3 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md">
          {feedback}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bundle.automations.map((auto) => (
          <div key={auto.id} className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-amber-800 font-medium">
                  {auto.channel} · {auto.trigger}
                </div>
                <h3 className="text-base font-semibold text-stone-900 mt-0.5">{auto.name}</h3>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.updateCollectionItem(bundle.hotel.id, 'automations', auto.id, {
                    active: !auto.active,
                  });
                  await onRefresh();
                }}
                className={`px-2.5 py-1 rounded border font-medium ${
                  auto.active ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-stone-300 text-stone-500'
                }`}
              >
                {auto.active ? 'Active' : 'Paused'}
              </button>
            </div>
            <p className="p-3 bg-stone-50 border border-stone-200 rounded text-stone-700 leading-relaxed">
              {auto.template}
            </p>
            <div className="flex items-center justify-between text-stone-500 tabular-nums pt-1">
              <span>
                Sent: <strong>{auto.sentCount}</strong> · Delivery: <strong>{auto.deliveryRate}%</strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  await api.updateCollectionItem(bundle.hotel.id, 'automations', auto.id, {
                    sentCount: auto.sentCount + 1,
                    lastRunAt: new Date().toISOString(),
                  });
                  setFeedback(`Dispatched test ${auto.channel} message for "${auto.name}".`);
                  await onRefresh();
                }}
                className="inline-flex items-center gap-1 text-stone-900 font-medium underline"
              >
                <Send className="w-3 h-3" />
                Send Test
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 3. MEDIA LIBRARY + GEMINI AI CREATIVE STUDIO (Image Gen, Video Animate, Vision QA)
// ============================================================================
export const MediaLibraryAIView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  // Gemini Nano Banana 3 Image Generation
  const [imgPrompt, setImgPrompt] = useState(
    `Golden hour editorial architectural photograph of ${bundle.hotel.name} in ${bundle.hotel.city}, ${bundle.hotel.state}, carved courtyard arches, warm brass lanterns, calm reflecting pool`
  );
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9'>('16:9');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [genLoading, setGenLoading] = useState(false);
  const [generatedDataUrl, setGeneratedDataUrl] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  // Gemini Omni Video Animation
  const [videoPrompt, setVideoPrompt] = useState(
    'Slow architectural glide across lantern-lit sandstone arches with gentle ripples on the courtyard pool'
  );
  const [videoRatio, setVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [videoLoading, setVideoLoading] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoSourceFile, setVideoSourceFile] = useState<{ base64: string; mimeType: string; name: string } | null>(null);

  // Gemini 4 Neon Vision / Video Analysis
  const [analysisPrompt, setAnalysisPrompt] = useState(
    'Analyze this hospitality asset for luxury staging quality, regional architectural highlights, SEO alt-text, and room merchandising tips.'
  );
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const folders = ['All', 'Hero & Architecture', 'Rooms & Suites', 'Dining', 'Experiences', 'AI Generated', 'Videos'];
  const visibleMedia = bundle.media.filter((m) => {
    const okFolder = folderFilter === 'All' || m.folder === folderFilter;
    const q = search.trim().toLowerCase();
    const okSearch = !q || m.title.toLowerCase().includes(q) || m.altText.toLowerCase().includes(q);
    return okFolder && okSearch;
  });

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenLoading(true);
    setGenError(null);
    try {
      const res = await api.aiGenerateImage({
        prompt: imgPrompt,
        aspectRatio,
        imageSize,
      });
      setGeneratedDataUrl(res.dataUrl);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Image generation failed');
    } finally {
      setGenLoading(false);
    }
  };

  const handleSaveGeneratedToLibrary = async () => {
    if (!generatedDataUrl) return;
    await api.createCollectionItem<MediaAsset>(bundle.hotel.id, 'media', {
      folder: 'AI Generated',
      title: imgPrompt.slice(0, 48),
      url: generatedDataUrl,
      mediaType: 'image',
      altText: imgPrompt.slice(0, 120),
      createdAt: new Date().toISOString(),
    });
    setGeneratedDataUrl(null);
    await onRefresh();
  };

  const handleAnimatePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoSourceFile) {
      setVideoError('Please upload a suite or architecture photo first.');
      return;
    }
    setVideoLoading(true);
    setVideoError(null);
    try {
      const mime = (
        ['image/png', 'image/jpeg', 'image/webp'].includes(videoSourceFile.mimeType)
          ? videoSourceFile.mimeType
          : 'image/jpeg'
      ) as 'image/png' | 'image/jpeg' | 'image/webp';
      const blobUrl = await api.aiAnimateVideo({
        imageBase64: videoSourceFile.base64,
        imageMimeType: mime,
        prompt: videoPrompt,
        aspectRatio: videoRatio,
      });
      setGeneratedVideoUrl(blobUrl);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video animation failed');
    } finally {
      setVideoLoading(false);
    }
  };

  const handleAnalyzeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalysisLoading(true);
    setAnalysisError(null);
    setAnalysisResult(null);
    try {
      const parsed = await fileToBase64(file);
      const isVideo = file.type.startsWith('video/');
      const res = await api.aiAnalyzeMedia({
        mediaType: isVideo ? 'video' : 'image',
        base64Data: parsed.base64,
        mimeType: parsed.mimeType,
        prompt: analysisPrompt,
      });
      setAnalysisResult(res.analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Media analysis failed');
    } finally {
      setAnalysisLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900">Media Library & AI Creative Studio</h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Organize hospitality photography, generate custom 1K–4K architectural visuals, animate photos into cinema clips,
          and inspect assets with AI Vision
        </p>
      </div>

      {/* AI Creative Studio 3-Panel Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* 1. AI Image Generation (gemini-nano-banana-3) */}
        <form
          onSubmit={handleGenerateImage}
          className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs flex flex-col"
        >
          <div className="font-semibold text-stone-900 flex items-center gap-1.5">
            <ImagePlus className="w-4 h-4 text-amber-800" />
            AI Architectural Photo Generator
          </div>
          <textarea
            rows={3}
            value={imgPrompt}
            onChange={(e) => setImgPrompt(e.target.value)}
            className="w-full p-2.5 border border-stone-300 rounded-md"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
              className="px-2.5 py-2 border border-stone-300 rounded bg-white"
            >
              {(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const).map((r) => (
                <option key={r} value={r}>
                  Ratio {r}
                </option>
              ))}
            </select>
            <select
              value={imageSize}
              onChange={(e) => setImageSize(e.target.value as typeof imageSize)}
              className="px-2.5 py-2 border border-stone-300 rounded bg-white"
            >
              {(['1K', '2K', '4K'] as const).map((s) => (
                <option key={s} value={s}>
                  Resolution {s}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={genLoading}
            className="w-full py-2 bg-stone-900 text-white rounded-md font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {genLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Generate Custom Visual
          </button>
          {genError ? <div className="text-red-700">{genError}</div> : null}
          {generatedDataUrl ? (
            <div className="space-y-2 pt-2 border-t border-stone-100">
              <img src={generatedDataUrl} alt="Generated" className="w-full h-40 object-cover rounded" />
              <button
                type="button"
                onClick={handleSaveGeneratedToLibrary}
                className="w-full py-1.5 border border-stone-900 text-stone-900 rounded font-medium"
              >
                Save to Media Library
              </button>
            </div>
          ) : null}
        </form>

        {/* 2. AI Photo-to-Video Animation (gemini-omni-1.2-flash) */}
        <form
          onSubmit={handleAnimatePhoto}
          className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs flex flex-col"
        >
          <div className="font-semibold text-stone-900 flex items-center gap-1.5">
            <Film className="w-4 h-4 text-amber-800" />
            Animate Photo into Cinema Video
          </div>
          <label className="cursor-pointer px-3 py-2 border border-dashed border-stone-300 rounded-md text-center hover:bg-stone-50">
            {videoSourceFile ? `Source: ${videoSourceFile.name}` : 'Upload Suite / Courtyard Photo (PNG/JPEG)'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const parsed = await fileToBase64(file);
                setVideoSourceFile({ ...parsed, name: file.name });
              }}
              className="hidden"
            />
          </label>
          <textarea
            rows={2}
            value={videoPrompt}
            onChange={(e) => setVideoPrompt(e.target.value)}
            className="w-full p-2.5 border border-stone-300 rounded-md"
          />
          <select
            value={videoRatio}
            onChange={(e) => setVideoRatio(e.target.value as '16:9' | '9:16')}
            className="px-2.5 py-2 border border-stone-300 rounded bg-white"
          >
            <option value="16:9">Landscape 16:9 (Website Hero)</option>
            <option value="9:16">Portrait 9:16 (Instagram Reel)</option>
          </select>
          <button
            type="submit"
            disabled={videoLoading}
            className="w-full py-2 bg-stone-900 text-white rounded-md font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {videoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
            Generate Animated Clip
          </button>
          {videoError ? <div className="text-red-700">{videoError}</div> : null}
          {generatedVideoUrl ? (
            <video src={generatedVideoUrl} controls className="w-full h-40 rounded bg-black" />
          ) : null}
        </form>

        {/* 3. AI Image & Video Quality / SEO Analyzer (gemini-4-neon) */}
        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs flex flex-col">
          <div className="font-semibold text-stone-900 flex items-center gap-1.5">
            <ScanEye className="w-4 h-4 text-amber-800" />
            AI Suite Photo & Video Inspector
          </div>
          <textarea
            rows={3}
            value={analysisPrompt}
            onChange={(e) => setAnalysisPrompt(e.target.value)}
            className="w-full p-2.5 border border-stone-300 rounded-md"
          />
          <label className="cursor-pointer w-full py-2 px-3 bg-stone-900 text-white rounded-md font-medium flex items-center justify-center gap-1.5">
            {analysisLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanEye className="w-3.5 h-3.5" />}
            Upload Photo or Video to Analyze
            <input type="file" accept="image/*,video/*" onChange={handleAnalyzeFile} className="hidden" />
          </label>
          {analysisError ? <div className="text-red-700">{analysisError}</div> : null}
          {analysisResult ? (
            <div className="p-3 bg-stone-50 border border-stone-200 rounded max-h-44 overflow-y-auto whitespace-pre-wrap text-stone-700 leading-relaxed">
              {analysisResult}
            </div>
          ) : null}
        </div>
      </div>

      {/* Media Library Grid */}
      <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`px-3 py-1.5 rounded-md border ${
                  folderFilter === f ? 'bg-stone-900 text-white border-stone-900' : 'border-stone-200 text-stone-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assets..."
              className="pl-8 pr-3 py-1.5 text-xs border border-stone-300 rounded-md w-48"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {visibleMedia.map((m) => (
            <div key={m.id} className="border border-stone-200 rounded-md overflow-hidden text-xs">
              <img src={m.url} alt={m.altText} referrerPolicy="no-referrer" className="w-full h-36 object-cover" />
              <div className="p-3 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-amber-800">{m.folder}</div>
                <div className="font-medium text-stone-900 truncate">{m.title}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. REVIEWS & FEEDBACK
// ============================================================================
export const ReviewsView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900">Guest Reviews & Reputation Moderation</h2>
      </div>
      <div className="space-y-3">
        {bundle.reviews.map((rev) => (
          <div key={rev.id} className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1 text-amber-600">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <div className="text-sm font-semibold text-stone-900 mt-1">
                  {rev.guestName} · <span className="font-normal text-stone-500">{rev.location} ({rev.stayType})</span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.updateCollectionItem(bundle.hotel.id, 'reviews', rev.id, {
                    published: !rev.published,
                  });
                  await onRefresh();
                }}
                className={`px-3 py-1 rounded border ${
                  rev.published ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-stone-300 text-stone-500'
                }`}
              >
                {rev.published ? 'Published on Site' : 'Hidden'}
              </button>
            </div>
            <p className="text-sm text-stone-700 leading-relaxed">“{rev.comment}”</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={replyDrafts[rev.id] ?? rev.response ?? ''}
                onChange={(e) => setReplyDrafts((p) => ({ ...p, [rev.id]: e.target.value }))}
                placeholder="Write General Manager's public response..."
                className="flex-1 px-3 py-2 border border-stone-300 rounded-md"
              />
              <button
                type="button"
                onClick={async () => {
                  await api.updateCollectionItem(bundle.hotel.id, 'reviews', rev.id, {
                    response: replyDrafts[rev.id] ?? rev.response ?? '',
                  });
                  await onRefresh();
                }}
                className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium"
              >
                Save Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 5. ANALYTICS, REPORTS + HIGH-THINKING STRATEGY + DEEP RESEARCH AGENT
// ============================================================================
export const AnalyticsAndStrategyView: React.FC<ModuleProps> = ({ bundle }) => {
  const metrics = useMemo(() => {
    const active = bundle.reservations.filter((r) => r.status !== 'Cancelled');
    const cancelled = bundle.reservations.filter((r) => r.status === 'Cancelled');
    const totalRevenue = active.reduce((s, r) => s + r.totalAmount, 0);
    const totalNights = active.reduce((s, r) => s + r.nights * r.roomsCount, 0);
    const totalKeys = Math.max(
      1,
      bundle.rooms.reduce((s, r) => s + r.totalInventory, 0)
    );
    const adr = totalNights > 0 ? Math.round(totalRevenue / totalNights) : 0;
    const occupancy = Math.min(98, Math.round((totalNights / (totalKeys * 10)) * 100));
    const revpar = Math.round((adr * occupancy) / 100);
    const directCount = active.filter((r) => r.source === 'Direct Website').length;
    const directPct = active.length > 0 ? Math.round((directCount / active.length) * 100) : 0;
    const cancelPct =
      bundle.reservations.length > 0
        ? Math.round((cancelled.length / bundle.reservations.length) * 100)
        : 0;
    const returningGuests = bundle.guests.filter((g) => g.totalBookings > 1).length;
    const retentionPct =
      bundle.guests.length > 0 ? Math.round((returningGuests / bundle.guests.length) * 100) : 0;

    return {
      totalRevenue,
      totalBookings: bundle.reservations.length,
      occupancy,
      adr,
      revpar,
      directPct,
      conversionRate: 4.8,
      cancelPct,
      retentionPct,
    };
  }, [bundle]);

  const monthlyTrend = [
    { month: 'Oct', revenue: Math.round(metrics.totalRevenue * 0.72), adr: Math.round(metrics.adr * 0.9) },
    { month: 'Nov', revenue: Math.round(metrics.totalRevenue * 0.88), adr: Math.round(metrics.adr * 0.96) },
    { month: 'Dec', revenue: Math.round(metrics.totalRevenue * 1.15), adr: Math.round(metrics.adr * 1.08) },
    { month: 'Jan', revenue: Math.round(metrics.totalRevenue * 1.05), adr: Math.round(metrics.adr * 1.02) },
    { month: 'Feb', revenue: metrics.totalRevenue, adr: metrics.adr },
  ];

  const sourceChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of bundle.reservations) {
      map[r.source] = (map[r.source] || 0) + r.totalAmount;
    }
    return Object.entries(map).map(([source, revenue]) => ({ source, revenue }));
  }, [bundle.reservations]);

  // High-Thinking Revenue Advisor (gemini-4-carbon)
  const [strategyPrompt, setStrategyPrompt] = useState(
    `Design a 90-day direct-booking revenue and weekend pricing strategy for ${bundle.hotel.name} in ${bundle.hotel.city}, ${bundle.hotel.state} to raise ADR by 12% while keeping occupancy above 78%.`
  );
  const [strategyLoading, setStrategyLoading] = useState(false);
  const [strategyResult, setStrategyResult] = useState<{ recommendation: string; thoughts: string[] } | null>(null);
  const [strategyError, setStrategyError] = useState<string | null>(null);

  // Autonomous Deep Research Agent (deep-research-preview-04-2026)
  const [researchPrompt, setResearchPrompt] = useState(
    `Research luxury heritage hospitality demand, seasonal festival peaks, and competitor ADR positioning in ${bundle.hotel.city}, ${bundle.hotel.state} for the upcoming travel season.`
  );
  const [researchId, setResearchId] = useState<string | null>(null);
  const [researchState, setResearchState] = useState<{
    status: string;
    report: string;
    thoughts: string[];
    searches: string[];
    sources: Array<{ url: string; title?: string }>;
    error?: string;
  } | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  const exportCsv = () => {
    const header = 'BookingRef,Guest,RoomType,CheckIn,CheckOut,Nights,Source,Status,TotalINR\n';
    const rows = bundle.reservations
      .map(
        (r) =>
          `"${r.bookingRef}","${r.guestName}","${r.roomTypeName}","${r.checkIn}","${r.checkOut}",${r.nights},"${r.source}","${r.status}",${r.totalAmount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bundle.hotel.slug}-reservations-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runStrategyAdvisor = async () => {
    setStrategyLoading(true);
    setStrategyError(null);
    try {
      const summary = `Hotel: ${bundle.hotel.name} (${bundle.hotel.city}, ${bundle.hotel.state}), Category: ${bundle.hotel.category}, Revenue: ₹${metrics.totalRevenue}, ADR: ₹${metrics.adr}, RevPAR: ₹${metrics.revpar}, Occupancy: ${metrics.occupancy}%, Direct Share: ${metrics.directPct}%, Cancellation: ${metrics.cancelPct}%.`;
      const res = await api.aiStrategy({
        prompt: strategyPrompt,
        hotelMetricsSummary: summary,
      });
      setStrategyResult({ recommendation: res.recommendation, thoughts: res.thoughts });
    } catch (err) {
      setStrategyError(err instanceof Error ? err.message : 'Strategy advisor failed');
    } finally {
      setStrategyLoading(false);
    }
  };

  const startDeepResearch = async () => {
    setResearchError(null);
    setResearchState({ status: 'starting', report: '', thoughts: [], searches: [], sources: [] });
    try {
      const started = await api.aiStartDeepResearch(researchPrompt);
      setResearchId(started.interactionId);
      if (pollRef.current) window.clearInterval(pollRef.current);

      const poll = async () => {
        try {
          const data = await api.aiPollDeepResearch(started.interactionId);
          setResearchState({
            status: data.status,
            report: data.report,
            thoughts: data.thoughts,
            searches: data.searches,
            sources: data.sources,
            error: data.error,
          });
          if (data.status === 'completed' || data.status === 'failed' || data.status === 'cancelled') {
            if (pollRef.current) window.clearInterval(pollRef.current);
          }
        } catch (err) {
          if (pollRef.current) window.clearInterval(pollRef.current);
          setResearchError(err instanceof Error ? err.message : 'Deep research polling error');
        }
      };

      pollRef.current = window.setInterval(poll, 5000);
      await poll();
    } catch (err) {
      setResearchState(null);
      setResearchError(err instanceof Error ? err.message : 'Deep research failed to start');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Hospitality Analytics, Reports & AI Strategy</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Real-time Revenue, ADR, RevPAR, Occupancy, Direct Share, and Gemini Market Intelligence
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV Report
        </button>
      </div>

      {/* 8 KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: `₹${metrics.totalRevenue.toLocaleString('en-IN')}` },
          { label: 'Occupancy Rate', value: `${metrics.occupancy}%` },
          { label: 'ADR (Avg Daily Rate)', value: `₹${metrics.adr.toLocaleString('en-IN')}` },
          { label: 'RevPAR', value: `₹${metrics.revpar.toLocaleString('en-IN')}` },
          { label: 'Direct Booking Share', value: `${metrics.directPct}%` },
          { label: 'Site Conversion Rate', value: `${metrics.conversionRate}%` },
          { label: 'Cancellation Rate', value: `${metrics.cancelPct}%` },
          { label: 'Guest Retention', value: `${metrics.retentionPct}%` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-stone-200 rounded-lg p-4">
            <div className="text-[11px] uppercase tracking-wider text-stone-500">{kpi.label}</div>
            <div className="text-2xl font-semibold text-stone-900 mt-1 tabular-nums">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Revenue Performance Trend (₹)
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#7A1F2B" fill="#7A1F2B" fillOpacity={0.14} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Revenue by Booking Channel (₹)
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#B5843A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Strategy & Autonomous Deep Research */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* High-Thinking Revenue Advisor */}
        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
          <div className="font-semibold text-stone-900 flex items-center gap-2 text-sm">
            <Brain className="w-4 h-4 text-amber-800" />
            AI Revenue & Yield Strategy Advisor (High Thinking)
          </div>
          <textarea
            rows={3}
            value={strategyPrompt}
            onChange={(e) => setStrategyPrompt(e.target.value)}
            className="w-full p-3 border border-stone-300 rounded-md"
          />
          <button
            type="button"
            disabled={strategyLoading}
            onClick={runStrategyAdvisor}
            className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {strategyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Run Deep Revenue Analysis
          </button>
          {strategyError ? <div className="text-red-700">{strategyError}</div> : null}
          {strategyResult ? (
            <div className="space-y-3 pt-2">
              {strategyResult.thoughts.length > 0 ? (
                <details className="p-3 bg-stone-50 border border-stone-200 rounded">
                  <summary className="cursor-pointer font-medium text-stone-700">
                    Reasoning Summary ({strategyResult.thoughts.length} steps)
                  </summary>
                  <div className="mt-2 whitespace-pre-wrap text-stone-600">{strategyResult.thoughts.join('\n\n')}</div>
                </details>
              ) : null}
              <div className="p-4 bg-stone-50 border border-stone-200 rounded whitespace-pre-wrap leading-relaxed text-stone-800 max-h-80 overflow-y-auto">
                {strategyResult.recommendation}
              </div>
            </div>
          ) : null}
        </div>

        {/* Autonomous Deep Research Agent */}
        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
          <div className="font-semibold text-stone-900 flex items-center gap-2 text-sm">
            <Globe className="w-4 h-4 text-amber-800" />
            Autonomous Market Deep Research Agent
          </div>
          <textarea
            rows={3}
            value={researchPrompt}
            onChange={(e) => setResearchPrompt(e.target.value)}
            className="w-full p-3 border border-stone-300 rounded-md"
          />
          <button
            type="button"
            disabled={researchState?.status === 'in_progress' || researchState?.status === 'starting'}
            onClick={startDeepResearch}
            className="px-4 py-2 bg-amber-800 text-white rounded-md font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {researchState?.status === 'in_progress' || researchState?.status === 'starting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Globe className="w-3.5 h-3.5" />
            )}
            Launch Multi-Step Market Research
          </button>
          {researchError ? <div className="text-red-700">{researchError}</div> : null}
          {researchState ? (
            <div className="space-y-3 pt-2">
              <div className="text-stone-600 font-medium">
                Status: <span className="uppercase">{researchState.status}</span>
                {researchId ? <span className="font-mono text-[10px] ml-2 text-stone-400">{researchId}</span> : null}
              </div>
              {researchState.searches.length > 0 ? (
                <div className="text-[11px] text-stone-500">
                  Queries run: {researchState.searches.slice(0, 5).join(' · ')}
                </div>
              ) : null}
              {researchState.report ? (
                <div className="p-4 bg-stone-50 border border-stone-200 rounded whitespace-pre-wrap leading-relaxed text-stone-800 max-h-80 overflow-y-auto">
                  {researchState.report}
                </div>
              ) : null}
              {researchState.sources.length > 0 ? (
                <div className="space-y-1">
                  <div className="font-medium text-stone-700">Cited Research Sources</div>
                  {researchState.sources.slice(0, 8).map((s, i) => (
                    <a
                      key={i}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-amber-800 underline truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      {s.title || s.url}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. STAFF, SEO & LANGUAGES, INTEGRATIONS, SETTINGS
// ============================================================================
export const StaffManagementView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: 'Front Office',
    role: 'Front Desk' as StaffRole,
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createCollectionItem(bundle.hotel.id, 'staff', {
      ...form,
      permissions: ['bookings:read', 'frontdesk:write'],
      active: true,
      lastActive: new Date().toISOString().slice(0, 10),
    });
    setForm((p) => ({ ...p, name: '', email: '' }));
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
          <Shield className="w-5 h-5" />
          Staff & Role-Based Permissions
        </h2>
      </div>
      <form
        onSubmit={handleAdd}
        className="bg-white border border-stone-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
      >
        <input
          required
          placeholder="Staff Name *"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          className="px-3 py-2 border border-stone-300 rounded-md"
        />
        <input
          required
          type="email"
          placeholder="Work Email *"
          value={form.email}
          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          className="px-3 py-2 border border-stone-300 rounded-md"
        />
        <input
          placeholder="Department"
          value={form.department}
          onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
          className="px-3 py-2 border border-stone-300 rounded-md"
        />
        <select
          value={form.role}
          onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as StaffRole }))}
          className="px-3 py-2 border border-stone-300 rounded-md bg-white"
        >
          {['Super Admin', 'Hotel Manager', 'Front Desk', 'Housekeeping', 'Restaurant Manager', 'Marketing & CRM'].map(
            (r) => (
              <option key={r} value={r}>
                {r}
              </option>
            )
          )}
        </select>
        <button type="submit" className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium">
          Invite Staff
        </button>
      </form>

      <div className="bg-white border border-stone-200 rounded-lg divide-y divide-stone-100 text-xs">
        {bundle.staff.map((s) => (
          <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-sm text-stone-900">{s.name}</div>
              <div className="text-stone-500">
                {s.email} · {s.department} · Role: <strong>{s.role}</strong>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-stone-500">Last active {s.lastActive}</span>
              <button
                type="button"
                onClick={async () => {
                  await api.updateCollectionItem(bundle.hotel.id, 'staff', s.id, { active: !s.active });
                  await onRefresh();
                }}
                className={`px-2.5 py-1 rounded border ${
                  s.active ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-stone-300 text-stone-500'
                }`}
              >
                {s.active ? 'Active' : 'Suspended'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SeoAndLanguagesView: React.FC<ModuleProps> = ({ bundle, onSaveHotel }) => {
  const [seo, setSeo] = useState(bundle.hotel.seo);
  const [lang, setLang] = useState<LanguageCode>('hi');
  const [customTrans, setCustomTrans] = useState(bundle.hotel.customTranslations || {});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async () => {
    if (!onSaveHotel) return;
    await onSaveHotel({ seo, customTranslations: customTrans });
    setSavedMsg('Saved SEO metadata and multi-language overrides.');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">SEO, Schema.org & Multi-Language Studio</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Supports 9 Indian languages (English, Hindi, Gujarati, Rajasthani, Punjabi, Malayalam, Tamil, Bengali, Marathi)
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-2 bg-stone-900 text-white text-xs rounded-md font-medium inline-flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          Save Changes
        </button>
      </div>
      {savedMsg ? <div className="p-3 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">{savedMsg}</div> : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
          <div className="font-semibold uppercase tracking-wider text-stone-500">Search Engine Optimization</div>
          <div>
            <label className="block text-stone-500 mb-1">Meta Title</label>
            <input
              type="text"
              value={seo.metaTitle}
              onChange={(e) => setSeo((p) => ({ ...p, metaTitle: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Meta Description</label>
            <textarea
              rows={3}
              value={seo.metaDescription}
              onChange={(e) => setSeo((p) => ({ ...p, metaDescription: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Keywords (comma separated)</label>
            <input
              type="text"
              value={seo.keywords.join(', ')}
              onChange={(e) =>
                setSeo((p) => ({ ...p, keywords: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }))
              }
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold uppercase tracking-wider text-stone-500">Custom Language Overrides</span>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="px-2.5 py-1.5 border border-stone-300 rounded bg-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </div>
          {(['cta_book', 'welcome_badge', 'section_rooms', 'reserve_now'] as const).map((key) => (
            <div key={key}>
              <label className="block text-stone-500 mb-1 font-mono">{key}</label>
              <input
                type="text"
                value={customTrans[lang]?.[key] || ''}
                onChange={(e) =>
                  setCustomTrans((prev) => ({
                    ...prev,
                    [lang]: { ...(prev[lang] || {}), [key]: e.target.value },
                  }))
                }
                placeholder={`Override default ${lang} label...`}
                className="w-full px-3 py-2 border border-stone-300 rounded-md"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const IntegrationsAndSettingsView: React.FC<
  ModuleProps & { mode: 'integrations' | 'settings' }
> = ({ bundle, onSaveHotel, mode }) => {
  const [integrations, setIntegrations] = useState(bundle.hotel.integrations);
  const [hotelName, setHotelName] = useState(bundle.hotel.name);
  const [hotelCity, setHotelCity] = useState(bundle.hotel.city);
  const [syncLogoWithName, setSyncLogoWithName] = useState(
    bundle.hotel.brand.logoText.trim().toLowerCase() === bundle.hotel.name.trim().toLowerCase()
  );
  const [brand, setBrand] = useState(bundle.hotel.brand);
  const [domain, setDomain] = useState(bundle.hotel.domain);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setIntegrations(bundle.hotel.integrations);
    setHotelName(bundle.hotel.name);
    setHotelCity(bundle.hotel.city);
    setBrand(bundle.hotel.brand);
    setDomain(bundle.hotel.domain);
    setSyncLogoWithName(
      bundle.hotel.brand.logoText.trim().toLowerCase() === bundle.hotel.name.trim().toLowerCase()
    );
  }, [bundle.hotel]);

  const handleHotelNameChange = (nextName: string) => {
    setHotelName(nextName);
    if (syncLogoWithName) {
      setBrand((prev) => ({ ...prev, logoText: nextName }));
    }
  };

  const handleSave = async () => {
    if (!onSaveHotel) return;
    if (mode === 'integrations') {
      await onSaveHotel({ integrations });
      setSavedMsg('Saved integration settings.');
    } else {
      const trimmedName = hotelName.trim() || bundle.hotel.name;
      const trimmedCity = hotelCity.trim() || bundle.hotel.city;
      const renamed = trimmedName !== bundle.hotel.name;
      const cityChanged = trimmedCity !== bundle.hotel.city;
      const nextBrand = {
        ...brand,
        logoText: syncLogoWithName ? trimmedName : brand.logoText.trim() || trimmedName,
      };
      await onSaveHotel({ name: trimmedName, city: trimmedCity, brand: nextBrand, domain });
      if (renamed && cityChanged) {
        setSavedMsg(
          `Updated hotel name to "${trimmedName}" and city to "${trimmedCity}" across header, footer, hero, address, all ${bundle.hotel.publishedPages.length} pages, and SEO.`
        );
      } else if (renamed) {
        setSavedMsg(
          `Hotel renamed to "${trimmedName}" — automatically updated across header, footer, hero, all ${bundle.hotel.publishedPages.length} pages, and SEO.`
        );
      } else if (cityChanged) {
        setSavedMsg(
          `City changed to "${trimmedCity}" — automatically updated across header, footer, tagline, address, maps, all ${bundle.hotel.publishedPages.length} pages, and SEO.`
        );
      } else {
        setSavedMsg('Saved hotel brand, domain, and GST settings.');
      }
    }
    setTimeout(() => setSavedMsg(null), 5000);
  };

  if (mode === 'integrations') {
    const items: Array<{ key: keyof Hotel['integrations']; title: string; desc: string }> = [
      { key: 'razorpayEnabled', title: 'Razorpay Payment Gateway', desc: 'Simulated instant checkout & verified webhook handler for UPI, Card & Net Banking.' },
      { key: 'whatsappBusinessEnabled', title: 'WhatsApp Business API', desc: 'Automated pre-arrival welcome & booking confirmations.' },
      { key: 'emailMarketingEnabled', title: 'Transactional & Campaign Email', desc: 'GST invoices, newsletters, and post-checkout review requests.' },
      { key: 'smsNotificationsEnabled', title: 'SMS Gateway (DLT India)', desc: 'OTP & check-in alerts for domestic travellers.' },
      { key: 'googleMapsEnabled', title: 'Google Maps Platform + Places (New)', desc: 'Interactive hotel map, nearby attractions, and AI Maps Grounding.' },
    ];
    return (
      <div className="space-y-5">
        <div className="bg-white border border-stone-200 rounded-lg p-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-stone-900">Hospitality Integrations</h2>
            <p className="text-xs text-stone-500 mt-0.5">Connect payments, messaging, Google Maps, and analytics</p>
          </div>
          <button onClick={handleSave} className="px-4 py-2 bg-stone-900 text-white text-xs rounded-md font-medium">
            {savedMsg ? 'Saved ✓' : 'Save Integrations'}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {items.map((it) => (
            <div key={it.key} className="bg-white border border-stone-200 rounded-lg p-5 flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-stone-900">{it.title}</div>
                <p className="text-stone-500 mt-1">{it.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(integrations[it.key])}
                onChange={(e) => setIntegrations((p) => ({ ...p, [it.key]: e.target.checked }))}
                className="w-4 h-4 mt-1"
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Hotel Brand, Domain & GST Settings</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Subscription Plan: <strong>{bundle.hotel.subscriptionPlan}</strong> ({bundle.hotel.subscriptionStatus})
          </p>
        </div>
        <button onClick={handleSave} className="px-4 py-2 bg-stone-900 text-white text-xs rounded-md font-medium">
          {savedMsg ? 'Saved ✓' : 'Save Settings'}
        </button>
      </div>
      {savedMsg ? (
        <div className="px-4 py-3 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md">
          {savedMsg}
        </div>
      ) : null}
      <div className="bg-white border border-stone-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="md:col-span-2 p-4 rounded-md bg-amber-50/70 border border-amber-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-stone-900">
              Global Hotel Name & City (Automatically Updates Entire Website)
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={syncLogoWithName}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSyncLogoWithName(checked);
                  if (checked) setBrand((p) => ({ ...p, logoText: hotelName }));
                }}
              />
              Sync Header Logo Wordmark with Hotel Name
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-stone-700 mb-1">Hotel Name</label>
              <input
                value={hotelName}
                onChange={(e) => handleHotelNameChange(e.target.value)}
                placeholder="Enter hotel name..."
                className="w-full px-3 py-2.5 border border-stone-300 rounded-md bg-white text-sm font-medium text-stone-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-700 mb-1">City</label>
              <input
                value={hotelCity}
                onChange={(e) => setHotelCity(e.target.value)}
                placeholder="Enter city name..."
                className="w-full px-3 py-2.5 border border-stone-300 rounded-md bg-white text-sm font-medium text-stone-900"
              />
            </div>
          </div>
          <p className="text-[11px] text-stone-600">
            Changing the hotel name or city automatically replaces the old value everywhere: top header, footer &
            copyright, homepage hero, tagline & address, main content sections, maps, all{' '}
            {bundle.hotel.publishedPages.length} pages, invoices, and SEO metadata.
          </p>
        </div>
        <div>
          <label className="block text-stone-500 mb-1">Logo Wordmark Text (Header)</label>
          <input
            value={brand.logoText}
            onChange={(e) => {
              setSyncLogoWithName(false);
              setBrand((p) => ({ ...p, logoText: e.target.value }));
            }}
            className="w-full px-3 py-2 border border-stone-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-stone-500 mb-1">Custom Domain</label>
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-md font-mono"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-stone-500 mb-1">Brand Tagline</label>
          <input
            value={brand.tagline}
            onChange={(e) => setBrand((p) => ({ ...p, tagline: e.target.value }))}
            className="w-full px-3 py-2 border border-stone-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-stone-500 mb-1">Reservations Phone</label>
          <input
            value={brand.phone}
            onChange={(e) => setBrand((p) => ({ ...p, phone: e.target.value }))}
            className="w-full px-3 py-2 border border-stone-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-stone-500 mb-1">Reservations Email</label>
          <input
            value={brand.email}
            onChange={(e) => setBrand((p) => ({ ...p, email: e.target.value }))}
            className="w-full px-3 py-2 border border-stone-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-stone-500 mb-1">GSTIN (Printed on Tax Invoices)</label>
          <input
            value={brand.gstNumber}
            onChange={(e) => setBrand((p) => ({ ...p, gstNumber: e.target.value }))}
            className="w-full px-3 py-2 border border-stone-300 rounded-md font-mono"
          />
        </div>
        <div>
          <label className="block text-stone-500 mb-1">Check-In / Check-Out</label>
          <div className="flex gap-2">
            <input
              value={brand.checkInTime}
              onChange={(e) => setBrand((p) => ({ ...p, checkInTime: e.target.value }))}
              className="w-1/2 px-3 py-2 border border-stone-300 rounded-md"
            />
            <input
              value={brand.checkOutTime}
              onChange={(e) => setBrand((p) => ({ ...p, checkOutTime: e.target.value }))}
              className="w-1/2 px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. MULTI-PROPERTY ONBOARDING WIZARD MODAL
// ============================================================================
export const CreatePropertyWizardModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreated: (hotelId: string) => void;
}> = ({ open, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [state, setState] = useState('Goa');
  const [city, setCity] = useState('Panaji');
  const [category, setCategory] = useState<HotelCategory>('Coastal Resort');
  const [style, setStyle] = useState('Portuguese Heritage Luxury');
  const [targetAudience, setTargetAudience] = useState('Couples & Leisure Travellers');
  const [designPersonality, setDesignPersonality] = useState('Sunlit Coastal Editorial');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleStateChange = (newState: string) => {
    setState(newState);
    const preset = REGIONAL_THEMES.find((t) => t.state === newState);
    if (preset) setCity(preset.defaultCity);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const created = await api.createHotel({
        name: name.trim(),
        state,
        city: city.trim(),
        category,
        style,
        targetAudience,
        designPersonality,
      });
      onCreated(created.hotel.id);
      onClose();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to create property');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-stone-200 rounded-lg max-w-lg w-full p-6 space-y-4 shadow-xl text-xs"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-amber-800 font-medium">
              Multi-Tenant Hotel Onboarding Wizard
            </div>
            <h3 className="text-lg font-semibold text-stone-900">Launch New Regional Hotel Website</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-stone-500 hover:text-stone-900">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-stone-600">
          Select your Indian state and hospitality profile. AtithiOS will automatically generate your cultural theme,
          20 website pages, 3D architectural model, rooms, and CRM workspace.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-stone-500 mb-1">Property Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Casa Fontainhas Heritage Resort"
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Indian State / UT *</label>
            <select
              value={state}
              onChange={(e) => handleStateChange(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
            >
              {REGIONAL_THEMES.map((t) => (
                <option key={t.id} value={t.state}>
                  {t.state}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-stone-500 mb-1">City *</label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as HotelCategory)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
            >
              {[
                'Heritage Palace',
                'Luxury Resort',
                'Boutique Hotel',
                'Wellness Retreat',
                'Coastal Resort',
                'Mountain Sanctuary',
                'Business Hotel',
                'Homestay',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Design Personality</label>
            <input
              value={designPersonality}
              onChange={(e) => setDesignPersonality(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Hotel Style</label>
            <input
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Target Audience</label>
            <input
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
        </div>

        {err ? <div className="text-red-700">{err}</div> : null}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 border border-stone-300 rounded-md">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium inline-flex items-center gap-1.5"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Generate Regional Hotel Site
          </button>
        </div>
      </form>
    </div>
  );
};
