export type LanguageCode = 'en' | 'hi' | 'gu' | 'raj' | 'pa' | 'ml' | 'ta' | 'bn' | 'mr';

export type HotelCategory =
  | 'Heritage Palace'
  | 'Luxury Resort'
  | 'Boutique Hotel'
  | 'Wellness Retreat'
  | 'Coastal Resort'
  | 'Mountain Sanctuary'
  | 'Business Hotel'
  | 'Homestay';

export type ArchitectureArchetype =
  | 'rajasthan_palace'
  | 'kerala_nalukettu'
  | 'goa_coastal'
  | 'himalayan_chalet'
  | 'heritage_courtyard';

export type MotifPattern =
  | 'jharokha'
  | 'bandhani'
  | 'nalukettu'
  | 'azulejo'
  | 'phulkari'
  | 'kathkuni'
  | 'kolam'
  | 'warli'
  | 'terracotta'
  | 'kalamkari'
  | 'chikan'
  | 'madhubani'
  | 'pattachitra'
  | 'thangka'
  | 'kashmiri'
  | 'minimal_arch';

export type SectionType =
  | 'announcement_bar'
  | 'hero_banner'
  | 'image_slider'
  | 'video_background'
  | 'booking_widget'
  | 'welcome'
  | 'about_property'
  | 'featured_rooms'
  | 'room_categories'
  | 'amenities'
  | 'dining_experience'
  | 'swimming_pool'
  | 'spa_wellness'
  | 'cultural_experiences'
  | 'destination_highlights'
  | 'local_attractions'
  | 'architecture_3d'
  | 'special_packages'
  | 'offers'
  | 'testimonials'
  | 'awards'
  | 'image_gallery'
  | 'map_location'
  | 'newsletter';

export type PageSlug =
  | 'home'
  | 'about'
  | 'rooms'
  | 'room-details'
  | 'booking'
  | 'dining'
  | 'facilities'
  | 'experiences'
  | 'attractions'
  | 'gallery'
  | 'offers'
  | 'weddings'
  | 'conferences'
  | 'journal'
  | 'contact'
  | 'faqs'
  | 'booking-confirmation'
  | 'cancellation-policy'
  | 'privacy-policy'
  | 'terms';

export interface RegionalThemePreset {
  id: string;
  state: string;
  regionLabel: string;
  isUT?: boolean;
  defaultCity: string;
  coordinates: { lat: number; lng: number };
  architecturalReference: string;
  culturalNotes: string;
  motif: MotifPattern;
  architecture3D: ArchitectureArchetype;
  colors: {
    background: string;
    surface: string;
    ink: string;
    muted: string;
    primary: string;
    accent: string;
    border: string;
    heroScrim: string;
  };
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string;
  };
  styling: {
    borderRadius: 'sharp' | 'refined' | 'soft';
    buttonStyle: 'solid' | 'bordered' | 'heritage';
    headerStyle: 'editorial' | 'minimal' | 'framed';
    cardStyle: 'bordered' | 'elevated' | 'editorial';
    galleryLayout: 'masonry' | 'grid' | 'editorial';
    animationStyle: 'graceful' | 'crisp' | 'calm';
  };
  contentTone: string;
  defaultHeroImage: string;
  defaultSecondaryImage: string;
  welcomeCopy: string;
  culturalHighlights: string[];
}

export interface CustomThemeConfig {
  id: string;
  hotelId: string;
  name: string;
  regionalPresetId: string;
  colors: RegionalThemePreset['colors'];
  typography: RegionalThemePreset['typography'];
  motif: MotifPattern;
  architecture3D: ArchitectureArchetype;
  styling: RegionalThemePreset['styling'];
  hasCustomBrandOverrides: boolean;
  pageOverrides: Partial<Record<PageSlug, Partial<RegionalThemePreset['colors']>>>;
  updatedAt: string;
}

export interface PageSection {
  id: string;
  type: SectionType;
  visible: boolean;
  layout: 'default' | 'split' | 'centered' | 'grid';
  spacing: 'compact' | 'normal' | 'airy';
  backgroundColor?: string;
  title: string;
  subtitle?: string;
  body?: string;
  ctaLabel?: string;
  ctaTarget?: PageSlug;
  imageUrl?: string;
  imagePosition?: 'left' | 'right' | 'background';
  items?: Array<{
    title: string;
    subtitle?: string;
    description?: string;
    meta?: string;
    imageUrl?: string;
  }>;
}

export interface SitePage {
  slug: string;
  title: string;
  isCustom?: boolean;
  heroTitle: string;
  heroSubtitle: string;
  heroImage?: string;
  sections: PageSection[];
  seoTitle?: string;
  seoDescription?: string;
  updatedAt: string;
}

