import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  FilePlus,
  GripVertical,
  History,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import type {
  HotelBundle,
  PageSection,
  PageSlug,
  SectionType,
  SitePage,
} from '../../types/platform';

interface VisualWebsiteBuilderProps {
  bundle: HotelBundle;
  onSaveDraftPages: (pages: SitePage[]) => Promise<void>;
  onPublish: (label: string) => Promise<void>;
  onRestoreVersion: (versionId: string) => Promise<void>;
  saving: boolean;
}

const SECTION_CATALOG: Array<{ type: SectionType; label: string; defaultTitle: string }> = [
  { type: 'announcement_bar', label: 'Announcement Bar', defaultTitle: 'Complimentary Heritage Welcome on Direct Bookings' },
  { type: 'hero_banner', label: 'Hero Banner', defaultTitle: 'A Sanctuary of Living Heritage' },
  { type: 'image_slider', label: 'Image Slider', defaultTitle: 'Architectural Gallery' },
  { type: 'video_background', label: 'Video / Cinematic Feature', defaultTitle: 'Life Inside the Courtyard' },
  { type: 'booking_widget', label: 'Quick Booking Widget', defaultTitle: 'Check Availability' },
  { type: 'welcome', label: 'Welcome Editorial', defaultTitle: 'Welcome to Our Courtyard' },
  { type: 'about_property', label: 'About Property', defaultTitle: 'Our Story & Craftsmanship' },
  { type: 'featured_rooms', label: 'Featured Rooms Grid', defaultTitle: 'Signature Rooms & Suites' },
  { type: 'room_categories', label: 'Room Categories Showcase', defaultTitle: 'Explore Suite Categories' },
  { type: 'amenities', label: 'Amenities Grid', defaultTitle: 'Property Amenities' },
  { type: 'dining_experience', label: 'Dining Experience', defaultTitle: 'Royal Kitchens & Culinary Craft' },
  { type: 'swimming_pool', label: 'Swimming Pool Feature', defaultTitle: 'Courtyard Stepwell Pool' },
  { type: 'spa_wellness', label: 'Spa & Wellness', defaultTitle: 'Ayurveda & Holistic Sanctuary' },
  { type: 'cultural_experiences', label: 'Cultural Experiences', defaultTitle: 'Curated Local Immersion' },
  { type: 'destination_highlights', label: 'Destination Highlights', defaultTitle: 'Discover the Region' },
  { type: 'local_attractions', label: 'Local Attractions', defaultTitle: 'Nearby Landmarks' },
  { type: 'architecture_3d', label: 'Interactive 3D Architecture', defaultTitle: '3D Architectural Tour' },
  { type: 'special_packages', label: 'Special Packages', defaultTitle: 'Curated Stay Packages' },
  { type: 'offers', label: 'Seasonal Offers', defaultTitle: 'Direct Booking Privileges' },
  { type: 'testimonials', label: 'Guest Testimonials', defaultTitle: 'Guest Reflections' },
  { type: 'awards', label: 'Awards & Honours', defaultTitle: 'Hospitality Recognition' },
  { type: 'image_gallery', label: 'Image Gallery Grid', defaultTitle: 'Visual Archive' },
  { type: 'map_location', label: 'Google Map & Directions', defaultTitle: 'Location & Nearby Landmarks' },
  { type: 'newsletter', label: 'Newsletter Signup', defaultTitle: 'Join Our Patron Circle' },
];

