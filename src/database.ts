import type { SQLiteDatabase } from 'expo-sqlite';
import type { NewReceipt, ReceiptRecord, StationProfile } from './types';
import { generateDispenserNumber, generateInvoiceNumber, getSaleTimestamp, isSafeLogoDataUri } from './receipt';

export const DEFAULT_PROFILE: StationProfile = {
  stationName: '',
  address: '',
  phone: '',
  taxId: '',
  currency: '',
  fuelProviderLogoDataUri: '',
  savedFuelProviderLogos: [],
  savedBankLogos: [],
  billSideLogos: [],
};

interface ReceiptRow {
  id: number;
  receipt_no: string;
  created_at: string;
  station_name: string;
  address: string;
  phone: string;
  tax_id: string;
  currency: string;
  fuel_type: string;
  litres: number;
  unit_price: number;
  subtotal: number;
  tax_amount: number;
  total: number;
  payment_method: string;
  pump_no: string;
  vehicle_type: string;
  vehicle: string;
  customer_name: string;
  fip_no: string;
  nozzle_no: string;
}

const profileKeys: (keyof StationProfile)[] = [
  'stationName',
  'address',
  'phone',
  'taxId',
  'currency',
  'fuelProviderLogoDataUri',
  'savedFuelProviderLogos',
  'savedBankLogos',
  'billSideLogos',
];

