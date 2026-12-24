import fs from 'fs';
import path from 'path';
import { MongoClient, type Db } from 'mongodb';
import { createInitialPlatformSeed } from '../src/data/seedData';
import type {
  AuditLog,
  AuthUser,
  Coupon,
  DiningBooking,
  GuestProfile,
  GuestReview,
  Hotel,
  HotelBundle,
  HousekeepingUnit,
  Lead,
  MarketingAutomation,
  MediaAsset,
  OfferPackage,
  Reservation,
  RestaurantVenue,
  RoomType,
  StaffMember,
  ThemeVersionSnapshot,
} from '../src/types/platform';

export interface StoredUserRecord extends AuthUser {
  passwordHash: string;
  createdAt: string;
}

export interface InventoryLockRecord {
  id: string;
  hotelId: string;
  roomTypeId: string;
  date: string;
  bookedCount: number;
}

interface LocalDatabaseState {
  users: StoredUserRecord[];
  hotels: Hotel[];
  rooms: RoomType[];
  inventory: InventoryLockRecord[];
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

export function stripMongoOperators<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripMongoOperators(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      clean[k] = stripMongoOperators(v);
    }
    return clean as T;
  }
  return value;
}

export function enumerateStayDates(checkIn: string, checkOut: string): string[] {
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return [];
  }
  const dates: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor < end && guard < 90) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

class PlatformDatabase {
  private mongoClient: MongoClient | null = null;
  private mongoDb: Db | null = null;
  private mode: 'mongodb' | 'local-document-store' = 'local-document-store';
  private localState: LocalDatabaseState;
  private storeFilePath: string;
  private initPromise: Promise<void> | null = null;
  private bookingLockQueue: Promise<unknown> = Promise.resolve();

  constructor() {
    const dataDir = process.env.VERCEL
      ? path.resolve('/tmp', 'atithios-data')
      : path.resolve(process.cwd(), 'data');
    this.storeFilePath = path.resolve(dataDir, 'atithios-store.json');
    this.localState = this.createEmptyState();
  }

  private createEmptyState(): LocalDatabaseState {
    return {
      users: [],
      hotels: [],
      rooms: [],
      inventory: [],
      reservations: [],
      guests: [],
      leads: [],
      housekeeping: [],
      restaurants: [],
      diningBookings: [],
      coupons: [],
      offers: [],
      automations: [],
      media: [],
      reviews: [],
      staff: [],
      versions: [],
      auditLogs: [],
    };
  }

  getMode(): 'mongodb' | 'local-document-store' {
    return this.mode;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.performInit();
    return this.initPromise;
  }

  private async performInit(): Promise<void> {
    const uri = process.env.MONGODB_URI?.trim();
    const dbName = process.env.MONGODB_DB_NAME?.trim() || 'atithios_hospitality';

    if (uri) {
      try {
        this.mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
        await this.mongoClient.connect();
        this.mongoDb = this.mongoClient.db(dbName);
        this.mode = 'mongodb';
        await this.ensureMongoIndexes();
        await this.seedMongoIfEmpty();
        console.log(`[AtithiOS DB] Connected to MongoDB database "${dbName}"`);
        return;
      } catch (err) {
        console.warn(
          '[AtithiOS DB] Could not connect to MONGODB_URI; falling back to persistent local MongoDB-compatible store:',
          err instanceof Error ? err.message : String(err)
        );
        this.mongoClient = null;
        this.mongoDb = null;
      }
    }

    this.mode = 'local-document-store';
    this.loadLocalStore();
    if (this.localState.hotels.length === 0) {
      const seeds = createInitialPlatformSeed();
      for (const bundle of seeds) {
        this.insertSeedBundleLocal(bundle);
      }
      this.persistLocalStore();
    }
    console.log('[AtithiOS DB] Running on persistent local MongoDB-compatible document store');
  }

