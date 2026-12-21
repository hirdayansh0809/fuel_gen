import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useLedger } from '../ledger-context';
import { DropdownField, Field, PageHeading, PrimaryButton, SecondaryButton, uiStyles } from '../components/ui';
import { ReceiptDetails, buildReceiptHtml } from '../components/receipt-view';
import { formatMoney, getLocalDateInputValue, getLocalTimeInputValue, getReceiptPdfFilename, isValidSaleDate, isValidSaleTime } from '../receipt';
import { printReceiptHtml } from '../receipt-print';
import { saveReceiptPdf } from '../receipt-pdf';
import type { ReceiptRecord } from '../types';

const fuelTypes = ['Petrol', 'Diesel', 'CNG', 'Auto LPG', 'Other'];

function parseSaleNumber(value: string) {
  const normalized = value.trim().replace(/,/g, '');
  return normalized ? Number(normalized) : Number.NaN;
}

function resolveSaleAmounts(litresValue: string, unitPriceValue: string, subtotalValue: string) {
  let litres = parseSaleNumber(litresValue);
  let unitPrice = parseSaleNumber(unitPriceValue);
  let subtotal = parseSaleNumber(subtotalValue);
  const hasLitres = Number.isFinite(litres) && litres > 0;
  const hasUnitPrice = Number.isFinite(unitPrice) && unitPrice > 0;
  const hasSubtotal = Number.isFinite(subtotal) && subtotal > 0;
  const providedCount = [hasLitres, hasUnitPrice, hasSubtotal].filter(Boolean).length;

  if (providedCount === 2) {
    if (!hasLitres && hasUnitPrice && hasSubtotal) litres = subtotal / unitPrice;
    if (!hasUnitPrice && hasLitres && hasSubtotal) unitPrice = subtotal / litres;
    if (!hasSubtotal && hasLitres && hasUnitPrice) subtotal = Math.round(litres * unitPrice * 100) / 100;
  }

  const complete = Number.isFinite(litres) && litres > 0 &&
    Number.isFinite(unitPrice) && unitPrice > 0 &&
    Number.isFinite(subtotal) && subtotal > 0;
  const consistent = providedCount < 3 || !complete || Math.abs(Math.round(litres * unitPrice * 100) / 100 - subtotal) <= 0.01;
  return { litres, unitPrice, subtotal, complete, consistent, providedCount };
}

function displaySaleNumber(rawValue: string, resolvedValue: number, decimals: number) {
  if (rawValue.trim()) return rawValue;
  return Number.isFinite(resolvedValue) && resolvedValue > 0 ? resolvedValue.toFixed(decimals) : '';
}

function createInitialSale() {
  return {
    fuelType: '',
    customFuelType: '',
    saleDate: getLocalDateInputValue(),
    saleTime: getLocalTimeInputValue(),
    litres: '',
    unitPrice: '',
    fuelSubtotal: '',
    taxAmount: '0',
    paymentMethod: 'Cash',
    pumpNo: '',
    vehicleType: '',
    vehicle: '',
    customerName: '',
  };
}

