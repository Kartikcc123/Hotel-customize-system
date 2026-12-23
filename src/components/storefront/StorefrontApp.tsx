import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BedDouble,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Mail,
  MapPin,
  Maximize2,
  Menu,
  Phone,
  Sparkles,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { api, type HotelSummary, type PublicHotelData } from '../../lib/api';
import { resolveHotelTokens } from '../../lib/hotelNameSync';
import { SUPPORTED_LANGUAGES, translateKey } from '../../data/i18n';
import { GENERATED_ASSETS } from '../../data/regionalThemes';
import type {
  CustomThemeConfig,
  LanguageCode,
  PageSection,
  PageSlug,
  Reservation,
  RoomType,
  SitePage,
} from '../../types/platform';
import { CulturalArchBadge, CulturalDivider } from '../CulturalMotif';
import { ThreeArchitectureViewer } from '../ThreeArchitectureViewer';
import { HotelMapSection } from '../HotelMapSection';
import { BookingConfirmationInvoice, BookingFlow } from './BookingFlow';
import { GuestAIDrawers } from './GuestAIDrawers';

interface StorefrontAppProps {
  data: PublicHotelData;
  hotels: HotelSummary[];
  onSwitchHotel: (hotelId: string) => void;
  overrideTheme?: CustomThemeConfig;
  overridePages?: SitePage[];
  previewMode?: boolean;
  initialSlug?: string;
}

const FALLBACK_IMG = GENERATED_ASSETS.heroRajasthan;

const ALL_NAV_DIRECTORY: Array<{ slug: PageSlug; label: string; group: string }> = [
  { slug: 'home', label: 'Home', group: 'Explore' },
  { slug: 'about', label: 'About Property', group: 'Explore' },
  { slug: 'rooms', label: 'Rooms & Suites', group: 'Stay' },
  { slug: 'booking', label: 'Book a Stay', group: 'Stay' },
  { slug: 'dining', label: 'Dining & Kitchens', group: 'Experiences' },
  { slug: 'facilities', label: 'Facilities & Wellness', group: 'Experiences' },
  { slug: 'experiences', label: 'Cultural Experiences', group: 'Experiences' },
  { slug: 'attractions', label: 'Nearby Attractions', group: 'Experiences' },
  { slug: 'gallery', label: 'Photo Gallery', group: 'Explore' },
  { slug: 'offers', label: 'Offers & Packages', group: 'Stay' },
  { slug: 'weddings', label: 'Royal Weddings', group: 'Events' },
  { slug: 'conferences', label: 'Conferences & Retreats', group: 'Events' },
  { slug: 'journal', label: 'Heritage Journal', group: 'Explore' },
  { slug: 'contact', label: 'Contact & Directions', group: 'Guest Care' },
  { slug: 'faqs', label: 'FAQs', group: 'Guest Care' },
  { slug: 'cancellation-policy', label: 'Cancellation Policy', group: 'Guest Care' },
  { slug: 'privacy-policy', label: 'Privacy Policy', group: 'Guest Care' },
  { slug: 'terms', label: 'Terms & Conditions', group: 'Guest Care' },
];