  private async ensureMongoIndexes(): Promise<void> {
    if (!this.mongoDb) return;
    await Promise.all([
      this.mongoDb.collection('users').createIndex({ email: 1 }, { unique: true }),
      this.mongoDb.collection('hotels').createIndex({ id: 1 }, { unique: true }),
      this.mongoDb
        .collection('roomInventory')
        .createIndex({ hotelId: 1, roomTypeId: 1, date: 1 }, { unique: true }),
      this.mongoDb.collection('rooms').createIndex({ hotelId: 1 }),
      this.mongoDb.collection('reservations').createIndex({ hotelId: 1, createdAt: -1 }),
      this.mongoDb.collection('guests').createIndex({ hotelId: 1, email: 1 }),
      this.mongoDb.collection('leads').createIndex({ hotelId: 1 }),
    ]);
  }

  private async seedMongoIfEmpty(): Promise<void> {
    if (!this.mongoDb) return;
    const count = await this.mongoDb.collection('hotels').countDocuments();
    if (count > 0) return;
    const seeds = createInitialPlatformSeed();
    for (const bundle of seeds) {
      await this.insertSeedBundleMongo(bundle);
    }
  }

  private loadLocalStore(): void {
    try {
      if (fs.existsSync(this.storeFilePath)) {
        const raw = fs.readFileSync(this.storeFilePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<LocalDatabaseState>;
        this.localState = { ...this.createEmptyState(), ...parsed };
      }
    } catch {
      this.localState = this.createEmptyState();
    }
  }

  private persistLocalStore(): void {
    try {
      const dir = path.dirname(this.storeFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.storeFilePath, JSON.stringify(this.localState, null, 2), 'utf-8');
    } catch (err) {
      console.error('[AtithiOS DB] Local store write warning:', err);
    }
  }

  private insertSeedBundleLocal(bundle: HotelBundle): void {
    this.localState.hotels.push(bundle.hotel);
    this.localState.rooms.push(...bundle.rooms);
    this.localState.reservations.push(...bundle.reservations);
    this.localState.guests.push(...bundle.guests);
    this.localState.leads.push(...bundle.leads);
    this.localState.housekeeping.push(...bundle.housekeeping);
    this.localState.restaurants.push(...bundle.restaurants);
    this.localState.diningBookings.push(...bundle.diningBookings);
    this.localState.coupons.push(...bundle.coupons);
    this.localState.offers.push(...bundle.offers);
    this.localState.automations.push(...bundle.automations);
    this.localState.media.push(...bundle.media);
    this.localState.reviews.push(...bundle.reviews);
    this.localState.staff.push(...bundle.staff);
    this.localState.versions.push(...bundle.versions);
    this.localState.auditLogs.push(...bundle.auditLogs);

    for (const res of bundle.reservations) {
      if (res.status === 'Cancelled') continue;
      for (const d of enumerateStayDates(res.checkIn, res.checkOut)) {
        const existing = this.localState.inventory.find(
          (i) => i.hotelId === res.hotelId && i.roomTypeId === res.roomTypeId && i.date === d
        );
        if (existing) {
          existing.bookedCount += res.roomsCount;
        } else {
          this.localState.inventory.push({
            id: `${res.hotelId}_${res.roomTypeId}_${d}`,
            hotelId: res.hotelId,
            roomTypeId: res.roomTypeId,
            date: d,
            bookedCount: res.roomsCount,
          });
        }
      }
    }
  }

  private async insertSeedBundleMongo(bundle: HotelBundle): Promise<void> {
    if (!this.mongoDb) return;
    await this.mongoDb.collection('hotels').insertOne(bundle.hotel);
    if (bundle.rooms.length) await this.mongoDb.collection('rooms').insertMany(bundle.rooms);
    if (bundle.reservations.length) await this.mongoDb.collection('reservations').insertMany(bundle.reservations);
    if (bundle.guests.length) await this.mongoDb.collection('guests').insertMany(bundle.guests);
    if (bundle.leads.length) await this.mongoDb.collection('leads').insertMany(bundle.leads);
    if (bundle.housekeeping.length) await this.mongoDb.collection('housekeeping').insertMany(bundle.housekeeping);
    if (bundle.restaurants.length) await this.mongoDb.collection('restaurants').insertMany(bundle.restaurants);
    if (bundle.diningBookings.length) await this.mongoDb.collection('diningBookings').insertMany(bundle.diningBookings);
    if (bundle.coupons.length) await this.mongoDb.collection('coupons').insertMany(bundle.coupons);
    if (bundle.offers.length) await this.mongoDb.collection('offers').insertMany(bundle.offers);
    if (bundle.automations.length) await this.mongoDb.collection('automations').insertMany(bundle.automations);
    if (bundle.media.length) await this.mongoDb.collection('media').insertMany(bundle.media);
    if (bundle.reviews.length) await this.mongoDb.collection('reviews').insertMany(bundle.reviews);
    if (bundle.staff.length) await this.mongoDb.collection('staff').insertMany(bundle.staff);
    if (bundle.versions.length) await this.mongoDb.collection('versions').insertMany(bundle.versions);
    if (bundle.auditLogs.length) await this.mongoDb.collection('auditLogs').insertMany(bundle.auditLogs);

    for (const res of bundle.reservations) {
      if (res.status === 'Cancelled') continue;
      for (const d of enumerateStayDates(res.checkIn, res.checkOut)) {
        await this.mongoDb.collection('roomInventory').updateOne(
          { hotelId: res.hotelId, roomTypeId: res.roomTypeId, date: d },
          {
            $setOnInsert: { id: `${res.hotelId}_${res.roomTypeId}_${d}`, hotelId: res.hotelId, roomTypeId: res.roomTypeId, date: d },
            $inc: { bookedCount: res.roomsCount },
          },
          { upsert: true }
        );
      }
    }
  }

  // ---- Generic Collection Accessors ----
  private stripInternalId<T>(doc: T & { _id?: unknown }): T {
    if (!doc || typeof doc !== 'object') return doc;
    const { _id, ...rest } = doc;
    void _id;
    return rest as T;
  }

  async findAll<K extends keyof LocalDatabaseState>(
    collection: K,
    filter: Record<string, unknown> = {}
  ): Promise<LocalDatabaseState[K]> {
    await this.init();
    const cleanFilter = stripMongoOperators(filter);
    if (this.mongoDb) {
      const colName = collection === 'inventory' ? 'roomInventory' : collection;
      const docs = await this.mongoDb.collection(colName).find(cleanFilter).toArray();
      return docs.map((d) => this.stripInternalId(d)) as unknown as LocalDatabaseState[K];
    }
    const list = this.localState[collection] as unknown as Array<Record<string, unknown>>;
    return list.filter((item) =>
      Object.entries(cleanFilter).every(([k, v]) => item[k] === v)
    ) as unknown as LocalDatabaseState[K];
  }

  async findOne<K extends keyof LocalDatabaseState>(
    collection: K,
    filter: Record<string, unknown>
  ): Promise<LocalDatabaseState[K][number] | null> {
    await this.init();
    const cleanFilter = stripMongoOperators(filter);
    if (this.mongoDb) {
      const colName = collection === 'inventory' ? 'roomInventory' : collection;
      const doc = await this.mongoDb.collection(colName).findOne(cleanFilter);
      return doc ? (this.stripInternalId(doc) as unknown as LocalDatabaseState[K][number]) : null;
    }
    const list = this.localState[collection] as unknown as Array<Record<string, unknown>>;
    const found = list.find((item) =>
      Object.entries(cleanFilter).every(([k, v]) => item[k] === v)
    );
    return (found as unknown as LocalDatabaseState[K][number]) ?? null;
  }

  async insertOne<K extends keyof LocalDatabaseState>(
    collection: K,
    doc: LocalDatabaseState[K][number]
  ): Promise<LocalDatabaseState[K][number]> {
    await this.init();
    const sanitized = stripMongoOperators(doc);
    if (this.mongoDb) {
      const colName = collection === 'inventory' ? 'roomInventory' : collection;
      await this.mongoDb.collection(colName).insertOne({ ...(sanitized as unknown as Record<string, unknown>) });
      return sanitized;
    }
    (this.localState[collection] as unknown as Array<unknown>).push(sanitized);
    this.persistLocalStore();
    return sanitized;
  }

  async updateOne<K extends keyof LocalDatabaseState>(
    collection: K,
    filter: Record<string, unknown>,
    patch: Record<string, unknown>
  ): Promise<LocalDatabaseState[K][number] | null> {
    await this.init();
    const cleanFilter = stripMongoOperators(filter);
    const cleanPatch = stripMongoOperators(patch);
    if (this.mongoDb) {
      const colName = collection === 'inventory' ? 'roomInventory' : collection;
      const updated = await this.mongoDb
        .collection(colName)
        .findOneAndUpdate(cleanFilter, { $set: cleanPatch }, { returnDocument: 'after' });
      return updated ? (this.stripInternalId(updated) as unknown as LocalDatabaseState[K][number]) : null;
    }
    const list = this.localState[collection] as unknown as Array<Record<string, unknown>>;
    const idx = list.findIndex((item) =>
      Object.entries(cleanFilter).every(([k, v]) => item[k] === v)
    );
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...cleanPatch };
    this.persistLocalStore();
    return list[idx] as unknown as LocalDatabaseState[K][number];
  }

