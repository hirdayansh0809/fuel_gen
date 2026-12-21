import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Alert } from 'react-native';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import {
  DEFAULT_PROFILE,
  deleteReceipts as deleteDatabaseReceipts,
  getReceipt as getDatabaseReceipt,
  initializeDatabase,
  loadProfile,
  saveProfile,
  saveReceipt,
  searchReceipts,
} from './database';
import { LedgerContext } from './ledger-context';
import type { NewReceipt, StationProfile } from './types';

export function LedgerProvider({ children }: PropsWithChildren) {
  return (
    <SQLiteProvider databaseName="fuel-ledger.db" onInit={initializeDatabase}>
      <NativeLedgerProvider>{children}</NativeLedgerProvider>
    </SQLiteProvider>
  );
}

function NativeLedgerProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [profileReady, setProfileReady] = useState(false);
  const [receiptsRevision, setReceiptsRevision] = useState(0);

  const refreshProfile = useCallback(async () => {
    setProfile(await loadProfile(db));
    setProfileReady(true);
  }, [db]);

  useEffect(() => {
    let active = true;
    loadProfile(db).then((savedProfile) => {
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
  }, [db]);

  const saveStation = useCallback(async (nextProfile: StationProfile) => {
    await saveProfile(db, nextProfile);
    await refreshProfile();
  }, [db, refreshProfile]);

  const saveSale = useCallback((sale: NewReceipt, saleDate: string, saleTime: string) => saveReceipt(db, profile, sale, saleDate, saleTime), [db, profile]);
  const findReceipts = useCallback((query: string) => searchReceipts(db, query), [db]);
  const findReceipt = useCallback((id: number) => getDatabaseReceipt(db, id), [db]);
  const removeReceipts = useCallback((ids: number[]) => deleteDatabaseReceipts(db, ids), [db]);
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
