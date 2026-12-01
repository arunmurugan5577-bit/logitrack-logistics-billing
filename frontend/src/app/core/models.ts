export type Role = 'ADMIN' | 'STAFF';
export type TaxType = 'INTRA_STATE' | 'INTER_STATE' | 'NONE';
export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'CONVERTED';
export type ShipmentStatus = 'BOOKED' | 'PACKED' | 'LOADED' | 'IN_TRANSIT' | 'UNLOADED' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type PaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CARD';

export interface Ref { id: number }

export interface Client {
  id?: number; name: string; address?: string; city?: string; state?: string; pincode?: string;
  phone?: string; email?: string; gstin?: string; active?: boolean;
}
export interface Vehicle {
  id?: number; vehicleNumber: string; vehicleType?: string; capacity?: string;
  defaultRent?: number; ratePerKm?: number; active?: boolean;
}
export interface Driver {
  id?: number; name: string; phone?: string; licenseNumber?: string; vehicle?: Vehicle | Ref | null; active?: boolean;
}
export interface Place { id?: number; name: string; address?: string; city?: string; latitude?: number; longitude?: number }
export interface ChargeRate { id?: number; code: string; name: string; defaultAmount: number }
export interface AppUser { id?: number; username: string; password?: string; fullName?: string; role: Role; active: boolean }

export interface CompanySettings {
  id?: number; companyName: string; address?: string; phone?: string; email?: string; website?: string;
  gstin?: string; state?: string; defaultGstPercent?: number;
  bankName?: string; bankAccountNumber?: string; bankIfsc?: string; bankBranch?: string; upiId?: string;
  termsAndConditions?: string; logoDataUrl?: string | null;
}

export interface Quotation {
  id?: number; quotationNumber?: string; quotationDate?: string; validUntil?: string;
  client: Client | Ref | null;
  fromPlace?: string; toPlace?: string; vehicleType?: string; materialDescription?: string;
  vehicleRent: number; labourCharge: number; materialCost: number;
  otherChargesLabel?: string; otherCharges: number; discount: number;
  taxType: TaxType; gstPercent: number;
  subtotal?: number; taxableAmount?: number; cgst?: number; sgst?: number; igst?: number; roundOff?: number; grandTotal?: number;
  status?: QuotationStatus; notes?: string;
}

export interface Shipment {
  id?: number; bookingNumber?: string; trackingNumber?: string;
  client: Client | Ref | null; quotation?: Quotation | Ref | null;
  fromPlace?: string; fromLat?: number | null; fromLng?: number | null;
  toPlace?: string; toLat?: number | null; toLng?: number | null;
  vehicle?: Vehicle | Ref | null; driver?: Driver | Ref | null;
  materialDescription?: string; quantity?: string; weight?: string;
  pickupDate?: string; expectedDeliveryDate?: string;
  status?: ShipmentStatus;
  currentLat?: number; currentLng?: number; currentSpeed?: number; lastLocationAt?: string; tripActive?: boolean;
  notes?: string; createdAt?: string;
}

export interface ShipmentEvent { id: number; status: ShipmentStatus; remarks?: string; eventTime: string }
export interface RoutePoint { lat: number; lng: number; at: string }

export interface Invoice {
  id?: number; invoiceNumber?: string; invoiceDate?: string; dueDate?: string;
  client: Client | Ref | null; shipment?: Shipment | Ref | null; quotation?: Quotation | Ref | null;
  fromPlace?: string; toPlace?: string; vehicleNumber?: string; materialDescription?: string; quantity?: string; weight?: string;
  packingCharge: number; loadingCharge: number; unloadingCharge: number; transportCharge: number; trackingCharge: number;
  labourCharge: number; materialCost: number; otherChargesLabel?: string; otherCharges: number; discount: number;
  taxType: TaxType; gstPercent: number;
  subtotal?: number; taxableAmount?: number; cgst?: number; sgst?: number; igst?: number; roundOff?: number; grandTotal?: number;
  paidAmount?: number; balanceAmount?: number; paymentStatus?: PaymentStatus; cancelled?: boolean; notes?: string;
}