  async deleteOne<K extends keyof LocalDatabaseState>(
    collection: K,
    filter: Record<string, unknown>
  ): Promise<boolean> {
    await this.init();
    const cleanFilter = stripMongoOperators(filter);
    if (this.mongoDb) {
      const colName = collection === 'inventory' ? 'roomInventory' : collection;
      const result = await this.mongoDb.collection(colName).deleteOne(cleanFilter);
      return result.deletedCount > 0;
    }
    const list = this.localState[collection] as unknown as Array<Record<string, unknown>>;
    const idx = list.findIndex((item) =>
      Object.entries(cleanFilter).every(([k, v]) => item[k] === v)
    );
    if (idx === -1) return false;
    list.splice(idx, 1);
    this.persistLocalStore();
    return true;
  }

  async insertHotelBundle(bundle: HotelBundle): Promise<void> {
    await this.init();
    if (this.mongoDb) {
      await this.insertSeedBundleMongo(bundle);
    } else {
      this.insertSeedBundleLocal(bundle);
      this.persistLocalStore();
    }
  }

  async getHotelBundle(hotelId: string): Promise<HotelBundle | null> {
    await this.init();
    const hotel = await this.findOne('hotels', { id: hotelId });
    if (!hotel) return null;
    const [
      rooms,
      reservations,
      guests,
      leads,
      housekeeping,
      restaurants,
      diningBookings,
      coupons,
      offers,
      automations,
      media,
      reviews,
      staff,
      versions,
      auditLogs,
    ] = await Promise.all([
      this.findAll('rooms', { hotelId }),
      this.findAll('reservations', { hotelId }),
      this.findAll('guests', { hotelId }),
      this.findAll('leads', { hotelId }),
      this.findAll('housekeeping', { hotelId }),
      this.findAll('restaurants', { hotelId }),
      this.findAll('diningBookings', { hotelId }),
      this.findAll('coupons', { hotelId }),
      this.findAll('offers', { hotelId }),
      this.findAll('automations', { hotelId }),
      this.findAll('media', { hotelId }),
      this.findAll('reviews', { hotelId }),
      this.findAll('staff', { hotelId }),
      this.findAll('versions', { hotelId }),
      this.findAll('auditLogs', { hotelId }),
    ]);

    return {
      hotel,
      rooms,
      reservations: reservations.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      guests,
      leads,
      housekeeping,
      restaurants,
      diningBookings,
      coupons,
      offers,
      automations,
      media,
      reviews,
      staff,
      versions: versions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      auditLogs: auditLogs.sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    };
  }