export async function initializeDatabase(db: SQLiteDatabase) {
  const databaseVersion = 3;
  await db.execAsync('PRAGMA journal_mode = WAL');
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!result) throw new Error('Could not read the database schema version.');
  if (result.user_version > databaseVersion) {
    throw new Error('The saved database was created by a newer version of Fuel Ledger.');
  }
  if (result.user_version === databaseVersion) return;

  await db.withTransactionAsync(async () => {
    let currentVersion = result.user_version;
    if (currentVersion < 1) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS station_profile (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS receipts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          receipt_no TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL,
          station_name TEXT NOT NULL,
          address TEXT NOT NULL,
          phone TEXT NOT NULL,
          tax_id TEXT NOT NULL,
          currency TEXT NOT NULL,
          fuel_type TEXT NOT NULL,
          litres REAL NOT NULL,
          unit_price REAL NOT NULL,
          subtotal REAL NOT NULL,
          tax_amount REAL NOT NULL,
          total REAL NOT NULL,
          payment_method TEXT NOT NULL,
          pump_no TEXT NOT NULL,
          vehicle TEXT NOT NULL,
          customer_name TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS receipts_created_at_idx ON receipts(created_at DESC);
      `);
      currentVersion = 1;
      await db.execAsync('PRAGMA user_version = 1');
    }
    if (currentVersion < 2) {
      await db.execAsync("ALTER TABLE receipts ADD COLUMN vehicle_type TEXT NOT NULL DEFAULT ''");
      currentVersion = 2;
      await db.execAsync('PRAGMA user_version = 2');
    }
    if (currentVersion < 3) {
      await db.execAsync(`
        ALTER TABLE receipts ADD COLUMN fip_no TEXT NOT NULL DEFAULT '';
        ALTER TABLE receipts ADD COLUMN nozzle_no TEXT NOT NULL DEFAULT '';
      `);
      currentVersion = 3;
      await db.execAsync('PRAGMA user_version = 3');
    }
  });
}

export async function loadProfile(db: SQLiteDatabase): Promise<StationProfile> {
  const rows = await db.getAllAsync<{ key: keyof StationProfile; value: string }>(
    'SELECT key, value FROM station_profile',
  );
  const saved = Object.fromEntries(rows.map(({ key, value }) => [key, value])) as Record<string, string>;
  const billSideLogos = parseLogoList(saved.billSideLogos, 'Saved bill-side logos');
  const legacyProviderLogos = parseLogoList(saved.savedLogos, 'Saved station logos')
    .filter((logo) => !billSideLogos.includes(logo));
  const savedFuelProviderLogos = saved.savedFuelProviderLogos
    ? parseLogoList(saved.savedFuelProviderLogos, 'Saved fuel-provider logos')
    : legacyProviderLogos;
  const fuelProviderLogoDataUri = saved.fuelProviderLogoDataUri ?? saved.logoDataUri ?? '';
  const savedBankLogos = saved.savedBankLogos
    ? parseLogoList(saved.savedBankLogos, 'Saved bank logos')
    : [...billSideLogos];
  for (const logo of [
    ...savedFuelProviderLogos,
    ...savedBankLogos,
    ...billSideLogos,
    ...(fuelProviderLogoDataUri ? [fuelProviderLogoDataUri] : []),
  ]) {
    if (logo.length > 700_000 || !isSafeLogoDataUri(logo)) {
      throw new Error('A saved station logo is invalid. Remove it in station settings and upload it again.');
    }
  }
  if (fuelProviderLogoDataUri && !savedFuelProviderLogos.includes(fuelProviderLogoDataUri)) {
    savedFuelProviderLogos.push(fuelProviderLogoDataUri);
  }
  if (billSideLogos.some((logo) => !savedBankLogos.includes(logo))) {
    throw new Error('A bill-side logo is missing from the saved bank logo library.');
  }
  return {
    ...DEFAULT_PROFILE,
    stationName: saved.stationName ?? '',
    address: saved.address ?? '',
    phone: saved.phone ?? '',
    taxId: saved.taxId ?? '',
    currency: saved.currency ?? '',
    fuelProviderLogoDataUri,
    savedFuelProviderLogos,
    savedBankLogos,
    billSideLogos,
  };
}

export async function saveProfile(db: SQLiteDatabase, profile: StationProfile) {
  if (!Array.isArray(profile.savedFuelProviderLogos) || !Array.isArray(profile.savedBankLogos) ||
    !Array.isArray(profile.billSideLogos) ||
    (profile.fuelProviderLogoDataUri && !profile.savedFuelProviderLogos.includes(profile.fuelProviderLogoDataUri)) ||
    profile.billSideLogos.some((logo) => !profile.savedBankLogos.includes(logo))) {
    throw new Error('Save fuel-provider and bank logos in their respective libraries before saving station details.');
  }
  for (const logo of [
    ...profile.savedFuelProviderLogos,
    ...profile.savedBankLogos,
    ...profile.billSideLogos,
    ...(profile.fuelProviderLogoDataUri ? [profile.fuelProviderLogoDataUri] : []),
  ]) {
    if (logo.length > 700_000 || !isSafeLogoDataUri(logo)) {
      throw new Error('Station logos must be supported images under about 500 KB.');
    }
  }
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const key of profileKeys) {
      await txn.runAsync(
        'INSERT OR REPLACE INTO station_profile (key, value) VALUES (?, ?)',
        key,
        key === 'savedFuelProviderLogos' || key === 'savedBankLogos' || key === 'billSideLogos'
          ? JSON.stringify(profile[key])
          : profile[key],
      );
    }
  });
}

function parseLogoList(value: string | undefined, label: string) {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`${label} have an invalid format.`);
  }
  if (!Array.isArray(parsed) || !parsed.every((logo) => typeof logo === 'string')) {
    throw new Error(`${label} have an invalid format.`);
  }
  return parsed as string[];
}

export async function saveReceipt(
  db: SQLiteDatabase,
  profile: StationProfile,
  sale: NewReceipt,
  saleDate: string,
  saleTime: string,
): Promise<ReceiptRecord> {
  const createdAt = getSaleTimestamp(saleDate, saleTime);
  const subtotal = Math.round(sale.litres * sale.unitPrice * 100) / 100;
  const taxAmount = Math.round(sale.taxAmount * 100) / 100;
  const total = Math.round((subtotal + taxAmount) * 100) / 100;
  const profileSnapshot = {
    stationName: profile.stationName.trim(),
    address: profile.address.trim(),
    phone: profile.phone.trim(),
    taxId: profile.taxId.trim(),
    currency: profile.currency,
  };
  const fipNo = generateDispenserNumber();
  const nozzleNo = generateDispenserNumber();
  let receipt: ReceiptRecord | undefined;

  await db.withExclusiveTransactionAsync(async (txn) => {
    let receiptNo: string | undefined;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = generateInvoiceNumber();
      const existing = await txn.getFirstAsync<{ receipt_no: string }>(
        'SELECT receipt_no FROM receipts WHERE receipt_no = ?',
        candidate,
      );
      if (!existing) {
        receiptNo = candidate;
        break;
      }
    }
    if (!receiptNo) throw new Error('Could not generate a unique invoice number. Please try again.');

    const result = await txn.runAsync(
      `INSERT INTO receipts (
        receipt_no, created_at, station_name, address, phone, tax_id, currency,
        fuel_type, litres, unit_price, subtotal, tax_amount, total, payment_method,
        pump_no, vehicle_type, vehicle, customer_name, fip_no, nozzle_no
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      receiptNo,
      createdAt,
      profileSnapshot.stationName,
      profileSnapshot.address,
      profileSnapshot.phone,
      profileSnapshot.taxId,
      profile.currency,
      sale.fuelType,
      sale.litres,
      sale.unitPrice,
      subtotal,
      taxAmount,
      total,
      sale.paymentMethod,
      sale.pumpNo,
      sale.vehicleType,
      sale.vehicle,
      sale.customerName,
      fipNo,
      nozzleNo,
    );
    const id = result.lastInsertRowId;
    receipt = {
      id,
      receiptNo,
      createdAt,
      ...profileSnapshot,
      ...sale,
      fipNo,
      nozzleNo,
      subtotal,
      taxAmount,
      total,
    };
  });

  if (!receipt) throw new Error('The sale was not saved.');
  return receipt;
}

