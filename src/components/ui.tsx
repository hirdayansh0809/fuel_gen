import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useLedger } from '../ledger-context';

export const colors = {
  navy: '#102538',
  orange: '#b85b16',
  background: '#f2f5f7',
  white: '#ffffff',
  ink: '#172b3a',
  muted: '#7d8b96',
  border: '#e5e9ec',
  green: '#17835d',
};

export function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { profile } = useLedger();
  const isWeb = Platform.OS === 'web';
  return (
    <View style={[styles.header, isWeb && styles.webHeader]}>
      <View style={styles.headerInner}>
      <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" style={styles.headerBrand}>
        <Text style={styles.brand}>FUEL LEDGER</Text>
        <Text style={styles.subtitle}>{profile.stationName || 'Station sales & receipts'}</Text>
      </Pressable>
      {isWeb ? (
        <View style={styles.webNav}>
          {[
            { href: '/', title: 'New sale' },
            { href: '/receipts', title: 'Receipts' },
            { href: '/station', title: 'Station' },
          ].map((item) => {
            const selected = pathname === item.href;
            return (
              <Pressable
                key={item.href}
                onPress={() => router.navigate(item.href)}
                accessibilityRole="link"
                accessibilityState={{ selected }}
                style={[styles.webNavButton, selected && styles.webNavButtonSelected]}
              >
                <Text style={[styles.webNavLabel, selected && styles.webNavLabelSelected]}>{item.title}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.mark}><Text style={styles.markText}>FL</Text></View>
      )}
      </View>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
  autoCapitalize,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        style={[styles.input, multiline && styles.multilineInput]}
      />
    </View>
  );
}

export function DropdownField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        onPress={() => setOpen((current) => !current)}
        style={styles.dropdownTrigger}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={[styles.dropdownValue, !value && styles.dropdownPlaceholder]}>{value || 'Select an option'}</Text>
        <Text style={styles.dropdownArrow}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          {options.map((option) => (
            <Pressable
              key={option}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
              style={[styles.dropdownOption, option === value && styles.dropdownOptionSelected]}
              accessibilityRole="button"
            >
              <Text style={[styles.dropdownOptionText, option === value && styles.dropdownOptionSelectedText]}>{option}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.primaryButton, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Text style={styles.primaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
      <Text style={styles.secondaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.pageHeading}>
      <Text style={styles.pageTitle}>{title}</Text>
      <Text style={styles.pageSubtitle}>{subtitle}</Text>
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 22, paddingBottom: 40, width: '100%', maxWidth: 960, alignSelf: 'center' },
  webSaleScrollContent: { padding: 28, paddingBottom: 48, width: '100%', maxWidth: 1240, alignSelf: 'center' },
  webSaleLayout: { flexDirection: 'row', alignItems: 'flex-start', gap: 18 },
  webSaleMain: { flex: 1, minWidth: 0 },
  webSaleAside: { width: 340, flexShrink: 0 },
  receiptsContent: { flex: 1, width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 24 },
  card: { backgroundColor: colors.white, borderRadius: 16, padding: 19, marginBottom: 15, borderWidth: 1, borderColor: '#e7ecef', shadowColor: colors.navy, shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  sectionTitle: { color: colors.navy, fontSize: 15, fontWeight: '800', marginBottom: 14 },
  fieldRow: { flexDirection: 'row', gap: 11 },
  dateRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  flexField: { flex: 1 },
  todayButton: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 15, marginBottom: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafb' },
  todayButtonText: { color: colors.navy, fontSize: 12, fontWeight: '800' },
  helperText: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: -4, marginBottom: 4 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 15, flexWrap: 'wrap' },
  chip: { paddingVertical: 8, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  selectedChip: { borderColor: colors.navy, backgroundColor: colors.navy },
  chipText: { color: '#5d6b77', fontSize: 12, fontWeight: '600' },
  selectedChipText: { color: colors.white },
  totalCard: { backgroundColor: colors.navy, borderRadius: 15, padding: 18, marginBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalCaption: { color: '#c4d0d8', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  totalHint: { color: '#93a5b1', fontSize: 11, marginTop: 4 },
  totalAmount: { color: colors.white, fontSize: 23, fontWeight: '800' },
  summaryCard: { backgroundColor: colors.white, borderRadius: 15, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#e7ecef' },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  summaryLabel: { color: '#526370', fontSize: 12, fontWeight: '600' },
  summaryValue: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  summaryDivider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  legalNote: { color: colors.muted, fontSize: 10, textAlign: 'center', marginTop: 12 },
  searchInput: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 13, color: colors.ink, backgroundColor: colors.white, fontSize: 13, marginBottom: 13 },
  listContent: { paddingBottom: 20 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  emptyState: { alignItems: 'center', padding: 24 },
  emptyTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  emptyText: { color: colors.muted, fontSize: 12, marginTop: 7, textAlign: 'center' },
  receiptRow: { backgroundColor: colors.white, borderRadius: 13, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#e7ecef', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', shadowColor: colors.navy, shadowOpacity: 0.035, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  receiptRowSelected: { borderColor: colors.navy, backgroundColor: '#f0f5f7' },
  receiptRowMain: { flex: 1, paddingRight: 8 },
  receiptNo: { color: colors.navy, fontSize: 13, fontWeight: '800' },
  receiptMeta: { color: '#526370', fontSize: 12, marginTop: 5 },
  receiptDate: { color: colors.muted, fontSize: 10, marginTop: 4 },
  receiptRowEnd: { alignItems: 'flex-end' },
  receiptTotal: { color: colors.green, fontWeight: '800', fontSize: 14 },
  selectionButton: { minHeight: 38, borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  selectionButtonText: { color: colors.navy, fontSize: 11, fontWeight: '800' },
  deleteButton: { minHeight: 38, borderRadius: 9, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#a93636' },
  deleteButtonDisabled: { opacity: 0.5 },
  deleteButtonText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  countBadge: { minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: 17, backgroundColor: '#eaf2f6', alignItems: 'center', justifyContent: 'center' },
  countBadgeText: { color: colors.navy, fontSize: 13, fontWeight: '800' },
  infoCard: { backgroundColor: '#eaf2f6', padding: 15, borderRadius: 13, marginTop: 18 },
  infoTitle: { color: colors.navy, fontSize: 12, fontWeight: '800', marginBottom: 5 },
  infoText: { color: '#536674', fontSize: 11, lineHeight: 17 },
  logoLibraryList: { gap: 8, marginBottom: 10 },
  logoLibraryOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white },
  logoLibraryOptionSelected: { borderColor: colors.navy, backgroundColor: '#f1f5f7' },
  logoLibraryImage: { width: 42, height: 42, borderRadius: 7, backgroundColor: '#f4f6f8' },
  logoLibraryOptionText: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: '700' },
  logoLibraryOptionState: { color: colors.muted, fontSize: 10, fontWeight: '800' },
  preview: { backgroundColor: colors.white, borderRadius: 14, padding: 18, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  paperStation: { textAlign: 'center', color: colors.navy, fontSize: 17, fontWeight: '900', marginBottom: 5 },
  receiptPreviewLayout: { flexDirection: 'row', alignItems: 'stretch' },
  receiptPreviewContent: { flex: 1, minWidth: 0 },
  receiptPreviewStrip: { flexDirection: 'column', alignSelf: 'stretch', width: 32, alignItems: 'stretch', overflow: 'hidden' },
  receiptPreviewPatternItem: { minHeight: 0, width: '100%', flexDirection: 'column', alignItems: 'stretch' },
  receiptPreviewLogoSlot: { flex: 1, minHeight: 0, width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  receiptPreviewLogo: { width: 12, height: 12, transform: [{ rotate: '90deg' }] },
  receiptPreviewDateSlot: { flex: 1, minHeight: 0, width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  receiptPreviewSideDate: { color: '#657580', fontSize: 4, lineHeight: 5, textAlign: 'center', includeFontPadding: false, transform: [{ rotate: '90deg' }] },
  paperSmall: { textAlign: 'center', color: '#657580', fontSize: 10, marginBottom: 3 },
  paperDivider: { borderBottomWidth: 1, borderBottomColor: '#dce2e6', borderStyle: 'dashed', marginVertical: 12 },
  paperTitle: { textAlign: 'center', color: colors.navy, fontSize: 12, letterSpacing: 1, fontWeight: '800', marginBottom: 12 },
  paperLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginVertical: 4 },
  paperLineLabel: { color: '#667681', fontSize: 11, flex: 1 },
  paperLineValue: { color: colors.ink, fontSize: 11, textAlign: 'right', flex: 1.2 },
  paperStrong: { color: colors.navy, fontWeight: '900', fontSize: 13 },
  paperThanks: { textAlign: 'center', color: colors.muted, fontSize: 10, marginTop: 14 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
});

const styles = StyleSheet.create({
  header: { backgroundColor: colors.navy, minHeight: 82, paddingHorizontal: 22, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 3, borderBottomColor: colors.orange },
  webHeader: { paddingHorizontal: 30, paddingVertical: 13 },
  headerInner: { width: '100%', maxWidth: 1180, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 },
  headerBrand: { flexShrink: 0 },
  brand: { color: colors.white, fontSize: 15, fontWeight: '800', letterSpacing: 2 },
  subtitle: { color: '#b8c5ce', fontSize: 12, marginTop: 4 },
  mark: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  markText: { color: colors.white, fontWeight: '900', fontSize: 15 },
  webNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexGrow: 1, flexBasis: 270, gap: 6 },
  webNavButton: { minHeight: 42, paddingHorizontal: 15, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  webNavButtonSelected: { backgroundColor: 'rgba(255,255,255,0.15)' },
  webNavLabel: { color: '#b8c5ce', fontSize: 13, fontWeight: '700' },
  webNavLabelSelected: { color: colors.white },
  field: { marginBottom: 12 },
  fieldLabel: { color: '#526370', fontSize: 11, fontWeight: '700', marginBottom: 6 },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#dce3e8', borderRadius: 10, paddingHorizontal: 12, color: colors.ink, fontSize: 14, backgroundColor: '#ffffff' },
  multilineInput: { minHeight: 76, paddingTop: 11, textAlignVertical: 'top' },
  dropdownTrigger: { minHeight: 46, borderWidth: 1, borderColor: '#dce3e8', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownValue: { color: colors.ink, fontSize: 14 },
  dropdownPlaceholder: { color: colors.muted },
  dropdownArrow: { color: colors.muted, fontSize: 10 },
  dropdownMenu: { marginTop: 5, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, overflow: 'hidden' },
  dropdownOption: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#edf0f2' },
  dropdownOptionSelected: { backgroundColor: '#eef3f6' },
  dropdownOptionText: { color: colors.ink, fontSize: 13 },
  dropdownOptionSelectedText: { color: colors.navy, fontWeight: '800' },
  primaryButton: { backgroundColor: colors.orange, minHeight: 50, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  primaryButtonText: { color: colors.white, fontWeight: '800', fontSize: 14 },
  secondaryButton: { minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, flex: 1 },
  secondaryButtonText: { color: colors.navy, fontWeight: '800', fontSize: 14 },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.65 },
  pageHeading: { marginBottom: 20 },
  pageTitle: { color: colors.ink, fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  pageSubtitle: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