  // ---- Atomic Inventory Reservation Lock (Prevents Double Booking) ----
  async checkRoomAvailability(
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    totalInventory: number
  ): Promise<{ availableRooms: number; bookedPerDate: Record<string, number> }> {
    await this.init();
    const dates = enumerateStayDates(checkIn, checkOut);
    if (dates.length === 0) return { availableRooms: 0, bookedPerDate: {} };

    const records = await this.findAll('inventory', { hotelId, roomTypeId });
    const bookedPerDate: Record<string, number> = {};
    let maxBooked = 0;
    for (const d of dates) {
      const rec = records.find((r) => r.date === d);
      const count = rec?.bookedCount ?? 0;
      bookedPerDate[d] = count;
      if (count > maxBooked) maxBooked = count;
    }
    return {
      availableRooms: Math.max(0, totalInventory - maxBooked),
      bookedPerDate,
    };
  }

  async reserveInventoryAtomic(
    hotelId: string,
    roomTypeId: string,
    dates: string[],
    roomsCount: number,
    totalInventory: number
  ): Promise<{ ok: boolean; conflictDate?: string }> {
    await this.init();
    const task = async (): Promise<{ ok: boolean; conflictDate?: string }> => {
      if (this.mongoDb) {
        const col = this.mongoDb.collection('roomInventory');
        const lockedDates: string[] = [];
        for (const date of dates) {
          // Ensure document exists with bookedCount 0 without clobbering existing count
          await col.updateOne(
            { hotelId, roomTypeId, date },
            {
              $setOnInsert: {
                id: `${hotelId}_${roomTypeId}_${date}`,
                hotelId,
                roomTypeId,
                date,
                bookedCount: 0,
              },
            },
            { upsert: true }
          );
          // Atomic conditional increment only if capacity remains
          const updated = await col.findOneAndUpdate(
            {
              hotelId,
              roomTypeId,
              date,
              bookedCount: { $lte: totalInventory - roomsCount },
            },
            { $inc: { bookedCount: roomsCount } },
            { returnDocument: 'after' }
          );
          if (!updated) {
            // Roll back all previously locked dates atomically
            for (const prevDate of lockedDates) {
              await col.updateOne(
                { hotelId, roomTypeId, date: prevDate },
                { $inc: { bookedCount: -roomsCount } }
              );
            }
            return { ok: false, conflictDate: date };
          }
          lockedDates.push(date);
        }
        return { ok: true };
      }

      // Local serialized atomic check + lock
      for (const date of dates) {
        const rec = this.localState.inventory.find(
          (i) => i.hotelId === hotelId && i.roomTypeId === roomTypeId && i.date === date
        );
        const booked = rec?.bookedCount ?? 0;
        if (booked + roomsCount > totalInventory) {
          return { ok: false, conflictDate: date };
        }
      }
      for (const date of dates) {
        const rec = this.localState.inventory.find(
          (i) => i.hotelId === hotelId && i.roomTypeId === roomTypeId && i.date === date
        );
        if (rec) {
          rec.bookedCount += roomsCount;
        } else {
          this.localState.inventory.push({
            id: `${hotelId}_${roomTypeId}_${date}`,
            hotelId,
            roomTypeId,
            date,
            bookedCount: roomsCount,
          });
        }
      }
      this.persistLocalStore();
      return { ok: true };
    };

    const next = this.bookingLockQueue.then(task, task);
    this.bookingLockQueue = next.catch(() => {});
    return next;
  }

  async releaseInventory(
    hotelId: string,
    roomTypeId: string,
    dates: string[],
    roomsCount: number
  ): Promise<void> {
    await this.init();
    if (this.mongoDb) {
      const col = this.mongoDb.collection('roomInventory');
      for (const date of dates) {
        await col.updateOne(
          { hotelId, roomTypeId, date, bookedCount: { $gte: roomsCount } },
          { $inc: { bookedCount: -roomsCount } }
        );
      }
      return;
    }
    for (const date of dates) {
      const rec = this.localState.inventory.find(
        (i) => i.hotelId === hotelId && i.roomTypeId === roomTypeId && i.date === date
      );
      if (rec) {
        rec.bookedCount = Math.max(0, rec.bookedCount - roomsCount);
      }
    }
    this.persistLocalStore();
  }
}

export const db = new PlatformDatabase();
