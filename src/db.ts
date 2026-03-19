import Dexie, { type Table } from 'dexie';

export interface DailyEntry {
  id?: number;
  date: string; // ISO YYYY-MM-DD
  shift: 'A Shift' | 'B Shift' | 'C Shift';
  staffName: string;
  ownerName: string;
  dutyAttended: boolean;
  tankNumber: string;
  nozzleNumber?: string;
  fuelType: 'Petrol' | 'Diesel' | 'Power Petrol';
  startingReading: number;
  closingReading: number;
  litersSold: number;
  rate: number;
  salesAmount: number;
  cashPayment: number;
  onlinePayment: number;
  upiPayment: number;
  cardPayment: number;
  creditPayment: number;
  totalPayment: number;
  finalStatus: 'Plus' | 'Minus' | 'Matched';
  difference: number;
  notes?: string;
  timestamp: number;
}

export interface AppSettings {
  id?: number;
  pumpName: string;
  ownerName: string;
  mobileNumber: string;
  defaultPetrolRate: number;
  defaultDieselRate: number;
  defaultPowerPetrolRate: number;
  enableVoiceSummary: boolean;
  printHeaderText: string;
  signatureName: string;
  theme: 'light' | 'dark';
  dateFormat: string;
}

export class PetrolPumpDB extends Dexie {
  entries!: Table<DailyEntry>;
  settings!: Table<AppSettings>;

  constructor() {
    super('PetrolPumpDB');
    this.version(1).stores({
      entries: '++id, date, shift, staffName, tankNumber, fuelType, timestamp',
      settings: '++id'
    });
  }
}

export const db = new PetrolPumpDB();

export async function initSettings() {
  const count = await db.settings.count();
  if (count === 0) {
    await db.settings.add({
      pumpName: 'My Petrol Pump',
      ownerName: 'Owner Name',
      mobileNumber: '',
      defaultPetrolRate: 0.00,
      defaultDieselRate: 0.00,
      defaultPowerPetrolRate: 0.00,
      enableVoiceSummary: true,
      printHeaderText: 'DAILY SALES REPORT',
      signatureName: 'Authorized Signatory',
      theme: 'light',
      dateFormat: 'DD-MM-YYYY'
    });
  }
}