export interface ThemeVersionSnapshot {
  id: string;
  hotelId: string;
  label: string;
  createdAt: string;
  createdBy: string;
  theme: CustomThemeConfig;
  pages: SitePage[];
}

export interface HotelBrandSettings {
  logoText: string;
  tagline: string;
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  checkInTime: string;
  checkOutTime: string;
  gstNumber: string;
  currency: string;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
  };
}

export interface HotelSEOSettings {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  ogImage: string;
  robotsIndex: boolean;
}

export interface HotelIntegrations {
  razorpayEnabled: boolean;
  razorpayMode: 'simulated' | 'live';
  whatsappBusinessEnabled: boolean;
  emailMarketingEnabled: boolean;
  smsNotificationsEnabled: boolean;
  googleMapsEnabled: boolean;
  analyticsId: string;
}

export interface Hotel {
  id: string;
  slug: string;
  name: string;
  country: string;
  state: string;
  city: string;
  region: string;
  coordinates: { lat: number; lng: number };
  category: HotelCategory;
  style: string;
  targetAudience: string;
  designPersonality: string;
  domain: string;
  subscriptionPlan: 'Starter' | 'Heritage Pro' | 'Enterprise Multi-Property';
  subscriptionStatus: 'Active' | 'Trial';
  defaultLanguage: LanguageCode;
  enabledLanguages: LanguageCode[];
  brand: HotelBrandSettings;
  seo: HotelSEOSettings;
  integrations: HotelIntegrations;
  publishedTheme: CustomThemeConfig;
  draftTheme: CustomThemeConfig;
  savedCustomThemes: CustomThemeConfig[];
  publishedPages: SitePage[];
  draftPages: SitePage[];
  customTranslations: Partial<Record<LanguageCode, Record<string, string>>>;
  createdAt: string;
  updatedAt: string;
}

export interface RoomType {
  id: string;
  hotelId: string;
  name: string;
  category: string;
  description: string;
  sizeSqFt: number;
  bedConfiguration: string;
  maxAdults: number;
  maxChildren: number;
  maxOccupancy: number;
  totalInventory: number;
  basePrice: number;
  seasonalPrice: number;
  weekendPrice: number;
  extraGuestPrice: number;
  childPrice: number;
  taxPercent: number;
  amenities: string[];
  images: string[];
  videoUrl?: string;
  featured: boolean;
  viewType: string;
  translations?: Partial<Record<LanguageCode, { name?: string; description?: string }>>;
}

export type PaymentMethod = 'Razorpay' | 'UPI' | 'Card' | 'Net Banking' | 'Cash at Hotel';
export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded' | 'Failed';
export type ReservationStatus = 'Confirmed' | 'Pending' | 'Checked-In' | 'Checked-Out' | 'Cancelled';

export interface Reservation {
  id: string;
  bookingRef: string;
  hotelId: string;
  roomTypeId: string;
  roomTypeName: string;
  allocatedRoomNumber?: string;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestAddress?: string;
  guestIdVerified?: boolean;
  guestIdType?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  roomsCount: number;
  specialRequests?: string;
  couponCode?: string;
  subtotal: number;
  discountAmount: number;
  extraGuestCharges: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentTransactionId?: string;
  webhookVerified?: boolean;
  status: ReservationStatus;
  source: 'Direct Website' | 'Phone' | 'WhatsApp' | 'Corporate' | 'Wedding' | 'OTA';
  invoiceNumber: string;
  refundAmount?: number;
  createdAt: string;
  updatedAt: string;
}

export type GuestSegment =
  | 'First-Time Guests'
  | 'Returning Guests'
  | 'VIP Guests'
  | 'Corporate Guests'
  | 'Family Travellers'
  | 'Couples'
  | 'International Guests'
  | 'Inactive Guests'
  | string;

export interface GuestProfile {
  id: string;
  hotelId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  nationality: string;
  totalBookings: number;
  totalSpend: number;
  lastVisit: string;
  segments: GuestSegment[];
  preferences: string[];
  specialRequests: string;
  notes: string[];
  tags: string[];
  createdAt: string;
}

export type LeadSource =
  | 'Website Contact'
  | 'WhatsApp'
  | 'Instagram'
  | 'Phone Inquiry'
  | 'Wedding Inquiry'
  | 'Corporate Booking'
  | 'Event Inquiry';

export type LeadStatus = 'New' | 'Contacted' | 'Interested' | 'Follow-up' | 'Converted' | 'Lost';

export interface Lead {
  id: string;
  hotelId: string;
  name: string;
  email: string;
  phone: string;
  source: LeadSource;
  status: LeadStatus;
  estimatedValue: number;
  assignedTo: string;
  followUpDate: string;
  inquirySummary: string;
  notes: string[];
  createdAt: string;
  updatedAt: string;
}

