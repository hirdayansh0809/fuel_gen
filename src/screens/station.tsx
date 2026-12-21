import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLedger } from '../ledger-context';
import { DropdownField, Field, PageHeading, PrimaryButton, colors, uiStyles } from '../components/ui';
import { isSafeLogoDataUri } from '../receipt';
import type { StationProfile } from '../types';

export default function StationScreen() {
  const { profile, profileReady } = useLedger();
  if (!profileReady) {
    return <Text style={{ padding: 20 }}>Loading station details...</Text>;
  }
  return <StationForm profile={profile} />;
}

function StationForm({ profile }: { profile: StationProfile }) {
  const { saveStation } = useLedger();
  const [draft, setDraft] = useState<StationProfile>(profile);
  const [saving, setSaving] = useState(false);
  const fuelProviderOptions = ['No provider logo', ...draft.savedFuelProviderLogos.map((_, index) => `Fuel provider logo ${index + 1}`)];
  const selectedFuelProvider = draft.fuelProviderLogoDataUri
    ? `Fuel provider logo ${draft.savedFuelProviderLogos.indexOf(draft.fuelProviderLogoDataUri) + 1}`
    : 'No provider logo';

  function update(key: 'stationName' | 'address' | 'phone' | 'taxId' | 'currency' | 'fuelProviderLogoDataUri', value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function selectFuelProvider(option: string) {
    if (option === 'No provider logo') {
      update('fuelProviderLogoDataUri', '');
      return;
    }
    const index = Number(option.replace('Fuel provider logo ', '')) - 1;
    const logoDataUri = draft.savedFuelProviderLogos[index];
    if (logoDataUri) update('fuelProviderLogoDataUri', logoDataUri);
  }

  function selectFuelProviderLogo(logoDataUri: string) {
    update('fuelProviderLogoDataUri', logoDataUri);
  }

  function toggleBillSideLogo(logoDataUri: string) {
    setDraft((current) => ({
      ...current,
      billSideLogos: current.billSideLogos.includes(logoDataUri)
        ? current.billSideLogos.filter((logo) => logo !== logoDataUri)
        : [...current.billSideLogos, logoDataUri],
    }));
  }

  async function pickLogo(library: 'fuelProvider' | 'bank') {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.6,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const mimeType = asset.mimeType;
      if (!asset.base64 || !mimeType || !['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
        Alert.alert('Unsupported logo', 'Choose a PNG, JPEG, or WebP logo image.');
        return;
      }
      const logoDataUri = `data:${mimeType};base64,${asset.base64}`;
      if (logoDataUri.length > 700_000) {
        Alert.alert('Logo file is too large', 'Choose a smaller image (under about 500 KB).');
        return;
      }
      setDraft((current) => library === 'fuelProvider'
        ? {
          ...current,
          fuelProviderLogoDataUri: logoDataUri,
          savedFuelProviderLogos: current.savedFuelProviderLogos.includes(logoDataUri)
            ? current.savedFuelProviderLogos
            : [...current.savedFuelProviderLogos, logoDataUri],
        }
        : {
          ...current,
          savedBankLogos: current.savedBankLogos.includes(logoDataUri)
            ? current.savedBankLogos
            : [...current.savedBankLogos, logoDataUri],
          billSideLogos: current.billSideLogos.includes(logoDataUri)
            ? current.billSideLogos
            : [...current.billSideLogos, logoDataUri],
        });
    } catch (error) {
      Alert.alert('Could not select logo', error instanceof Error ? error.message : 'Unexpected error.');
    }
  }

  async function submit() {
    const currency = draft.currency.trim().toUpperCase();
    if (!draft.stationName.trim()) {
      Alert.alert('Station name required', 'Enter the name that should appear on receipts.');
      return;
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      Alert.alert('Check currency', 'Enter a 3-letter currency code, for example INR, USD, or EUR.');
      return;
    }
    setSaving(true);
    try {
      const savedProfile = { ...draft, currency };
      await saveStation(savedProfile);
      setDraft(savedProfile);
      Alert.alert('Station details saved', 'New receipts will use the updated station details.');
    } catch (error) {
      Alert.alert('Could not save station details', error instanceof Error ? error.message : 'Unexpected error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={uiStyles.screen} contentContainerStyle={uiStyles.scrollContent} keyboardShouldPersistTaps="handled">
      <PageHeading title="Station details" subtitle="Printed on every new receipt." />
      <View style={uiStyles.card}>
        <Text style={uiStyles.sectionTitle}>Business information</Text>
        <Text style={{ color: '#526370', fontSize: 11, fontWeight: '700', marginBottom: 8 }}>Fuel provider logo</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          {isSafeLogoDataUri(draft.fuelProviderLogoDataUri) ? (
            <Image source={{ uri: draft.fuelProviderLogoDataUri }} style={{ width: 58, height: 58, borderRadius: 10, backgroundColor: '#f4f6f8' }} resizeMode="contain" />
          ) : (
            <View style={{ width: 58, height: 58, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700' }}>NO LOGO</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <PrimaryButton title="Add fuel provider logo" onPress={() => void pickLogo('fuelProvider')} />
          </View>
        </View>
        <DropdownField label="Select fuel provider" value={selectedFuelProvider} options={fuelProviderOptions} onChange={selectFuelProvider} />
        <Text style={uiStyles.helperText}>Fuel provider logos have a separate library from bank logos. Add authorized provider artwork, then select which logo appears in the receipt header.</Text>
        {draft.savedFuelProviderLogos.length ? (
          <View style={uiStyles.logoLibraryList}>
            {draft.savedFuelProviderLogos.map((logo, index) => {
              const selected = draft.fuelProviderLogoDataUri === logo;
              return (
                <Pressable
                  key={`${index}-${logo.slice(-12)}`}
                  onPress={() => selectFuelProviderLogo(logo)}
                  style={[uiStyles.logoLibraryOption, selected && uiStyles.logoLibraryOptionSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Image source={{ uri: logo }} style={uiStyles.logoLibraryImage} resizeMode="contain" />
                  <Text style={uiStyles.logoLibraryOptionText}>Fuel provider logo {index + 1}</Text>
                  <Text style={uiStyles.logoLibraryOptionState}>{selected ? 'SELECTED' : 'SELECT'}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <Text style={{ color: '#526370', fontSize: 11, fontWeight: '700', marginTop: 16, marginBottom: 8 }}>Bank logos on receipt sides</Text>
        <View style={{ marginBottom: 12 }}>
          <PrimaryButton title="Add bank logo" onPress={() => void pickLogo('bank')} />
        </View>
        {draft.savedBankLogos.length ? (
          <View style={uiStyles.logoLibraryList}>
            {draft.savedBankLogos.map((logo, index) => {
              const selected = draft.billSideLogos.includes(logo);
              return (
                <Pressable
                  key={`${index}-${logo.slice(-12)}`}
                  onPress={() => toggleBillSideLogo(logo)}
                  style={[uiStyles.logoLibraryOption, selected && uiStyles.logoLibraryOptionSelected]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                >
                  <Image source={{ uri: logo }} style={uiStyles.logoLibraryImage} resizeMode="contain" />
                  <Text style={uiStyles.logoLibraryOptionText}>Bank logo {index + 1}</Text>
                  <Text style={uiStyles.logoLibraryOptionState}>{selected ? 'ON SIDES' : 'ADD TO SIDES'}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={uiStyles.helperText}>Add authorized bank logo images to this separate library. New bank logos are selected for both receipt edges automatically.</Text>
        )}
        <Text style={uiStyles.helperText}>Selected bank logos stay upright and repeat down both sides of the 76 mm receipt with even gaps. Upload only bank marks you own or are authorized to use.</Text>
        <Field label="Station name" value={draft.stationName} onChangeText={(value) => update('stationName', value)} placeholder="Your fuel station" />
        <Field label="Address" value={draft.address} onChangeText={(value) => update('address', value)} placeholder="Street, city, postal code" multiline />
        <View style={uiStyles.fieldRow}>
          <View style={uiStyles.flexField}>
            <Field label="Phone" value={draft.phone} onChangeText={(value) => update('phone', value)} placeholder="Optional" keyboardType="phone-pad" />
          </View>
          <View style={uiStyles.flexField}>
            <Field label="Tax registration ID" value={draft.taxId} onChangeText={(value) => update('taxId', value)} placeholder="Optional" />
          </View>
        </View>
        <Field label="Currency code" value={draft.currency} onChangeText={(value) => update('currency', value)} placeholder="e.g. INR, USD, EUR" autoCapitalize="characters" maxLength={3} />
        <Text style={uiStyles.helperText}>Use the 3-letter currency code required for your station. Existing receipts keep the details recorded at sale time.</Text>
      </View>
      <PrimaryButton title={saving ? 'Saving...' : 'Save station details'} onPress={() => void submit()} disabled={saving} />
      <View style={uiStyles.infoCard}>
        <Text style={uiStyles.infoTitle}>Stored on this device</Text>
        <Text style={uiStyles.infoText}>Station settings and receipts are saved locally. Export or back up this device separately to protect your records.</Text>
      </View>
    </ScrollView>
  );
}
