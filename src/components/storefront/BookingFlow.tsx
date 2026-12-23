import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  IndianRupee,
  Loader2,
  Printer,
  ShieldCheck,
  Smartphone,
  Tag,
  Users,
} from 'lucide-react';
import { api, type AvailabilityResult, type PublicHotelData } from '../../lib/api';
import type { CustomThemeConfig, PaymentMethod, Reservation } from '../../types/platform';

interface BookingFlowProps {
  data: PublicHotelData;
  theme: CustomThemeConfig;
  initialRoomId?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialAdults?: number;
  initialChildren?: number;
  onBookingConfirmed: (reservation: Reservation) => void;
}

function getDefaultDates() {
  const today = new Date();
  const checkIn = new Date(today.getTime() + 86400000 * 2);
  const checkOut = new Date(today.getTime() + 86400000 * 4);
  return {
    checkIn: checkIn.toISOString().slice(0, 10),
    checkOut: checkOut.toISOString().slice(0, 10),
  };
}

const PAYMENT_METHODS: Array<{
  id: PaymentMethod;
  label: string;
  detail: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'Razorpay', label: 'Razorpay Instant Checkout', detail: 'Verified webhook · UPI, Cards, Wallets', icon: ShieldCheck },
  { id: 'UPI', label: 'UPI (GPay / PhonePe / BHIM)', detail: 'Zero fee · Instant confirmation', icon: Smartphone },
  { id: 'Card', label: 'Credit / Debit Card', detail: 'Visa, Mastercard, RuPay, Amex', icon: CreditCard },
  { id: 'Net Banking', label: 'Net Banking', detail: 'All major Indian banks', icon: Building2 },
  { id: 'Cash at Hotel', label: 'Pay at Hotel', detail: 'Hold reservation · Settle at check-in', icon: IndianRupee },
];