export async function searchReceipts(db: SQLiteDatabase, query: string): Promise<ReceiptRecord[]> {
  const term = `%${query.trim()}%`;
  const rows = await db.getAllAsync<ReceiptRow>(
    `SELECT * FROM receipts
     WHERE ? = '%%'
        OR receipt_no LIKE ?
        OR fuel_type LIKE ?
        OR vehicle_type LIKE ?
        OR customer_name LIKE ?
        OR vehicle LIKE ?
     ORDER BY id DESC`,
    term,
    term,
    term,
    term,
    term,
    term,
  );
  return rows.map(fromRow);
}

export async function getReceipt(db: SQLiteDatabase, id: number): Promise<ReceiptRecord | null> {
  const row = await db.getFirstAsync<ReceiptRow>('SELECT * FROM receipts WHERE id = ?', id);
  return row ? fromRow(row) : null;
}

export async function deleteReceipts(db: SQLiteDatabase, ids: number[]) {
  const validIds = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))];
  if (!validIds.length) return;
  const placeholders = validIds.map(() => '?').join(', ');
  await db.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync(`DELETE FROM receipts WHERE id IN (${placeholders})`, ...validIds);
  });
}

function fromRow(row: ReceiptRow): ReceiptRecord {
  return {
    id: row.id,
    receiptNo: row.receipt_no,
    createdAt: row.created_at,
    stationName: row.station_name,
    address: row.address,
    phone: row.phone,
    taxId: row.tax_id,
    currency: row.currency,
    fuelType: row.fuel_type,
    litres: row.litres,
    unitPrice: row.unit_price,
    subtotal: row.subtotal,
    taxAmount: row.tax_amount,
    total: row.total,
    paymentMethod: row.payment_method,
    pumpNo: row.pump_no,
    vehicleType: row.vehicle_type,
    vehicle: row.vehicle,
    customerName: row.customer_name,
    fipNo: row.fip_no,
    nozzleNo: row.nozzle_no,
  };
}
