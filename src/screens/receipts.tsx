import { useEffect, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLedger } from '../ledger-context';
import { PageHeading, colors, uiStyles } from '../components/ui';
import { formatMoney } from '../receipt';
import type { ReceiptRecord } from '../types';

export default function ReceiptsScreen() {
  const router = useRouter();
  const { receiptsRevision, searchReceipts: findReceipts, deleteReceipts, refreshReceipts } = useLedger();
  const [search, setSearch] = useState('');
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedReceiptIds, setSelectedReceiptIds] = useState<Set<number>>(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    findReceipts(search).then((items) => {
      if (active) setReceipts(items);
    }).catch((error: unknown) => {
      Alert.alert('Could not load receipts', error instanceof Error ? error.message : 'Unexpected error.');
    });
    return () => {
      active = false;
    };
  }, [findReceipts, search, receiptsRevision]);

  function toggleSelectedReceipt(id: number) {
    setSelectedReceiptIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function performDelete(ids: number[]) {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteReceipts(ids);
      refreshReceipts();
      setSelectedReceiptIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete selected bills.');
    } finally {
      setDeleting(false);
    }
  }

  function confirmDelete() {
    const ids = [...selectedReceiptIds];
    if (!ids.length || deleting) return;
    const message = `Delete ${ids.length} selected bill${ids.length === 1 ? '' : 's'}? This cannot be undone.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void performDelete(ids);
      return;
    }
    Alert.alert('Delete selected bills?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void performDelete(ids) },
    ]);
  }

  function cancelSelection() {
    setSelectionMode(false);
    setSelectedReceiptIds(new Set());
    setDeleteError('');
  }

  return (
    <View style={uiStyles.screen}>
      <View style={[uiStyles.receiptsContent, Platform.OS !== 'web' && { padding: 18 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20 }}>
          <PageHeading title="Receipts" subtitle="Search all saved sales." />
          <View style={uiStyles.countBadge}>
            <Text style={uiStyles.countBadgeText}>{receipts.length}</Text>
          </View>
        </View>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search number, fuel, customer or vehicle"
          placeholderTextColor={colors.muted}
          style={uiStyles.searchInput}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel="Search saved receipts"
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <Text style={{ color: colors.muted, fontSize: 11 }}>
            {selectionMode ? `${selectedReceiptIds.size} selected` : 'Select one or more bills to delete.'}
          </Text>
          {selectionMode ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable onPress={cancelSelection} style={uiStyles.selectionButton} accessibilityRole="button">
                <Text style={uiStyles.selectionButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={confirmDelete}
                disabled={!selectedReceiptIds.size || deleting}
                style={[uiStyles.deleteButton, (!selectedReceiptIds.size || deleting) && uiStyles.deleteButtonDisabled]}
                accessibilityRole="button"
              >
                <Text style={uiStyles.deleteButtonText}>{deleting ? 'Deleting...' : `Delete selected (${selectedReceiptIds.size})`}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => setSelectionMode(true)}
              style={uiStyles.selectionButton}
              accessibilityRole="button"
            >
              <Text style={uiStyles.selectionButtonText}>Select bills</Text>
            </Pressable>
          )}
        </View>
        {deleteError ? (
          <View style={uiStyles.infoCard} accessibilityRole="alert">
            <Text style={uiStyles.infoTitle}>Bills not deleted</Text>
            <Text style={uiStyles.infoText}>{deleteError}</Text>
          </View>
        ) : null}
        <FlatList
          data={receipts}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={receipts.length ? uiStyles.listContent : uiStyles.emptyList}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={uiStyles.emptyState}>
              <Text style={uiStyles.emptyTitle}>{search ? 'No matching receipts' : 'No sales recorded yet'}</Text>
              <Text style={uiStyles.emptyText}>{search ? 'Try another search.' : 'Your saved fuel sales will appear here.'}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => selectionMode
                ? toggleSelectedReceipt(item.id)
                : router.push({ pathname: '/receipt', params: { id: String(item.id) } })}
              style={[uiStyles.receiptRow, selectedReceiptIds.has(item.id) && uiStyles.receiptRowSelected]}
              accessibilityRole={selectionMode ? 'checkbox' : 'button'}
              accessibilityState={selectionMode ? { checked: selectedReceiptIds.has(item.id) } : undefined}
            >
              <View style={uiStyles.receiptRowMain}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {selectionMode ? (
                    <Text style={{ color: colors.navy, fontSize: 18, fontWeight: '800' }}>
                      {selectedReceiptIds.has(item.id) ? '☑' : '☐'}
                    </Text>
                  ) : null}
                  <Text style={uiStyles.receiptNo}>{item.receiptNo}</Text>
                </View>
                <Text style={uiStyles.receiptMeta}>{item.fuelType}  ·  {item.litres.toFixed(2)} L  ·  {item.vehicleType || 'Vehicle unspecified'}</Text>
                <Text style={uiStyles.receiptDate}>{new Date(item.createdAt).toLocaleString()}</Text>
              </View>
              <View style={uiStyles.receiptRowEnd}>
                <Text style={uiStyles.receiptTotal}>{formatMoney(item.total, item.currency)}</Text>
                <Text style={{ color: colors.orange, fontSize: 9, letterSpacing: 1, fontWeight: '900', marginTop: 6 }}>VIEW</Text>
              </View>
            </Pressable>
          )}
        />
      </View>
    </View>
  );
}
