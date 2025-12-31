
export interface CustomField {
  id: string;
  label: string;
  amount: number;
}

export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  color: string; // generic color class or hex
}

export interface Medicine {
  id: string;
  name: string;
  time: string; // e.g. "08:00"
  instruction: 'Before Food' | 'After Food' | 'Empty Stomach';
  duration?: string; // How many days
  startDate?: string; // ISO String
  type: 'tablet' | 'capsule' | 'syrup' | 'injection' | 'drops';
  color: string; // hex or tailwind class
  dosage: string;
  unit: string;
}

export interface Tenant {
  id: string;
  name: string;
  phone: string;
  unitId: string; // Acts as House No now
  meterNumber?: string;
  rentAmount: number;
  advance: number;
  entryDate: string;
  startMeterReading?: number;
  currentMeterReading?: number;
  unitPrice?: number;
  occupation?: string;
  idImage?: string;
  idBackImage?: string;
  profileImage?: string;
  customFields?: CustomField[];
  due: number;
  status: 'Active' | 'Left' | 'Archived';
  reminderDate?: string;
  garbageBill?: number;
}

export interface Unit {
  id: string;
  name: string;
  meterNumber: string;
  currentMeterReading: number;
  status: 'occupied' | 'vacant' | 'maintenance';
}

export interface Bill {
  id: string;
  tenantId: string;
  date: string;
  month: string;
  rentAmount: number;
  prevMeter: number;
  currMeter: number;
  unitPrice: number;
  electricityBill: number;
  totalAmount: number;
  paidAmount: number;
  isPaid: boolean;
  meterImage?: string;
}

export interface UserProfile {
  uid?: string;
  name: string;
  email: string;
  photo?: string;
  isLoggedIn: boolean;
  language: 'en' | 'bn';
  lastSync?: number;
}

export interface DeveloperProfile {
  name: string;
  phone: string;
  email: string;
  photo?: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  date: string;
  category: 'Repair' | 'Utility' | 'Paint' | 'Salary' | 'Other';
  note?: string;
}

export type Page = 'dashboard' | 'tenants' | 'form' | 'units' | 'search' | 'settings' | 'todos' | 'services' | 'expenses' | 'tools';

export type ServiceCategory = 'Emergency' | 'Mason' | 'Electrician' | 'Plumber' | 'Painter' | 'Gas' | 'Other';

export interface ServiceContact {
  id: string;
  name: string;
  phone: string;
  category: ServiceCategory;
  isEmergency?: boolean;
}

export interface WeatherData {
  temp: number;
  humidity?: number;
  condition?: string;
  isNight: boolean;
  code: number;
  loading: boolean;
}

export interface AppData {
  tenants: Tenant[];
  units: Unit[];
  bills: Bill[];
  todos: Todo[];
  expenses: Expense[]; 
  serviceContacts: ServiceContact[]; 
  medicines?: Medicine[];
  notepad?: string; 
  settings: AppSettings;
}

export interface AppSettings {
  unitPrice: number;
  waterFixed: number;
  gasFixed: number;
  serviceFixed: number;
  energyLimit?: number;
  rentPaymentDeadline?: number;
  theme: 'neon' | 'light';
  closingDate: number; 
  security: {
    pin: string;
    isEnabled: boolean;
    lockTimerMinutes: number;
  };
  owner: UserProfile;
  developer: DeveloperProfile;
}
