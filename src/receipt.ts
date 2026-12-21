import type { ReceiptRecord } from './types';

export function formatMoney(amount: number, currency: string) {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (!/^[A-Z]{3}$/.test(currency)) return safeAmount.toFixed(2);
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function formatUnitPrice(amount: number, currency: string) {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (!/^[A-Z]{3}$/.test(currency)) return safeAmount.toFixed(4);
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(safeAmount);
}

export function getLocalDateInputValue(date = new Date()) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function getLocalTimeInputValue(date = new Date()) {
  return [
    String(date.getHours()).padStart(2, '0'),
    String(date.getMinutes()).padStart(2, '0'),
  ].join(':');
}

export function isValidSaleDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1000) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isValidSaleTime(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function getSaleTimestamp(saleDate: string, saleTime: string) {
  if (!isValidSaleDate(saleDate)) throw new Error('Enter a valid sale date in YYYY-MM-DD format.');
  if (!isValidSaleTime(saleTime)) throw new Error('Enter a valid sale time in 24-hour HH:mm format.');
  const [year, month, day] = saleDate.split('-').map(Number);
  const [hour, minute] = saleTime.split(':').map(Number);
  return new Date(
    year,
    month - 1,
    day,
    hour,
    minute,
  ).toISOString();
}

export function generateInvoiceNumber() {
  const digits = 6 + Math.floor(Math.random() * 3);
  const minimum = 10 ** (digits - 1);
  return String(minimum + Math.floor(Math.random() * 9 * minimum));
}

export function generateDispenserNumber() {
  return String(1 + Math.floor(Math.random() * 8));
}

export function getReceiptPdfFilename(receipt: ReceiptRecord) {
  const createdAt = new Date(receipt.createdAt);
  const receiptNumber = receipt.receiptNo.replace(/[^A-Za-z0-9_-]/g, '') || 'receipt';
  const date = [
    String(createdAt.getFullYear()).padStart(4, '0'),
    String(createdAt.getMonth() + 1).padStart(2, '0'),
    String(createdAt.getDate()).padStart(2, '0'),
  ].join('-');
  return `${receiptNumber}_${date}.pdf`;
}

export function isSafeLogoDataUri(value: string) {
  return /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export function buildReceiptHtml(
  receipt: ReceiptRecord,
  fuelProviderLogoDataUri = '',
  billSideLogos: readonly string[] = [],
) {
  const money = (amount: number) => escapeHtml(formatMoney(amount, receipt.currency));
  const optionalLine = (label: string, value: string) => value
    ? `<div class="row"><span>${label}</span><strong>${escapeHtml(value)}</strong></div>`
    : '';
  const createdAt = new Date(receipt.createdAt);
  const filename = getReceiptPdfFilename(receipt);
  const date = escapeHtml(createdAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }));
  const sideDate = escapeHtml(createdAt.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }));
  const time = escapeHtml(createdAt.toLocaleTimeString(undefined, { hour12: false }));
  const quantity = `${receipt.litres.toFixed(2)} L`;
  const price = `${escapeHtml(formatUnitPrice(receipt.unitPrice, receipt.currency))} / L`;
  const logo = isSafeLogoDataUri(fuelProviderLogoDataUri)
    ? `<img class="logo" src="${escapeHtml(fuelProviderLogoDataUri)}" alt="">`
    : '';
  const sideLogoImages = billSideLogos
    .filter(isSafeLogoDataUri)
    .map((sideLogo) => `<span class="side-logo-slot"><img class="side-logo" src="${escapeHtml(sideLogo)}" alt=""></span>`);
  const sideLogoClass = sideLogoImages.length ? ' with-side-logos' : '';
  const repeatedSideLogoImages = sideLogoImages.length
    ? Array.from({ length: 16 }, (_, index) => `${sideLogoImages[index % sideLogoImages.length]}${index < 15 ? `<span class="side-date-slot"><span class="side-date">${sideDate}</span></span>` : ''}`).join('')
    : '';
  const leftSideLogos = sideLogoImages.length ? `<aside class="side-strip side-strip-left" aria-hidden="true">${repeatedSideLogoImages}</aside>` : '';
  const rightSideLogos = sideLogoImages.length ? `<aside class="side-strip side-strip-right" aria-hidden="true">${repeatedSideLogoImages}</aside>` : '';

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(filename.slice(0, -4))}</title>
  <style>
    * { box-sizing: border-box; }
    @page { size: 76mm auto; margin: 0; }
    html, body { width: 76mm; min-height: 100%; }
    body { margin: 0 auto; padding: 12px; color: #172b3a; font: 13px "Courier New", monospace; }
    .paper-layout { position: relative; display: grid; grid-template-columns: minmax(0, 76mm); align-items: stretch; width: 76mm; max-width: 100%; margin: 0 auto; }
    .with-side-logos { grid-template-columns: 8mm minmax(0, 60mm) 8mm; }
    .receipt { grid-column: 1; min-width: 0; width: 76mm; max-width: 100%; margin: 0; padding: 14px; border: 1px dashed #dfe5e9; }
    .with-side-logos .receipt { grid-column: 2; width: 60mm; padding: 14px 7px; }
    .side-strip { display: none; }
    .with-side-logos .side-strip { position: absolute; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: stretch; width: 8mm; min-height: 0; padding: 2mm 0; overflow: hidden; }
    .with-side-logos .side-strip-left { left: 0; }
    .with-side-logos .side-strip-right { right: 0; }
    .side-logo-slot, .side-date-slot { position: relative; display: flex; flex: 1 1 0; align-items: center; justify-content: center; width: 100%; min-height: 0; overflow: hidden; container-type: size; }
    .side-logo { display: block; flex: 0 0 auto; width: 10mm; height: 10mm; width: min(10mm, 90cqh); height: min(10mm, 90cqh); object-fit: contain; transform: rotate(90deg); }
    .side-date { display: block; flex: 0 0 auto; color: #657580; font: 4px/1 "Courier New", monospace; font-size: min(4px, 16cqh); text-align: center; white-space: nowrap; transform: rotate(90deg); }
    h1 { margin: 0 0 7px; color: #102538; text-align: center; font-size: 17px; }
    .center { margin: 4px 0; color: #586976; text-align: center; font-size: 10px; }
    .logo { display: block; width: 96px; height: 68px; object-fit: contain; margin: 0 auto 10px; }
    .title { margin: 16px 0 12px; text-align: center; font-size: 12px; font-weight: bold; letter-spacing: 1px; }
    .divider { margin: 14px 0; border-top: 1px dashed #aab5bc; }
    .row { display: flex; justify-content: space-between; gap: 18px; margin: 9px 0; }
    .row span { color: #64737e; }
    .row strong { text-align: right; }
    .total { color: #102538; font-size: 17px; }
    .thanks { margin-top: 22px; color: #586976; text-align: center; font-size: 12px; }
    @media print {
      html, body { width: 76mm; }
      body { padding: 0; }
      .paper-layout { width: 76mm; max-width: none; margin: 0; }
      .receipt { border: 0; }
    }
  </style>
</head>
<body>
  <div class="paper-layout${sideLogoClass}">
    ${leftSideLogos}
    <main class="receipt">
    ${logo}
    <h1>${escapeHtml(receipt.stationName)}</h1>
    ${receipt.address ? `<p class="center">${escapeHtml(receipt.address)}</p>` : ''}
    ${receipt.phone ? `<p class="center">Phone: ${escapeHtml(receipt.phone)}</p>` : ''}
    ${receipt.taxId ? `<p class="center">Tax ID: ${escapeHtml(receipt.taxId)}</p>` : ''}
    <div class="divider"></div>
    <div class="title">WELCOME — FUEL SALES RECEIPT</div>
    <div class="row"><span>Receipt no.</span><strong>${escapeHtml(receipt.receiptNo)}</strong></div>
    <div class="row"><span>Date</span><strong>${date}</strong></div>
    <div class="row"><span>Time</span><strong>${time}</strong></div>
    <div class="divider"></div>
    <div class="row"><span>Product</span><strong>${escapeHtml(receipt.fuelType)}</strong></div>
    <div class="row"><span>Rate / Ltr</span><strong>${price}</strong></div>
    <div class="row"><span>Amount</span><strong>${money(receipt.subtotal)}</strong></div>
    <div class="row"><span>Volume</span><strong>${quantity}</strong></div>
    <div class="row"><span>Tax</span><strong>${money(receipt.taxAmount)}</strong></div>
    <div class="row"><span>Mode</span><strong>${escapeHtml(receipt.paymentMethod)}</strong></div>
    ${optionalLine('Pump', receipt.pumpNo)}
    ${optionalLine('FIP No.', receipt.fipNo)}
    ${optionalLine('Nozzle No.', receipt.nozzleNo)}
    ${optionalLine('Vehicle type', receipt.vehicleType)}
    ${optionalLine('Vehicle no.', receipt.vehicle)}
    ${optionalLine('Customer', receipt.customerName)}
    <div class="divider"></div>
    <div class="row total"><strong>TOTAL</strong><strong>${money(receipt.total)}</strong></div>
    <p class="thanks">SAVE FUEL, SAVE MONEY<br>Thank you for fueling with us.</p>
    ${receipt.phone ? `<p class="center">For queries: ${escapeHtml(receipt.phone)}</p>` : ''}
    </main>
    ${rightSideLogos}
  </div>
</body>
</html>`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
