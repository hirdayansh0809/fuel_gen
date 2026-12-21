import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Alert } from 'react-native';
import { DEFAULT_PROFILE } from './database';
import { LedgerContext } from './ledger-context';
import {
  deleteWebReceipts,
  getWebReceipt,
  loadWebProfile,
  saveWebProfile,
  saveWebReceipt,
  searchWebReceipts,
} from './web-storage';
import type { NewReceipt, StationProfile } from './types';

export function LedgerProvider({ children }: PropsWithChildren) {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [profileReady, setProfileReady] = useState(false);
  const [receiptsRevision, setReceiptsRevision] = useState(0);

  useEffect(() => {
    let active = true;
    loadWebProfile().then((savedProfile) => {
      if (active) {
        setProfile(savedProfile);
        setProfileReady(true);
      }
    }).catch((error: unknown) => {
      Alert.alert('Could not load station settings', errorMessage(error));
      if (active) setProfileReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const saveStation = useCallback(async (nextProfile: StationProfile) => {
    await saveWebProfile(nextProfile);
    setProfile(nextProfile);
    setProfileReady(true);
  }, []);

  const saveSale = useCallback((sale: NewReceipt, saleDate: string, saleTime: string) => saveWebReceipt(profile, sale, saleDate, saleTime), [profile]);
  const findReceipts = useCallback((query: string) => searchWebReceipts(query), []);
  const findReceipt = useCallback((id: number) => getWebReceipt(id), []);
  const removeReceipts = useCallback((ids: number[]) => deleteWebReceipts(ids), []);
  const refreshReceipts = useCallback(() => setReceiptsRevision((revision) => revision + 1), []);
  const value = useMemo(() => ({
    profile,
    profileReady,
    saveStation,
    saveSale,
    searchReceipts: findReceipts,
    getReceipt: findReceipt,
    deleteReceipts: removeReceipts,
    receiptsRevision,
    refreshReceipts,
  }), [profile, profileReady, saveStation, saveSale, findReceipts, findReceipt, removeReceipts, receiptsRevision, refreshReceipts]);

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unexpected error.';
}
