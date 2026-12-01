export type FieldType = 'text' | 'number' | 'textarea' | 'checkbox' | 'password' | 'select' | 'ref';

export interface FieldDef {
  key: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  /** for type 'ref': API endpoint and label field of the referenced entity */
  refEndpoint?: string;
  refLabel?: string;
  col?: number; // bootstrap column width (default 6)
  hint?: string;
}

export interface ColumnDef { key: string; label: string; money?: boolean; bool?: boolean }

export interface MasterConfig {
  path: string;
  title: string;
  endpoint: string;
  icon: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  defaults: Record<string, unknown>;
  adminOnly?: boolean;
  mapPick?: boolean; // show a map to pick latitude / longitude
}

export const MASTERS: MasterConfig[] = [
  {
    path: 'clients', title: 'Clients', endpoint: 'clients', icon: 'bi-people',
    columns: [
      { key: 'name', label: 'Name' }, { key: 'city', label: 'City' }, { key: 'phone', label: 'Phone' },
      { key: 'gstin', label: 'GSTIN' }, { key: 'active', label: 'Active', bool: true },
    ],
    fields: [
      { key: 'name', label: 'Client / Company Name', required: true, col: 12 },
      { key: 'address', label: 'Address', type: 'textarea', col: 12 },
      { key: 'city', label: 'City', col: 4 }, { key: 'state', label: 'State', col: 4 }, { key: 'pincode', label: 'Pincode', col: 4 },
      { key: 'phone', label: 'Phone / WhatsApp' }, { key: 'email', label: 'Email' },
      { key: 'gstin', label: 'GSTIN' }, { key: 'active', label: 'Active', type: 'checkbox' },
    ],
    defaults: { active: true, state: 'Tamil Nadu' },
  },
  {
    path: 'vehicles', title: 'Vehicles', endpoint: 'vehicles', icon: 'bi-truck',
    columns: [
      { key: 'vehicleNumber', label: 'Vehicle No' }, { key: 'vehicleType', label: 'Type' }, { key: 'capacity', label: 'Capacity' },
      { key: 'defaultRent', label: 'Default Rent', money: true }, { key: 'active', label: 'Active', bool: true },
    ],
    fields: [
      { key: 'vehicleNumber', label: 'Vehicle Number', required: true, hint: 'e.g. TN38AB1234' },
      { key: 'vehicleType', label: 'Vehicle Type', hint: 'Tata Ace, 407, 14 ft, 20 ft, Container...' },
      { key: 'capacity', label: 'Capacity' },
      { key: 'defaultRent', label: 'Default Rent per Trip (₹)', type: 'number' },
      { key: 'ratePerKm', label: 'Rate per Km (₹)', type: 'number' },
      { key: 'active', label: 'Active', type: 'checkbox' },
    ],
    defaults: { active: true, defaultRent: 0, ratePerKm: 0 },
  },
  {
    path: 'drivers', title: 'Drivers', endpoint: 'drivers', icon: 'bi-person-badge',
    columns: [
      { key: 'name', label: 'Name' }, { key: 'phone', label: 'Phone' }, { key: 'licenseNumber', label: 'Licence No' },
      { key: 'vehicle.vehicleNumber', label: 'Vehicle' }, { key: 'active', label: 'Active', bool: true },
    ],
    fields: [
      { key: 'name', label: 'Driver Name', required: true }, { key: 'phone', label: 'Phone / WhatsApp' },
      { key: 'licenseNumber', label: 'Licence Number' },
      { key: 'vehicle', label: 'Assigned Vehicle', type: 'ref', refEndpoint: 'vehicles', refLabel: 'vehicleNumber' },
      { key: 'active', label: 'Active', type: 'checkbox' },
    ],
    defaults: { active: true, vehicle: null },
  },
  {
    path: 'places', title: 'Locations', endpoint: 'places', icon: 'bi-geo-alt', mapPick: true,
    columns: [
      { key: 'name', label: 'Name' }, { key: 'address', label: 'Address' }, { key: 'city', label: 'City' },
      { key: 'latitude', label: 'Latitude' }, { key: 'longitude', label: 'Longitude' },
    ],
    fields: [
      { key: 'name', label: 'Location Name', required: true }, { key: 'city', label: 'City' },
      { key: 'address', label: 'Address', type: 'textarea', col: 12 },
      { key: 'latitude', label: 'Latitude', type: 'number' }, { key: 'longitude', label: 'Longitude', type: 'number' },
    ],
    defaults: {},
  },
  {
    path: 'charges', title: 'Charge Rates', endpoint: 'charges', icon: 'bi-currency-rupee',
    columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }, { key: 'defaultAmount', label: 'Default Amount', money: true }],
    fields: [
      { key: 'code', label: 'Code', required: true, hint: 'PACKING, LOADING, UNLOADING, TRACKING, TRANSPORT, LABOUR are used to pre-fill bills' },
      { key: 'name', label: 'Name', required: true },
      { key: 'defaultAmount', label: 'Default Amount (₹)', type: 'number' },
    ],
    defaults: { defaultAmount: 0 },
  },
  {
    path: 'users', title: 'Users', endpoint: 'users', icon: 'bi-shield-lock', adminOnly: true,
    columns: [
      { key: 'username', label: 'Username' }, { key: 'fullName', label: 'Full Name' }, { key: 'role', label: 'Role' },
      { key: 'active', label: 'Active', bool: true },
    ],
    fields: [
      { key: 'username', label: 'Username', required: true }, { key: 'fullName', label: 'Full Name' },
      { key: 'password', label: 'Password', type: 'password', hint: 'Leave empty to keep the current password' },
      { key: 'role', label: 'Role', type: 'select', options: [{ value: 'STAFF', label: 'Staff' }, { value: 'ADMIN', label: 'Admin' }] },
      { key: 'active', label: 'Active', type: 'checkbox' },
    ],
    defaults: { role: 'STAFF', active: true },
  },
];
