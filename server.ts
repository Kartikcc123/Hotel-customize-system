import 'dotenv/config';
import crypto from 'crypto';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { db, enumerateStayDates, stripMongoOperators } from './server/db';
import {
  clearAuthCookie,
  getAuthStatus,
  getSessionUser,
  hashPassword,
  requireAuth,
  requireTenantAccess,
  sanitizeUser,
  setAuthCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth';
import {
  formatGeminiError,
  pollDeepResearch,
  runAnimateImageToVideo,
  runAudioTranscription,
  runFastConcierge,
  runHighQualityImageGen,
  runHighThinkingStrategy,
  runMapsGroundedQuery,
  runMediaAnalysis,
  runSearchGroundedQuery,
  runSemanticMatch,
  startDeepResearch,
} from './server/ai';
import { createSeedHotelBundle } from './src/data/seedData';
import { propagateHotelIdentitySync, replaceTermInText } from './src/lib/hotelNameSync';
import type { GuestSegment, Hotel, HotelCategory, Reservation } from './src/types/platform';

const app = express();
app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.json({ limit: '25mb' }));

// ---- Helpers ----
function computeGuestSegments(totalBookings: number, totalSpend: number, nationality: string, adults: number, children: number, source: string): GuestSegment[] {
  const segs = new Set<GuestSegment>();
  if (totalBookings <= 1) segs.add('First-Time Guests');
  if (totalBookings >= 2) segs.add('Returning Guests');
  if (totalSpend >= 150000 || totalBookings >= 3) segs.add('VIP Guests');
  if (source === 'Corporate') segs.add('Corporate Guests');
  if (children > 0 || adults >= 3) segs.add('Family Travellers');
  if (adults === 2 && children === 0) segs.add('Couples');
  if (nationality && nationality.toLowerCase() !== 'indian') segs.add('International Guests');
  return Array.from(segs);
}

function calculateDynamicPricing(params: {
  basePrice: number;
  weekendPrice: number;
  seasonalPrice: number;
  extraGuestPrice: number;
  childPrice: number;
  taxPercent: number;
  dates: string[];
  adults: number;
  children: number;
  roomsCount: number;
  discountType?: 'percent' | 'flat';
  discountValue?: number;
}) {
  let perRoomSubtotal = 0;
  for (const dateStr of params.dates) {
    const d = new Date(`${dateStr}T00:00:00Z`);
    const day = d.getUTCDay();
    const month = d.getUTCMonth() + 1;
    const isPeakSeason = month === 11 || month === 12 || month === 1 || month === 2;
    const isWeekend = day === 5 || day === 6;
    const nightly = isPeakSeason
      ? Math.max(params.seasonalPrice, isWeekend ? params.weekendPrice : params.basePrice)
      : isWeekend
      ? params.weekendPrice
      : params.basePrice;
    perRoomSubtotal += nightly;
  }

  const subtotal = perRoomSubtotal * params.roomsCount;
  const extraAdults = Math.max(0, params.adults - params.roomsCount * 2);
  const extraGuestCharges =
    (extraAdults * params.extraGuestPrice + params.children * params.childPrice) * params.dates.length;

  let discountAmount = 0;
  if (params.discountType === 'percent' && params.discountValue) {
    discountAmount = Math.round(((subtotal + extraGuestCharges) * params.discountValue) / 100);
  } else if (params.discountType === 'flat' && params.discountValue) {
    discountAmount = Math.min(subtotal + extraGuestCharges, params.discountValue);
  }

  const taxable = Math.max(0, subtotal + extraGuestCharges - discountAmount);
  const taxAmount = Math.round((taxable * params.taxPercent) / 100);
  const totalAmount = taxable + taxAmount;

  return { subtotal, extraGuestCharges, discountAmount, taxAmount, totalAmount };
}

// =========================================================================
// 1. NEXTAUTH / AUTH.JS COMPATIBLE AUTHENTICATION ROUTES (/api/auth/*)
// =========================================================================
app.get('/api/auth/providers', async (_req, res) => {
  await db.init();
  const status = await getAuthStatus();
  res.json({ providers: status.providers });
});

app.get('/api/auth/csrf', (_req, res) => {
  res.json({ csrfToken: crypto.randomBytes(24).toString('hex') });
});

app.get('/api/auth/session', async (req, res) => {
  await db.init();
  const user = await getSessionUser(req);
  const status = await getAuthStatus();
  res.json({
    authenticated: Boolean(user),
    needsAdminSetup: status.needsAdminSetup,
    user,
    dbMode: db.getMode(),
    providers: status.providers,
  });
});

const credentialsSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(6).max(128),
  name: z.string().min(2).max(80).optional(),
});

