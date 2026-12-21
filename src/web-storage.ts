import { DEFAULT_PROFILE } from './database';
import { generateDispenserNumber, generateInvoiceNumber, getSaleTimestamp, isSafeLogoDataUri } from './receipt';
import type { NewReceipt, ReceiptRecord, StationProfile } from './types';

const DATABASE_NAME = 'fuel-ledger.web.v2';
const DATABASE_VERSION = 1;
const PROFILE_STORE = 'profile';
const RECEIPTS_STORE = 'receipts';
const META_STORE = 'meta';
const PROFILE_ID = 'current';
const LEGACY_MIGRATION_ID = 'legacyLocalStorageMigrated';
const LEGACY_PROFILE_KEY = 'fuel-ledger.profile.v1';
const LEGACY_RECEIPTS_KEY = 'fuel-ledger.receipts.v1';

interface ProfileRow {
  key: string;
  value: StationProfile;
}

interface MetaRow {
  key: string;
  value: boolean;
}

let databasePromise: Promise<IDBDatabase> | null = null;
let migrationPromise: Promise<void> | null = null;

export async function loadWebProfile(): Promise<StationProfile> {
  const db = await getDatabase();
  await migrateLegacyLocalStorage(db);
  const row = await requestResult<ProfileRow | undefined>(
    db.transaction(PROFILE_STORE, 'readonly').objectStore(PROFILE_STORE).get(PROFILE_ID),
  );
  return row ? normalizeProfile(row.value) : { ...DEFAULT_PROFILE };
}

export async function saveWebProfile(profile: StationProfile) {
  const normalized = normalizeProfile(profile);
  const db = await getDatabase();
  await migrateLegacyLocalStorage(db);
  await writeTransaction(db, PROFILE_STORE, (transaction) => {
    transaction.objectStore(PROFILE_STORE).put({ key: PROFILE_ID, value: normalized } satisfies ProfileRow);
  });
}

export async function saveWebReceipt(
  profile: StationProfile,
  sale: NewReceipt,
  saleDate: string,
  saleTime: string,
): Promise<ReceiptRecord> {
  const db = await getDatabase();
  await migrateLegacyLocalStorage(db);
  const createdAt = getSaleTimestamp(saleDate, saleTime);
  let savedReceipt: ReceiptRecord | undefined;

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(RECEIPTS_STORE, 'readwrite');
    const store = transaction.objectStore(RECEIPTS_STORE);
    const readRequest = store.getAll();
    let operationError: Error | undefined;

    readRequest.onsuccess = () => {
      try {
        const receipts = (readRequest.result as unknown[]).map(normalizeReceiptRecord);
        const id = receipts.reduce((latest, item) => Math.max(latest, item.id), 0) + 1;
        let receiptNo: string | undefined;
        for (let attempt = 0; attempt < 20; attempt += 1) {
          const candidate = generateInvoiceNumber();
          if (!receipts.some((receipt) => receipt.receiptNo === candidate)) {
            receiptNo = candidate;
            break;
          }
        }
        if (!receiptNo) throw new Error('Could not generate a unique invoice number. Please try again.');

        const subtotal = Math.round(sale.litres * sale.unitPrice * 100) / 100;
        const taxAmount = Math.round(sale.taxAmount * 100) / 100;
        const profileSnapshot = {
          stationName: profile.stationName.trim(),
          address: profile.address.trim(),
          phone: profile.phone.trim(),
          taxId: profile.taxId.trim(),
          currency: profile.currency,
        };
        savedReceipt = {
          id,
          receiptNo,
          createdAt,
          ...profileSnapshot,
          ...sale,
          fipNo: generateDispenserNumber(),
          nozzleNo: generateDispenserNumber(),
          subtotal,
          taxAmount,
          total: Math.round((subtotal + taxAmount) * 100) / 100,
        };
        store.add(savedReceipt);
      } catch (error) {
        operationError = asError(error);
        transaction.abort();
      }
    };

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(operationError ?? transaction.error ?? new Error('Could not save sale.'));
    transaction.onabort = () => reject(operationError ?? transaction.error ?? new Error('Could not save sale.'));
  });

  if (!savedReceipt) throw new Error('The sale was not saved.');
  return savedReceipt;
}

