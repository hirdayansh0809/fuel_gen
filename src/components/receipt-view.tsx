import { Image, Text, View } from 'react-native';
import { useState } from 'react';
import type { ReceiptRecord } from '../types';
import { buildReceiptHtml, formatMoney, formatUnitPrice, isSafeLogoDataUri } from '../receipt';
import { uiStyles } from './ui';

export function ReceiptDetails({
  receipt,
  fuelProviderLogoDataUri = '',
  billSideLogos = [],
}: {
  receipt: ReceiptRecord;
  fuelProviderLogoDataUri?: string;
  billSideLogos?: string[];
}) {
  const sideLogos = billSideLogos.filter(isSafeLogoDataUri);
  const sideDate = new Date(receipt.createdAt).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
  const [patternCellHeight, setPatternCellHeight] = useState(0);
  const repeatedSideLogos = sideLogos.length
    ? Array.from({ length: 16 }, (_, index) => sideLogos[index % sideLogos.length]!)
    : [];
  const renderSidePattern = (side: 'left' | 'right') => repeatedSideLogos.map((logo, index) => (
    <View
      key={`${side}-${index}`}
      style={[uiStyles.receiptPreviewPatternItem, { flex: index < repeatedSideLogos.length - 1 ? 2 : 1 }]}
    >
      <View style={uiStyles.receiptPreviewLogoSlot}>
        <Image
          source={{ uri: logo }}
          style={[
            uiStyles.receiptPreviewLogo,
            { width: Math.max(1, patternCellHeight * 0.9), height: Math.max(1, patternCellHeight * 0.9) },
          ]}
          resizeMode="contain"
        />
      </View>
      {index < repeatedSideLogos.length - 1 ? (
        <View style={uiStyles.receiptPreviewDateSlot}>
          <Text
            numberOfLines={1}
            style={[
              uiStyles.receiptPreviewSideDate,
              {
                fontSize: Math.max(3, Math.min(6, patternCellHeight * 0.16)),
                lineHeight: Math.max(4, Math.min(7, patternCellHeight * 0.18)),
              },
            ]}
          >
            {sideDate}
          </Text>
        </View>
      ) : null}
    </View>
  ));
  return (
    <View
      style={uiStyles.receiptPreviewLayout}
      onLayout={({ nativeEvent }) => {
        const nextCellHeight = nativeEvent.layout.height / (repeatedSideLogos.length * 2 - 1);
        setPatternCellHeight((current) => Math.abs(current - nextCellHeight) < 0.5 ? current : nextCellHeight);
      }}
    >
      {sideLogos.length ? (
        <View style={uiStyles.receiptPreviewStrip}>
          {renderSidePattern('left')}
        </View>
      ) : null}
      <View style={uiStyles.receiptPreviewContent}>
        {isSafeLogoDataUri(fuelProviderLogoDataUri) ? (
          <Image source={{ uri: fuelProviderLogoDataUri }} style={{ width: 82, height: 58, alignSelf: 'center', marginBottom: 9 }} resizeMode="contain" />
        ) : null}
        <Text style={uiStyles.paperStation}>{receipt.stationName}</Text>
        {!!receipt.address && <Text style={uiStyles.paperSmall}>{receipt.address}</Text>}
        {!!receipt.phone && <Text style={uiStyles.paperSmall}>Phone: {receipt.phone}</Text>}
        {!!receipt.taxId && <Text style={uiStyles.paperSmall}>Tax ID: {receipt.taxId}</Text>}
        <View style={uiStyles.paperDivider} />
        <Text style={uiStyles.paperTitle}>FUEL SALES RECEIPT</Text>
        <ReceiptLine label="Receipt no." value={receipt.receiptNo} />
        <ReceiptLine label="Date" value={new Date(receipt.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} />
        <ReceiptLine label="Time" value={new Date(receipt.createdAt).toLocaleTimeString(undefined, { hour12: false })} />
        <View style={uiStyles.paperDivider} />
        <ReceiptLine label="Product" value={receipt.fuelType} />
        <ReceiptLine label="Rate / Ltr" value={formatUnitPrice(receipt.unitPrice, receipt.currency)} />
        <ReceiptLine label="Amount" value={formatMoney(receipt.subtotal, receipt.currency)} />
        <ReceiptLine label="Volume" value={`${receipt.litres.toFixed(2)} L`} />
        <ReceiptLine label="Tax" value={formatMoney(receipt.taxAmount, receipt.currency)} />
        <ReceiptLine label="Mode" value={receipt.paymentMethod} />
        {!!receipt.pumpNo && <ReceiptLine label="Pump" value={receipt.pumpNo} />}
        {!!receipt.fipNo && <ReceiptLine label="FIP No." value={receipt.fipNo} />}
        {!!receipt.nozzleNo && <ReceiptLine label="Nozzle No." value={receipt.nozzleNo} />}
        {!!receipt.vehicleType && <ReceiptLine label="Vehicle type" value={receipt.vehicleType} />}
        {!!receipt.vehicle && <ReceiptLine label="Vehicle no." value={receipt.vehicle} />}
        {!!receipt.customerName && <ReceiptLine label="Customer" value={receipt.customerName} />}
        <View style={uiStyles.paperDivider} />
        <ReceiptLine label="TOTAL" value={formatMoney(receipt.total, receipt.currency)} strong />
        <Text style={uiStyles.paperThanks}>Thank you for your purchase</Text>
      </View>
      {sideLogos.length ? (
        <View style={uiStyles.receiptPreviewStrip}>
          {renderSidePattern('right')}
        </View>
      ) : null}
    </View>
  );
}

function ReceiptLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={uiStyles.paperLine}>
      <Text style={[uiStyles.paperLineLabel, strong && uiStyles.paperStrong]}>{label}</Text>
      <Text style={[uiStyles.paperLineValue, strong && uiStyles.paperStrong]}>{value}</Text>
    </View>
  );
}

export { buildReceiptHtml, isSafeLogoDataUri };