app.post('/api/auth/setup-admin', async (req, res) => {
  await db.init();
  const status = await getAuthStatus();
  if (!status.needsAdminSetup) {
    res.status(409).json({ error: 'Super Admin account is already configured. Please sign in.' });
    return;
  }
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email and password (minimum 6 characters).' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await db.findOne('users', { email });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const userRecord = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    email,
    name: parsed.data.name?.trim() || 'Hotel Super Admin',
    role: 'Super Admin' as const,
    hotelIds: ['*'],
    provider: 'credentials' as const,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: new Date().toISOString(),
  };
  await db.insertOne('users', userRecord);
  const authUser = sanitizeUser(userRecord);
  const token = await signSessionToken(authUser);
  setAuthCookie(res, token);
  res.json({ user: authUser, token, dbMode: db.getMode() });
});

app.post('/api/auth/signin', async (req, res) => {
  await db.init();
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();

  // Optional ADMIN_PASSCODE override from Settings > Secrets
  if (envPasscode && parsed.data.password === envPasscode) {
    let admin = await db.findOne('users', { email });
    if (!admin) {
      admin = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        email,
        name: 'Super Admin',
        role: 'Super Admin',
        hotelIds: ['*'],
        provider: 'credentials',
        passwordHash: hashPassword(parsed.data.password),
        createdAt: new Date().toISOString(),
      };
      await db.insertOne('users', admin);
    }
    const authUser = sanitizeUser(admin);
    const token = await signSessionToken(authUser);
    setAuthCookie(res, token);
    res.json({ user: authUser, token, dbMode: db.getMode() });
    return;
  }

  const user = await db.findOne('users', { email });
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const authUser = sanitizeUser(user);
  const token = await signSessionToken(authUser);
  setAuthCookie(res, token);
  res.json({ user: authUser, token, dbMode: db.getMode() });
});

app.post('/api/auth/register', async (req, res) => {
  await db.init();
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid email, name, and password (6+ chars).' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await db.findOne('users', { email });
  if (existing) {
    res.status(409).json({ error: 'Account already exists. Please sign in.' });
    return;
  }
  const users = await db.findAll('users');
  const isFirst = users.length === 0 && !process.env.ADMIN_PASSCODE?.trim();
  const hotels = await db.findAll('hotels');
  const userRecord = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    email,
    name: parsed.data.name?.trim() || email.split('@')[0],
    role: (isFirst ? 'Super Admin' : 'Hotel Manager') as 'Super Admin' | 'Hotel Manager',
    hotelIds: isFirst ? ['*'] : hotels.map((h) => h.id),
    provider: 'credentials' as const,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: new Date().toISOString(),
  };
  await db.insertOne('users', userRecord);
  const authUser = sanitizeUser(userRecord);
  const token = await signSessionToken(authUser);
  setAuthCookie(res, token);
  res.json({ user: authUser, token, dbMode: db.getMode() });
});