export type RoomHousekeepingStatus = 'Ready' | 'Dirty' | 'Occupied' | 'Out of Service' | 'Inspecting';

export interface HousekeepingUnit {
  id: string;
  hotelId: string;
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  roomTypeName: string;
  status: RoomHousekeepingStatus;
  assignedStaff: string;
  lastCleaned: string;
  inspectionNote?: string;
  maintenanceIssue?: string;
  maintenancePriority?: 'Low' | 'Medium' | 'High';
}

export interface RestaurantVenue {
  id: string;
  hotelId: string;
  name: string;
  cuisine: string;
  timing: string;
  seatingCapacity: number;
  description: string;
  imageUrl: string;
  menu: Array<{
    id: string;
    name: string;
    category: 'Starter' | 'Main Course' | 'Heritage Thali' | 'Dessert' | 'Beverage';
    price: number;
    dietary: 'Veg' | 'Non-Veg' | 'Vegan';
    description: string;
    available: boolean;
  }>;
}

export interface DiningBooking {
  id: string;
  hotelId: string;
  restaurantId: string;
  restaurantName: string;
  type: 'Table Reservation' | 'Room Service';
  guestName: string;
  roomNumber?: string;
  dateTime: string;
  partySize: number;
  orderItems?: string;
  status: 'Confirmed' | 'Seated' | 'Preparing' | 'Completed' | 'Cancelled';
}

export interface Coupon {
  id: string;
  hotelId: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minBookingAmount: number;
  validUntil: string;
  active: boolean;
  usageCount: number;
}

export interface OfferPackage {
  id: string;
  hotelId: string;
  title: string;
  category:
    | 'Seasonal'
    | 'Honeymoon'
    | 'Family'
    | 'Weekend'
    | 'Festival'
    | 'Corporate'
    | 'Wedding';
  subtitle: string;
  description: string;
  pricePerStay: number;
  savingsPercent: number;
  inclusions: string[];
  validUntil: string;
  imageUrl: string;
  active: boolean;
}

export interface MarketingAutomation {
  id: string;
  hotelId: string;
  name: string;
  channel: 'WhatsApp' | 'Email' | 'SMS';
  trigger:
    | 'Booking Confirmation'
    | 'Pre-Arrival (48h)'
    | 'Post-Checkout Feedback'
    | 'Abandoned Booking'
    | 'Festival Newsletter'
    | 'VIP Retention';
  template: string;
  active: boolean;
  sentCount: number;
  deliveryRate: number;
  lastRunAt: string;
}

export interface MediaAsset {
  id: string;
  hotelId: string;
  folder: 'Hero & Architecture' | 'Rooms & Suites' | 'Dining' | 'Experiences' | 'AI Generated' | 'Videos';
  title: string;
  url: string;
  mediaType: 'image' | 'video';
  altText: string;
  aiTags?: string[];
  aiSummary?: string;
  createdAt: string;
}

export interface GuestReview {
  id: string;
  hotelId: string;
  guestName: string;
  location: string;
  rating: number;
  stayType: string;
  comment: string;
  published: boolean;
  response?: string;
  createdAt: string;
}

export type StaffRole =
  | 'Super Admin'
  | 'Hotel Manager'
  | 'Front Desk'
  | 'Housekeeping'
  | 'Restaurant Manager'
  | 'Marketing & CRM';

export interface StaffMember {
  id: string;
  hotelId: string;
  name: string;
  email: string;
  department: string;
  role: StaffRole;
  permissions: string[];
  active: boolean;
  lastActive: string;
}

export interface AuditLog {
  id: string;
  hotelId: string;
  actor: string;
  action: string;
  module: string;
  timestamp: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  hotelIds: string[];
  provider: 'credentials' | 'google';
}

export interface AuthSessionResponse {
  authenticated: boolean;
  needsAdminSetup: boolean;
  user: AuthUser | null;
  dbMode: 'mongodb' | 'local-document-store';
  providers: Array<{ id: string; name: string; enabled: boolean }>;
}

export interface HotelBundle {
  hotel: Hotel;
  rooms: RoomType[];
  reservations: Reservation[];
  guests: GuestProfile[];
  leads: Lead[];
  housekeeping: HousekeepingUnit[];
  restaurants: RestaurantVenue[];
  diningBookings: DiningBooking[];
  coupons: Coupon[];
  offers: OfferPackage[];
  automations: MarketingAutomation[];
  media: MediaAsset[];
  reviews: GuestReview[];
  staff: StaffMember[];
  versions: ThemeVersionSnapshot[];
  auditLogs: AuditLog[];
}
