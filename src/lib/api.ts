import type {
  AuthSessionResponse,
  AuthUser,
  HotelBundle,
  HotelCategory,
  Reservation,
} from '../types/platform';

// Keep JWT strictly in JS memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore non-json
    }
    throw new Error(errMsg);
  }

  return res.json() as Promise<T>;
}

export interface HotelSummary {
  id: string;
  slug: string;
  name: string;
  state: string;
  city: string;
  category: HotelCategory;
  domain: string;
  subscriptionPlan: string;
  subscriptionStatus: string;
  primaryColor: string;
}

export interface PublicHotelData {
  hotel: HotelBundle['hotel'];
  rooms: HotelBundle['rooms'];
  restaurants: HotelBundle['restaurants'];
  offers: HotelBundle['offers'];
  coupons: Array<{
    code: string;
    discountType: 'percent' | 'flat';
    discountValue: number;
    minBookingAmount: number;
  }>;
  media: HotelBundle['media'];
  reviews: HotelBundle['reviews'];
}

export interface AvailabilityResult {
  checkIn: string;
  checkOut: string;
  nights: number;
  results: Array<{
    roomId: string;
    availableRooms: number;
    canBook: boolean;
    nights: number;
    couponApplied: string | null;
    pricing: {
      subtotal: number;
      extraGuestCharges: number;
      discountAmount: number;
      taxAmount: number;
      totalAmount: number;
    };
  }>;
}