export const StorefrontApp: React.FC<StorefrontAppProps> = ({
  data,
  hotels,
  onSwitchHotel,
  overrideTheme,
  overridePages,
  previewMode = false,
  initialSlug = 'home',
}) => {
  const [activeSlug, setActiveSlug] = useState<string>(initialSlug);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(data.rooms[0]?.id || '');
  const [language, setLanguage] = useState<LanguageCode>(data.hotel.defaultLanguage || 'en');
  const [pagesDropdownOpen, setPagesDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiDrawer, setAiDrawer] = useState<{ open: boolean; tab: 'matcher' | 'concierge' }>({
    open: false,
    tab: 'matcher',
  });
  const [lastBooking, setLastBooking] = useState<Reservation | null>(null);

  // Quick Booking Bar state
  const [quickCheckIn, setQuickCheckIn] = useState(() =>
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)
  );
  const [quickCheckOut, setQuickCheckOut] = useState(() =>
    new Date(Date.now() + 86400000 * 4).toISOString().slice(0, 10)
  );
  const [quickAdults, setQuickAdults] = useState(2);

  // Slider state
  const [sliderIdx, setSliderIdx] = useState(0);
  // Gallery lightbox
  const [lightboxImg, setLightboxImg] = useState<{ url: string; title: string } | null>(null);
  const [galleryFilter, setGalleryFilter] = useState<string>('All');
  const [roomCategoryFilter, setRoomCategoryFilter] = useState<string>('All');

  // Forms (Contact / Weddings / Conferences / Newsletter / Dining)
  const [formState, setFormState] = useState({ name: '', email: '', phone: '', message: '' });
  const [formFeedback, setFormFeedback] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [diningForm, setDiningForm] = useState({
    restaurantId: data.restaurants[0]?.id || '',
    type: 'Table Reservation' as 'Table Reservation' | 'Room Service',
    guestName: '',
    roomNumber: '',
    dateTime: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    partySize: 2,
    orderItems: '',
  });
  const [diningFeedback, setDiningFeedback] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number>(0);

  const baseTheme = overrideTheme || data.hotel.publishedTheme;
  const pages = overridePages || data.hotel.publishedPages;

  // Merge per-page theme color overrides if configured in Regional Design Studio
  const theme: CustomThemeConfig = useMemo(() => {
    const pageColorOverride = baseTheme.pageOverrides?.[activeSlug as PageSlug];
    if (!pageColorOverride) return baseTheme;
    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        ...pageColorOverride,
      },
    };
  }, [baseTheme, activeSlug]);

  const currentPage = useMemo(() => {
    return pages.find((p) => p.slug === activeSlug) || pages.find((p) => p.slug === 'home') || pages[0];
  }, [pages, activeSlug]);

  const customPages = useMemo(() => pages.filter((p) => p.isCustom), [pages]);

  const brandText = (value?: string) =>
    resolveHotelTokens(value, {
      hotelName: data.hotel.name,
      city: data.hotel.city,
      state: data.hotel.state,
    });

  // Sync browser tab title & meta description with active hotel name, city, and page
  useEffect(() => {
    if (previewMode) return;
    const tokens = {
      hotelName: data.hotel.name,
      city: data.hotel.city,
      state: data.hotel.state,
    };
    const pageTitle = currentPage?.seoTitle
      ? resolveHotelTokens(currentPage.seoTitle, tokens)
      : `${data.hotel.name} | ${data.hotel.city}, ${data.hotel.state}`;
    document.title = activeSlug === 'home'
      ? resolveHotelTokens(data.hotel.seo?.metaTitle || pageTitle, tokens)
      : pageTitle;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      const desc = resolveHotelTokens(
        currentPage?.seoDescription || data.hotel.seo?.metaDescription || '',
        tokens
      );
      if (desc) metaDesc.setAttribute('content', desc);
    }
  }, [previewMode, activeSlug, currentPage, data.hotel.name, data.hotel.city, data.hotel.state, data.hotel.seo]);

  const t = (key: string) => translateKey(language, key, data.hotel.customTranslations);

  const radiusClass =
    theme.styling.borderRadius === 'sharp'
      ? 'rounded-none'
      : theme.styling.borderRadius === 'soft'
        ? 'rounded-xl'
        : 'rounded-md';

  const spacingClass = (spacing: PageSection['spacing']) =>
    spacing === 'compact'
      ? 'py-8 sm:py-10'
      : spacing === 'airy'
        ? 'py-12 sm:py-18 md:py-24'
        : 'py-10 sm:py-14 md:py-16';

  const navigate = (slug: string, roomId?: string) => {
    if (roomId) setSelectedRoomId(roomId);
    setActiveSlug(slug);
    setPagesDropdownOpen(false);
    setMobileMenuOpen(false);
    if (!previewMode) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleInquirySubmit = async (
    e: React.FormEvent,
    source: 'Website Contact' | 'Wedding Inquiry' | 'Corporate Booking'
  ) => {
    e.preventDefault();
    setFormFeedback(null);
    try {
      await api.submitInquiry(data.hotel.id, {
        name: formState.name,
        email: formState.email,
        phone: formState.phone,
        source,
        inquirySummary: formState.message,
        estimatedValue: source === 'Wedding Inquiry' ? 1800000 : source === 'Corporate Booking' ? 450000 : 85000,
      });
      setFormFeedback('Thank you. Your inquiry has been recorded in our concierge desk & CRM.');
      setFormState({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setFormFeedback(err instanceof Error ? err.message : 'Unable to submit inquiry');
    }
  };

  const handleDiningBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDiningFeedback(null);
    const venue = data.restaurants.find((r) => r.id === diningForm.restaurantId) || data.restaurants[0];
    if (!venue) return;
    try {
      await api.createDiningBooking(data.hotel.id, {
        restaurantId: venue.id,
        restaurantName: venue.name,
        type: diningForm.type,
        guestName: diningForm.guestName,
        roomNumber: diningForm.roomNumber || undefined,
        dateTime: diningForm.dateTime,
        partySize: diningForm.partySize,
        orderItems: diningForm.orderItems || undefined,
      });
      setDiningFeedback(
        diningForm.type === 'Room Service'
          ? `In-room dining order sent to ${venue.name}.`
          : `Table confirmed at ${venue.name} for ${diningForm.partySize} guests.`
      );
      setDiningForm((prev) => ({ ...prev, guestName: '', orderItems: '' }));
    } catch (err) {
      setDiningFeedback(err instanceof Error ? err.message : 'Unable to save dining request');
    }
  };

  const renderRoomCard = (room: RoomType) => {
    const localizedName = room.translations?.[language]?.name || room.name;
    const localizedDesc = room.translations?.[language]?.description || room.description;
    return (
      <article
        key={room.id}
        className={`group overflow-hidden border flex flex-col transition-colors ${radiusClass}`}
        style={{
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        }}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-200">
          <img
            src={room.images[0] || FALLBACK_IMG}
            alt={localizedName}
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
            }}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </div>
        <div className="p-4 sm:p-6 flex-1 flex flex-col">
          <div className="text-[11px] sm:text-xs uppercase tracking-wider" style={{ color: theme.colors.accent }}>
            {room.category} · {room.sizeSqFt} sq.ft · {room.viewType}
          </div>
          <h3
            className="text-xl sm:text-2xl font-medium mt-1.5"
            style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
          >
            {localizedName}
          </h3>
          <p className="text-sm mt-2 line-clamp-2 flex-1 leading-relaxed" style={{ color: theme.colors.muted }}>
            {localizedDesc}
          </p>
          <div className="mt-4 pt-4 border-t flex flex-col sm:flex-row sm:items-end justify-between gap-3" style={{ borderColor: theme.colors.border }}>
            <div>
              <div className="text-xs" style={{ color: theme.colors.muted }}>
                From
              </div>
              <div className="text-xl font-semibold tabular-nums" style={{ color: theme.colors.ink }}>
                ₹{room.basePrice.toLocaleString('en-IN')}{' '}
                <span className="text-xs font-normal" style={{ color: theme.colors.muted }}>
                  / {t('per_night')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => navigate('room-details', room.id)}
                className={`flex-1 sm:flex-none px-3 py-2 text-xs font-medium uppercase tracking-wider border text-center ${radiusClass}`}
                style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
              >
                {t('view_details')}
              </button>
              <button
                type="button"
                onClick={() => navigate('booking', room.id)}
                className={`flex-1 sm:flex-none px-3.5 py-2 text-xs font-medium uppercase tracking-wider text-white text-center ${radiusClass}`}
                style={{ backgroundColor: theme.colors.primary }}
              >
                {t('reserve_now')}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  const renderSection = (section: PageSection) => {
    if (!section.visible) return null;

    const sectionBg = section.backgroundColor || undefined;

    switch (section.type) {
      case 'announcement_bar':
        return (
          <div
            key={section.id}
            className="px-4 py-2 text-center text-xs tracking-wide text-white"
            style={{ backgroundColor: theme.colors.primary }}
          >
            {brandText(section.title)}
          </div>
        );

      case 'hero_banner':
        return (
          <section
            key={section.id}
            className="relative min-h-[68vh] sm:min-h-[74vh] md:min-h-[78vh] flex items-end overflow-hidden"
            style={{ backgroundColor: '#1a1412' }}
          >
            <img
              src={section.imageUrl || FALLBACK_IMG}
              alt={section.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
              }}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, ${theme.colors.heroScrim} 15%, rgba(0,0,0,0.22) 60%, rgba(0,0,0,0.35) 100%)`,
              }}
            />
            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pb-12 sm:pb-16 md:pb-20 pt-24 sm:pt-28 md:pt-32 text-white">
              <div className="max-w-3xl space-y-3 sm:space-y-4">
                <div className="text-[11px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.22em] text-amber-200/95">
                  {brandText(section.subtitle) || `${data.hotel.city}, ${data.hotel.state} · ${t('welcome_badge')}`}
                </div>
                <h1
                  className="text-3xl sm:text-5xl md:text-7xl font-medium leading-[1.06] tracking-tight"
                  style={{ fontFamily: theme.typography.displayFont }}
                >
                  {brandText(section.title) || data.hotel.name}
                </h1>
                {section.body ? (
                  <p className="text-sm sm:text-base md:text-lg text-stone-100/90 max-w-2xl leading-relaxed">
                    {brandText(section.body)}
                  </p>
                ) : null}
                <div className="pt-2 sm:pt-3 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => navigate(section.ctaTarget || 'booking')}
                    className={`px-6 sm:px-7 py-3 sm:py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 ${radiusClass}`}
                    style={{ backgroundColor: theme.colors.primary }}
                  >
                    {section.ctaLabel || t('cta_book')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiDrawer({ open: true, tab: 'matcher' })}
                    className={`px-5 sm:px-6 py-3 sm:py-3.5 text-xs font-medium uppercase tracking-[0.14em] border border-white/50 text-white hover:bg-white/10 flex items-center justify-center gap-2 ${radiusClass}`}
                  >
                    <Sparkles className="w-4 h-4" />
                    AI Suite Match
                  </button>
                </div>
              </div>
            </div>
          </section>
        );

      case 'booking_widget':
        return (
          <section key={section.id} className="max-w-6xl mx-auto px-4 sm:px-6 -mt-6 sm:-mt-8 relative z-20 mb-8 sm:mb-10">
            <div
              className={`p-4 sm:p-5 md:p-6 border shadow-sm ${radiusClass}`}
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    {t('search_checkin')}
                  </label>
                  <input
                    type="date"
                    value={quickCheckIn}
                    onChange={(e) => setQuickCheckIn(e.target.value)}
                    className={`w-full px-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    {t('search_checkout')}
                  </label>
                  <input
                    type="date"
                    value={quickCheckOut}
                    onChange={(e) => setQuickCheckOut(e.target.value)}
                    className={`w-full px-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    {t('search_guests')}
                  </label>
                  <select
                    value={quickAdults}
                    onChange={(e) => setQuickAdults(Number(e.target.value))}
                    className={`w-full px-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Adult' : 'Adults'}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('booking')}
                  className={`w-full py-2.5 px-5 text-xs font-medium uppercase tracking-widest text-white transition-opacity hover:opacity-90 ${radiusClass}`}
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  {t('search_availability')}
                </button>
              </div>
            </div>
          </section>
        );

      case 'image_slider': {
        const slides =
          section.items && section.items.length > 0
            ? section.items
            : data.media
                .filter((m) => m.mediaType === 'image')
                .slice(0, 4)
                .map((m) => ({ title: m.title, subtitle: m.folder, imageUrl: m.url }));
        const currentSlide = slides[sliderIdx % Math.max(1, slides.length)];
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-widest" style={{ color: theme.colors.accent }}>
                    {section.subtitle || 'Visual Journey'}
                  </div>
                  <h2
                    className="text-3xl md:text-4xl font-medium mt-1"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                  >
                    {section.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSliderIdx((i) => (i - 1 + slides.length) % slides.length)}
                    aria-label="Previous slide"
                    className={`p-2 border ${radiusClass}`}
                    style={{ borderColor: theme.colors.border }}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSliderIdx((i) => (i + 1) % slides.length)}
                    aria-label="Next slide"
                    className={`p-2 border ${radiusClass}`}
                    style={{ borderColor: theme.colors.border }}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {currentSlide ? (
                <div className={`relative aspect-[4/3] sm:aspect-[16/9] md:aspect-[16/7] overflow-hidden border ${radiusClass}`} style={{ borderColor: theme.colors.border }}>
                  <img
                    src={currentSlide.imageUrl || FALLBACK_IMG}
                    alt={currentSlide.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 bg-gradient-to-t from-black/75 to-transparent text-white">
                    <div className="text-[11px] sm:text-xs uppercase tracking-widest text-amber-200">{currentSlide.subtitle}</div>
                    <div className="text-lg sm:text-2xl mt-0.5" style={{ fontFamily: theme.typography.displayFont }}>
                      {currentSlide.title}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        );
      }

      case 'video_background':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
              <div
                className={`relative overflow-hidden p-6 sm:p-10 md:p-16 border text-white ${radiusClass}`}
                style={{ borderColor: theme.colors.border, backgroundColor: '#191311' }}
              >
                <img
                  src={section.imageUrl || GENERATED_ASSETS.poolCourtyard}
                  alt={section.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-50"
                />
                <div className="relative z-10 max-w-2xl space-y-4">
                  <div className="text-xs uppercase tracking-widest text-amber-200">{section.subtitle || 'Cinematic Story'}</div>
                  <h2 className="text-3xl md:text-5xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                    {section.title}
                  </h2>
                  <p className="text-sm md:text-base text-stone-100/90 leading-relaxed">{section.body}</p>
                </div>
              </div>
            </div>
          </section>
        );

      case 'welcome':
      case 'about_property':
      case 'dining_experience':
      case 'swimming_pool':
      case 'spa_wellness': {
        const imgRight = section.imagePosition !== 'left';
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                <div className={`lg:col-span-6 space-y-4 ${imgRight ? '' : 'lg:order-2'}`}>
                  <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                    {brandText(section.subtitle) || data.hotel.region}
                  </div>
                  <h2
                    className="text-3xl md:text-5xl font-medium leading-tight"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                  >
                    {brandText(section.title)}
                  </h2>
                  <p className="text-base leading-relaxed" style={{ color: theme.colors.muted }}>
                    {brandText(section.body)}
                  </p>
                  {section.items && section.items.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      {section.items.map((it, i) => (
                        <div
                          key={i}
                          className={`p-3.5 border ${radiusClass}`}
                          style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                        >
                          <div className="text-sm font-medium" style={{ color: theme.colors.ink }}>
                            {it.title}
                          </div>
                          {it.description ? (
                            <div className="text-xs mt-1" style={{ color: theme.colors.muted }}>
                              {it.description}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {section.ctaLabel ? (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => navigate(section.ctaTarget || 'about')}
                        className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest border-b pb-1 hover:opacity-75"
                        style={{ color: theme.colors.primary, borderColor: theme.colors.primary }}
                      >
                        {section.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>
                <div className={`lg:col-span-6 ${imgRight ? '' : 'lg:order-1'}`}>
                  <div className={`overflow-hidden border aspect-[4/3] ${radiusClass}`} style={{ borderColor: theme.colors.border }}>
                    <img
                      src={section.imageUrl || FALLBACK_IMG}
                      alt={section.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'featured_rooms':
      case 'room_categories':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                    {section.subtitle || 'Curated Accommodations'}
                  </div>
                  <h2
                    className="text-3xl md:text-5xl font-medium mt-1"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                  >
                    {section.title || t('section_rooms')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('rooms')}
                  className="text-xs font-medium uppercase tracking-widest inline-flex items-center gap-1.5 hover:opacity-75"
                  style={{ color: theme.colors.primary }}
                >
                  View All Suites <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.rooms.slice(0, 6).map(renderRoomCard)}
              </div>
            </div>
          </section>
        );

      case 'architecture_3d':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                    {section.subtitle || 'Interactive 3D Architectural Exploration'}
                  </div>
                  <h2
                    className="text-3xl md:text-5xl font-medium mt-1"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                  >
                    {section.title || t('section_3d')}
                  </h2>
                </div>
                <p className="text-sm max-w-md" style={{ color: theme.colors.muted }}>
                  {section.body ||
                    'Orbit the pavilion, adjust golden-hour sunlight, and slide the roof cutaway to inspect regional stone, timber, and courtyard craftsmanship.'}
                </p>
              </div>
              <ThreeArchitectureViewer
                archetype={theme.architecture3D}
                primaryColor={theme.colors.primary}
                accentColor={theme.colors.accent}
                propertyName={data.hotel.name}
                stateName={data.hotel.state}
                heightClass="h-[380px] sm:h-[460px] md:h-[560px]"
              />
            </div>
          </section>
        );

      case 'amenities':
      case 'cultural_experiences':
      case 'destination_highlights':
      case 'local_attractions':
      case 'awards':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-8">
              <div className="max-w-2xl">
                <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                  {brandText(section.subtitle) || data.hotel.state}
                </div>
                <h2
                  className="text-3xl md:text-4xl font-medium mt-1"
                  style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                >
                  {brandText(section.title)}
                </h2>
                {section.body ? (
                  <p className="text-sm mt-2 leading-relaxed" style={{ color: theme.colors.muted }}>
                    {brandText(section.body)}
                  </p>
                ) : null}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(section.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    className={`border overflow-hidden flex flex-col ${radiusClass}`}
                    style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-48 object-cover"
                      />
                    ) : null}
                    <div className="p-6 space-y-2 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-wider" style={{ color: theme.colors.accent }}>
                        <span>{brandText(item.subtitle) || (section.type === 'awards' ? 'Honour' : 'Signature')}</span>
                        {item.meta ? <span>{brandText(item.meta)}</span> : null}
                      </div>
                      <h3
                        className="text-xl font-medium flex items-center gap-2"
                        style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                      >
                        {section.type === 'awards' ? <Award className="w-4 h-4 shrink-0" /> : null}
                        {brandText(item.title)}
                      </h3>
                      {item.description ? (
                        <p className="text-sm leading-relaxed" style={{ color: theme.colors.muted }}>
                          {brandText(item.description)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'special_packages':
      case 'offers':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                    {section.subtitle || 'Direct Booking Exclusives'}
                  </div>
                  <h2
                    className="text-3xl md:text-4xl font-medium mt-1"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                  >
                    {section.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('offers')}
                  className="text-xs font-medium uppercase tracking-widest inline-flex items-center gap-1.5"
                  style={{ color: theme.colors.primary }}
                >
                  All Packages <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.offers.map((offer) => (
                  <div
                    key={offer.id}
                    className={`border overflow-hidden flex flex-col ${radiusClass}`}
                    style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                  >
                    <img
                      src={offer.imageUrl || FALLBACK_IMG}
                      alt={offer.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="text-xs uppercase tracking-wider" style={{ color: theme.colors.accent }}>
                        {offer.category} · Save {offer.savingsPercent}%
                      </div>
                      <h3
                        className="text-2xl font-medium mt-1"
                        style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                      >
                        {offer.title}
                      </h3>
                      <p className="text-sm mt-2 leading-relaxed" style={{ color: theme.colors.muted }}>
                        {offer.description}
                      </p>
                      <ul className="mt-4 space-y-1.5 text-xs flex-1" style={{ color: theme.colors.ink }}>
                        {offer.inclusions.map((inc, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: theme.colors.primary }} />
                            {inc}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-5 pt-4 border-t flex items-center justify-between" style={{ borderColor: theme.colors.border }}>
                        <div>
                          <div className="text-lg font-semibold tabular-nums" style={{ color: theme.colors.ink }}>
                            ₹{offer.pricePerStay.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[11px]" style={{ color: theme.colors.muted }}>
                            Valid until {offer.validUntil}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('booking')}
                          className={`px-4 py-2 text-xs font-medium uppercase tracking-wider text-white ${radiusClass}`}
                          style={{ backgroundColor: theme.colors.primary }}
                        >
                          Reserve Package
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-8">
              <div>
                <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                  {section.subtitle || 'Verified Guest Reflections'}
                </div>
                <h2
                  className="text-3xl md:text-4xl font-medium mt-1"
                  style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                >
                  {section.title}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {data.reviews.map((rev) => (
                  <blockquote
                    key={rev.id}
                    className={`p-6 border flex flex-col justify-between space-y-4 ${radiusClass}`}
                    style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-1" style={{ color: theme.colors.accent }}>
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm leading-relaxed" style={{ color: theme.colors.ink }}>
                        “{rev.comment}”
                      </p>
                    </div>
                    <footer className="pt-3 border-t text-xs" style={{ borderColor: theme.colors.border }}>
                      <div className="font-semibold" style={{ color: theme.colors.ink }}>
                        {rev.guestName}
                      </div>
                      <div style={{ color: theme.colors.muted }}>
                        {rev.location} · {rev.stayType}
                      </div>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>
        );

      case 'image_gallery':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                    {section.subtitle || 'Property Gallery'}
                  </div>
                  <h2
                    className="text-3xl md:text-4xl font-medium mt-1"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                  >
                    {section.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('gallery')}
                  className="text-xs font-medium uppercase tracking-widest"
                  style={{ color: theme.colors.primary }}
                >
                  Open Full Gallery →
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {data.media
                  .filter((m) => m.mediaType === 'image')
                  .slice(0, 6)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLightboxImg({ url: m.url, title: m.title })}
                      className={`group relative aspect-[4/3] overflow-hidden border text-left ${radiusClass}`}
                      style={{ borderColor: theme.colors.border }}
                    >
                      <img
                        src={m.url}
                        alt={m.altText || m.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-end p-3">
                        <span className="text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          {m.title}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </section>
        );

      case 'map_location':
        return (
          <section key={section.id} className={spacingClass(section.spacing)} style={{ backgroundColor: sectionBg }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-6">
              <div>
                <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                  {brandText(section.subtitle) || `${data.hotel.city}, ${data.hotel.state}`}
                </div>
                <h2
                  className="text-3xl md:text-4xl font-medium mt-1"
                  style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                >
                  {brandText(section.title) || t('section_map')}
                </h2>
              </div>
              <HotelMapSection
                hotelName={data.hotel.name}
                city={data.hotel.city}
                state={data.hotel.state}
                address={data.hotel.brand.address}
                coordinates={data.hotel.coordinates}
                primaryColor={theme.colors.primary}
                accentColor={theme.colors.accent}
              />
            </div>
          </section>
        );

      case 'newsletter':
        return (
          <section key={section.id} className={spacingClass(section.spacing)}>
            <div className="max-w-4xl mx-auto px-6">
              <div
                className={`p-8 md:p-12 border text-center space-y-4 ${radiusClass}`}
                style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
              >
                <div className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.colors.accent }}>
                  {section.subtitle || 'Private Invitations'}
                </div>
                <h2
                  className="text-3xl md:text-4xl font-medium"
                  style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                >
                  {section.title}
                </h2>
                <p className="text-sm max-w-lg mx-auto" style={{ color: theme.colors.muted }}>
                  {section.body}
                </p>
                {newsletterDone ? (
                  <p className="text-sm font-medium text-emerald-700 pt-2">
                    Thank you for joining the {data.hotel.name} Patron Circle.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newsletterEmail.trim()) setNewsletterDone(true);
                    }}
                    className="max-w-md mx-auto flex flex-col sm:flex-row gap-2.5 pt-2"
                  >
                    <input
                      required
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className={`flex-1 px-4 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                      style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                    />
                    <button
                      type="submit"
                      className={`px-6 py-2.5 text-xs font-medium uppercase tracking-widest text-white ${radiusClass}`}
                      style={{ backgroundColor: theme.colors.primary }}
                    >
                      Subscribe
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  const renderPageHeader = (page: SitePage) => (
    <section className="relative py-14 sm:py-20 md:py-28 overflow-hidden" style={{ backgroundColor: '#1d1613' }}>
      <img
        src={page.heroImage || theme.colors.background}
        alt={page.heroTitle}
        referrerPolicy="no-referrer"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
        }}
        className="absolute inset-0 w-full h-full object-cover opacity-45"
      />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 md:px-10 text-white space-y-2.5 sm:space-y-3">
        <div className="text-[11px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.2em] text-amber-200">
          {data.hotel.name} · {data.hotel.city}, {data.hotel.state}
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-6xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
          {brandText(page.heroTitle)}
        </h1>
        <p className="text-sm sm:text-base text-stone-200 max-w-2xl">{brandText(page.heroSubtitle)}</p>
      </div>
    </section>
  );

  const renderPageBody = () => {
    // 1. HOME PAGE (Dynamic 26-section visual builder renderer)
    if (activeSlug === 'home') {
      return (
        <div>
          {(currentPage?.sections || []).map((sec, idx) => (
            <React.Fragment key={sec.id}>
              {renderSection(sec)}
              {idx === 3 ? (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
                  <CulturalDivider
                    motif={theme.motif}
                    primaryColor={theme.colors.primary}
                    accentColor={theme.colors.accent}
                  />
                </div>
              ) : null}
            </React.Fragment>
          ))}
        </div>
      );
    }

    // 2. BOOKING ENGINE PAGE
    if (activeSlug === 'booking') {
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14">
            <BookingFlow
              data={data}
              theme={theme}
              initialRoomId={selectedRoomId}
              initialCheckIn={quickCheckIn}
              initialCheckOut={quickCheckOut}
              initialAdults={quickAdults}
              onBookingConfirmed={(res) => {
                setLastBooking(res);
                setActiveSlug('booking-confirmation');
              }}
            />
          </div>
        </div>
      );
    }

    // 3. BOOKING CONFIRMATION PAGE
    if (activeSlug === 'booking-confirmation') {
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14">
            {lastBooking ? (
              <BookingConfirmationInvoice
                reservation={lastBooking}
                hotel={data.hotel}
                theme={theme}
                onNewBooking={() => navigate('booking')}
              />
            ) : (
              <div
                className={`max-w-xl mx-auto p-8 border text-center space-y-4 ${radiusClass}`}
                style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
              >
                <h2 className="text-2xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                  No Recent Reservation Selected
                </h2>
                <p className="text-sm" style={{ color: theme.colors.muted }}>
                  Complete a reservation through our live booking engine to view your verified confirmation and GST tax
                  invoice.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('booking')}
                  className={`px-6 py-2.5 text-xs uppercase tracking-wider text-white ${radiusClass}`}
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  Open Booking Engine
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    // 4. ROOMS LISTING PAGE
    if (activeSlug === 'rooms') {
      const categories = ['All', ...Array.from(new Set(data.rooms.map((r) => r.category)))];
      const filteredRooms =
        roomCategoryFilter === 'All'
          ? data.rooms
          : data.rooms.filter((r) => r.category === roomCategoryFilter);
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRoomCategoryFilter(cat)}
                    className={`px-4 py-2 text-xs uppercase tracking-wider border ${radiusClass}`}
                    style={{
                      borderColor: roomCategoryFilter === cat ? theme.colors.primary : theme.colors.border,
                      backgroundColor: roomCategoryFilter === cat ? theme.colors.primary : theme.colors.surface,
                      color: roomCategoryFilter === cat ? '#ffffff' : theme.colors.ink,
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAiDrawer({ open: true, tab: 'matcher' })}
                className={`px-4 py-2 text-xs font-medium uppercase tracking-wider border flex items-center gap-2 ${radiusClass}`}
                style={{ borderColor: theme.colors.primary, color: theme.colors.primary }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Semantic Suite Match
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRooms.map(renderRoomCard)}
            </div>
          </div>
        </div>
      );
    }

    // 5. ROOM DETAILS PAGE
    if (activeSlug === 'room-details') {
      const room = data.rooms.find((r) => r.id === selectedRoomId) || data.rooms[0];
      if (!room) return null;
      return (
        <div>
          {renderPageHeader({ ...currentPage, heroTitle: room.name, heroSubtitle: `${room.category} · ${room.sizeSqFt} sq.ft · ${room.viewType}`, heroImage: room.images[0] })}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-7 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {room.images.map((img, i) => (
                    <img
                      key={i}
                      src={img}
                      alt={`${room.name} ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className={`w-full h-64 object-cover border ${radiusClass} ${i === 0 ? 'sm:col-span-2 sm:h-80' : ''}`}
                      style={{ borderColor: theme.colors.border }}
                    />
                  ))}
                </div>
                <div className="space-y-3">
                  <h2 className="text-3xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                    Suite Overview
                  </h2>
                  <p className="text-base leading-relaxed" style={{ color: theme.colors.muted }}>
                    {room.description}
                  </p>
                </div>
                <div className="space-y-3">
                  <h3 className="text-xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                    In-Suite Amenities
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {room.amenities.map((am, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm" style={{ color: theme.colors.ink }}>
                        <Check className="w-4 h-4 shrink-0" style={{ color: theme.colors.primary }} />
                        {am}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="lg:col-span-5 lg:sticky lg:top-24">
                <div
                  className={`p-6 border space-y-5 ${radiusClass}`}
                  style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs uppercase tracking-wider" style={{ color: theme.colors.muted }}>
                      Direct Nightly Tariff
                    </span>
                    <span className="text-3xl font-semibold tabular-nums" style={{ color: theme.colors.primary }}>
                      ₹{room.basePrice.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="space-y-2 text-sm border-y py-4" style={{ borderColor: theme.colors.border }}>
                    <div className="flex justify-between">
                      <span style={{ color: theme.colors.muted }}>Suite Area</span>
                      <span className="font-medium tabular-nums">{room.sizeSqFt} sq.ft</span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: theme.colors.muted }}>Bedding</span>
                      <span className="font-medium">{room.bedConfiguration}</span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: theme.colors.muted }}>Max Occupancy</span>
                      <span className="font-medium">
                        {room.maxAdults} Adults · {room.maxChildren} Children
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: theme.colors.muted }}>Weekend Tariff</span>
                      <span className="font-medium tabular-nums">₹{room.weekendPrice.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('booking', room.id)}
                    className={`w-full py-3.5 text-xs font-medium uppercase tracking-widest text-white ${radiusClass}`}
                    style={{ backgroundColor: theme.colors.primary }}
                  >
                    Reserve {room.name}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-2xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                3D Regional Architectural Suite Model
              </h3>
              <ThreeArchitectureViewer
                archetype={theme.architecture3D}
                primaryColor={theme.colors.primary}
                accentColor={theme.colors.accent}
                propertyName={room.name}
                stateName={data.hotel.state}
                heightClass="h-[440px]"
              />
            </div>
          </div>
        </div>
      );
    }

    // 6. DINING & ROOM SERVICE PAGE
    if (activeSlug === 'dining') {
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14 space-y-12">
            {data.restaurants.map((venue) => (
              <div
                key={venue.id}
                className={`border overflow-hidden ${radiusClass}`}
                style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <img
                    src={venue.imageUrl || GENERATED_ASSETS.diningDarbar}
                    alt={venue.name}
                    referrerPolicy="no-referrer"
                    className="lg:col-span-5 w-full h-72 lg:h-full object-cover"
                  />
                  <div className="lg:col-span-7 p-6 md:p-8 space-y-5">
                    <div>
                      <div className="text-xs uppercase tracking-widest" style={{ color: theme.colors.accent }}>
                        {venue.cuisine} · {venue.timing} · {venue.seatingCapacity} Covers
                      </div>
                      <h2
                        className="text-3xl font-medium mt-1"
                        style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                      >
                        {venue.name}
                      </h2>
                      <p className="text-sm mt-2" style={{ color: theme.colors.muted }}>
                        {venue.description}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: theme.colors.border }}>
                      {venue.menu.map((item) => (
                        <div key={item.id} className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-medium" style={{ color: theme.colors.ink }}>
                              {item.name}
                            </span>
                            <span className="text-sm font-semibold tabular-nums" style={{ color: theme.colors.primary }}>
                              ₹{item.price.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="text-xs" style={{ color: theme.colors.muted }}>
                            {item.category} · {item.dietary} — {item.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Table Reservation / Room Service Form */}
            <form
              onSubmit={handleDiningBookingSubmit}
              className={`max-w-2xl p-6 md:p-8 border space-y-4 ${radiusClass}`}
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest" style={{ color: theme.colors.accent }}>
                <Utensils className="w-3.5 h-3.5" />
                Live Dining Desk
              </div>
              <h3 className="text-2xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                Reserve a Table or Order In-Room Dining
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select
                  value={diningForm.restaurantId}
                  onChange={(e) => setDiningForm((p) => ({ ...p, restaurantId: e.target.value }))}
                  className={`px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border }}
                >
                  {data.restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <select
                  value={diningForm.type}
                  onChange={(e) =>
                    setDiningForm((p) => ({
                      ...p,
                      type: e.target.value as 'Table Reservation' | 'Room Service',
                    }))
                  }
                  className={`px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border }}
                >
                  <option value="Table Reservation">Table Reservation</option>
                  <option value="Room Service">Room Service</option>
                </select>
                <input
                  required
                  type="text"
                  value={diningForm.guestName}
                  onChange={(e) => setDiningForm((p) => ({ ...p, guestName: e.target.value }))}
                  placeholder="Guest Name"
                  className={`px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border }}
                />
                <input
                  type="datetime-local"
                  value={diningForm.dateTime}
                  onChange={(e) => setDiningForm((p) => ({ ...p, dateTime: e.target.value }))}
                  className={`px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border }}
                />
                {diningForm.type === 'Room Service' ? (
                  <input
                    type="text"
                    value={diningForm.roomNumber}
                    onChange={(e) => setDiningForm((p) => ({ ...p, roomNumber: e.target.value }))}
                    placeholder="Suite Number (e.g. 201)"
                    className={`px-3.5 py-2.5 text-sm border bg-transparent sm:col-span-2 ${radiusClass}`}
                    style={{ borderColor: theme.colors.border }}
                  />
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={diningForm.partySize}
                    onChange={(e) => setDiningForm((p) => ({ ...p, partySize: Number(e.target.value) }))}
                    placeholder="Party Size"
                    className={`px-3.5 py-2.5 text-sm border bg-transparent sm:col-span-2 ${radiusClass}`}
                    style={{ borderColor: theme.colors.border }}
                  />
                )}
              </div>
              <textarea
                rows={2}
                value={diningForm.orderItems}
                onChange={(e) => setDiningForm((p) => ({ ...p, orderItems: e.target.value }))}
                placeholder="Dietary notes, celebration setup, or room service dishes..."
                className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                style={{ borderColor: theme.colors.border }}
              />
              <button
                type="submit"
                className={`px-6 py-2.5 text-xs font-medium uppercase tracking-widest text-white ${radiusClass}`}
                style={{ backgroundColor: theme.colors.primary }}
              >
                Submit Dining Request
              </button>
              {diningFeedback ? <p className="text-sm text-emerald-700">{diningFeedback}</p> : null}
            </form>
          </div>
        </div>
      );
    }

    // 7. GALLERY PAGE
    if (activeSlug === 'gallery') {
      const folders = ['All', ...Array.from(new Set(data.media.map((m) => m.folder)))];
      const items =
        galleryFilter === 'All' ? data.media : data.media.filter((m) => m.folder === galleryFilter);
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14 space-y-6">
            <div className="flex flex-wrap gap-2">
              {folders.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setGalleryFilter(f)}
                  className={`px-4 py-2 text-xs uppercase tracking-wider border ${radiusClass}`}
                  style={{
                    borderColor: galleryFilter === f ? theme.colors.primary : theme.colors.border,
                    backgroundColor: galleryFilter === f ? theme.colors.primary : theme.colors.surface,
                    color: galleryFilter === f ? '#ffffff' : theme.colors.ink,
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLightboxImg({ url: m.url, title: m.title })}
                  className={`group overflow-hidden border text-left ${radiusClass}`}
                  style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={m.url}
                      alt={m.altText || m.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <Maximize2 className="w-4 h-4 text-white absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="p-4">
                    <div className="text-[11px] uppercase tracking-wider" style={{ color: theme.colors.accent }}>
                      {m.folder}
                    </div>
                    <div className="text-sm font-medium mt-0.5">{m.title}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // 8. WEDDINGS, CONFERENCES, CONTACT (Lead Capture into CRM)
    if (activeSlug === 'weddings' || activeSlug === 'conferences' || activeSlug === 'contact') {
      const leadSource =
        activeSlug === 'weddings'
          ? 'Wedding Inquiry'
          : activeSlug === 'conferences'
            ? 'Corporate Booking'
            : 'Website Contact';
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-14 space-y-12">
            {(currentPage.sections || []).map(renderSection)}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs uppercase tracking-widest" style={{ color: theme.colors.accent }}>
                  Direct Concierge & Events Desk
                </div>
                <h2 className="text-3xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                  Speak With {data.hotel.name}
                </h2>
                <div className="space-y-3 text-sm" style={{ color: theme.colors.muted }}>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.colors.primary }} />
                    <span>{data.hotel.brand.address}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 shrink-0" style={{ color: theme.colors.primary }} />
                    <span>{data.hotel.brand.phone}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 shrink-0" style={{ color: theme.colors.primary }} />
                    <span>{data.hotel.brand.email}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 shrink-0" style={{ color: theme.colors.primary }} />
                    <span>
                      Check-In {data.hotel.brand.checkInTime} · Check-Out {data.hotel.brand.checkOutTime}
                    </span>
                  </div>
                </div>
              </div>
              <form
                onSubmit={(e) => handleInquirySubmit(e, leadSource)}
                className={`lg:col-span-7 p-6 md:p-8 border space-y-4 ${radiusClass}`}
                style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
              >
                <h3 className="text-2xl font-medium" style={{ fontFamily: theme.typography.displayFont }}>
                  {activeSlug === 'weddings'
                    ? 'Request Royal Wedding Dossier'
                    : activeSlug === 'conferences'
                      ? 'Submit Corporate Retreat Brief'
                      : 'Send Us a Direct Inquiry'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    type="text"
                    value={formState.name}
                    onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Full Name *"
                    className={`px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border }}
                  />
                  <input
                    required
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email Address *"
                    className={`px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border }}
                  />
                </div>
                <input
                  type="tel"
                  value={formState.phone}
                  onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone / WhatsApp Number"
                  className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border }}
                />
                <textarea
                  required
                  rows={4}
                  value={formState.message}
                  onChange={(e) => setFormState((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Preferred dates, guest count, suite preferences, or event details..."
                  className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border }}
                />
                <button
                  type="submit"
                  className={`px-6 py-3 text-xs font-medium uppercase tracking-widest text-white ${radiusClass}`}
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  Send to Hospitality Desk
                </button>
                {formFeedback ? <p className="text-sm text-emerald-700">{formFeedback}</p> : null}
              </form>
            </div>
            {activeSlug === 'contact' ? (
              <HotelMapSection
                hotelName={data.hotel.name}
                city={data.hotel.city}
                state={data.hotel.state}
                address={data.hotel.brand.address}
                coordinates={data.hotel.coordinates}
                primaryColor={theme.colors.primary}
                accentColor={theme.colors.accent}
              />
            ) : null}
          </div>
        </div>
      );
    }

    // 9. FAQs PAGE
    if (activeSlug === 'faqs') {
      const faqs = currentPage.sections?.[0]?.items || [
        {
          title: `What are the standard check-in and check-out times at ${data.hotel.name}?`,
          description: `Check-in begins at ${data.hotel.brand.checkInTime} and check-out is at ${data.hotel.brand.checkOutTime}. Early check-in and late check-out are accommodated subject to availability.`,
        },
        {
          title: 'Do you arrange airport or railway station heritage transfers?',
          description: `Yes, private chauffeur-driven sedans and vintage arrival transfers from ${data.hotel.city} airport can be requested during online booking.`,
        },
        {
          title: 'Are direct website bookings eligible for flexible cancellation?',
          description: 'Direct reservations enjoy complimentary cancellation up to 48 hours prior to arrival along with best-rate guarantee and seasonal welcome rituals.',
        },
      ];
      return (
        <div>
          {renderPageHeader(currentPage)}
          <div className="max-w-3xl mx-auto px-6 py-14 space-y-3">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className={`border ${radiusClass}`}
                style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium"
                  style={{ color: theme.colors.ink }}
                >
                  <span>{faq.title}</span>
                  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx ? (
                  <div className="px-5 pb-5 text-sm leading-relaxed" style={{ color: theme.colors.muted }}>
                    {faq.description}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      );
    }

    // 10. ALL OTHER PAGES (about, facilities, experiences, attractions, offers, journal, policies, custom pages)
    return (
      <div>
        {renderPageHeader(currentPage)}
        <div>{(currentPage.sections || []).map(renderSection)}</div>
        {activeSlug === 'attractions' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pb-16">
            <HotelMapSection
              hotelName={data.hotel.name}
              city={data.hotel.city}
              state={data.hotel.state}
              address={data.hotel.brand.address}
              coordinates={data.hotel.coordinates}
              primaryColor={theme.colors.primary}
              accentColor={theme.colors.accent}
            />
          </div>
        ) : null}
        {activeSlug === 'offers' && data.coupons.length > 0 ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pb-16">
            <div
              className={`p-6 border flex flex-wrap items-center justify-between gap-4 ${radiusClass}`}
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              <div>
                <div className="text-xs uppercase tracking-widest" style={{ color: theme.colors.accent }}>
                  Active Direct Booking Codes
                </div>
                <div className="mt-1 flex flex-wrap gap-4 text-sm">
                  {data.coupons.map((c) => (
                    <span key={c.code}>
                      <strong className="font-mono" style={{ color: theme.colors.primary }}>
                        {c.code}
                      </strong>{' '}
                      ({c.discountType === 'percent' ? `${c.discountValue}% off` : `₹${c.discountValue} off`})
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('booking')}
                className={`px-5 py-2.5 text-xs uppercase tracking-widest text-white ${radiusClass}`}
                style={{ backgroundColor: theme.colors.primary }}
              >
                Redeem on Booking
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: theme.colors.background,
        color: theme.colors.ink,
        fontFamily: theme.typography.bodyFont,
      }}
    >
      {/* Desktop & Tablet Slim Utility Bar (Hidden on mobile — controls move cleanly into mobile menu drawer) */}
      {!previewMode ? (
        <div
          className="hidden md:block border-b text-xs"
          style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <span className="font-medium tracking-wide truncate" style={{ color: theme.colors.muted }}>
                {data.hotel.city}, {data.hotel.state} · {data.hotel.category}
              </span>
              {hotels.length > 1 ? (
                <label className="inline-flex items-center gap-1.5 shrink-0" style={{ color: theme.colors.muted }}>
                  <span>Property:</span>
                  <select
                    value={data.hotel.id}
                    onChange={(e) => onSwitchHotel(e.target.value)}
                    className="bg-transparent font-medium underline cursor-pointer max-w-[210px] truncate"
                    style={{ color: theme.colors.ink }}
                  >
                    {hotels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.state})
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <label className="inline-flex items-center gap-1.5" style={{ color: theme.colors.muted }}>
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="bg-transparent font-medium cursor-pointer"
                  style={{ color: theme.colors.ink }}
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => setAiDrawer({ open: true, tab: 'concierge' })}
                className="inline-flex items-center gap-1.5 font-medium hover:opacity-75 whitespace-nowrap"
                style={{ color: theme.colors.primary }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                AI Concierge
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Strict 3-Zone Editorial Top Bar Header */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: `${theme.colors.surface}F2`,
          borderColor: theme.colors.border,
          backdropFilter: 'blur(8px)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-2.5 sm:py-3 flex items-center justify-between gap-3 md:gap-6">
          {/* Zone 1: Responsive Single-line Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 lg:flex-none text-left"
          >
            <span className="shrink-0">
              <CulturalArchBadge
                motif={theme.motif}
                primaryColor={theme.colors.primary}
                accentColor={theme.colors.accent}
              />
            </span>
            <span
              className="text-base sm:text-xl md:text-2xl font-semibold tracking-tight truncate"
              style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
            >
              {data.hotel.brand.logoText || data.hotel.name}
            </span>
          </button>

          {/* Zone 2: 5 Concise Single-line Nav Links + Full 20-Page Directory Dropdown */}
          <nav className="hidden lg:flex items-center gap-7 whitespace-nowrap text-sm">
            {[
              { slug: 'home', label: t('nav_home') },
              { slug: 'rooms', label: t('nav_rooms') },
              { slug: 'dining', label: t('nav_dining') },
              { slug: 'experiences', label: t('nav_experiences') },
              { slug: 'offers', label: t('nav_offers') },
            ].map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => navigate(item.slug)}
                className="whitespace-nowrap transition-opacity hover:opacity-75"
                style={{
                  color: activeSlug === item.slug ? theme.colors.primary : theme.colors.ink,
                  fontWeight: activeSlug === item.slug ? 600 : 400,
                }}
              >
                {item.label}
              </button>
            ))}

            <div className="relative">
              <button
                type="button"
                onClick={() => setPagesDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1 whitespace-nowrap hover:opacity-75"
                style={{ color: theme.colors.ink }}
              >
                Explore
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {pagesDropdownOpen ? (
                <div
                  className={`absolute right-0 mt-3 w-[440px] p-5 border shadow-lg grid grid-cols-2 gap-x-6 gap-y-2 z-50 ${radiusClass}`}
                  style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
                >
                  {ALL_NAV_DIRECTORY.map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => navigate(item.slug)}
                      className="text-left text-xs py-1 hover:underline truncate"
                      style={{
                        color: activeSlug === item.slug ? theme.colors.primary : theme.colors.ink,
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                  {customPages.map((cp) => (
                    <button
                      key={cp.slug}
                      type="button"
                      onClick={() => navigate(cp.slug)}
                      className="text-left text-xs py-1 hover:underline truncate font-medium"
                      style={{ color: theme.colors.primary }}
                    >
                      {cp.title}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </nav>

          {/* Zone 3: Single Primary Book Stay CTA + Mobile/Tablet Menu Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('booking')}
              className={`px-3 sm:px-5 py-2 sm:py-2.5 text-[11px] sm:text-xs font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-white whitespace-nowrap transition-opacity hover:opacity-90 ${radiusClass}`}
              style={{ backgroundColor: theme.colors.primary }}
            >
              {t('cta_book')}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
              className={`lg:hidden p-2 sm:p-2.5 border ${radiusClass}`}
              style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
            >
              {mobileMenuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile & Tablet Navigation Drawer */}
        {mobileMenuOpen ? (
          <div
            className="lg:hidden border-t max-h-[calc(100dvh-4rem)] overflow-y-auto shadow-lg"
            style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
          >
            {/* Mobile-only Location, Property Switcher, Language & AI Concierge */}
            {!previewMode ? (
              <div
                className="md:hidden px-4 py-3.5 border-b space-y-3 text-xs"
                style={{ borderColor: theme.colors.border, backgroundColor: theme.colors.background }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate" style={{ color: theme.colors.muted }}>
                    {data.hotel.city}, {data.hotel.state} · {data.hotel.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAiDrawer({ open: true, tab: 'concierge' });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 font-medium border shrink-0 ${radiusClass}`}
                    style={{ borderColor: theme.colors.primary, color: theme.colors.primary }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Concierge
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {hotels.length > 1 ? (
                    <label className="flex flex-col gap-1" style={{ color: theme.colors.muted }}>
                      <span className="text-[10px] uppercase tracking-wider">Switch Property</span>
                      <select
                        value={data.hotel.id}
                        onChange={(e) => {
                          setMobileMenuOpen(false);
                          onSwitchHotel(e.target.value);
                        }}
                        className={`w-full px-2.5 py-2 text-xs border bg-transparent font-medium ${radiusClass}`}
                        style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                      >
                        {hotels.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.state})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <label className="flex flex-col gap-1" style={{ color: theme.colors.muted }}>
                    <span className="text-[10px] uppercase tracking-wider flex items-center gap-1">
                      <Globe className="w-3 h-3" /> Language
                    </span>
                    <select
                      aria-label="Language"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                      className={`w-full px-2.5 py-2 text-xs border bg-transparent font-medium ${radiusClass}`}
                      style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                    >
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.nativeName}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            ) : null}

            {/* Primary Links */}
            <div className="px-4 sm:px-6 py-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-sm">
                {ALL_NAV_DIRECTORY.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => navigate(item.slug)}
                    className="text-left py-2 text-xs sm:text-sm truncate transition-opacity hover:opacity-75"
                    style={{
                      color: activeSlug === item.slug ? theme.colors.primary : theme.colors.ink,
                      fontWeight: activeSlug === item.slug ? 600 : 400,
                    }}
                  >
                    {item.label}
                  </button>
                ))}
                {customPages.map((cp) => (
                  <button
                    key={cp.slug}
                    type="button"
                    onClick={() => navigate(cp.slug)}
                    className="text-left py-2 text-xs sm:text-sm truncate font-medium"
                    style={{ color: theme.colors.primary }}
                  >
                    {cp.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex-1">{renderPageBody()}</main>

      {/* Editorial Footer */}
      <footer
        className="border-t mt-10 sm:mt-12"
        style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8">
          <CulturalDivider
            motif={theme.motif}
            primaryColor={theme.colors.primary}
            accentColor={theme.colors.accent}
          />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-10 sm:py-12 grid grid-cols-2 md:grid-cols-12 gap-8 sm:gap-10">
          <div className="col-span-2 md:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="shrink-0">
                <CulturalArchBadge
                  motif={theme.motif}
                  primaryColor={theme.colors.primary}
                  accentColor={theme.colors.accent}
                />
              </span>
              <span
                className="text-xl sm:text-2xl font-semibold break-words"
                style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
              >
                {data.hotel.name}
              </span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: theme.colors.muted }}>
              {data.hotel.brand.tagline}
            </p>
            <div className="text-xs space-y-1 pt-2 break-words" style={{ color: theme.colors.muted }}>
              <div>{data.hotel.brand.address}</div>
              <div>
                {data.hotel.brand.phone} · {data.hotel.brand.email}
              </div>
              <div className="font-mono">GSTIN: {data.hotel.brand.gstNumber}</div>
            </div>
          </div>

          <div className="col-span-1 md:col-span-3 space-y-2.5">
            <div className="text-xs uppercase tracking-widest font-medium" style={{ color: theme.colors.accent }}>
              Stay & Experiences
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {(['rooms', 'booking', 'dining', 'facilities', 'experiences', 'attractions', 'offers'] as PageSlug[]).map(
                (slug) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => navigate(slug)}
                    className="text-left hover:underline"
                    style={{ color: theme.colors.muted }}
                  >
                    {ALL_NAV_DIRECTORY.find((d) => d.slug === slug)?.label || slug}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="col-span-1 md:col-span-3 space-y-2.5">
            <div className="text-xs uppercase tracking-widest font-medium" style={{ color: theme.colors.accent }}>
              Events & Information
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {(
                ['about', 'weddings', 'conferences', 'gallery', 'journal', 'contact', 'faqs'] as PageSlug[]
              ).map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => navigate(slug)}
                  className="text-left hover:underline"
                  style={{ color: theme.colors.muted }}
                >
                  {ALL_NAV_DIRECTORY.find((d) => d.slug === slug)?.label || slug}
                </button>
              ))}
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 md:col-span-2 space-y-2.5">
            <div className="text-xs uppercase tracking-widest font-medium" style={{ color: theme.colors.accent }}>
              Policies
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {(['cancellation-policy', 'privacy-policy', 'terms'] as PageSlug[]).map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => navigate(slug)}
                  className="text-left hover:underline"
                  style={{ color: theme.colors.muted }}
                >
                  {ALL_NAV_DIRECTORY.find((d) => d.slug === slug)?.label || slug}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          className="border-t py-4 px-6 text-center text-xs"
          style={{ borderColor: theme.colors.border, color: theme.colors.muted }}
        >
          © {new Date().getFullYear()} {data.hotel.name} · {data.hotel.city}, {data.hotel.state} · Powered by AtithiOS
        </div>
      </footer>

      {/* Lightbox */}
      {lightboxImg ? (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
          onClick={() => setLightboxImg(null)}
        >
          <div className="max-w-4xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white">
              <span className="text-sm">{lightboxImg.title}</span>
              <button type="button" onClick={() => setLightboxImg(null)} className="p-1.5 hover:opacity-75">
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxImg.url}
              alt={lightboxImg.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain"
            />
          </div>
        </div>
      ) : null}

      {/* Guest AI Drawers */}
      {!previewMode ? (
        <GuestAIDrawers
          open={aiDrawer.open}
          initialTab={aiDrawer.tab}
          onClose={() => setAiDrawer((prev) => ({ ...prev, open: false }))}
          data={data}
          theme={theme}
          onSelectRoomForBooking={(roomId) => navigate('booking', roomId)}
        />
      ) : null}
    </div>
  );
};
