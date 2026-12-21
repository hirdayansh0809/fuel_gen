import { Platform } from 'react-native';
import * as Print from 'expo-print';

export async function printReceiptHtml(html: string) {
  if (Platform.OS !== 'web') {
    await Print.printAsync({ html });
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Allow pop-ups to print or save this receipt.');
  printWindow.onload = () => {
    printWindow.focus();
    printWindow.print();
  };
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
