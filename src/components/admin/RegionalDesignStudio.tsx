import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Check,
  Copy,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Upload,
} from 'lucide-react';
import { REGIONAL_THEMES, getRegionalThemeByState } from '../../data/regionalThemes';
import { buildThemeFromState } from '../../data/seedData';
import { propagateHotelIdentitySync } from '../../lib/hotelNameSync';
import type { PublicHotelData } from '../../lib/api';
import type {
  ArchitectureArchetype,
  CustomThemeConfig,
  HotelBundle,
  HotelCategory,
  MotifPattern,
  PageSlug,
  RegionalThemePreset,
} from '../../types/platform';
import { StorefrontApp } from '../storefront/StorefrontApp';
import { ThreeArchitectureViewer } from '../ThreeArchitectureViewer';

interface RegionalDesignStudioProps {
  bundle: HotelBundle;
  onSaveDraftHotel: (patch: Partial<HotelBundle['hotel']>) => Promise<void>;
  onPublish: (label: string) => Promise<void>;
  saving: boolean;
}

const HOTEL_CATEGORIES: HotelCategory[] = [
  'Heritage Palace',
  'Luxury Resort',
  'Boutique Hotel',
  'Wellness Retreat',
  'Coastal Resort',
  'Mountain Sanctuary',
  'Business Hotel',
  'Homestay',
];

const DISPLAY_FONTS = [
  { label: 'Cormorant Garamond (Royal Serif)', value: '"Cormorant Garamond", Georgia, serif' },
  { label: 'Playfair Display (Editorial Serif)', value: '"Playfair Display", Georgia, serif' },
  { label: 'Fraunces (Warm Craft Serif)', value: '"Fraunces", Georgia, serif' },
  { label: 'Bricolage Grotesque (Modern Display)', value: '"Bricolage Grotesque", sans-serif' },
];

const BODY_FONTS = [
  { label: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'Manrope', value: '"Manrope", sans-serif' },
];

const MOTIF_OPTIONS: MotifPattern[] = [
  'jharokha',
  'bandhani',
  'nalukettu',
  'azulejo',
  'phulkari',
  'kathkuni',
  'kolam',
  'warli',
  'terracotta',
  'kalamkari',
  'chikan',
  'madhubani',
  'pattachitra',
  'thangka',
  'kashmiri',
  'minimal_arch',
];

const ARCH_3D_OPTIONS: Array<{ value: ArchitectureArchetype; label: string }> = [
  { value: 'rajasthan_palace', label: 'Rajputana Jharokha Palace' },
  { value: 'kerala_nalukettu', label: 'Kerala Nalukettu Courtyard' },
  { value: 'goa_coastal', label: 'Goan Balcão Coastal Villa' },
  { value: 'himalayan_chalet', label: 'Himalayan Kath-Kuni Chalet' },
  { value: 'heritage_courtyard', label: 'Heritage Courtyard Haveli' },
];

const PAGE_OVERRIDE_SLUGS: PageSlug[] = ['home', 'rooms', 'dining', 'experiences', 'offers', 'weddings', 'booking'];