export default function NewSaleScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wideWebLayout = Platform.OS === 'web' && width >= 1120;
  const { profile, saveSale, refreshReceipts } = useLedger();
  const [sale, setSale] = useState(createInitialSale);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [savedReceipt, setSavedReceipt] = useState<ReceiptRecord | null>(null);
  const amounts = resolveSaleAmounts(sale.litres, sale.unitPrice, sale.fuelSubtotal);
  const safeSubtotal = Number.isFinite(amounts.subtotal) && amounts.subtotal > 0 ? amounts.subtotal : 0;
  const taxAmount = sale.taxAmount.trim() ? parseSaleNumber(sale.taxAmount) : 0;
  const safeTaxAmount = Number.isFinite(taxAmount) && taxAmount >= 0 ? taxAmount : 0;
  const total = safeSubtotal + safeTaxAmount;

  function update(key: keyof ReturnType<typeof createInitialSale>, value: string) {
    setSaveError('');
    setSale((current) => ({ ...current, [key]: value }));
  }

  async function printSavedReceipt() {
    if (!savedReceipt) return;
    try {
      await printReceiptHtml(buildReceiptHtml(
        savedReceipt,
        profile.fuelProviderLogoDataUri,
        profile.billSideLogos,
      ));
    } catch (error) {
      Alert.alert('Could not open print dialog', error instanceof Error ? error.message : 'Unexpected error.');
    }
  }

  async function saveSavedReceiptPdf() {
    if (!savedReceipt) return;
    try {
      await saveReceiptPdf(
        buildReceiptHtml(savedReceipt, profile.fuelProviderLogoDataUri, profile.billSideLogos),
        getReceiptPdfFilename(savedReceipt),
      );
    } catch (error) {
      Alert.alert('Could not save receipt PDF', error instanceof Error ? error.message : 'Unexpected error.');
    }
  }

  async function submit() {
    if (saving) return;
    setSaveError('');
    if (!profile.stationName.trim() || !/^[A-Z]{3}$/.test(profile.currency)) {
      setSaveError('Set a station name and 3-letter currency code in Station details before creating a bill.');
      Alert.alert('Set up your station', 'Add your station name and currency code in the Station tab before recording a sale.');
      router.navigate('/station');
      return;
    }

    const { litres, unitPrice, complete, consistent } = amounts;
    const taxAmount = sale.taxAmount.trim() ? parseSaleNumber(sale.taxAmount) : 0;
    const fuelType = sale.fuelType === 'Other' ? sale.customFuelType.trim() : sale.fuelType;
    if (!isValidSaleDate(sale.saleDate) || !isValidSaleTime(sale.saleTime)) {
      setSaveError('Enter a valid sale date and time before creating a bill.');
      Alert.alert('Check sale date and time', 'Enter a valid date and a time in 24-hour HH:mm format.');
      return;
    }
    const invalidFields = [
      !fuelType ? 'select a fuel type' : '',
      !complete
        ? `enter any two of quantity in litres, price per litre, and fuel subtotal (form received: litres ${sale.litres.trim() || 'blank'}, price ${sale.unitPrice.trim() || 'blank'}, subtotal ${sale.fuelSubtotal.trim() || 'blank'})`
        : '',
      complete && !consistent ? 'make fuel subtotal match litres multiplied by price per litre' : '',
      !Number.isFinite(taxAmount) || taxAmount < 0 ? 'enter a valid tax amount' : '',
    ].filter(Boolean);
    if (invalidFields.length) {
      const message = `Please ${invalidFields.join(', ')}.`;
      setSaveError(message);
      Alert.alert('Check sale details', message);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveSale({
        fuelType,
        litres,
        unitPrice,
        taxAmount,
        paymentMethod: sale.paymentMethod,
        pumpNo: sale.pumpNo.trim(),
        vehicleType: sale.vehicleType.trim(),
        vehicle: sale.vehicle.trim(),
        customerName: sale.customerName.trim(),
      }, sale.saleDate, sale.saleTime);
      refreshReceipts();
      setSale(createInitialSale());
      setSavedReceipt(saved);
      setSaveError('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error.';
      setSaveError(message);
      Alert.alert('Could not save sale', message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={uiStyles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={wideWebLayout ? uiStyles.webSaleScrollContent : uiStyles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={wideWebLayout ? uiStyles.webSaleLayout : undefined}>
          <View style={wideWebLayout ? uiStyles.webSaleMain : undefined}>
            <PageHeading title="Record a sale" subtitle="Enter details from the completed fuel transaction." />

        <View style={uiStyles.card}>
          <Text style={uiStyles.sectionTitle}>Invoice date</Text>
          <View style={uiStyles.fieldRow}>
            <View style={uiStyles.flexField}>
              <Field label="Sale date (YYYY-MM-DD)" value={sale.saleDate} onChangeText={(value) => update('saleDate', value)} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} />
            </View>
            <View style={uiStyles.flexField}>
              <Field label="Sale time (24-hour HH:mm)" value={sale.saleTime} onChangeText={(value) => update('saleTime', value)} placeholder="14:30" keyboardType="numbers-and-punctuation" maxLength={5} />
            </View>
          </View>
          <View style={uiStyles.dateRow}>
            <Pressable onPress={() => update('saleDate', getLocalDateInputValue())} style={uiStyles.todayButton} accessibilityRole="button">
              <Text style={uiStyles.todayButtonText}>Today</Text>
            </Pressable>
            <Pressable onPress={() => update('saleTime', getLocalTimeInputValue())} style={uiStyles.todayButton} accessibilityRole="button">
              <Text style={uiStyles.todayButtonText}>Now</Text>
            </Pressable>
          </View>
          <Text style={uiStyles.helperText}>The selected date and time will appear on the saved invoice.</Text>
        </View>

        <View style={uiStyles.card}>
          <Text style={uiStyles.sectionTitle}>Fuel details</Text>
          <DropdownField label="Fuel type" value={sale.fuelType} options={fuelTypes} onChange={(value) => update('fuelType', value)} />
          {sale.fuelType === 'Other' ? (
            <Field label="Fuel type name" value={sale.customFuelType} onChangeText={(value) => update('customFuelType', value)} placeholder="Enter fuel type" />
          ) : null}
          <View style={uiStyles.fieldRow}>
            <View style={uiStyles.flexField}>
              <Field
                label="Quantity (litres)"
                value={displaySaleNumber(sale.litres, amounts.litres, 4)}
                onChangeText={(value) => update('litres', value)}
                placeholder="Enter dispensed litres"
                keyboardType="decimal-pad"
              />
            </View>
            <View style={uiStyles.flexField}>
              <Field
                label={`Price per litre (${profile.currency || 'currency'})`}
                value={displaySaleNumber(sale.unitPrice, amounts.unitPrice, 4)}
                onChangeText={(value) => update('unitPrice', value)}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
            </View>
          </View>
          <Field
            label={`Fuel subtotal before tax (${profile.currency || 'currency'})`}
            value={displaySaleNumber(sale.fuelSubtotal, amounts.subtotal, 2)}
            onChangeText={(value) => update('fuelSubtotal', value)}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
          <Field label={`Tax amount (${profile.currency || 'currency'})`} value={sale.taxAmount} onChangeText={(value) => update('taxAmount', value)} placeholder="0.00" keyboardType="decimal-pad" />
          <Text style={uiStyles.helperText}>Enter any two of quantity in litres, price per litre, and fuel subtotal. We calculate the third. Tax is added separately.</Text>
        </View>

            <View style={uiStyles.card}>
              <Text style={uiStyles.sectionTitle}>Payment & optional details</Text>
              <Text style={{ color: '#526370', fontSize: 11, fontWeight: '700', marginBottom: 6 }}>Payment method</Text>
              <View style={uiStyles.chipRow}>
                {['Cash', 'Card', 'UPI', 'Other'].map((method) => (
                  <Pressable key={method} onPress={() => update('paymentMethod', method)} style={[uiStyles.chip, sale.paymentMethod === method && uiStyles.selectedChip]}>
                    <Text style={[uiStyles.chipText, sale.paymentMethod === method && uiStyles.selectedChipText]}>{method}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={uiStyles.fieldRow}>
                <View style={uiStyles.flexField}>
                  <Field label="Pump number" value={sale.pumpNo} onChangeText={(value) => update('pumpNo', value)} placeholder="Optional" />
                </View>
                <View style={uiStyles.flexField}>
                  <Field label="Vehicle type" value={sale.vehicleType} onChangeText={(value) => update('vehicleType', value)} placeholder="Optional" />
                </View>
              </View>
              <Field label="Vehicle number" value={sale.vehicle} onChangeText={(value) => update('vehicle', value)} placeholder="Optional" autoCapitalize="characters" />
              <Field label="Customer name" value={sale.customerName} onChangeText={(value) => update('customerName', value)} placeholder="Optional" />
            </View>
          </View>

          <View style={wideWebLayout ? uiStyles.webSaleAside : undefined}>
          <View style={uiStyles.summaryCard}>
          <View style={uiStyles.summaryLine}>
            <Text style={uiStyles.summaryLabel}>Fuel subtotal</Text>
            <Text style={uiStyles.summaryValue}>{formatMoney(safeSubtotal, profile.currency)}</Text>
          </View>
          <View style={uiStyles.summaryLine}>
            <Text style={uiStyles.summaryLabel}>Tax</Text>
            <Text style={uiStyles.summaryValue}>{formatMoney(safeTaxAmount, profile.currency)}</Text>
          </View>
          <View style={uiStyles.summaryDivider} />
          <View style={uiStyles.totalCard}>
            <View>
              <Text style={uiStyles.totalCaption}>TOTAL RECEIVED</Text>
              <Text style={uiStyles.totalHint}>Fuel subtotal + tax</Text>
            </View>
            <Text style={uiStyles.totalAmount}>{formatMoney(total, profile.currency)}</Text>
          </View>
        </View>
        <PrimaryButton title={saving ? 'Saving sale...' : 'Save sale & create receipt'} onPress={() => void submit()} disabled={saving} />
        <Text style={uiStyles.legalNote}>Receipts are created from the sale details you record and saved on this device.</Text>
        {saveError ? (
          <View style={uiStyles.infoCard} accessibilityRole="alert">
            <Text style={uiStyles.infoTitle}>Bill not created</Text>
            <Text style={uiStyles.infoText}>{saveError}</Text>
          </View>
        ) : null}
        {savedReceipt ? (
          <View style={uiStyles.card}>
            <PageHeading
              title="Receipt ready"
              subtitle={`Invoice ${savedReceipt.receiptNo} · ${new Date(savedReceipt.createdAt).toLocaleString()}`}
            />
            {profile.billSideLogos.length === 0 ? (
              <View style={uiStyles.infoCard}>
                <Text style={uiStyles.infoTitle}>No bank logos selected</Text>
                <Text style={uiStyles.infoText}>Add bank logos under Station details to show them on both receipt edges.</Text>
              </View>
            ) : null}
            <View style={uiStyles.preview}>
              <ReceiptDetails
                receipt={savedReceipt}
                fuelProviderLogoDataUri={profile.fuelProviderLogoDataUri}
                billSideLogos={profile.billSideLogos}
              />
            </View>
            <View style={uiStyles.actionRow}>
              {Platform.OS === 'web' ? (
                <PrimaryButton title="Print / Save PDF" onPress={() => void printSavedReceipt()} />
              ) : (
                <>
                  <SecondaryButton title="Print receipt" onPress={() => void printSavedReceipt()} />
                  <PrimaryButton title="Save PDF" onPress={() => void saveSavedReceiptPdf()} />
                </>
              )}
            </View>
            <View style={{ marginTop: 10 }}>
              <SecondaryButton title="View all bills" onPress={() => router.navigate('/receipts')} />
            </View>
          </View>
        ) : null}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
