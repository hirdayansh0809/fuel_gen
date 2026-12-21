import { StatusBar } from 'expo-status-bar';
import { LedgerProvider } from '../ledger-provider';
import { RootNavigator } from '../components/root-navigator';

export default function RootLayout() {
  return (
    <LedgerProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </LedgerProvider>
  );
}