export async function deleteWebReceipts(ids: number[]): Promise<void> {
  const validIds = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))];
  if (!validIds.length) return;
  const db = await getDatabase();
  await migrateLegacyLocalStorage(db);
  await writeTransaction(db, RECEIPTS_STORE, (transaction) => {
    const store = transaction.objectStore(RECEIPTS_STORE);
    for (const id of validIds) store.delete(id);
  });
}

export async function searchWebReceipts(query: string): Promise<ReceiptRecord[]> {
  const normalized = query.trim().toLocaleLowerCase();
  const receipts = (await readReceipts()).sort((left, right) => right.id - left.id);
  return receipts.filter((receipt) => !normalized || [
    receipt.receiptNo,
    receipt.fuelType,
    receipt.vehicleType,
    receipt.customerName,
    receipt.vehicle,
  ].some((value) => value.toLocaleLowerCase().includes(normalized)));
}

export async function getWebReceipt(id: number): Promise<ReceiptRecord | null> {
  const db = await getDatabase();
  await migrateLegacyLocalStorage(db);
  const row = await requestResult<ReceiptRecord | undefined>(
    db.transaction(RECEIPTS_STORE, 'readonly').objectStore(RECEIPTS_STORE).get(id),
  );
  return row ? normalizeReceiptRecord(row) : null;
}

async function readReceipts(): Promise<ReceiptRecord[]> {
  const db = await getDatabase();
  await migrateLegacyLocalStorage(db);
  const rows = await requestResult<unknown[]>(db.transaction(RECEIPTS_STORE, 'readonly').objectStore(RECEIPTS_STORE).getAll());
  return rows.map(normalizeReceiptRecord);
}

function getDatabase(): Promise<IDBDatabase> {
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Browser database storage is not available in this environment.'));
        return;
      }
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PROFILE_STORE)) db.createObjectStore(PROFILE_STORE, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(RECEIPTS_STORE)) db.createObjectStore(RECEIPTS_STORE, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'key' });
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          databasePromise = null;
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error ?? new Error('Could not open browser database storage.'));
      request.onblocked = () => reject(new Error('Close other Fuel Ledger tabs and try again.'));
    }).catch((error: unknown) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise!;
}

function migrateLegacyLocalStorage(db: IDBDatabase): Promise<void> {
  if (!migrationPromise) {
    const legacy = readLegacyLocalStorage();
    migrationPromise = new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([PROFILE_STORE, RECEIPTS_STORE, META_STORE], 'readwrite');
      const metaStore = transaction.objectStore(META_STORE);
      const markerRequest = metaStore.get(LEGACY_MIGRATION_ID);
      let migrationError: Error | undefined;

      markerRequest.onsuccess = () => {
        if ((markerRequest.result as MetaRow | undefined)?.value) return;
        try {
          if (legacy.profile !== null) {
            const profile = parseWebProfile(legacy.profile);
            transaction.objectStore(PROFILE_STORE).put({ key: PROFILE_ID, value: profile } satisfies ProfileRow);
          }
          if (legacy.receipts !== null) {
            const receipts = parseLegacyReceipts(legacy.receipts);
            for (const receipt of receipts) transaction.objectStore(RECEIPTS_STORE).put(receipt);
          }
          metaStore.put({ key: LEGACY_MIGRATION_ID, value: true } satisfies MetaRow);
        } catch (error) {
          migrationError = asError(error);
          transaction.abort();
        }
      };

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(migrationError ?? transaction.error ?? new Error('Could not migrate browser data.'));
      transaction.onabort = () => reject(migrationError ?? transaction.error ?? new Error('Could not migrate browser data.'));
    }).catch((error: unknown) => {
      migrationPromise = null;
      throw error;
    });
  }
  return migrationPromise!;
}

function readLegacyLocalStorage() {
  try {
    return {
      profile: window.localStorage.getItem(LEGACY_PROFILE_KEY),
      receipts: window.localStorage.getItem(LEGACY_RECEIPTS_KEY),
    };
  } catch {
    return { profile: null, receipts: null };
  }
}

function parseWebProfile(raw: string): StationProfile {
  return normalizeProfile(parseStoredValue(raw, 'station settings'));
}