export const RegionalDesignStudio: React.FC<RegionalDesignStudioProps> = ({
  bundle,
  onSaveDraftHotel,
  onPublish,
  saving,
}) => {
  const { hotel } = bundle;
  const [draftTheme, setDraftTheme] = useState<CustomThemeConfig>(hotel.draftTheme);
  const [stateSearch, setStateSearch] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile' | '3d'>('desktop');
  const [previewPageSlug, setPreviewPageSlug] = useState<PageSlug>('home');
  const [pendingStatePreset, setPendingStatePreset] = useState<RegionalThemePreset | null>(null);
  const [customThemeName, setCustomThemeName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [locationMeta, setLocationMeta] = useState({
    name: hotel.name,
    country: hotel.country,
    state: hotel.state,
    city: hotel.city,
    region: hotel.region,
    category: hotel.category,
    style: hotel.style,
    targetAudience: hotel.targetAudience,
    designPersonality: hotel.designPersonality,
  });

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return REGIONAL_THEMES;
    return REGIONAL_THEMES.filter(
      (t) =>
        t.state.toLowerCase().includes(q) ||
        t.regionLabel.toLowerCase().includes(q) ||
        t.defaultCity.toLowerCase().includes(q)
    );
  }, [stateSearch]);

  const activePreset = useMemo(
    () => REGIONAL_THEMES.find((p) => p.id === draftTheme.regionalPresetId) || getRegionalThemeByState(locationMeta.state),
    [draftTheme.regionalPresetId, locationMeta.state]
  );

  const previewPublicData: PublicHotelData = useMemo(() => {
    const syncPreview = propagateHotelIdentitySync(hotel, {
      name: locationMeta.name,
      city: locationMeta.city,
      draftPages: hotel.draftPages,
      publishedPages: hotel.draftPages,
    });
    const previewHotel = {
      ...hotel,
      ...locationMeta,
      ...(syncPreview.renamed || syncPreview.cityChanged
        ? {
            name: syncPreview.newName,
            city: syncPreview.newCity,
            brand: syncPreview.patch.brand || hotel.brand,
            seo: syncPreview.patch.seo || hotel.seo,
          }
        : {}),
      publishedTheme: draftTheme,
      publishedPages: syncPreview.patch.draftPages || hotel.draftPages,
    };

    return {
      hotel: previewHotel,
      rooms: bundle.rooms,
      restaurants: bundle.restaurants,
      offers: bundle.offers,
      coupons: bundle.coupons.filter((c) => c.active).map((c) => ({
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minBookingAmount: c.minBookingAmount,
      })),
      media: bundle.media,
      reviews: bundle.reviews.filter((r) => r.published),
    };
  }, [bundle, hotel, locationMeta, draftTheme]);

  const applyPendingPreset = (preserveCustomBrandColors: boolean) => {
    if (!pendingStatePreset) return;
    const fresh = buildThemeFromState(hotel.id, pendingStatePreset.state);
    const merged: CustomThemeConfig = preserveCustomBrandColors
      ? {
          ...fresh,
          colors: {
            ...fresh.colors,
            primary: draftTheme.colors.primary,
            accent: draftTheme.colors.accent,
          },
          hasCustomBrandOverrides: true,
        }
      : fresh;

    setDraftTheme(merged);
    setLocationMeta((prev) => ({
      ...prev,
      state: pendingStatePreset.state,
      city: pendingStatePreset.defaultCity,
      region: pendingStatePreset.regionLabel,
    }));
    setPendingStatePreset(null);
    setStatusMessage(
      preserveCustomBrandColors
        ? `Applied ${pendingStatePreset.state} cultural architecture & motifs while preserving your custom brand colors.`
        : `Previewing full ${pendingStatePreset.state} regional cultural theme. Click Save Draft or Publish Live to apply.`
    );
  };

  const updateColor = (key: keyof CustomThemeConfig['colors'], value: string) => {
    setDraftTheme((prev) => ({
      ...prev,
      hasCustomBrandOverrides: true,
      colors: { ...prev.colors, [key]: value },
      updatedAt: new Date().toISOString(),
    }));
  };

  const updatePageOverrideColor = (slug: PageSlug, key: 'background' | 'primary', value: string) => {
    setDraftTheme((prev) => ({
      ...prev,
      hasCustomBrandOverrides: true,
      pageOverrides: {
        ...prev.pageOverrides,
        [slug]: {
          ...(prev.pageOverrides?.[slug] || {}),
          [key]: value,
        },
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const clearPageOverride = (slug: PageSlug) => {
    setDraftTheme((prev) => {
      const next = { ...prev.pageOverrides };
      delete next[slug];
      return { ...prev, pageOverrides: next };
    });
  };

  const handleSaveCustomThemePreset = async () => {
    const label = customThemeName.trim() || `${draftTheme.name} Custom`;
    const copy: CustomThemeConfig = {
      ...draftTheme,
      id: `custom-${Date.now()}`,
      name: label,
      updatedAt: new Date().toISOString(),
    };
    const nextSaved = [copy, ...(hotel.savedCustomThemes || [])];
    await onSaveDraftHotel({
      ...locationMeta,
      draftTheme,
      savedCustomThemes: nextSaved,
    });
    setCustomThemeName('');
    setStatusMessage(`Saved custom theme "${label}" to your theme library.`);
  };

  const handleDuplicateTheme = async (source: CustomThemeConfig) => {
    const copy: CustomThemeConfig = {
      ...source,
      id: `dup-${Date.now()}`,
      name: `${source.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    await onSaveDraftHotel({
      savedCustomThemes: [copy, ...(hotel.savedCustomThemes || [])],
    });
    setStatusMessage(`Duplicated "${source.name}".`);
  };

  const handleResetRegionalDefaults = () => {
    const reset = buildThemeFromState(hotel.id, locationMeta.state);
    setDraftTheme(reset);
    setStatusMessage(`Reset design controls to ${locationMeta.state} regional defaults.`);
  };

  const handleSaveDraft = async () => {
    const preset = getRegionalThemeByState(locationMeta.state);
    await onSaveDraftHotel({
      ...locationMeta,
      coordinates: preset.coordinates,
      draftTheme,
    });
    setStatusMessage('Regional theme draft saved to database.');
  };

  const handlePublishLive = async () => {
    const preset = getRegionalThemeByState(locationMeta.state);
    await onSaveDraftHotel({
      ...locationMeta,
      coordinates: preset.coordinates,
      draftTheme,
    });
    await onPublish(`Regional Theme · ${locationMeta.state} (${draftTheme.name})`);
    setStatusMessage('Published regional theme live to hotel storefront with version snapshot.');
  };

  return (
    <div className="space-y-6">
      {/* Studio Action Bar */}
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-amber-800 font-medium">
            State-Based Cultural Theme Engine · All 36 Indian States & UTs
          </div>
          <h2 className="text-2xl font-semibold text-stone-900 mt-0.5">Regional Design Studio</h2>
          <p className="text-xs text-stone-500 mt-1">
            Active Preset: <strong>{activePreset.state}</strong> — {activePreset.architecturalReference}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetRegionalDefaults}
            className="px-3.5 py-2 text-xs font-medium border border-stone-300 rounded-md text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDraft}
            className="px-4 py-2 text-xs font-medium border border-stone-900 text-stone-900 rounded-md hover:bg-stone-50 inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handlePublishLive}
            className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md hover:bg-stone-800 inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            Publish Theme Live
          </button>
        </div>
      </div>

      {statusMessage ? (
        <div className="px-4 py-3 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md">
          {statusMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Control Column */}
        <div className="xl:col-span-5 space-y-5">
          {/* 1. Property Identity & Location Selector */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-semibold text-stone-900 uppercase tracking-wider">
              1. Property Profile & Destination
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block text-stone-700 font-medium mb-1">
                  Hotel Name (Updates Header, Footer, Hero & All Pages Live)
                </label>
                <input
                  type="text"
                  value={locationMeta.name}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Enter hotel name..."
                  className="w-full px-3 py-2 border border-stone-300 rounded-md font-medium text-stone-900"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Country</label>
                <input
                  type="text"
                  value={locationMeta.country}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, country: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">City (Updates Entire Website Live)</label>
                <input
                  type="text"
                  value={locationMeta.city}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, city: e.target.value }))}
                  placeholder="Enter city name..."
                  className="w-full px-3 py-2 border border-stone-300 rounded-md font-medium text-stone-900"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-stone-500 mb-1">Local Region / Destination</label>
                <input
                  type="text"
                  value={locationMeta.region}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, region: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Hotel Category</label>
                <select
                  value={locationMeta.category}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, category: e.target.value as HotelCategory }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
                >
                  {HOTEL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Hotel Style</label>
                <input
                  type="text"
                  value={locationMeta.style}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, style: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Target Audience</label>
                <input
                  type="text"
                  value={locationMeta.targetAudience}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, targetAudience: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Design Personality</label>
                <input
                  type="text"
                  value={locationMeta.designPersonality}
                  onChange={(e) => setLocationMeta((p) => ({ ...p, designPersonality: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
            </div>
          </div>

          {/* 2. All 36 Indian States & Union Territories Picker */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-900 uppercase tracking-wider">
                2. Select Indian State / UT ({REGIONAL_THEMES.length})
              </h3>
              <input
                type="text"
                value={stateSearch}
                onChange={(e) => setStateSearch(e.target.value)}
                placeholder="Filter state..."
                className="px-2.5 py-1 text-xs border border-stone-300 rounded-md w-36"
              />
            </div>
            <div className="max-h-64 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {filteredStates.map((preset) => {
                const isSelected = preset.id === draftTheme.regionalPresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPendingStatePreset(preset)}
                    className={`p-2.5 text-left border rounded-md transition-colors ${
                      isSelected ? 'border-stone-900 bg-stone-50' : 'border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-stone-900 truncate">{preset.state}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.colors.primary }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.colors.accent }}
                        />
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500 truncate mt-0.5">{preset.regionLabel}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Visual Tokens, Typography, Motifs, 3D Architecture & Per-Page Overrides */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-semibold text-stone-900 uppercase tracking-wider flex items-center gap-2">
              <Palette className="w-4 h-4" />
              3. Customize Visual Identity
            </h3>

            <div className="grid grid-cols-3 gap-3 text-xs">
              {(
                [
                  ['background', 'Canvas'],
                  ['surface', 'Surface'],
                  ['ink', 'Ink Text'],
                  ['primary', 'Primary'],
                  ['accent', 'Accent'],
                  ['border', 'Border'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="space-y-1">
                  <span className="block text-stone-500">{label}</span>
                  <div className="flex items-center gap-2 border border-stone-200 rounded p-1">
                    <input
                      type="color"
                      value={draftTheme.colors[key]}
                      onChange={(e) => updateColor(key, e.target.value)}
                      className="w-6 h-6 cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-stone-700">{draftTheme.colors[key]}</span>
                  </div>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-stone-100">
              <div>
                <label className="block text-stone-500 mb-1">Display Typography</label>
                <select
                  value={draftTheme.typography.displayFont}
                  onChange={(e) =>
                    setDraftTheme((p) => ({
                      ...p,
                      hasCustomBrandOverrides: true,
                      typography: { ...p.typography, displayFont: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-2 border border-stone-300 rounded-md bg-white"
                >
                  {DISPLAY_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Body Typography</label>
                <select
                  value={draftTheme.typography.bodyFont}
                  onChange={(e) =>
                    setDraftTheme((p) => ({
                      ...p,
                      hasCustomBrandOverrides: true,
                      typography: { ...p.typography, bodyFont: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-2 border border-stone-300 rounded-md bg-white"
                >
                  {BODY_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Cultural Border Motif</label>
                <select
                  value={draftTheme.motif}
                  onChange={(e) =>
                    setDraftTheme((p) => ({
                      ...p,
                      hasCustomBrandOverrides: true,
                      motif: e.target.value as MotifPattern,
                    }))
                  }
                  className="w-full px-2.5 py-2 border border-stone-300 rounded-md bg-white capitalize"
                >
                  {MOTIF_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-stone-500 mb-1">3D Regional Pavilion Model</label>
                <select
                  value={draftTheme.architecture3D}
                  onChange={(e) =>
                    setDraftTheme((p) => ({
                      ...p,
                      hasCustomBrandOverrides: true,
                      architecture3D: e.target.value as ArchitectureArchetype,
                    }))
                  }
                  className="w-full px-2.5 py-2 border border-stone-300 rounded-md bg-white"
                >
                  {ARCH_3D_OPTIONS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Corner Radius</label>
                <select
                  value={draftTheme.styling.borderRadius}
                  onChange={(e) =>
                    setDraftTheme((p) => ({
                      ...p,
                      styling: { ...p.styling, borderRadius: e.target.value as CustomThemeConfig['styling']['borderRadius'] },
                    }))
                  }
                  className="w-full px-2.5 py-2 border border-stone-300 rounded-md bg-white"
                >
                  <option value="sharp">Architectural Sharp</option>
                  <option value="refined">Refined Heritage</option>
                  <option value="soft">Soft Resort</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Motion & Animation</label>
                <select
                  value={draftTheme.styling.animationStyle}
                  onChange={(e) =>
                    setDraftTheme((p) => ({
                      ...p,
                      styling: {
                        ...p.styling,
                        animationStyle: e.target.value as CustomThemeConfig['styling']['animationStyle'],
                      },
                    }))
                  }
                  className="w-full px-2.5 py-2 border border-stone-300 rounded-md bg-white"
                >
                  <option value="graceful">Graceful Heritage</option>
                  <option value="crisp">Crisp Boutique</option>
                  <option value="calm">Calm Wellness</option>
                </select>
              </div>
            </div>

            {/* Per-Page Theme Override */}
            <div className="pt-3 border-t border-stone-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-stone-800">Apply Theme Override to Individual Page</span>
                <select
                  value={previewPageSlug}
                  onChange={(e) => setPreviewPageSlug(e.target.value as PageSlug)}
                  className="px-2 py-1 border border-stone-300 rounded bg-white"
                >
                  {PAGE_OVERRIDE_SLUGS.map((s) => (
                    <option key={s} value={s}>
                      /{s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-stone-500">Page Bg:</span>
                  <input
                    type="color"
                    value={draftTheme.pageOverrides?.[previewPageSlug]?.background || draftTheme.colors.background}
                    onChange={(e) => updatePageOverrideColor(previewPageSlug, 'background', e.target.value)}
                  />
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-stone-500">Page Primary:</span>
                  <input
                    type="color"
                    value={draftTheme.pageOverrides?.[previewPageSlug]?.primary || draftTheme.colors.primary}
                    onChange={(e) => updatePageOverrideColor(previewPageSlug, 'primary', e.target.value)}
                  />
                </label>
                {draftTheme.pageOverrides?.[previewPageSlug] ? (
                  <button
                    type="button"
                    onClick={() => clearPageOverride(previewPageSlug)}
                    className="text-red-700 underline"
                  >
                    Clear /{previewPageSlug} override
                  </button>
                ) : null}
              </div>
            </div>

            {/* Save & Duplicate Custom Themes */}
            <div className="pt-3 border-t border-stone-100 space-y-2.5 text-xs">
              <div className="font-medium text-stone-800">Saved Custom Themes</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customThemeName}
                  onChange={(e) => setCustomThemeName(e.target.value)}
                  placeholder="Name custom theme preset..."
                  className="flex-1 px-3 py-1.5 border border-stone-300 rounded-md"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomThemePreset}
                  className="px-3 py-1.5 bg-stone-900 text-white rounded-md inline-flex items-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
              {(hotel.savedCustomThemes || []).length > 0 ? (
                <div className="space-y-1.5">
                  {hotel.savedCustomThemes.map((saved) => (
                    <div
                      key={saved.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 border border-stone-200 rounded"
                    >
                      <button
                        type="button"
                        onClick={() => setDraftTheme(saved)}
                        className="text-left font-medium text-stone-800 hover:underline truncate"
                      >
                        {saved.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateTheme(saved)}
                        className="text-stone-500 hover:text-stone-900 inline-flex items-center gap-1"
                        title="Duplicate theme"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Right Live Responsive Preview Column */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-white border border-stone-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-stone-700">
              Live Preview · <span className="text-stone-500">{draftTheme.name}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['desktop', Monitor, 'Desktop'],
                  ['tablet', Tablet, 'Tablet'],
                  ['mobile', Smartphone, 'Mobile'],
                  ['3d', Box, '3D Pavilion'],
                ] as const
              ).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreviewDevice(mode)}
                  className={`px-3 py-1.5 text-xs rounded-md inline-flex items-center gap-1.5 ${
                    previewDevice === mode
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {previewDevice === '3d' ? (
            <ThreeArchitectureViewer
              archetype={draftTheme.architecture3D}
              primaryColor={draftTheme.colors.primary}
              accentColor={draftTheme.colors.accent}
              propertyName={previewPublicData.hotel.name}
              stateName={locationMeta.state}
              heightClass="h-[620px]"
            />
          ) : (
            <div className="bg-stone-200/70 border border-stone-300 rounded-lg p-4 overflow-x-auto flex justify-center">
              <div
                className="bg-white shadow-md rounded overflow-y-auto border border-stone-300 transition-all duration-300"
                style={{
                  width:
                    previewDevice === 'mobile'
                      ? '390px'
                      : previewDevice === 'tablet'
                        ? '768px'
                        : '100%',
                  height: '680px',
                }}
              >
                <StorefrontApp
                  key={`${draftTheme.regionalPresetId}-${previewPageSlug}`}
                  data={previewPublicData}
                  hotels={[]}
                  onSwitchHotel={() => {}}
                  overrideTheme={draftTheme}
                  overridePages={previewPublicData.hotel.publishedPages}
                  previewMode
                  initialSlug={previewPageSlug}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Brand Protection Confirmation Modal */}
      {pendingStatePreset ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-lg max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-semibold text-stone-900">
                  Preview & Confirm {pendingStatePreset.state} Cultural Theme
                </h3>
                <p className="text-sm text-stone-600 mt-1">
                  Switching to <strong>{pendingStatePreset.state}</strong> ({pendingStatePreset.regionLabel}) will update
                  architectural motifs ({pendingStatePreset.motif}), 3D suite architecture, and typography.
                  {draftTheme.hasCustomBrandOverrides
                    ? ' You have manual brand color customizations active — choose how you would like to apply this regional theme.'
                    : ''}
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-md space-y-2 text-xs">
              <div className="font-medium text-stone-800">{pendingStatePreset.architecturalReference}</div>
              <div className="text-stone-600">{pendingStatePreset.culturalNotes}</div>
              <div className="flex items-center gap-2 pt-1">
                {Object.entries(pendingStatePreset.colors)
                  .slice(0, 6)
                  .map(([k, hex]) => (
                    <span
                      key={k}
                      className="w-5 h-5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                      title={`${k}: ${hex}`}
                    />
                  ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingStatePreset(null)}
                className="px-4 py-2 text-xs font-medium border border-stone-300 rounded-md text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => applyPendingPreset(true)}
                className="px-4 py-2 text-xs font-medium border border-stone-900 text-stone-900 rounded-md"
              >
                Keep My Brand Colors + Apply Motifs
              </button>
              <button
                type="button"
                onClick={() => applyPendingPreset(false)}
                className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md"
              >
                Apply Full {pendingStatePreset.state} Theme
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