export interface Payment { id: number; paymentDate: string; amount: number; mode: PaymentMode; reference?: string; remarks?: string }

export interface LivePosition {
  shipmentId: number; trackingNumber: string; bookingNumber: string;
  latitude: number | null; longitude: number | null; speed: number | null; at: string | null;
  status: ShipmentStatus; tripActive: boolean;
  vehicleNumber?: string; driverName?: string; clientName?: string; fromPlace?: string; toPlace?: string;
}

export interface TrackingView {
  trackingNumber: string; bookingNumber: string; status: ShipmentStatus;
  fromPlace?: string; fromLat?: number; fromLng?: number; toPlace?: string; toLat?: number; toLng?: number;
  currentLat?: number; currentLng?: number; currentSpeed?: number; lastLocationAt?: string; tripActive: boolean;
  vehicleNumber?: string; vehicleType?: string; driverName?: string; driverPhone?: string;
  materialDescription?: string; quantity?: string; pickupDate?: string; expectedDeliveryDate?: string; clientName?: string;
  events: { status: ShipmentStatus; remarks?: string; eventTime: string }[];
  route: RoutePoint[];
}

export interface DriverTripView {
  bookingNumber: string; trackingNumber: string; status: ShipmentStatus; tripActive: boolean;
  fromPlace?: string; toPlace?: string; vehicleNumber?: string; driverName?: string;
  clientName?: string; clientPhone?: string; materialDescription?: string; quantity?: string;
}

export interface DashboardStats {
  quotationsThisMonth: number; pendingQuotations: number; bookingsToday: number; activeShipments: number;
  inTransit: number; deliveredThisMonth: number; revenueThisMonth: number; revenueToday: number;
  outstanding: number; unpaidInvoices: number; last6Months: { month: string; amount: number }[];
}

export interface ReportTable { title: string; headers: string[]; rows: (string | number)[][]; totals: (string | number)[] }

export const SHIPMENT_FLOW: ShipmentStatus[] = ['BOOKED', 'PACKED', 'LOADED', 'IN_TRANSIT', 'UNLOADED', 'DELIVERED'];

export const STATUS_LABEL: Record<string, string> = {
  BOOKED: 'Booked', PACKED: 'Packed', LOADED: 'Loaded', IN_TRANSIT: 'In Transit', UNLOADED: 'Unloaded',
  DELIVERED: 'Delivered', CANCELLED: 'Cancelled', DRAFT: 'Draft', SENT: 'Sent', ACCEPTED: 'Accepted',
  REJECTED: 'Rejected', CONVERTED: 'Booked', UNPAID: 'Unpaid', PARTIAL: 'Partially Paid', PAID: 'Paid',
};

export const TAX_TYPES: { value: TaxType; label: string }[] = [
  { value: 'INTRA_STATE', label: 'CGST + SGST (same state)' },
  { value: 'INTER_STATE', label: 'IGST (other state)' },
  { value: 'NONE', label: 'No GST' },
];

/** Same rule as the backend BillCalculator, used for instant on-screen totals. */
export function calcTotals(charges: (number | null | undefined)[], discount: number, gstPercent: number, taxType: TaxType) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const subtotal = r2(charges.reduce<number>((a, b) => a + (Number(b) || 0), 0));
  const taxable = Math.max(0, r2(subtotal - (Number(discount) || 0)));
  const tax = taxType === 'NONE' ? 0 : r2((taxable * (Number(gstPercent) || 0)) / 100);
  let cgst = 0, sgst = 0, igst = 0;
  if (taxType === 'INTRA_STATE') { cgst = r2(tax / 2); sgst = r2(tax - cgst); }
  else if (taxType === 'INTER_STATE') { igst = tax; }
  const raw = r2(taxable + tax);
  const grandTotal = Math.round(raw);
  return { subtotal, taxable, cgst, sgst, igst, roundOff: r2(grandTotal - raw), grandTotal };
}

export function nameOf(x: unknown, key = 'name'): string {
  return x && typeof x === 'object' && key in (x as object) ? String((x as Record<string, unknown>)[key] ?? '') : '';
}