export const api = {
  // Auth.js / NextAuth compatible routes
  getSession: () => apiFetch<AuthSessionResponse>('/api/auth/session'),
  setupAdmin: async (payload: { email: string; password: string; name: string }) => {
    const res = await apiFetch<{ user: AuthUser; token: string; dbMode: string }>('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },
  signIn: async (payload: { email: string; password: string }) => {
    const res = await apiFetch<{ user: AuthUser; token: string; dbMode: string }>('/api/auth/signin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },
  register: async (payload: { email: string; password: string; name: string }) => {
    const res = await apiFetch<{ user: AuthUser; token: string; dbMode: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },
  signOut: async () => {
    await apiFetch<{ ok: boolean }>('/api/auth/signout', { method: 'POST' });
    setAuthToken(null);
  },

  // Public Storefront & Multi-Property
  listHotels: () => apiFetch<{ dbMode: string; hotels: HotelSummary[] }>('/api/hotels'),
  getPublicHotel: (hotelId: string) => apiFetch<PublicHotelData>(`/api/hotels/${hotelId}/public`),
  checkAvailability: (
    hotelId: string,
    params: { checkIn: string; checkOut: string; adults: number; children: number; roomsCount: number; couponCode?: string }
  ) => {
    const qs = new URLSearchParams({
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      adults: String(params.adults),
      children: String(params.children),
      roomsCount: String(params.roomsCount),
      ...(params.couponCode ? { couponCode: params.couponCode } : {}),
    });
    return apiFetch<AvailabilityResult>(`/api/hotels/${hotelId}/availability?${qs.toString()}`);
  },
  createBooking: (
    hotelId: string,
    payload: {
      roomTypeId: string;
      checkIn: string;
      checkOut: string;
      adults: number;
      children: number;
      roomsCount: number;
      guestName: string;
      guestEmail: string;
      guestPhone: string;
      guestAddress?: string;
      specialRequests?: string;
      couponCode?: string;
      paymentMethod: Reservation['paymentMethod'];
      source?: Reservation['source'];
    }
  ) =>
    apiFetch<{ reservation: Reservation; webhookVerified: boolean }>(`/api/hotels/${hotelId}/bookings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitInquiry: (
    hotelId: string,
    payload: {
      name: string;
      email: string;
      phone?: string;
      source?: string;
      inquirySummary: string;
      estimatedValue?: number;
    }
  ) =>
    apiFetch<{ lead: unknown }>(`/api/hotels/${hotelId}/inquiries`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createDiningBooking: (
    hotelId: string,
    payload: {
      restaurantId: string;
      restaurantName: string;
      type: 'Table Reservation' | 'Room Service';
      guestName: string;
      roomNumber?: string;
      dateTime: string;
      partySize: number;
      orderItems?: string;
    }
  ) =>
    apiFetch<{ booking: unknown }>(`/api/hotels/${hotelId}/dining-bookings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin Protected APIs
  getAdminBundle: (hotelId: string) => apiFetch<HotelBundle>(`/api/admin/hotels/${hotelId}/bundle`),
  createHotel: (payload: {
    name: string;
    state: string;
    city: string;
    region?: string;
    category: string;
    style?: string;
    targetAudience?: string;
    designPersonality?: string;
    domain?: string;
  }) =>
    apiFetch<HotelBundle>('/api/admin/hotels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateHotel: (hotelId: string, patch: Record<string, unknown>) =>
    apiFetch<{ hotel: HotelBundle['hotel']; renamed?: boolean; cityChanged?: boolean; replacedCount?: number }>(
      `/api/admin/hotels/${hotelId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),
  publishHotel: (hotelId: string, label?: string) =>
    apiFetch<{ hotel: HotelBundle['hotel']; version: HotelBundle['versions'][number] }>(
      `/api/admin/hotels/${hotelId}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ label }),
      }
    ),
  restoreVersion: (hotelId: string, versionId: string) =>
    apiFetch<{ hotel: HotelBundle['hotel'] }>(
      `/api/admin/hotels/${hotelId}/versions/${versionId}/restore`,
      { method: 'POST' }
    ),
  createCollectionItem: <T>(hotelId: string, collection: string, payload: Record<string, unknown>) =>
    apiFetch<{ item: T }>(`/api/admin/hotels/${hotelId}/collection/${collection}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCollectionItem: <T>(
    hotelId: string,
    collection: string,
    itemId: string,
    patch: Record<string, unknown>
  ) =>
    apiFetch<{ item: T }>(`/api/admin/hotels/${hotelId}/collection/${collection}/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteCollectionItem: (hotelId: string, collection: string, itemId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/hotels/${hotelId}/collection/${collection}/${itemId}`, {
      method: 'DELETE',
    }),

  // Gemini AI Studio APIs
  aiConcierge: (payload: {
    prompt: string;
    hotelName?: string;
    city?: string;
    state?: string;
    mode?: 'concierge' | 'copywriter' | 'translate';
  }) => apiFetch<{ text: string; model: string }>('/api/ai/concierge', { method: 'POST', body: JSON.stringify(payload) }),
  aiSearchGrounding: (payload: { prompt: string; hotelContext?: string }) =>
    apiFetch<{ text: string; sources: Array<{ url: string; title?: string }>; model: string }>(
      '/api/ai/search-grounding',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  aiMapsGrounding: (payload: { prompt: string; latitude: number; longitude: number; city: string }) =>
    apiFetch<{
      text: string;
      places: Array<{ name?: string; url: string; reviewSnippets?: unknown[] }>;
      model: string;
    }>('/api/ai/maps-grounding', { method: 'POST', body: JSON.stringify(payload) }),
  aiSemanticMatch: (payload: {
    hotelId: string;
    queryText?: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) =>
    apiFetch<{
      matches: Array<{
        id: string;
        title: string;
        type: string;
        description: string;
        price?: number;
        imageUrl?: string;
        score: number;
      }>;
      model: string;
    }>('/api/ai/semantic-match', { method: 'POST', body: JSON.stringify(payload) }),
  aiGenerateImage: (payload: {
    prompt: string;
    aspectRatio: '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9';
    imageSize: '1K' | '2K' | '4K';
  }) =>
    apiFetch<{ dataUrl: string; mimeType: string; model: string }>('/api/ai/generate-image', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiAnimateVideo: async (payload: {
    imageBase64: string;
    imageMimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    prompt: string;
    aspectRatio: '16:9' | '9:16';
  }): Promise<string> => {
    const headers = new Headers({
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    });
    if (inMemoryToken) headers.set('Authorization', `Bearer ${inMemoryToken}`);
    const res = await fetch('/api/ai/animate-video', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = `Video generation failed (${res.status})`;
      try {
        const err = await res.json();
        if (err?.error) msg = err.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
  aiAnalyzeMedia: (payload: {
    mediaType: 'image' | 'video';
    base64Data: string;
    mimeType: string;
    prompt: string;
  }) =>
    apiFetch<{ analysis: string; model: string }>('/api/ai/analyze-media', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiTranscribeAudio: (payload: { base64Audio: string; mimeType: string }) =>
    apiFetch<{ transcript: string; model: string }>('/api/ai/transcribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiStrategy: (payload: { prompt: string; hotelMetricsSummary: string }) =>
    apiFetch<{ recommendation: string; thoughts: string[]; model: string }>('/api/ai/strategy', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiStartDeepResearch: (prompt: string) =>
    apiFetch<{ interactionId: string; status: string }>('/api/ai/deep-research', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),
  aiPollDeepResearch: (interactionId: string) =>
    apiFetch<{
      interactionId: string;
      status: string;
      report: string;
      thoughts: string[];
      searches: string[];
      sources: Array<{ url: string; title?: string }>;
      error?: string;
    }>(`/api/ai/deep-research/${encodeURIComponent(interactionId)}`),
};

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      resolve({ base64, mimeType: file.type || 'application/octet-stream' });
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}
