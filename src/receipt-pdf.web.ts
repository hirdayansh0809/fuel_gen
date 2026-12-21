import { printReceiptHtml } from './receipt-print';

export async function saveReceiptPdf(html: string, _filename: string) {
  await printReceiptHtml(html);
}