export const BookingFlow: React.FC<BookingFlowProps> = ({
  data,
  theme,
  initialRoomId,
  initialCheckIn,
  initialCheckOut,
  initialAdults = 2,
  initialChildren = 0,
  onBookingConfirmed,
}) => {
  const defaults = useMemo(getDefaultDates, []);
  const [checkIn, setCheckIn] = useState(initialCheckIn || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut || defaults.checkOut);
  const [adults, setAdults] = useState(initialAdults);
  const [children, setChildren] = useState(initialChildren);
  const [roomsCount, setRoomsCount] = useState(1);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');

  const [selectedRoomId, setSelectedRoomId] = useState(initialRoomId || data.rooms[0]?.id || '');
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [availError, setAvailError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestAddress, setGuestAddress] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Razorpay');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Reservation | null>(null);

  const radiusClass =
    theme.styling.borderRadius === 'sharp'
      ? 'rounded-none'
      : theme.styling.borderRadius === 'soft'
        ? 'rounded-xl'
        : 'rounded-md';

  const runAvailabilityCheck = async (codeOverride?: string) => {
    setChecking(true);
    setAvailError(null);
    try {
      const code = codeOverride !== undefined ? codeOverride : appliedCoupon;
      const res = await api.checkAvailability(data.hotel.id, {
        checkIn,
        checkOut,
        adults,
        children,
        roomsCount,
        couponCode: code.trim() || undefined,
      });
      setAvailability(res);
      if (!selectedRoomId && data.rooms[0]) {
        setSelectedRoomId(data.rooms[0].id);
      }
    } catch (err) {
      setAvailError(err instanceof Error ? err.message : 'Unable to check availability');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    runAvailabilityCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.hotel.id, checkIn, checkOut, adults, children, roomsCount]);

  const selectedRoom = data.rooms.find((r) => r.id === selectedRoomId) || data.rooms[0];
  const selectedAvailability = availability?.results.find((r) => r.roomId === selectedRoom?.id);

  const handleApplyCoupon = () => {
    const trimmed = couponCode.trim().toUpperCase();
    setAppliedCoupon(trimmed);
    runAvailabilityCheck(trimmed);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api.createBooking(data.hotel.id, {
        roomTypeId: selectedRoom.id,
        checkIn,
        checkOut,
        adults,
        children,
        roomsCount,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        guestAddress: guestAddress.trim() || undefined,
        specialRequests: specialRequests.trim() || undefined,
        couponCode: appliedCoupon || undefined,
        paymentMethod,
        source: 'Direct Website',
      });
      setConfirmed(res.reservation);
      onBookingConfirmed(res.reservation);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Booking could not be completed');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <BookingConfirmationInvoice
        reservation={confirmed}
        hotel={data.hotel}
        theme={theme}
        onNewBooking={() => setConfirmed(null)}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Search & Filter Strip */}
      <div
        className={`p-4 sm:p-5 md:p-6 border ${radiusClass}`}
        style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 sm:gap-4 items-end">
          <div>
            <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: theme.colors.muted }}>
              Check-In
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className={`w-full pl-9 pr-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: theme.colors.muted }}>
              Check-Out
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className={`w-full pl-9 pr-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: theme.colors.muted }}>
              Adults
            </label>
            <div className="relative">
              <Users className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
              <select
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className={`w-full pl-9 pr-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Adult' : 'Adults'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: theme.colors.muted }}>
              Children
            </label>
            <select
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              className={`w-full px-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
              style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Child' : 'Children'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: theme.colors.muted }}>
              Suites
            </label>
            <select
              value={roomsCount}
              onChange={(e) => setRoomsCount(Number(e.target.value))}
              className={`w-full px-3 py-2.5 text-sm border bg-transparent ${radiusClass}`}
              style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Suite' : 'Suites'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => runAvailabilityCheck()}
            disabled={checking}
            className={`w-full py-2.5 px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 flex items-center justify-center gap-2 ${radiusClass}`}
            style={{ backgroundColor: theme.colors.primary }}
          >
            {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Update Rates
          </button>
        </div>

        {availError ? (
          <p className="mt-3 text-xs text-red-700">{availError}</p>
        ) : null}
      </div>

      {/* Two-Column Checkout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Room Selection & Guest Details */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <h3
              className="text-xl font-medium mb-3"
              style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
            >
              1. Select Available Suite
            </h3>
            <div className="space-y-3">
              {data.rooms.map((room) => {
                const avail = availability?.results.find((r) => r.roomId === room.id);
                const isSelected = selectedRoom?.id === room.id;
                const soldOut = avail ? !avail.canBook : false;

                return (
                  <button
                    key={room.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`w-full text-left p-4 border transition-colors flex flex-col sm:flex-row gap-4 ${radiusClass} ${
                      soldOut ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                    style={{
                      backgroundColor: theme.colors.surface,
                      borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                      boxShadow: isSelected ? `0 0 0 1px ${theme.colors.primary}` : 'none',
                    }}
                  >
                    <img
                      src={room.images[0]}
                      alt={room.name}
                      referrerPolicy="no-referrer"
                      className={`w-full sm:w-32 h-40 sm:h-24 object-cover shrink-0 ${radiusClass}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-2">
                        <div>
                          <div className="text-xs uppercase tracking-wider" style={{ color: theme.colors.accent }}>
                            {room.category} · {room.sizeSqFt} sq.ft · {room.viewType}
                          </div>
                          <h4
                            className="text-lg font-medium mt-0.5"
                            style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                          >
                            {room.name}
                          </h4>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-lg font-semibold tabular-nums" style={{ color: theme.colors.ink }}>
                            ₹{(avail ? Math.round(avail.pricing.subtotal / Math.max(1, avail.nights * roomsCount)) : room.basePrice).toLocaleString('en-IN')}
                          </div>
                          <div className="text-xs" style={{ color: theme.colors.muted }}>
                            per night
                          </div>
                        </div>
                      </div>
                      <p className="text-xs mt-1.5 line-clamp-2" style={{ color: theme.colors.muted }}>
                        {room.description}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs" style={{ color: theme.colors.muted }}>
                        <span>{room.bedConfiguration}</span>
                        <span>·</span>
                        <span>Up to {room.maxOccupancy} guests</span>
                        <span>·</span>
                        <span
                          className="font-medium"
                          style={{ color: soldOut ? '#b91c1c' : theme.colors.primary }}
                        >
                          {avail
                            ? soldOut
                              ? 'Sold out for selected dates'
                              : `${avail.availableRooms} ${avail.availableRooms === 1 ? 'suite' : 'suites'} left`
                            : `${room.totalInventory} total suites`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form id="hotel-booking-form" onSubmit={handleConfirmBooking} className="space-y-6">
            <div
              className={`p-5 md:p-6 border space-y-4 ${radiusClass}`}
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              <h3
                className="text-xl font-medium"
                style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
              >
                2. Guest Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    Email Address *
                  </label>
                  <input
                    required
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="ananya@example.com"
                    className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    Phone / WhatsApp *
                  </label>
                  <input
                    required
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+91 98290 12345"
                    className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                    City / Address
                  </label>
                  <input
                    type="text"
                    value={guestAddress}
                    onChange={(e) => setGuestAddress(e.target.value)}
                    placeholder="Mumbai, Maharashtra"
                    className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider mb-1" style={{ color: theme.colors.muted }}>
                  Special Requests (Airport Transfer, Pillow Menu, Dietary Preferences)
                </label>
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Let our concierge prepare your welcome..."
                  className={`w-full px-3.5 py-2.5 text-sm border bg-transparent ${radiusClass}`}
                  style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                />
              </div>
            </div>

            {/* Payment Method Selector */}
            <div
              className={`p-5 md:p-6 border space-y-4 ${radiusClass}`}
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-xl font-medium"
                  style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
                >
                  3. Payment Method
                </h3>
                <span className="text-xs" style={{ color: theme.colors.muted }}>
                  Simulated Gateway · Instant Verification
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PAYMENT_METHODS.map((pm) => {
                  const Icon = pm.icon;
                  const active = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`p-3.5 text-left border flex items-start gap-3 transition-colors ${radiusClass}`}
                      style={{
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                        backgroundColor: active ? `${theme.colors.primary}0D` : 'transparent',
                      }}
                    >
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-sm font-medium" style={{ color: theme.colors.ink }}>
                          {pm.label}
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: theme.colors.muted }}>
                          {pm.detail}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {submitError ? (
              <div className="p-3.5 border border-red-300 bg-red-50 text-red-800 text-sm">
                {submitError}
              </div>
            ) : null}
          </form>
        </div>

        {/* Right: Sticky Reservation Summary & Dynamic Price Breakdown */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div
            className={`p-6 border space-y-5 ${radiusClass}`}
            style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
          >
            <div>
              <div className="text-xs uppercase tracking-wider" style={{ color: theme.colors.accent }}>
                Reservation Summary · Best Direct Rate
              </div>
              <h3
                className="text-2xl font-medium mt-1"
                style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
              >
                {selectedRoom?.name || 'Select a Suite'}
              </h3>
              <p className="text-xs mt-1" style={{ color: theme.colors.muted }}>
                {checkIn} → {checkOut} · {availability?.nights || 2} nights · {roomsCount}{' '}
                {roomsCount === 1 ? 'suite' : 'suites'} · {adults} adults
                {children > 0 ? `, ${children} children` : ''}
              </p>
            </div>

            {/* Coupon Box */}
            <div className="pt-3 border-t" style={{ borderColor: theme.colors.border }}>
              <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: theme.colors.muted }}>
                Promo / Heritage Code
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder={data.coupons[0]?.code || 'ROYAL15'}
                    className={`w-full pl-8 pr-3 py-2 text-sm border bg-transparent uppercase ${radiusClass}`}
                    style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className={`px-4 py-2 text-xs font-medium uppercase tracking-wider border ${radiusClass}`}
                  style={{ borderColor: theme.colors.primary, color: theme.colors.primary }}
                >
                  Apply
                </button>
              </div>
              {data.coupons.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2 text-xs" style={{ color: theme.colors.muted }}>
                  <span>Available:</span>
                  {data.coupons.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCouponCode(c.code);
                        setAppliedCoupon(c.code);
                        runAvailabilityCheck(c.code);
                      }}
                      className="underline font-mono hover:opacity-80"
                      style={{ color: theme.colors.primary }}
                    >
                      {c.code}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Price Breakdown */}
            {selectedAvailability ? (
              <div className="pt-4 border-t space-y-2.5 text-sm" style={{ borderColor: theme.colors.border }}>
                <div className="flex justify-between">
                  <span style={{ color: theme.colors.muted }}>
                    Room Tariff ({selectedAvailability.nights} nights × {roomsCount})
                  </span>
                  <span className="tabular-nums font-medium" style={{ color: theme.colors.ink }}>
                    ₹{selectedAvailability.pricing.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {selectedAvailability.pricing.extraGuestCharges > 0 ? (
                  <div className="flex justify-between">
                    <span style={{ color: theme.colors.muted }}>Extra Guest / Child Charges</span>
                    <span className="tabular-nums font-medium" style={{ color: theme.colors.ink }}>
                      ₹{selectedAvailability.pricing.extraGuestCharges.toLocaleString('en-IN')}
                    </span>
                  </div>
                ) : null}
                {selectedAvailability.pricing.discountAmount > 0 ? (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo Discount ({selectedAvailability.couponApplied})</span>
                    <span className="tabular-nums font-medium">
                      −₹{selectedAvailability.pricing.discountAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span style={{ color: theme.colors.muted }}>GST ({selectedRoom?.taxPercent || 18}%)</span>
                  <span className="tabular-nums font-medium" style={{ color: theme.colors.ink }}>
                    ₹{selectedAvailability.pricing.taxAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div
                  className="pt-3 border-t flex justify-between items-baseline"
                  style={{ borderColor: theme.colors.border }}
                >
                  <span className="font-medium" style={{ color: theme.colors.ink }}>
                    Total Payable
                  </span>
                  <span
                    className="text-2xl font-semibold tabular-nums"
                    style={{ fontFamily: theme.typography.displayFont, color: theme.colors.primary }}
                  >
                    ₹{selectedAvailability.pricing.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              form="hotel-booking-form"
              disabled={submitting || !selectedAvailability?.canBook}
              className={`w-full py-3.5 px-5 text-sm font-medium text-white uppercase tracking-wider transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2 ${radiusClass}`}
              style={{ backgroundColor: theme.colors.primary }}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              {paymentMethod === 'Cash at Hotel'
                ? 'Confirm Pay-at-Hotel Reservation'
                : `Pay & Confirm via ${paymentMethod}`}
            </button>

            <p className="text-xs leading-relaxed" style={{ color: theme.colors.muted }}>
              Atomic room inventory lock prevents double bookings. Free cancellation up to 48 hours prior to{' '}
              {data.hotel.brand.checkInTime} check-in.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BookingConfirmationInvoice: React.FC<{
  reservation: Reservation;
  hotel: PublicHotelData['hotel'];
  theme: CustomThemeConfig;
  onNewBooking?: () => void;
}> = ({ reservation, hotel, theme, onNewBooking }) => {
  const radiusClass =
    theme.styling.borderRadius === 'sharp'
      ? 'rounded-none'
      : theme.styling.borderRadius === 'soft'
        ? 'rounded-xl'
        : 'rounded-md';

  return (
    <div
      className={`max-w-3xl mx-auto p-6 md:p-10 border space-y-6 ${radiusClass}`}
      style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b" style={{ borderColor: theme.colors.border }}>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-8 h-8 shrink-0 text-emerald-700 mt-0.5" />
          <div>
            <div className="text-xs uppercase tracking-widest text-emerald-700 font-medium">
              Reservation Confirmed · {reservation.paymentStatus}
            </div>
            <h2
              className="text-3xl font-medium mt-1"
              style={{ fontFamily: theme.typography.displayFont, color: theme.colors.ink }}
            >
              We Await Your Arrival, {reservation.guestName}
            </h2>
            <p className="text-sm mt-1" style={{ color: theme.colors.muted }}>
              Booking Ref <span className="font-mono font-semibold">{reservation.bookingRef}</span> · Invoice{' '}
              <span className="font-mono">{reservation.invoiceNumber}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className={`px-4 py-2 text-xs font-medium uppercase tracking-wider border flex items-center gap-1.5 ${radiusClass}`}
            style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
          >
            <Printer className="w-3.5 h-3.5" />
            Print GST Invoice
          </button>
          {onNewBooking ? (
            <button
              type="button"
              onClick={onNewBooking}
              className={`px-4 py-2 text-xs font-medium uppercase tracking-wider text-white ${radiusClass}`}
              style={{ backgroundColor: theme.colors.primary }}
            >
              Book Another Stay
            </button>
          ) : null}
        </div>
      </div>

      {/* GST Invoice Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-wider" style={{ color: theme.colors.muted }}>
            Property Details
          </div>
          <div className="font-semibold" style={{ color: theme.colors.ink }}>
            {hotel.name}
          </div>
          <div style={{ color: theme.colors.muted }}>{hotel.brand.address}</div>
          <div style={{ color: theme.colors.muted }}>
            Phone: {hotel.brand.phone} · {hotel.brand.email}
          </div>
          <div className="font-mono text-xs pt-1" style={{ color: theme.colors.muted }}>
            GSTIN: {hotel.brand.gstNumber}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xs uppercase tracking-wider" style={{ color: theme.colors.muted }}>
            Guest & Stay Details
          </div>
          <div className="font-semibold" style={{ color: theme.colors.ink }}>
            {reservation.guestName}
          </div>
          <div style={{ color: theme.colors.muted }}>
            {reservation.guestEmail} · {reservation.guestPhone}
          </div>
          <div style={{ color: theme.colors.ink }}>
            {reservation.roomTypeName} ({reservation.roomsCount} × {reservation.nights} nights)
          </div>
          <div style={{ color: theme.colors.muted }}>
            Check-In: {reservation.checkIn} ({hotel.brand.checkInTime}) · Check-Out: {reservation.checkOut} (
            {hotel.brand.checkOutTime})
          </div>
        </div>
      </div>

      {/* Financial Table */}
      <div className="border-t pt-4 space-y-2 text-sm" style={{ borderColor: theme.colors.border }}>
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider mb-2" style={{ color: theme.colors.muted }}>
          <FileText className="w-3.5 h-3.5" />
          Tax Invoice Breakdown
        </div>
        <div className="flex justify-between">
          <span style={{ color: theme.colors.muted }}>Accommodation Tariff</span>
          <span className="tabular-nums">₹{reservation.subtotal.toLocaleString('en-IN')}</span>
        </div>
        {reservation.extraGuestCharges > 0 ? (
          <div className="flex justify-between">
            <span style={{ color: theme.colors.muted }}>Extra Guest Charges</span>
            <span className="tabular-nums">₹{reservation.extraGuestCharges.toLocaleString('en-IN')}</span>
          </div>
        ) : null}
        {reservation.discountAmount > 0 ? (
          <div className="flex justify-between text-emerald-700">
            <span>Promotional Discount ({reservation.couponCode})</span>
            <span className="tabular-nums">−₹{reservation.discountAmount.toLocaleString('en-IN')}</span>
          </div>
        ) : null}
        <div className="flex justify-between">
          <span style={{ color: theme.colors.muted }}>CGST + SGST</span>
          <span className="tabular-nums">₹{reservation.taxAmount.toLocaleString('en-IN')}</span>
        </div>
        <div
          className="flex justify-between pt-3 border-t text-base font-semibold"
          style={{ borderColor: theme.colors.border, color: theme.colors.ink }}
        >
          <span>Grand Total</span>
          <span className="tabular-nums">₹{reservation.totalAmount.toLocaleString('en-IN')}</span>
        </div>
        <div className="pt-2 text-xs flex flex-wrap gap-4" style={{ color: theme.colors.muted }}>
          <span>Payment Method: {reservation.paymentMethod}</span>
          {reservation.paymentTransactionId ? (
            <span className="font-mono">Txn ID: {reservation.paymentTransactionId}</span>
          ) : null}
          {reservation.webhookVerified ? <span className="text-emerald-700">Webhook Verified</span> : null}
        </div>
      </div>
    </div>
  );
};
