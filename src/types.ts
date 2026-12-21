export interface StationProfile {
  stationName: string;
  address: string;
  phone: string;
  taxId: string;
  currency: string;
  fuelProviderLogoDataUri: string;
  savedFuelProviderLogos: string[];
  savedBankLogos: string[];
  billSideLogos: string[];
}

export interface NewReceipt {
  fuelType: string;
  litres: number;
  unitPrice: number;
  taxAmount: number;
  paymentMethod: string;
  pumpNo: string;
  vehicleType: string;
  vehicle: string;
  customerName: string;
}

export interface ReceiptRecord extends NewReceipt {
  id: number;
  receiptNo: string;
  createdAt: string;
  stationName: string;
  address: string;
  phone: string;
  taxId: string;
  currency: string;
  subtotal: number;
  total: number;
  fipNo: string;
  nozzleNo: string;
}
