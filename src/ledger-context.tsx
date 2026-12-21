import { createContext, useContext } from 'react';
import type { NewReceipt, ReceiptRecord, StationProfile } from './types';

export interface LedgerContextValue {
  profile: StationProfile;
  profileReady: boolean;
  saveStation: (profile: StationProfile) => Promise<void>;
  saveSale: (sale: NewReceipt, saleDate: string, saleTime: string) => Promise<ReceiptRecord>;
  searchReceipts: (query: string) => Promise<ReceiptRecord[]>;
  getReceipt: (id: number) => Promise<ReceiptRecord | null>;
  deleteReceipts: (ids: number[]) => Promise<void>;
  receiptsRevision: number;
  refreshReceipts: () => void;
}

export const LedgerContext = createContext<LedgerContextValue | null>(null);

export function useLedger() {
  const context = useContext(LedgerContext);
  if (!context) throw new Error('useLedger must be used within a ledger provider.');
  return context;
}
