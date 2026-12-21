import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLedger } from '../ledger-context';
import { buildReceiptHtml, ReceiptDetails } from '../components/receipt-view';
import { PrimaryButton, SecondaryButton, uiStyles } from '../components/ui';
import { printReceiptHtml } from '../receipt-print';
import { getReceiptPdfFilename } from '../receipt';
import { saveReceiptPdf } from '../receipt-pdf';
import type { ReceiptRecord } from '../types';

export default function ReceiptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getReceipt, profile } = useLedger();
  const receiptId = Number(id);
  const validReceiptId = Number.isSafeInteger(receiptId) && receiptId > 0;
  const [receipt, setReceipt] = useState<ReceiptRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!validReceiptId) return;
    getReceipt(receiptId).then((item) => {
      if (active) setReceipt(item);
    }).catch((error: unknown) => {
      Alert.alert('Could not load receipt', error instanceof Error ? error.message : 'Unexpected error.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [getReceipt, receiptId, validReceiptId]);

  async function printReceipt() {
    if (!receipt) return;
    try {
      await printReceiptHtml(buildReceiptHtml(receipt, profile.fuelProviderLogoDataUri, profile.billSideLogos));
    } catch (error) {
      Alert.alert('Could not open print dialog', error instanceof Error ? error.message : 'Unexpected error.');
    }
  }

  async function savePdf() {
    if (!receipt) return;
    try {
      await saveReceiptPdf(
        buildReceiptHtml(receipt, profile.fuelProviderLogoDataUri, profile.billSideLogos),
        getReceiptPdfFilename(receipt),
      );
    } catch (error) {
      Alert.alert('Could not save receipt PDF', error instanceof Error ? error.message : 'Unexpected error.');
    }
  }

  return (
    <ScrollView style={uiStyles.screen} contentContainerStyle={uiStyles.scrollContent}>
      {!validReceiptId ? (
        <Text>Receipt not found on this device.</Text>
      ) : loading ? (
        <Text>Loading receipt...</Text>
      ) : receipt ? (
        <>
          {profile.billSideLogos.length === 0 ? (
            <View style={uiStyles.infoCard}>
              <Text style={uiStyles.infoTitle}>No bank logos selected</Text>
              <Text style={uiStyles.infoText}>Upload authorized logo images and select them under Station details to show them on both receipt edges.</Text>
            </View>
          ) : null}
          <View style={uiStyles.preview}>
            <ReceiptDetails
              receipt={receipt}
              fuelProviderLogoDataUri={profile.fuelProviderLogoDataUri}
              billSideLogos={profile.billSideLogos}
            />
          </View>
          <View style={uiStyles.actionRow}>
            {Platform.OS === 'web' ? (
              <PrimaryButton title="Print / Save PDF" onPress={() => void printReceipt()} />
            ) : (
              <>
                <SecondaryButton title="Print" onPress={() => void printReceipt()} />
                <PrimaryButton title="Save PDF" onPress={() => void savePdf()} />
              </>
            )}
          </View>
          <View style={{ marginTop: 10 }}>
            <SecondaryButton title="Create new bill" onPress={() => router.replace('/')} />
          </View>
        </>
      ) : (
        <Text>Receipt not found on this device.</Text>
      )}
    </ScrollView>
  );
}