app.post('/api/auth/signout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// =========================================================================
// 2. PUBLIC STOREFRONT, MULTI-PROPERTY & BOOKING ENGINE ROUTES
// =========================================================================
app.get('/api/hotels', async (_req, res) => {
  await db.init();
  const hotels = await db.findAll('hotels');
  res.json({
    dbMode: db.getMode(),
    hotels: hotels.map((h) => ({
      id: h.id,
      slug: h.slug,
      name: h.name,
      state: h.state,
      city: h.city,
      category: h.category,
      domain: h.domain,
      subscriptionPlan: h.subscriptionPlan,
      subscriptionStatus: h.subscriptionStatus,
      primaryColor: h.publishedTheme.colors.primary,
    })),
  });
});

app.get('/api/hotels/:hotelId/public', async (req, res) => {
  await db.init();
  const bundle = await db.getHotelBundle(req.params.hotelId);
  if (!bundle) {
    res.status(404).json({ error: 'Hotel not found' });
    return;
  }
  res.json({
    hotel: bundle.hotel,
    rooms: bundle.rooms,
    restaurants: bundle.restaurants,
    offers: bundle.offers.filter((o) => o.active),
    coupons: bundle.coupons.filter((c) => c.active).map((c) => ({ code: c.code, discountType: c.discountType, discountValue: c.discountValue, minBookingAmount: c.minBookingAmount })),
    media: bundle.media,
    reviews: bundle.reviews.filter((r) => r.published),
  });
});

app.get('/api/hotels/:hotelId/availability', async (req, res) => {
  await db.init();
  const hotelId = req.params.hotelId;
  const checkIn = String(req.query.checkIn || '');
  const checkOut = String(req.query.checkOut || '');
  const adults = Math.max(1, Number(req.query.adults || 2));
  const children = Math.max(0, Number(req.query.children || 0));
  const roomsCount = Math.max(1, Number(req.query.roomsCount || 1));
  const couponCode = String(req.query.couponCode || '').trim().toUpperCase();

  const dates = enumerateStayDates(checkIn, checkOut);
  if (dates.length === 0) {
    res.status(400).json({ error: 'Check-out date must be after check-in date.' });
    return;
  }

  const rooms = await db.findAll('rooms', { hotelId });
  const coupons = await db.findAll('coupons', { hotelId });
  const matchedCoupon = couponCode
    ? coupons.find((c) => c.code.toUpperCase() === couponCode && c.active)
    : undefined;

  const results = await Promise.all(
    rooms.map(async (room) => {
      const avail = await db.checkRoomAvailability(hotelId, room.id, checkIn, checkOut, room.totalInventory);
      const pricing = calculateDynamicPricing({
        basePrice: room.basePrice,
        weekendPrice: room.weekendPrice,
        seasonalPrice: room.seasonalPrice,
        extraGuestPrice: room.extraGuestPrice,
        childPrice: room.childPrice,
        taxPercent: room.taxPercent,
        dates,
        adults,
        children,
        roomsCount,
        discountType: matchedCoupon?.discountType,
        discountValue: matchedCoupon?.discountValue,
      });
      return {
        roomId: room.id,
        availableRooms: avail.availableRooms,
        canBook: avail.availableRooms >= roomsCount,
        nights: dates.length,
        couponApplied: matchedCoupon ? matchedCoupon.code : null,
        pricing,
      };
    })
  );

  res.json({ checkIn, checkOut, nights: dates.length, results });
});

const createBookingSchema = z.object({
  roomTypeId: z.string().min(1),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  adults: z.number().int().min(1).max(20),
  children: z.number().int().min(0).max(15),
  roomsCount: z.number().int().min(1).max(10),
  guestName: z.string().min(2).max(100),
  guestEmail: z.string().email().max(120),
  guestPhone: z.string().min(6).max(30),
  guestAddress: z.string().max(240).optional(),
  specialRequests: z.string().max(500).optional(),
  couponCode: z.string().max(40).optional(),
  paymentMethod: z.enum(['Razorpay', 'UPI', 'Card', 'Net Banking', 'Cash at Hotel']),
  source: z.enum(['Direct Website', 'Phone', 'WhatsApp', 'Corporate', 'Wedding', 'OTA']).optional(),
});

app.post('/api/hotels/:hotelId/bookings', async (req, res) => {
  await db.init();
  const hotelId = req.params.hotelId;
  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid booking details.', details: parsed.error.issues });
    return;
  }
  const data = parsed.data;
  const dates = enumerateStayDates(data.checkIn, data.checkOut);
  if (dates.length === 0) {
    res.status(400).json({ error: 'Check-out date must be after check-in date.' });
    return;
  }

  const room = await db.findOne('rooms', { hotelId, id: data.roomTypeId });
  if (!room) {
    res.status(404).json({ error: 'Selected room type not found.' });
    return;
  }

  // Atomic inventory reservation lock (prevents double bookings!)
  const lock = await db.reserveInventoryAtomic(hotelId, room.id, dates, data.roomsCount, room.totalInventory);
  if (!lock.ok) {
    res.status(409).json({
      error: `Selected room category is sold out on ${lock.conflictDate}. Please pick different dates or another suite.`,
    });
    return;
  }

  const coupons = await db.findAll('coupons', { hotelId });
  const couponCode = data.couponCode?.trim().toUpperCase();
  const coupon = couponCode ? coupons.find((c) => c.code.toUpperCase() === couponCode && c.active) : undefined;

  const pricing = calculateDynamicPricing({
    basePrice: room.basePrice,
    weekendPrice: room.weekendPrice,
    seasonalPrice: room.seasonalPrice,
    extraGuestPrice: room.extraGuestPrice,
    childPrice: room.childPrice,
    taxPercent: room.taxPercent,
    dates,
    adults: data.adults,
    children: data.children,
    roomsCount: data.roomsCount,
    discountType: coupon?.discountType,
    discountValue: coupon?.discountValue,
  });

  if (coupon) {
    await db.updateOne('coupons', { id: coupon.id, hotelId }, { usageCount: coupon.usageCount + 1 });
  }

  const now = new Date().toISOString();
  const isOnline = data.paymentMethod !== 'Cash at Hotel';
  const txId = isOnline ? `pay_${crypto.randomBytes(6).toString('hex').toUpperCase()}` : undefined;

  // Verify simulated Razorpay/UPI payment webhook signature internally
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'atithios-simulated-webhook';
  const webhookSig = txId
    ? crypto.createHmac('sha256', webhookSecret).update(`${txId}:${pricing.totalAmount}`).digest('hex')
    : undefined;
  const webhookVerified = Boolean(isOnline && webhookSig);

  // Upsert CRM Guest Profile & Auto-Segment
  const normalizedEmail = data.guestEmail.trim().toLowerCase();
  let guest = await db.findOne('guests', { hotelId, email: normalizedEmail });
  if (guest) {
    const totalBookings = guest.totalBookings + 1;
    const totalSpend = guest.totalSpend + pricing.totalAmount;
    const segments = computeGuestSegments(
      totalBookings,
      totalSpend,
      guest.nationality,
      data.adults,
      data.children,
      data.source || 'Direct Website'
    );
    guest =
      (await db.updateOne(
        'guests',
        { id: guest.id, hotelId },
        {
          name: data.guestName,
          phone: data.guestPhone,
          address: data.guestAddress || guest.address,
          totalBookings,
          totalSpend,
          lastVisit: data.checkIn,
          segments,
        }
      )) || guest;
  } else {
    const segments = computeGuestSegments(
      1,
      pricing.totalAmount,
      'Indian',
      data.adults,
      data.children,
      data.source || 'Direct Website'
    );
    guest = await db.insertOne('guests', {
      id: `gst-${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      name: data.guestName,
      email: normalizedEmail,
      phone: data.guestPhone,
      address: data.guestAddress || 'India',
      nationality: 'Indian',
      totalBookings: 1,
      totalSpend: pricing.totalAmount,
      lastVisit: data.checkIn,
      segments,
      preferences: [],
      specialRequests: data.specialRequests || '',
      notes: [`Booked ${room.name} (${data.checkIn} to ${data.checkOut})`],
      tags: ['Direct Booker'],
      createdAt: now,
    });
  }

  const seq = Math.floor(10000 + Math.random() * 89999);
  const reservation: Reservation = {
    id: `res-${crypto.randomUUID().slice(0, 8)}`,
    bookingRef: `AT-${seq}`,
    hotelId,
    roomTypeId: room.id,
    roomTypeName: room.name,
    guestId: guest.id,
    guestName: data.guestName,
    guestEmail: normalizedEmail,
    guestPhone: data.guestPhone,
    guestAddress: data.guestAddress,
    checkIn: data.checkIn,
    checkOut: data.checkOut,
    nights: dates.length,
    adults: data.adults,
    children: data.children,
    roomsCount: data.roomsCount,
    specialRequests: data.specialRequests,
    couponCode: coupon?.code,
    subtotal: pricing.subtotal,
    discountAmount: pricing.discountAmount,
    extraGuestCharges: pricing.extraGuestCharges,
    taxAmount: pricing.taxAmount,
    totalAmount: pricing.totalAmount,
    paymentMethod: data.paymentMethod,
    paymentStatus: isOnline ? 'Paid' : 'Pending',
    paymentTransactionId: txId,
    webhookVerified,
    status: isOnline ? 'Confirmed' : 'Pending',
    source: data.source || 'Direct Website',
    invoiceNumber: `INV-2026-${seq}`,
    createdAt: now,
    updatedAt: now,
  };

  await db.insertOne('reservations', reservation);
  await db.insertOne('auditLogs', {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    actor: data.guestName,
    action: `Confirmed booking ${reservation.bookingRef} (${room.name}, ${dates.length} nights, ₹${pricing.totalAmount})`,
    module: 'Booking Engine',
    timestamp: now,
  });

  res.status(201).json({ reservation, webhookVerified });
});

// Public lead / inquiry capture & dining reservation & newsletter
app.post('/api/hotels/:hotelId/inquiries', async (req, res) => {
  await db.init();
  const hotelId = req.params.hotelId;
  const schema = z.object({
    name: z.string().min(2).max(100),
    email: z.string().email().max(120),
    phone: z.string().min(6).max(30).optional(),
    source: z
      .enum(['Website Contact', 'WhatsApp', 'Instagram', 'Phone Inquiry', 'Wedding Inquiry', 'Corporate Booking', 'Event Inquiry'])
      .optional(),
    inquirySummary: z.string().min(3).max(1000),
    estimatedValue: z.number().min(0).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete your name, email, and message.' });
    return;
  }
  const now = new Date().toISOString();
  const lead = await db.insertOne('leads', {
    id: `lead-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    phone: parsed.data.phone || '+91 98000 00000',
    source: parsed.data.source || 'Website Contact',
    status: 'New',
    estimatedValue: parsed.data.estimatedValue || 45000,
    assignedTo: 'Neha Sharma',
    followUpDate: now.slice(0, 10),
    inquirySummary: parsed.data.inquirySummary,
    notes: ['Captured automatically from hotel website'],
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json({ lead });
});

app.post('/api/hotels/:hotelId/dining-bookings', async (req, res) => {
  await db.init();
  const hotelId = req.params.hotelId;
  const schema = z.object({
    restaurantId: z.string().min(1),
    restaurantName: z.string().min(1),
    type: z.enum(['Table Reservation', 'Room Service']),
    guestName: z.string().min(2).max(100),
    roomNumber: z.string().max(20).optional(),
    dateTime: z.string().min(4).max(60),
    partySize: z.number().int().min(1).max(40),
    orderItems: z.string().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid dining reservation details.' });
    return;
  }
  const booking = await db.insertOne('diningBookings', {
    id: `db-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    ...parsed.data,
    status: 'Confirmed',
  });
  res.status(201).json({ booking });
});

// =========================================================================
// 3. PROTECTED ADMIN & MULTI-PROPERTY MANAGEMENT ROUTES (/api/admin/*)
// =========================================================================
app.get('/api/admin/hotels/:hotelId/bundle', requireAuth, requireTenantAccess, async (req, res) => {
  await db.init();
  const bundle = await db.getHotelBundle(String(req.params.hotelId));
  if (!bundle) {
    res.status(404).json({ error: 'Hotel tenant not found.' });
    return;
  }
  res.json(bundle);
});

// Create New Hotel Property (Multi-Property SaaS Onboarding Wizard)
app.post('/api/admin/hotels', requireAuth, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const schema = z.object({
    name: z.string().min(2).max(100),
    state: z.string().min(2).max(60),
    city: z.string().min(2).max(60),
    region: z.string().max(100).optional(),
    category: z.string().min(2).max(40),
    style: z.string().max(100).optional(),
    targetAudience: z.string().max(160).optional(),
    designPersonality: z.string().max(160).optional(),
    domain: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please fill hotel name, state, city, and category.' });
    return;
  }
  const slug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const id = `hotel-${slug}-${crypto.randomUUID().slice(0, 4)}`;
  const bundle = createSeedHotelBundle({
    id,
    slug,
    name: parsed.data.name,
    state: parsed.data.state,
    city: parsed.data.city,
    region: parsed.data.region,
    category: parsed.data.category as HotelCategory,
    style: parsed.data.style,
    targetAudience: parsed.data.targetAudience,
    designPersonality: parsed.data.designPersonality,
    domain: parsed.data.domain,
  });
  await db.insertHotelBundle(bundle);
  res.status(201).json(bundle);
});

// Update Hotel Settings / Draft Theme / Draft Pages / Translations / SEO / Integrations
app.patch('/api/admin/hotels/:hotelId', requireAuth, requireTenantAccess, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const hotelId = String(req.params.hotelId);
  const existing = await db.findOne('hotels', { id: hotelId });
  if (!existing) {
    res.status(404).json({ error: 'Hotel not found.' });
    return;
  }

  const patch = stripMongoOperators(req.body as Record<string, unknown>);
  delete patch.id;

  const syncResult = propagateHotelIdentitySync(existing, patch as Partial<Hotel>);
  const now = new Date().toISOString();
  const finalPatch: Record<string, unknown> = {
    ...syncResult.patch,
    updatedAt: now,
  };

  const updated = await db.updateOne('hotels', { id: hotelId }, finalPatch as Partial<Hotel>);
  if (!updated) {
    res.status(404).json({ error: 'Hotel not found.' });
    return;
  }

  let totalReplaced = syncResult.replacedCount;

  if (syncResult.renamed || syncResult.cityChanged) {
    const oldNames = [syncResult.oldName, existing.brand?.logoText];
    const protectCitySubstrings = [syncResult.newName, updated.brand?.logoText].filter(
      (s) => Boolean(s) && s.trim().toLowerCase() !== syncResult.oldCity.toLowerCase()
    );

    const replaceAllTerms = (value: string | undefined): { value: string | undefined; changed: boolean } => {
      let current = value;
      let changed = false;
      if (syncResult.renamed) {
        const r = replaceTermInText(current, oldNames, syncResult.newName);
        if (r.changed) {
          current = r.value;
          changed = true;
        }
      }
      if (syncResult.cityChanged) {
        const r = replaceTermInText(current, [syncResult.oldCity], syncResult.newCity, {
          wholeWord: true,
          protectSubstrings: protectCitySubstrings,
        });
        if (r.changed) {
          current = r.value;
          changed = true;
        }
      }
      return { value: current, changed };
    };

    // Also propagate any mentions of the old hotel name or city in tenant content collections
    const [offers, restaurants, media, reviews, automations] = await Promise.all([
      db.findAll('offers', { hotelId }),
      db.findAll('restaurants', { hotelId }),
      db.findAll('media', { hotelId }),
      db.findAll('reviews', { hotelId }),
      db.findAll('automations', { hotelId }),
    ]);

    for (const offer of offers) {
      const t = replaceAllTerms(offer.title);
      const s = replaceAllTerms(offer.subtitle);
      const d = replaceAllTerms(offer.description);
      if (t.changed || s.changed || d.changed) {
        totalReplaced += Number(t.changed) + Number(s.changed) + Number(d.changed);
        await db.updateOne('offers', { id: offer.id, hotelId }, {
          title: t.value ?? offer.title,
          subtitle: s.value ?? offer.subtitle,
          description: d.value ?? offer.description,
        });
      }
    }

    for (const rest of restaurants) {
      const n = replaceAllTerms(rest.name);
      const d = replaceAllTerms(rest.description);
      if (n.changed || d.changed) {
        totalReplaced += Number(n.changed) + Number(d.changed);
        await db.updateOne('restaurants', { id: rest.id, hotelId }, {
          name: n.value ?? rest.name,
          description: d.value ?? rest.description,
        });
      }
    }

    for (const item of media) {
      const t = replaceAllTerms(item.title);
      const a = replaceAllTerms(item.altText);
      if (t.changed || a.changed) {
        totalReplaced += Number(t.changed) + Number(a.changed);
        await db.updateOne('media', { id: item.id, hotelId }, {
          title: t.value ?? item.title,
          altText: a.value ?? item.altText,
        });
      }
    }

    for (const rev of reviews) {
      const c = replaceAllTerms(rev.comment);
      const r = replaceAllTerms(rev.response);
      if (c.changed || r.changed) {
        totalReplaced += Number(c.changed) + Number(r.changed);
        await db.updateOne('reviews', { id: rev.id, hotelId }, {
          comment: c.value ?? rev.comment,
          response: r.value,
        });
      }
    }

    for (const auto of automations) {
      const t = replaceAllTerms(auto.template);
      if (t.changed && t.value) {
        totalReplaced++;
        await db.updateOne('automations', { id: auto.id, hotelId }, { template: t.value });
      }
    }

    const changeParts: string[] = [];
    if (syncResult.renamed) changeParts.push(`name "${syncResult.oldName}" → "${syncResult.newName}"`);
    if (syncResult.cityChanged) changeParts.push(`city "${syncResult.oldCity}" → "${syncResult.newCity}"`);

    await db.insertOne('auditLogs', {
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      actor: req.authUser?.name || 'Super Admin',
      action: `Synced ${changeParts.join(' & ')} across entire website (${totalReplaced} updates)`,
      module: 'Brand & Website Sync',
      timestamp: now,
    });
  }

  res.json({
    hotel: updated,
    renamed: syncResult.renamed,
    cityChanged: syncResult.cityChanged,
    replacedCount: totalReplaced,
  });
});

// Publish Draft -> Live & Record Restorable Version Snapshot
app.post('/api/admin/hotels/:hotelId/publish', requireAuth, requireTenantAccess, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const hotelId = String(req.params.hotelId);
  const hotel = await db.findOne('hotels', { id: hotelId });
  if (!hotel) {
    res.status(404).json({ error: 'Hotel not found.' });
    return;
  }
  const now = new Date().toISOString();
  const label = typeof req.body?.label === 'string' && req.body.label.trim()
    ? req.body.label.trim()
    : `Published Snapshot (${new Date().toLocaleTimeString()})`;

  const updated = await db.updateOne(
    'hotels',
    { id: hotelId },
    {
      publishedTheme: hotel.draftTheme,
      publishedPages: hotel.draftPages,
      updatedAt: now,
    }
  );
  const version = await db.insertOne('versions', {
    id: `ver-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    label,
    createdAt: now,
    createdBy: req.authUser?.name || 'Super Admin',
    theme: hotel.draftTheme,
    pages: hotel.draftPages,
  });
  await db.insertOne('auditLogs', {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    actor: req.authUser?.name || 'Super Admin',
    action: `Published website live: ${label}`,
    module: 'Website Studio',
    timestamp: now,
  });
  res.json({ hotel: updated, version });
});

// Restore Version Snapshot
app.post('/api/admin/hotels/:hotelId/versions/:versionId/restore', requireAuth, requireTenantAccess, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const hotelId = String(req.params.hotelId);
  const versionId = String(req.params.versionId);
  const version = await db.findOne('versions', { id: versionId, hotelId });
  if (!version) {
    res.status(404).json({ error: 'Version not found.' });
    return;
  }
  const now = new Date().toISOString();
  const updated = await db.updateOne(
    'hotels',
    { id: hotelId },
    {
      draftTheme: version.theme,
      publishedTheme: version.theme,
      draftPages: version.pages,
      publishedPages: version.pages,
      updatedAt: now,
    }
  );
  res.json({ hotel: updated });
});

// Generic Tenant-Scoped CRUD Helper for All Operational Collections
const ALLOWED_COLLECTIONS = new Set([
  'rooms',
  'reservations',
  'guests',
  'leads',
  'housekeeping',
  'restaurants',
  'diningBookings',
  'coupons',
  'offers',
  'automations',
  'media',
  'reviews',
  'staff',
]);

app.post('/api/admin/hotels/:hotelId/collection/:col', requireAuth, requireTenantAccess, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const hotelId = String(req.params.hotelId);
  const col = String(req.params.col);
  if (!ALLOWED_COLLECTIONS.has(col)) {
    res.status(400).json({ error: 'Unsupported collection.' });
    return;
  }
  const payload = stripMongoOperators(req.body as Record<string, unknown>);
  const now = new Date().toISOString();
  const item = {
    ...payload,
    id: typeof payload.id === 'string' && payload.id ? payload.id : `${col.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    createdAt: payload.createdAt || now,
    updatedAt: now,
  };
  await db.insertOne(col as 'rooms', item as never);
  await db.insertOne('auditLogs', {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    hotelId,
    actor: req.authUser?.name || 'Admin',
    action: `Created entry in ${col}`,
    module: col,
    timestamp: now,
  });
  res.status(201).json({ item });
});

app.patch('/api/admin/hotels/:hotelId/collection/:col/:itemId', requireAuth, requireTenantAccess, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const hotelId = String(req.params.hotelId);
  const col = String(req.params.col);
  const itemId = String(req.params.itemId);
  if (!ALLOWED_COLLECTIONS.has(col)) {
    res.status(400).json({ error: 'Unsupported collection.' });
    return;
  }
  const patch = stripMongoOperators(req.body as Record<string, unknown>);
  delete patch.id;
  delete patch.hotelId;
  patch.updatedAt = new Date().toISOString();

  // If cancelling a reservation, atomically release room inventory and record refund!
  if (col === 'reservations' && patch.status === 'Cancelled') {
    const existing = await db.findOne('reservations', { id: itemId, hotelId });
    if (existing && existing.status !== 'Cancelled') {
      const dates = enumerateStayDates(existing.checkIn, existing.checkOut);
      await db.releaseInventory(hotelId, existing.roomTypeId, dates, existing.roomsCount);
      if (existing.paymentStatus === 'Paid') {
        patch.paymentStatus = 'Refunded';
        patch.refundAmount = existing.totalAmount;
      }
    }
  }

  const updated = await db.updateOne(col as 'rooms', { id: itemId, hotelId }, patch);
  if (!updated) {
    res.status(404).json({ error: 'Item not found.' });
    return;
  }
  res.json({ item: updated });
});

app.delete('/api/admin/hotels/:hotelId/collection/:col/:itemId', requireAuth, requireTenantAccess, async (req: AuthenticatedRequest, res) => {
  await db.init();
  const hotelId = String(req.params.hotelId);
  const col = String(req.params.col);
  const itemId = String(req.params.itemId);
  if (!ALLOWED_COLLECTIONS.has(col)) {
    res.status(400).json({ error: 'Unsupported collection.' });
    return;
  }
  const deleted = await db.deleteOne(col as 'rooms', { id: itemId, hotelId });
  if (!deleted) {
    res.status(404).json({ error: 'Item not found.' });
    return;
  }
  res.json({ ok: true });
});

// =========================================================================
// 4. SERVER-SIDE GEMINI AI STUDIO ROUTES (/api/ai/*)
// =========================================================================
app.post('/api/ai/concierge', async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(1).max(2000),
      hotelName: z.string().max(120).optional(),
      city: z.string().max(80).optional(),
      state: z.string().max(80).optional(),
      mode: z.enum(['concierge', 'copywriter', 'translate']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid prompt.' });
      return;
    }
    const { prompt, hotelName, city, state, mode } = parsed.data;
    const systemInstruction =
      mode === 'translate'
        ? 'You are a fluent Indian regional hospitality translator. Return clean, natural, culturally authentic translations.'
        : mode === 'copywriter'
        ? `You are a luxury hospitality copywriter for ${hotelName || 'a heritage Indian hotel'} in ${city || ''}, ${state || ''}. Write concise, evocative editorial copy.`
        : `You are the warm, knowledgeable digital concierge for ${hotelName || 'Suryagarh Vilas'} in ${city || 'Jaipur'}, ${state || 'Rajasthan'}. Answer guest questions about rooms, dining, check-in, wellness, and cultural experiences concisely.`;

    const result = await runFastConcierge({ prompt, systemInstruction });
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/search-grounding', async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(2).max(1000),
      hotelContext: z.string().max(600).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a search query.' });
      return;
    }
    const result = await runSearchGroundedQuery({
      prompt: parsed.data.prompt,
      hotelContext: parsed.data.hotelContext || 'Indian luxury hospitality destination',
    });
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/maps-grounding', async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(2).max(800),
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      city: z.string().min(1).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a destination question and coordinates.' });
      return;
    }
    const result = await runMapsGroundedQuery(parsed.data);
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/semantic-match', async (req, res) => {
  try {
    await db.init();
    const schema = z.object({
      hotelId: z.string().min(1),
      queryText: z.string().max(500).optional(),
      imageBase64: z.string().optional(),
      imageMimeType: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid semantic search request.' });
      return;
    }
    const bundle = await db.getHotelBundle(parsed.data.hotelId);
    if (!bundle) {
      res.status(404).json({ error: 'Hotel not found.' });
      return;
    }
    const candidates = [
      ...bundle.rooms.map((r) => ({
        id: r.id,
        title: r.name,
        type: 'Suite / Room',
        description: `${r.category}. ${r.description}. View: ${r.viewType}. Amenities: ${r.amenities.join(', ')}.`,
        price: r.basePrice,
        imageUrl: r.images[0],
      })),
      ...bundle.offers.map((o) => ({
        id: o.id,
        title: o.title,
        type: `Package (${o.category})`,
        description: `${o.subtitle}. ${o.description}. Inclusions: ${o.inclusions.join(', ')}.`,
        price: o.pricePerStay,
        imageUrl: o.imageUrl,
      })),
    ];

    const result = await runSemanticMatch({
      queryText: parsed.data.queryText,
      imageBase64: parsed.data.imageBase64,
      imageMimeType: parsed.data.imageMimeType,
      candidates,
    });
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/generate-image', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(4).max(1000),
      aspectRatio: z.enum(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9']).default('16:9'),
      imageSize: z.enum(['1K', '2K', '4K']).default('1K'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid image generation options.' });
      return;
    }
    const result = await runHighQualityImageGen(parsed.data);
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/animate-video', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      imageBase64: z.string().min(20),
      imageMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
      prompt: z.string().min(4).max(600),
      aspectRatio: z.enum(['16:9', '9:16']).default('16:9'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide an image, prompt, and aspect ratio (16:9 or 9:16).' });
      return;
    }
    const result = await runAnimateImageToVideo(parsed.data);
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('X-AI-Model', result.model);
    res.send(result.videoBuffer);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/analyze-media', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      mediaType: z.enum(['image', 'video']),
      base64Data: z.string().min(20),
      mimeType: z.string().min(5),
      prompt: z.string().min(2).max(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a photo or video file and analysis prompt.' });
      return;
    }
    const result = await runMediaAnalysis(parsed.data);
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/transcribe', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      base64Audio: z.string().min(20),
      mimeType: z.string().min(5),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide an audio recording or file to transcribe.' });
      return;
    }
    const result = await runAudioTranscription(parsed.data);
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/strategy', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(4).max(1500),
      hotelMetricsSummary: z.string().max(2500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a strategic question.' });
      return;
    }
    const result = await runHighThinkingStrategy(parsed.data);
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.post('/api/ai/deep-research', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(5).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a research topic.' });
      return;
    }
    const result = await startDeepResearch(parsed.data);
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

app.get('/api/ai/deep-research/:interactionId', requireAuth, async (req, res) => {
  try {
    const result = await pollDeepResearch(String(req.params.interactionId));
    res.json(result);
  } catch (err) {
    const f = formatGeminiError(err);
    res.status(f.status).json({ error: f.message });
  }
});

// =========================================================================
// 5. SERVER BOOTSTRAP (Vite Dev Middleware, Render/Node, or Vercel Serverless)
// =========================================================================
async function startServer() {
  await db.init();
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[AtithiOS] Full-stack Hospitality Platform running on http://0.0.0.0:${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('[AtithiOS] Fatal boot error:', err);
    process.exit(1);
  });
}

export default app;