function normalizeProfile(value: unknown): StationProfile {
  if (!isRecord(value)) throw new Error('Saved station settings have an invalid format.');
  const profile: StationProfile = { ...DEFAULT_PROFILE };
  const textKeys = ['stationName', 'address', 'phone', 'taxId', 'currency'] as const;
  for (const key of textKeys) {
    const field = value[key];
    if (field !== undefined && typeof field !== 'string') {
      throw new Error(`Saved station setting "${key}" is not valid.`);
    }
    if (typeof field === 'string') profile[key] = field;
  }

  const legacyFuelProviderLogo = value.logoDataUri;
  const fuelProviderLogo = value.fuelProviderLogoDataUri ?? legacyFuelProviderLogo;
  if (fuelProviderLogo !== undefined && typeof fuelProviderLogo !== 'string') {
    throw new Error('Saved fuel-provider logo has an invalid format.');
  }
  profile.fuelProviderLogoDataUri = typeof fuelProviderLogo === 'string' ? fuelProviderLogo : '';
  profile.billSideLogos = parseLogoList(value.billSideLogos, 'Saved bill-side logos');
  const legacyProviderLogos = parseLogoList(value.savedLogos, 'Saved station logos')
    .filter((logo) => !profile.billSideLogos.includes(logo));
  profile.savedFuelProviderLogos = value.savedFuelProviderLogos === undefined
    ? legacyProviderLogos
    : parseLogoList(value.savedFuelProviderLogos, 'Saved fuel-provider logos');
  profile.savedBankLogos = value.savedBankLogos === undefined
    ? [...profile.billSideLogos]
    : parseLogoList(value.savedBankLogos, 'Saved bank logos');

  const logos = [
    ...profile.savedFuelProviderLogos,
    ...profile.savedBankLogos,
    ...profile.billSideLogos,
    ...(profile.fuelProviderLogoDataUri ? [profile.fuelProviderLogoDataUri] : []),
  ];
  for (const logo of logos) {
    if (logo.length > 700_000 || !isSafeLogoDataUri(logo)) {
      throw new Error('A saved station logo is invalid. Remove it in station settings and upload it again.');
    }
  }
  if (profile.fuelProviderLogoDataUri && !profile.savedFuelProviderLogos.includes(profile.fuelProviderLogoDataUri)) {
    profile.savedFuelProviderLogos.push(profile.fuelProviderLogoDataUri);
  }
  if (profile.billSideLogos.some((logo) => !profile.savedBankLogos.includes(logo))) {
    throw new Error('A bill-side logo is missing from the saved bank logo library.');
  }
  return profile;
}

function parseLegacyReceipts(raw: string): ReceiptRecord[] {
  const parsed = parseStoredValue(raw, 'saved receipts');
  if (!Array.isArray(parsed)) throw new Error('Saved receipts have an invalid format. Your browser data was not changed.');
  try {
    return parsed.map(normalizeReceiptRecord);
  } catch {
    throw new Error('Saved receipts have an invalid format. Your browser data was not changed.');
  }
}

function normalizeReceiptRecord(value: unknown): ReceiptRecord {
  if (!isRecord(value)) throw new Error('Saved receipts have an invalid format.');
  const compatible = {
    vehicleType: '',
    fipNo: '',
    nozzleNo: '',
    ...value,
  };
  if (!isReceiptRecord(compatible)) throw new Error('Saved receipts have an invalid format.');
  return compatible;
}

function parseLogoList(value: unknown, label: string) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((logo) => typeof logo === 'string')) {
    throw new Error(`${label} have an invalid format.`);
  }
  return value as string[];
}

function parseStoredValue(raw: string, label: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Could not read ${label} from this browser. The stored data may be damaged.`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isReceiptRecord(value: unknown): value is ReceiptRecord {
  if (!isRecord(value)) return false;
  const strings = [
    'receiptNo',
    'createdAt',
    'stationName',
    'address',
    'phone',
    'taxId',
    'currency',
    'fuelType',
    'paymentMethod',
    'pumpNo',
    'vehicleType',
    'vehicle',
    'customerName',
    'fipNo',
    'nozzleNo',
  ];
  const numbers = ['id', 'litres', 'unitPrice', 'subtotal', 'taxAmount', 'total'];
  return strings.every((key) => typeof value[key] === 'string') &&
    numbers.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]));
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not read browser database storage.'));
  });
}

function writeTransaction(
  db: IDBDatabase,
  storeName: string,
  write: (transaction: IDBTransaction) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    try {
      write(transaction);
    } catch (error) {
      transaction.abort();
      reject(asError(error));
      return;
    }
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save browser data.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not save browser data.'));
  });
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error('Unexpected error.');
}
