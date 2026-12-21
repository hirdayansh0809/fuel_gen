import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export async function saveReceiptPdf(html: string, filename: string) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('PDF sharing is not available on this device.');
  }

  const { uri } = await Print.printToFileAsync({ html });
  const source = new File(uri);
  const destination = new File(Paths.cache, filename);
  if (destination.exists) destination.delete();
  await source.move(destination);

  await Sharing.shareAsync(destination.uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Save ${filename}`,
    UTI: '.pdf',
  });
}
