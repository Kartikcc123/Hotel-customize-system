import React, { useMemo, useRef, useState } from 'react';
import {
  BedDouble,
  Calendar,
  CheckCircle2,
  FileText,
  Loader2,
  Mic,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
  UserCheck,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { api, fileToBase64 } from '../../lib/api';
import type {
  GuestProfile,
  HotelBundle,
  HousekeepingUnit,
  Lead,
  LeadSource,
  LeadStatus,
  Reservation,
  RoomHousekeepingStatus,
  RoomType,
} from '../../types/platform';
import { BookingConfirmationInvoice } from '../storefront/BookingFlow';

interface ModuleProps {
  bundle: HotelBundle;
  onRefresh: () => Promise<void>;
}

// ============================================================================
// 1. ROOM MANAGEMENT
// ============================================================================
export const RoomManagementView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'Heritage Suite',
    description: '',
    sizeSqFt: 620,
    bedConfiguration: '1 King Four-Poster Bed',
    maxAdults: 2,
    maxChildren: 1,
    totalInventory: 4,
    basePrice: 18500,
    seasonalPrice: 22500,
    weekendPrice: 21000,
    extraGuestPrice: 3500,
    childPrice: 1800,
    taxPercent: 18,
    viewType: 'Courtyard View',
    amenitiesText: 'Jharokha Balcony, Brass Soaking Tub, Butler Service, Artisan Minibar',
  });
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createCollectionItem<RoomType>(bundle.hotel.id, 'rooms', {
        name: form.name,
        category: form.category,
        description: form.description,
        sizeSqFt: Number(form.sizeSqFt),
        bedConfiguration: form.bedConfiguration,
        maxAdults: Number(form.maxAdults),
        maxChildren: Number(form.maxChildren),
        maxOccupancy: Number(form.maxAdults) + Number(form.maxChildren),
        totalInventory: Number(form.totalInventory),
        basePrice: Number(form.basePrice),
        seasonalPrice: Number(form.seasonalPrice),
        weekendPrice: Number(form.weekendPrice),
        extraGuestPrice: Number(form.extraGuestPrice),
        childPrice: Number(form.childPrice),
        taxPercent: Number(form.taxPercent),
        viewType: form.viewType,
        amenities: form.amenitiesText.split(',').map((s) => s.trim()).filter(Boolean),
        images: [bundle.media[0]?.url || bundle.hotel.publishedTheme.colors.background],
        featured: true,
      });
      setShowAdd(false);
      setForm((p) => ({ ...p, name: '', description: '' }));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const adjustPrice = async (room: RoomType, delta: number) => {
    await api.updateCollectionItem(bundle.hotel.id, 'rooms', room.id, {
      basePrice: Math.max(2000, room.basePrice + delta),
      weekendPrice: Math.max(2500, room.weekendPrice + delta),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Room Types & Dynamic Pricing</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {bundle.rooms.length} room categories ·{' '}
            {bundle.rooms.reduce((sum, r) => sum + r.totalInventory, 0)} total keys managed
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Room Category
        </button>
      </div>

      {showAdd ? (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-stone-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs"
        >
          <input
            required
            placeholder="Suite Name *"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            placeholder="Category (e.g. Royal Suite)"
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            placeholder="View Type"
            value={form.viewType}
            onChange={(e) => setForm((p) => ({ ...p, viewType: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            type="number"
            placeholder="Base Nightly ₹"
            value={form.basePrice}
            onChange={(e) => setForm((p) => ({ ...p, basePrice: Number(e.target.value) }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            type="number"
            placeholder="Weekend Nightly ₹"
            value={form.weekendPrice}
            onChange={(e) => setForm((p) => ({ ...p, weekendPrice: Number(e.target.value) }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            type="number"
            placeholder="Total Inventory Rooms"
            value={form.totalInventory}
            onChange={(e) => setForm((p) => ({ ...p, totalInventory: Number(e.target.value) }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <textarea
            required
            rows={2}
            placeholder="Suite Description *"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            className="md:col-span-3 px-3 py-2 border border-stone-300 rounded-md"
          />
          <div className="md:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 border border-stone-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium"
            >
              Save Room Category
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bundle.rooms.map((room) => (
          <div
            key={room.id}
            className="bg-white border border-stone-200 rounded-lg overflow-hidden flex flex-col sm:flex-row"
          >
            <img
              src={room.images[0]}
              alt={room.name}
              referrerPolicy="no-referrer"
              className="w-full sm:w-44 h-44 sm:h-auto object-cover shrink-0"
            />
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-amber-800">
                  {room.category} · {room.totalInventory} Keys · {room.sizeSqFt} sq.ft
                </div>
                <h3 className="text-base font-semibold text-stone-900 mt-0.5">{room.name}</h3>
                <p className="text-xs text-stone-500 mt-1 line-clamp-2">{room.description}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-stone-100 tabular-nums">
                <div>
                  <span className="text-stone-400 block">Base</span>
                  <span className="font-semibold">₹{room.basePrice.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-stone-400 block">Weekend</span>
                  <span className="font-semibold">₹{room.weekendPrice.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-stone-400 block">Seasonal</span>
                  <span className="font-semibold">₹{room.seasonalPrice.toLocaleString('en-IN')}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustPrice(room, -1000)}
                    className="px-2 py-1 text-[11px] border border-stone-300 rounded hover:bg-stone-50"
                  >
                    −₹1,000
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustPrice(room, 1000)}
                    className="px-2 py-1 text-[11px] border border-stone-300 rounded hover:bg-stone-50"
                  >
                    +₹1,000
                  </button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await api.deleteCollectionItem(bundle.hotel.id, 'rooms', room.id);
                    await onRefresh();
                  }}
                  className="text-red-600 hover:text-red-800 p-1"
                  title="Delete room type"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 2. BOOKING MANAGEMENT + INVOICE VIEWER
// ============================================================================
export const BookingManagementView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [filter, setFilter] = useState<string>('All');
  const [invoiceBooking, setInvoiceBooking] = useState<Reservation | null>(null);

  const filtered =
    filter === 'All'
      ? bundle.reservations
      : bundle.reservations.filter((r) => r.status === filter);

  const updateStatus = async (res: Reservation, status: Reservation['status'], refund?: boolean) => {
    await api.updateCollectionItem(bundle.hotel.id, 'reservations', res.id, {
      status,
      ...(refund
        ? {
            paymentStatus: 'Refunded',
            refundAmount: res.totalAmount,
          }
        : {}),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Reservations & Booking Ledger</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {bundle.reservations.length} reservations · Atomic per-night inventory lock active
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {['All', 'Confirmed', 'Checked-In', 'Checked-Out', 'Pending', 'Cancelled'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-md border ${
                filter === s ? 'bg-stone-900 text-white border-stone-900' : 'border-stone-200 text-stone-700'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 text-stone-500 uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Ref / Invoice</th>
              <th className="py-3 px-4">Guest</th>
              <th className="py-3 px-4">Suite & Stay</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filtered.map((res) => (
              <tr key={res.id} className="hover:bg-stone-50/70">
                <td className="py-3 px-4 font-mono">
                  <div className="font-semibold text-stone-900">{res.bookingRef}</div>
                  <div className="text-[11px] text-stone-400">{res.source}</div>
                </td>
                <td className="py-3 px-4">
                  <div className="font-medium text-stone-900">{res.guestName}</div>
                  <div className="text-stone-500">{res.guestPhone}</div>
                </td>
                <td className="py-3 px-4">
                  <div className="font-medium text-stone-900">
                    {res.roomTypeName} ({res.roomsCount}×)
                  </div>
                  <div className="text-stone-500 tabular-nums">
                    {res.checkIn} → {res.checkOut} ({res.nights}N)
                  </div>
                </td>
                <td className="py-3 px-4 tabular-nums font-semibold text-stone-900">
                  ₹{res.totalAmount.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-4">
                  <div>{res.paymentMethod}</div>
                  <div className="text-[11px] text-stone-500">{res.paymentStatus}</div>
                </td>
                <td className="py-3 px-4 font-medium text-stone-800">{res.status}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInvoiceBooking(res)}
                      className="px-2 py-1 border border-stone-300 rounded hover:bg-stone-100 inline-flex items-center gap-1"
                    >
                      <FileText className="w-3 h-3" />
                      Invoice
                    </button>
                    {res.status === 'Confirmed' ? (
                      <button
                        type="button"
                        onClick={() => updateStatus(res, 'Checked-In')}
                        className="px-2 py-1 bg-stone-900 text-white rounded"
                      >
                        Check-In
                      </button>
                    ) : null}
                    {res.status === 'Checked-In' ? (
                      <button
                        type="button"
                        onClick={() => updateStatus(res, 'Checked-Out')}
                        className="px-2 py-1 bg-emerald-700 text-white rounded"
                      >
                        Check-Out
                      </button>
                    ) : null}
                    {res.status !== 'Cancelled' && res.status !== 'Checked-Out' ? (
                      <button
                        type="button"
                        onClick={() => updateStatus(res, 'Cancelled', res.paymentStatus === 'Paid')}
                        className="px-2 py-1 border border-red-300 text-red-700 rounded hover:bg-red-50"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {invoiceBooking ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setInvoiceBooking(null)}
        >
          <div className="max-w-3xl w-full relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setInvoiceBooking(null)}
              className="absolute top-3 right-3 z-10 p-1.5 bg-white border border-stone-300 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>
            <BookingConfirmationInvoice
              reservation={invoiceBooking}
              hotel={bundle.hotel}
              theme={bundle.hotel.publishedTheme}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};

// ============================================================================
// 3. RESERVATIONS CALENDAR (14-DAY VISUAL OCCUPANCY TAPE CHART)
// ============================================================================
export const ReservationsCalendarView: React.FC<ModuleProps> = ({ bundle }) => {
  const days = useMemo(() => {
    const start = new Date();
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(start.getTime() + i * 86400000);
      return {
        iso: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      };
    });
  }, []);

  const countBooked = (roomTypeId: string, iso: string) =>
    bundle.reservations
      .filter(
        (r) =>
          r.roomTypeId === roomTypeId &&
          r.status !== 'Cancelled' &&
          r.checkIn <= iso &&
          r.checkOut > iso
      )
      .reduce((sum, r) => sum + r.roomsCount, 0);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            14-Day Room Inventory & Occupancy Calendar
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Live booked vs available key counts across every suite category
          </p>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-lg overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <th className="py-3 px-4 text-left min-w-[200px] sticky left-0 bg-stone-50 border-r border-stone-200">
                Suite Category
              </th>
              {days.map((d) => (
                <th key={d.iso} className="py-2.5 px-2 text-center min-w-[72px] border-r border-stone-100">
                  <div className="font-semibold text-stone-900">{d.label}</div>
                  <div className="text-[10px] text-stone-400">{d.weekday}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {bundle.rooms.map((room) => (
              <tr key={room.id}>
                <td className="py-3 px-4 sticky left-0 bg-white border-r border-stone-200">
                  <div className="font-semibold text-stone-900">{room.name}</div>
                  <div className="text-[11px] text-stone-500">{room.totalInventory} total keys</div>
                </td>
                {days.map((d) => {
                  const booked = countBooked(room.id, d.iso);
                  const avail = Math.max(0, room.totalInventory - booked);
                  const ratio = room.totalInventory > 0 ? booked / room.totalInventory : 0;
                  return (
                    <td
                      key={d.iso}
                      className="py-3 px-2 text-center border-r border-stone-100 tabular-nums"
                      style={{
                        backgroundColor:
                          avail === 0
                            ? '#FEE2E2'
                            : ratio >= 0.6
                              ? '#FEF3C7'
                              : booked > 0
                                ? '#ECFDF5'
                                : '#FFFFFF',
                      }}
                    >
                      <div className="font-semibold text-stone-900">
                        {booked}/{room.totalInventory}
                      </div>
                      <div className="text-[10px] text-stone-600">{avail} free</div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 4. GUEST CRM + AUDIO VOICE NOTE TRANSCRIPTION (gemini-3.5-transcribe)
// ============================================================================
export const GuestCRMView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [segmentFilter, setSegmentFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [selectedGuestId, setSelectedGuestId] = useState<string>(bundle.guests[0]?.id || '');
  const [newNote, setNewNote] = useState('');
  const [newTag, setNewTag] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const SEGMENTS = [
    'All',
    'VIP Guests',
    'Returning Guests',
    'First-Time Guests',
    'Corporate Guests',
    'Family Travellers',
    'Couples',
    'International Guests',
    'Inactive Guests',
  ];

  const filteredGuests = bundle.guests.filter((g) => {
    const matchSeg = segmentFilter === 'All' || g.segments.includes(segmentFilter);
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      g.name.toLowerCase().includes(q) ||
      g.email.toLowerCase().includes(q) ||
      g.tags.some((t) => t.toLowerCase().includes(q));
    return matchSeg && matchQ;
  });

  const selectedGuest: GuestProfile | undefined =
    bundle.guests.find((g) => g.id === selectedGuestId) || filteredGuests[0];

  const addNoteToGuest = async (noteText: string) => {
    if (!selectedGuest || !noteText.trim()) return;
    await api.updateCollectionItem(bundle.hotel.id, 'guests', selectedGuest.id, {
      notes: [noteText.trim(), ...(selectedGuest.notes || [])],
    });
    setNewNote('');
    await onRefresh();
  };

  const addTagToGuest = async () => {
    if (!selectedGuest || !newTag.trim()) return;
    const nextTags = Array.from(new Set([...(selectedGuest.tags || []), newTag.trim()]));
    await api.updateCollectionItem(bundle.hotel.id, 'guests', selectedGuest.id, {
      tags: nextTags,
    });
    setNewTag('');
    await onRefresh();
  };

  const transcribeBlob = async (blob: Blob, mimeType: string) => {
    setTranscribing(true);
    setVoiceError(null);
    try {
      const file = new File([blob], 'voice-note.webm', { type: mimeType });
      const { base64 } = await fileToBase64(file);
      const res = await api.aiTranscribeAudio({ base64Audio: base64, mimeType });
      setNewNote((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Audio transcription failed');
    } finally {
      setTranscribing(false);
    }
  };

  const toggleRecording = async () => {
    setVoiceError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = mr.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        await transcribeBlob(blob, mime);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setVoiceError('Microphone permission unavailable. You can also upload an audio clip below.');
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await transcribeBlob(file, file.type || 'audio/mp3');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-stone-900">Guest CRM & Segmentation</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {bundle.guests.length} guest profiles · 8 automatic hospitality segments + AI voice concierge notes
            </p>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guest or tag..."
              className="pl-8 pr-3 py-1.5 text-xs border border-stone-300 rounded-md w-56"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {SEGMENTS.map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setSegmentFilter(seg)}
              className={`px-3 py-1.5 rounded-md border ${
                segmentFilter === seg ? 'bg-stone-900 text-white border-stone-900' : 'border-stone-200 text-stone-700'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-lg divide-y divide-stone-100">
          {filteredGuests.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGuestId(g.id)}
              className={`w-full text-left p-4 hover:bg-stone-50 transition-colors ${
                selectedGuest?.id === g.id ? 'bg-stone-50' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-stone-900">{g.name}</div>
                  <div className="text-xs text-stone-500">
                    {g.email} · {g.nationality}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-sm font-semibold text-stone-900">
                    ₹{g.totalSpend.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-stone-500">{g.totalBookings} stays</div>
                </div>
              </div>
              <div className="mt-2 text-[11px] text-amber-800">{g.segments.join(' · ')}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-lg p-6 space-y-5">
          {selectedGuest ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-stone-200">
                <div>
                  <h3 className="text-xl font-semibold text-stone-900">{selectedGuest.name}</h3>
                  <div className="text-xs text-stone-500 mt-1">
                    {selectedGuest.email} · {selectedGuest.phone} · {selectedGuest.address}
                  </div>
                  <div className="text-xs text-amber-800 mt-1.5 font-medium">
                    {selectedGuest.segments.join(' · ')}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-xs text-stone-500">Lifetime Spend</div>
                  <div className="text-2xl font-semibold text-stone-900">
                    ₹{selectedGuest.totalSpend.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-stone-700 uppercase tracking-wider">Tags & Preferences</div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedGuest.tags.map((tag, i) => (
                    <span key={i} className="px-2.5 py-1 border border-stone-200 rounded text-stone-700 bg-stone-50">
                      {tag}
                    </span>
                  ))}
                  <div className="inline-flex gap-1.5">
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder="Add tag..."
                      className="px-2.5 py-1 border border-stone-300 rounded w-28"
                    />
                    <button
                      type="button"
                      onClick={addTagToGuest}
                      className="px-2.5 py-1 bg-stone-900 text-white rounded"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Concierge Voice Note + Gemini Audio Transcription */}
              <div className="space-y-2.5 pt-2 border-t border-stone-200 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-stone-700 uppercase tracking-wider">
                    Concierge Notes & AI Voice Transcription
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleRecording}
                      disabled={transcribing}
                      className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 font-medium ${
                        recording ? 'bg-red-600 text-white' : 'border border-stone-300 text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      {recording ? <Square className="w-3 h-3" /> : <Mic className="w-3.5 h-3.5" />}
                      {recording ? 'Stop & Transcribe' : 'Dictate Note'}
                    </button>
                    <label className="px-3 py-1.5 border border-stone-300 rounded-md cursor-pointer hover:bg-stone-50 inline-flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Audio
                      <input type="file" accept="audio/*" onChange={handleAudioFileUpload} className="hidden" />
                    </label>
                  </div>
                </div>
                {transcribing ? (
                  <div className="flex items-center gap-2 text-amber-800">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Transcribing hospitality voice note with Gemini...
                  </div>
                ) : null}
                {voiceError ? <div className="text-red-700">{voiceError}</div> : null}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Add preference or concierge observation..."
                    className="flex-1 px-3 py-2 border border-stone-300 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => addNoteToGuest(newNote)}
                    className="px-4 py-2 bg-stone-900 text-white rounded-md font-medium"
                  >
                    Save Note
                  </button>
                </div>

                <ul className="space-y-2 pt-2">
                  {selectedGuest.notes.map((n, idx) => (
                    <li key={idx} className="p-3 bg-stone-50 border border-stone-200 rounded-md text-stone-700">
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <p className="text-xs text-stone-500">Select a guest profile to view stay history and notes.</p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. LEAD MANAGEMENT PIPELINE
// ============================================================================
export const LeadManagementView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    source: 'Wedding Inquiry' as LeadSource,
    estimatedValue: 850000,
    assignedTo: 'Meera Rathore',
    followUpDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    inquirySummary: '',
  });

  const STATUSES: LeadStatus[] = ['New', 'Contacted', 'Interested', 'Follow-up', 'Converted', 'Lost'];
  const SOURCES: LeadSource[] = [
    'Website Contact',
    'WhatsApp',
    'Instagram',
    'Phone Inquiry',
    'Wedding Inquiry',
    'Corporate Booking',
    'Event Inquiry',
  ];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createCollectionItem<Lead>(bundle.hotel.id, 'leads', {
      ...form,
      status: 'New',
      notes: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setShowAdd(false);
    setForm((p) => ({ ...p, name: '', email: '', phone: '', inquirySummary: '' }));
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Lead & Inquiry Pipeline</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {bundle.leads.length} active inquiries · Pipeline value ₹
            {bundle.leads.reduce((s, l) => s + l.estimatedValue, 0).toLocaleString('en-IN')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded-md inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          New Inquiry Lead
        </button>
      </div>

      {showAdd ? (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-stone-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <input
            required
            placeholder="Lead Name *"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            required
            type="email"
            placeholder="Email *"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <select
            value={form.source}
            onChange={(e) => setForm((p) => ({ ...p, source: e.target.value as LeadSource }))}
            className="px-3 py-2 border border-stone-300 rounded-md bg-white"
          >
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Estimated Value ₹"
            value={form.estimatedValue}
            onChange={(e) => setForm((p) => ({ ...p, estimatedValue: Number(e.target.value) }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            type="date"
            value={form.followUpDate}
            onChange={(e) => setForm((p) => ({ ...p, followUpDate: e.target.value }))}
            className="px-3 py-2 border border-stone-300 rounded-md"
          />
          <input
            required
            placeholder="Inquiry Summary *"
            value={form.inquirySummary}
            onChange={(e) => setForm((p) => ({ ...p, inquirySummary: e.target.value }))}
            className="md:col-span-3 px-3 py-2 border border-stone-300 rounded-md"
          />
          <div className="md:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 border border-stone-300 rounded">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-stone-900 text-white rounded">
              Save Lead
            </button>
          </div>
        </form>
      ) : null}

      <div className="bg-white border border-stone-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 text-stone-500 uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Lead</th>
              <th className="py-3 px-4">Channel</th>
              <th className="py-3 px-4">Summary</th>
              <th className="py-3 px-4">Est. Value</th>
              <th className="py-3 px-4">Assignee & Follow-up</th>
              <th className="py-3 px-4">Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {bundle.leads.map((lead) => (
              <tr key={lead.id} className="hover:bg-stone-50/70">
                <td className="py-3 px-4">
                  <div className="font-semibold text-stone-900">{lead.name}</div>
                  <div className="text-stone-500">
                    {lead.email} · {lead.phone}
                  </div>
                </td>
                <td className="py-3 px-4 text-amber-800 font-medium">{lead.source}</td>
                <td className="py-3 px-4 max-w-xs text-stone-700">{lead.inquirySummary}</td>
                <td className="py-3 px-4 tabular-nums font-semibold">
                  ₹{lead.estimatedValue.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-4">
                  <div>{lead.assignedTo}</div>
                  <div className="text-stone-500">Follow-up: {lead.followUpDate}</div>
                </td>
                <td className="py-3 px-4">
                  <select
                    value={lead.status}
                    onChange={async (e) => {
                      await api.updateCollectionItem(bundle.hotel.id, 'leads', lead.id, {
                        status: e.target.value,
                      });
                      await onRefresh();
                    }}
                    className="px-2.5 py-1.5 border border-stone-300 rounded bg-white font-medium"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 6. FRONT DESK OPERATIONS
// ============================================================================
export const FrontDeskView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const activeReservations = bundle.reservations.filter(
    (r) => r.status === 'Confirmed' || r.status === 'Checked-In' || r.status === 'Pending'
  );

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
          <UserCheck className="w-5 h-5" />
          Front Desk · Check-In, Room Allocation & ID Verification
        </h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Allocate physical suite numbers, verify Passport/Aadhaar IDs, and manage live check-ins
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activeReservations.map((res) => (
          <div key={res.id} className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-stone-500">{res.bookingRef}</div>
                <div className="text-base font-semibold text-stone-900">{res.guestName}</div>
                <div className="text-stone-500">
                  {res.roomTypeName} · {res.checkIn} → {res.checkOut}
                </div>
              </div>
              <span className="font-semibold text-amber-800">{res.status}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100">
              <div>
                <label className="block text-stone-500 mb-1">Allocated Suite #</label>
                <select
                  value={res.allocatedRoomNumber || ''}
                  onChange={async (e) => {
                    await api.updateCollectionItem(bundle.hotel.id, 'reservations', res.id, {
                      allocatedRoomNumber: e.target.value,
                    });
                    await onRefresh();
                  }}
                  className="w-full px-2.5 py-1.5 border border-stone-300 rounded bg-white"
                >
                  <option value="">Assign Suite</option>
                  {bundle.housekeeping.map((u) => (
                    <option key={u.id} value={u.roomNumber}>
                      Suite {u.roomNumber} ({u.status})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateCollectionItem(bundle.hotel.id, 'reservations', res.id, {
                      guestIdVerified: !res.guestIdVerified,
                      guestIdType: 'Passport / Aadhaar Verified',
                    });
                    await onRefresh();
                  }}
                  className={`w-full py-1.5 px-3 rounded border font-medium ${
                    res.guestIdVerified
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-stone-300 text-stone-700'
                  }`}
                >
                  {res.guestIdVerified ? 'ID Verified ✓' : 'Verify Guest ID'}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {res.status !== 'Checked-In' ? (
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateCollectionItem(bundle.hotel.id, 'reservations', res.id, {
                      status: 'Checked-In',
                    });
                    await onRefresh();
                  }}
                  className="px-4 py-1.5 bg-stone-900 text-white rounded font-medium"
                >
                  Complete Check-In
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateCollectionItem(bundle.hotel.id, 'reservations', res.id, {
                      status: 'Checked-Out',
                    });
                    await onRefresh();
                  }}
                  className="px-4 py-1.5 bg-emerald-700 text-white rounded font-medium"
                >
                  Process Check-Out
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 7. HOUSEKEEPING & MAINTENANCE
// ============================================================================
export const HousekeepingView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  const STATUSES: RoomHousekeepingStatus[] = ['Ready', 'Dirty', 'Occupied', 'Inspecting', 'Out of Service'];

  const updateUnit = async (unit: HousekeepingUnit, patch: Partial<HousekeepingUnit>) => {
    await api.updateCollectionItem(bundle.hotel.id, 'housekeeping', unit.id, {
      ...patch,
      lastCleaned: patch.status === 'Ready' ? new Date().toISOString().slice(0, 16).replace('T', ' ') : unit.lastCleaned,
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
          <BedDouble className="w-5 h-5" />
          Housekeeping Board & Maintenance Tickets
        </h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Real-time room readiness, staff assignment, and engineering alerts
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {bundle.housekeeping.map((unit) => (
          <div key={unit.id} className="bg-white border border-stone-200 rounded-lg p-4 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-lg font-semibold text-stone-900 tabular-nums">Suite {unit.roomNumber}</div>
                <div className="text-stone-500">
                  {unit.roomTypeName} · {unit.floor}
                </div>
              </div>
              <select
                value={unit.status}
                onChange={(e) => updateUnit(unit, { status: e.target.value as RoomHousekeepingStatus })}
                className="px-2.5 py-1 border border-stone-300 rounded bg-white font-medium"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-stone-600">
              Assigned: <strong>{unit.assignedStaff}</strong> · Cleaned: {unit.lastCleaned}
            </div>
            {unit.maintenanceIssue ? (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-amber-900 flex items-start justify-between gap-2">
                <span className="flex items-start gap-1.5">
                  <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  {unit.maintenanceIssue}
                </span>
                <button
                  type="button"
                  onClick={() => updateUnit(unit, { maintenanceIssue: '', status: 'Ready' })}
                  className="underline shrink-0"
                >
                  Resolve
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => updateUnit(unit, { maintenanceIssue: 'AC filter inspection scheduled', status: 'Out of Service' })}
                className="text-stone-500 hover:text-stone-900 underline"
              >
                + Log Maintenance Issue
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 8. RESTAURANT & ROOM SERVICE MANAGEMENT
// ============================================================================
export const RestaurantManagementView: React.FC<ModuleProps> = ({ bundle, onRefresh }) => {
  return (
    <div className="space-y-5">
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
          <Utensils className="w-5 h-5" />
          Restaurant Venues, Menus & Live Table / Room Service Orders
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          {bundle.restaurants.map((venue) => (
            <div key={venue.id} className="bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">{venue.name}</h3>
                  <div className="text-stone-500">
                    {venue.cuisine} · {venue.timing} · {venue.seatingCapacity} covers
                  </div>
                </div>
              </div>
              <div className="divide-y divide-stone-100">
                {venue.menu.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-stone-900">
                        {item.name} <span className="text-stone-400">({item.dietary})</span>
                      </div>
                      <div className="text-stone-500">{item.description}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <span className="font-semibold">₹{item.price.toLocaleString('en-IN')}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const nextMenu = venue.menu.map((m) =>
                            m.id === item.id ? { ...m, available: !m.available } : m
                          );
                          await api.updateCollectionItem(bundle.hotel.id, 'restaurants', venue.id, {
                            menu: nextMenu,
                          });
                          await onRefresh();
                        }}
                        className={`px-2 py-1 rounded border ${
                          item.available
                            ? 'border-emerald-300 text-emerald-800 bg-emerald-50'
                            : 'border-stone-300 text-stone-500'
                        }`}
                      >
                        {item.available ? 'Available' : 'Sold Out'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-lg p-5 space-y-3 text-xs">
          <div className="font-semibold uppercase tracking-wider text-stone-500">
            Table Reservations & Room Service ({bundle.diningBookings.length})
          </div>
          <div className="space-y-2.5">
            {bundle.diningBookings.map((db) => (
              <div key={db.id} className="p-3.5 border border-stone-200 rounded-md space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-stone-900">{db.guestName}</span>
                  <span className="text-amber-800 font-medium">{db.type}</span>
                </div>
                <div className="text-stone-500">
                  {db.restaurantName} · {db.dateTime} · Party of {db.partySize}
                  {db.roomNumber ? ` · Suite ${db.roomNumber}` : ''}
                </div>
                {db.orderItems ? <div className="text-stone-700">{db.orderItems}</div> : null}
                <div className="pt-1 flex justify-end">
                  <select
                    value={db.status}
                    onChange={async (e) => {
                      await api.updateCollectionItem(bundle.hotel.id, 'diningBookings', db.id, {
                        status: e.target.value,
                      });
                      await onRefresh();
                    }}
                    className="px-2 py-1 border border-stone-300 rounded bg-white"
                  >
                    {['Confirmed', 'Seated', 'Preparing', 'Completed', 'Cancelled'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