export const VisualWebsiteBuilder: React.FC<VisualWebsiteBuilderProps> = ({
  bundle,
  onSaveDraftPages,
  onPublish,
  onRestoreVersion,
  saving,
}) => {
  const [pages, setPages] = useState<SitePage[]>(bundle.hotel.draftPages);
  const [selectedSlug, setSelectedSlug] = useState<string>(bundle.hotel.draftPages[0]?.slug || 'home');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    bundle.hotel.draftPages[0]?.sections[0]?.id || ''
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [showNewPageForm, setShowNewPageForm] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [showVersions, setShowVersions] = useState(false);
  const [aiWriting, setAiWriting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activePage = useMemo(
    () => pages.find((p) => p.slug === selectedSlug) || pages[0],
    [pages, selectedSlug]
  );

  const activeSection = useMemo(
    () => activePage?.sections.find((s) => s.id === selectedSectionId) || activePage?.sections[0] || null,
    [activePage, selectedSectionId]
  );

  const updatePage = (updater: (p: SitePage) => SitePage) => {
    setPages((prev) => prev.map((p) => (p.slug === activePage.slug ? updater(p) : p)));
  };

  const updateSection = (sectionId: string, patch: Partial<PageSection>) => {
    updatePage((page) => ({
      ...page,
      updatedAt: new Date().toISOString(),
      sections: page.sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)),
    }));
  };

  const addSection = (type: SectionType) => {
    const template = SECTION_CATALOG.find((c) => c.type === type);
    const created: PageSection = {
      id: `sec-${Date.now()}`,
      type,
      visible: true,
      layout: 'default',
      spacing: 'normal',
      title: template?.defaultTitle || 'New Section',
      subtitle: `${bundle.hotel.city}, ${bundle.hotel.state}`,
      body: `Tailored hospitality storytelling for ${bundle.hotel.name}.`,
      ctaLabel: 'Explore More',
      ctaTarget: 'booking',
      imageUrl: bundle.media[0]?.url,
      imagePosition: 'right',
    };
    updatePage((page) => ({
      ...page,
      sections: [...page.sections, created],
    }));
    setSelectedSectionId(created.id);
    setFeedback(`Added "${template?.label || type}" section to /${activePage.slug}.`);
  };

  const duplicateSection = (section: PageSection) => {
    const copy: PageSection = {
      ...section,
      id: `sec-${Date.now()}`,
      title: `${section.title} (Copy)`,
    };
    updatePage((page) => {
      const idx = page.sections.findIndex((s) => s.id === section.id);
      const next = [...page.sections];
      next.splice(idx + 1, 0, copy);
      return { ...page, sections: next };
    });
    setSelectedSectionId(copy.id);
  };

  const deleteSection = (sectionId: string) => {
    updatePage((page) => ({
      ...page,
      sections: page.sections.filter((s) => s.id !== sectionId),
    }));
  };

  const moveSection = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= activePage.sections.length) return;
    updatePage((page) => {
      const next = [...page.sections];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...page, sections: next };
    });
  };

  const handleCreateCustomPage = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = (newPageSlug || newPageTitle)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!slug) return;
    if (pages.some((p) => p.slug === slug)) {
      setFeedback(`A page with slug /${slug} already exists.`);
      return;
    }
    const created: SitePage = {
      slug,
      title: newPageTitle.trim() || slug,
      isCustom: true,
      heroTitle: newPageTitle.trim() || 'Seasonal Landing Page',
      heroSubtitle: `Exclusive campaign by ${bundle.hotel.name}`,
      heroImage: bundle.media[0]?.url,
      sections: [
        {
          id: `sec-${Date.now()}`,
          type: 'welcome',
          visible: true,
          layout: 'split',
          spacing: 'normal',
          title: newPageTitle.trim(),
          subtitle: `${bundle.hotel.city}, ${bundle.hotel.state}`,
          body: 'Customize this promotional landing page using the section editor and publish live.',
          ctaLabel: 'Book This Offer',
          ctaTarget: 'booking',
          imageUrl: bundle.media[0]?.url,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    setPages((prev) => [...prev, created]);
    setSelectedSlug(created.slug);
    setSelectedSectionId(created.sections[0].id);
    setNewPageTitle('');
    setNewPageSlug('');
    setShowNewPageForm(false);
    setFeedback(`Created custom landing page /${created.slug}.`);
  };

  const handleAICopywrite = async () => {
    if (!activeSection) return;
    setAiWriting(true);
    setFeedback(null);
    try {
      const res = await api.aiConcierge({
        mode: 'copywriter',
        hotelName: bundle.hotel.name,
        city: bundle.hotel.city,
        state: bundle.hotel.state,
        prompt: `Write a refined, evocative 2-sentence luxury hospitality paragraph for the "${activeSection.title}" (${activeSection.type}) section of ${bundle.hotel.name} in ${bundle.hotel.city}, ${bundle.hotel.state}.`,
      });
      updateSection(activeSection.id, { body: res.text.trim() });
      setFeedback('Updated section copy with AI Hospitality Copywriter.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'AI Copywriter unavailable');
    } finally {
      setAiWriting(false);
    }
  };

  const handleSaveDraft = async () => {
    await onSaveDraftPages(pages);
    setFeedback('Saved draft pages to database. Live storefront remains unchanged until published.');
  };

  const handlePublish = async () => {
    await onSaveDraftPages(pages);
    await onPublish(`Page Builder · /${activePage.slug} updated`);
    setFeedback('Published all page changes live and saved version snapshot.');
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-amber-800 font-medium">
            Drag-and-Drop Visual Website Builder · {pages.length} Pages
          </div>
          <h2 className="text-2xl font-semibold text-stone-900 mt-0.5">Pages & Section Studio</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowVersions((v) => !v)}
            className="px-3.5 py-2 text-xs font-medium border border-stone-300 rounded-md text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5"
          >
            <History className="w-3.5 h-3.5" />
            Versions ({bundle.versions.length})
          </button>
          <button
            type="button"
            onClick={() => setShowNewPageForm((v) => !v)}
            className="px-3.5 py-2 text-xs font-medium border border-stone-300 rounded-md text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5"
          >
            <FilePlus className="w-3.5 h-3.5" />
            New Landing Page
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
            onClick={handlePublish}
            className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md hover:bg-stone-800 inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            Publish Live
          </button>
        </div>
      </div>

      {feedback ? (
        <div className="px-4 py-3 text-xs bg-stone-900 text-white rounded-md">{feedback}</div>
      ) : null}

      {/* New Custom Page Form */}
      {showNewPageForm ? (
        <form
          onSubmit={handleCreateCustomPage}
          className="bg-white border border-stone-200 rounded-lg p-4 flex flex-wrap items-end gap-3 text-xs"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-stone-500 mb-1">Custom Page Title</label>
            <input
              required
              type="text"
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              placeholder="e.g., Diwali Royal Retreat 2026"
              className="w-full px-3 py-2 border border-stone-300 rounded-md"
            />
          </div>
          <div className="w-52">
            <label className="block text-stone-500 mb-1">URL Slug</label>
            <input
              type="text"
              value={newPageSlug}
              onChange={(e) => setNewPageSlug(e.target.value)}
              placeholder="diwali-retreat"
              className="w-full px-3 py-2 border border-stone-300 rounded-md font-mono"
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium">
            Create Page
          </button>
        </form>
      ) : null}

      {/* Version History Drawer */}
      {showVersions ? (
        <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
          <div className="text-sm font-semibold text-stone-900">Published Version History & Rollback</div>
          {bundle.versions.length === 0 ? (
            <p className="text-xs text-stone-500">Publish your first change to create a restorable snapshot.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {bundle.versions.map((ver) => (
                <div
                  key={ver.id}
                  className="p-3 border border-stone-200 rounded-md flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-stone-900">{ver.label}</div>
                    <div className="text-stone-500">
                      {new Date(ver.createdAt).toLocaleString()} · {ver.createdBy}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onRestoreVersion(ver.id);
                      setFeedback(`Restored snapshot "${ver.label}" into draft.`);
                    }}
                    className="px-3 py-1.5 border border-stone-300 rounded hover:bg-stone-50 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* 3-Column Visual Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Pages List */}
        <div className="lg:col-span-3 bg-white border border-stone-200 rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500 px-1">
            Website Pages ({pages.length})
          </div>
          <div className="max-h-[560px] overflow-y-auto space-y-1">
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => {
                  setSelectedSlug(p.slug);
                  setSelectedSectionId(p.sections[0]?.id || '');
                }}
                className={`w-full text-left px-3 py-2 rounded-md text-xs flex items-center justify-between ${
                  activePage.slug === p.slug
                    ? 'bg-stone-900 text-white font-medium'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span className="truncate">{p.title}</span>
                <span className="text-[10px] opacity-70">{p.sections.length}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Column 2: Draggable Sections Stack + Add Section Catalog */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                /{activePage.slug} Sections ({activePage.sections.length})
              </div>
              <span className="text-[11px] text-stone-400">Drag to reorder</span>
            </div>

            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
              {activePage.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveSection(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`p-2.5 border rounded-md flex items-center gap-2 cursor-pointer transition-colors ${
                    activeSection?.id === sec.id
                      ? 'border-stone-900 bg-stone-50'
                      : 'border-stone-200 hover:border-stone-300'
                  } ${!sec.visible ? 'opacity-55' : ''}`}
                >
                  <GripVertical className="w-3.5 h-3.5 text-stone-400 shrink-0 cursor-grab" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-stone-900 truncate">{sec.title}</div>
                    <div className="text-[10px] text-stone-500 uppercase tracking-wider">{sec.type.replace(/_/g, ' ')}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, idx - 1)}
                      className="p-1 text-stone-500 hover:text-stone-900"
                      title="Move up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, idx + 1)}
                      className="p-1 text-stone-500 hover:text-stone-900"
                      title="Move down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSection(sec.id, { visible: !sec.visible })}
                      className="p-1 text-stone-500 hover:text-stone-900"
                      title={sec.visible ? 'Hide section' : 'Show section'}
                    >
                      {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateSection(sec)}
                      className="p-1 text-stone-500 hover:text-stone-900"
                      title="Duplicate section"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(sec.id)}
                      className="p-1 text-red-600 hover:text-red-800"
                      title="Delete section"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Add Section Palette */}
          <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Add Section Block ({SECTION_CATALOG.length} Types)
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
              {SECTION_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addSection(item.type)}
                  className="px-2.5 py-1.5 text-[11px] text-left border border-stone-200 rounded hover:border-stone-900 hover:bg-stone-50 flex items-center gap-1.5"
                >
                  <Plus className="w-3 h-3 shrink-0 text-stone-500" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Column 3: Section & Page Inspector */}
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-lg p-5 space-y-5 text-xs">
          {/* Page Hero Meta */}
          <div className="pb-4 border-b border-stone-200 space-y-3">
            <div className="font-semibold uppercase tracking-wider text-stone-500">
              Page Header Settings (/{activePage.slug})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-500 mb-1">Hero Title</label>
                <input
                  type="text"
                  value={activePage.heroTitle}
                  onChange={(e) => updatePage((p) => ({ ...p, heroTitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Hero Subtitle</label>
                <input
                  type="text"
                  value={activePage.heroSubtitle}
                  onChange={(e) => updatePage((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>
            </div>
          </div>

          {activeSection ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold uppercase tracking-wider text-stone-500">
                    Section Inspector · {activeSection.type.replace(/_/g, ' ')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={aiWriting}
                  onClick={handleAICopywrite}
                  className="px-3 py-1.5 bg-amber-800 text-white rounded-md inline-flex items-center gap-1.5 hover:bg-amber-900 disabled:opacity-60"
                >
                  {aiWriting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  AI Rewrite Copy
                </button>
              </div>

              <div>
                <label className="block text-stone-500 mb-1">Headline</label>
                <input
                  type="text"
                  value={activeSection.title}
                  onChange={(e) => updateSection(activeSection.id, { title: e.target.value })}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-stone-500 mb-1">Eyebrow / Subtitle</label>
                <input
                  type="text"
                  value={activeSection.subtitle || ''}
                  onChange={(e) => updateSection(activeSection.id, { subtitle: e.target.value })}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-stone-500 mb-1">Body Content</label>
                <textarea
                  rows={4}
                  value={activeSection.body || ''}
                  onChange={(e) => updateSection(activeSection.id, { body: e.target.value })}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-500 mb-1">CTA Button Label</label>
                  <input
                    type="text"
                    value={activeSection.ctaLabel || ''}
                    onChange={(e) => updateSection(activeSection.id, { ctaLabel: e.target.value })}
                    className="w-full px-3 py-2 border border-stone-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-stone-500 mb-1">CTA Target Page</label>
                  <select
                    value={activeSection.ctaTarget || 'booking'}
                    onChange={(e) => updateSection(activeSection.id, { ctaTarget: e.target.value as PageSlug })}
                    className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
                  >
                    {['booking', 'rooms', 'dining', 'experiences', 'offers', 'about', 'contact', 'weddings'].map(
                      (slug) => (
                        <option key={slug} value={slug}>
                          /{slug}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-stone-500 mb-1">Spacing</label>
                  <select
                    value={activeSection.spacing}
                    onChange={(e) =>
                      updateSection(activeSection.id, { spacing: e.target.value as PageSection['spacing'] })
                    }
                    className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
                  >
                    <option value="compact">Compact</option>
                    <option value="normal">Normal</option>
                    <option value="airy">Airy Luxury</option>
                  </select>
                </div>
                <div>
                  <label className="block text-stone-500 mb-1">Image Position</label>
                  <select
                    value={activeSection.imagePosition || 'right'}
                    onChange={(e) =>
                      updateSection(activeSection.id, {
                        imagePosition: e.target.value as PageSection['imagePosition'],
                      })
                    }
                    className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
                  >
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                    <option value="background">Background</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-stone-500 mb-1">Section Image (Select from Media Library)</label>
                <select
                  value={activeSection.imageUrl || ''}
                  onChange={(e) => updateSection(activeSection.id, { imageUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white"
                >
                  <option value="">Default Regional Image</option>
                  {bundle.media
                    .filter((m) => m.mediaType === 'image')
                    .map((m) => (
                      <option key={m.id} value={m.url}>
                        {m.title} ({m.folder})
                      </option>
                    ))}
                </select>
              </div>
            </div>
          ) : (
            <p className="text-stone-500">Select or add a section on the left to inspect and edit its content.</p>
          )}
        </div>
      </div>
    </div>
  );
};
