import { format } from 'date-fns';

export const formatCurrency = (amount: number) => {
  const safeAmount = isNaN(amount) ? 0 : amount;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(safeAmount);
};

export const safeNumber = (val: any): number => {
  if (val === null || val === undefined || val === '') return 0;
  const parsed = typeof val === 'string' ? parseFloat(val.trim()) : val;
  return isNaN(parsed) ? 0 : parsed;
};

export const calculateEntryAmount = (entry: any, settings?: any) => {
  const liters = safeNumber(entry.litersSold);
  if (liters <= 0) return 0;
  
  // Use entry's rate if it's valid (> 0)
  let rate = safeNumber(entry.rate);
  
  // If rate is missing or 0, try to get from settings or use hardcoded defaults
  if (rate <= 0) {
    if (settings) {
      if (entry.fuelType === 'Petrol') rate = safeNumber(settings.defaultPetrolRate);
      else if (entry.fuelType === 'Diesel') rate = safeNumber(settings.defaultDieselRate);
      else if (entry.fuelType === 'Power Petrol') rate = safeNumber(settings.defaultPowerPetrolRate);
    }
  }
  
  return liters * rate;
};

export const formatDate = (date: string | Date) => {
  try {
    return format(new Date(date), 'dd-MM-yyyy');
  } catch (err) {
    return 'Invalid Date';
  }
};

export const speakEnglish = (text: string) => {
  if (!('speechSynthesis' in window)) {
    console.error('Text-to-speech not supported');
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 1.0;
  
  const voices = window.speechSynthesis.getVoices();
  const englishVoice = voices.find(v => v.lang.includes('en'));
  if (englishVoice) utterance.voice = englishVoice;

  window.speechSynthesis.speak(utterance);
};

export const translations = {
  en: {
    appName: 'Petrol Pump Daily Record',
    dashboard: 'Dashboard',
    addEntry: 'Add Entry',
    history: 'History',
    reports: 'Reports',
    settings: 'Settings',
    todaySales: 'Today\'s Sales',
    petrol: 'Petrol',
    diesel: 'Diesel',
    powerPetrol: 'Power Petrol',
    totalAmount: 'Total Amount',
    date: 'Date',
    staffName: 'Staff Name',
    tankNo: 'Tank Number',
    fuelType: 'Fuel Type',
    startingReading: 'Starting Reading',
    closingReading: 'Closing Reading',
    rate: 'Rate',
    liters: 'Liters',
    payment: 'Payment',
    cash: 'Cash',
    online: 'Online',
    upi: 'UPI',
    card: 'Card',
    credit: 'Credit',
    save: 'Save Record',
    print: 'Print',
    voiceReport: 'Voice Report',
    summary: 'Summary',
    mismatch: 'Mismatch',
    dutyAttended: 'Duty Attended?',
    yes: 'Yes',
    no: 'No',
    shift: 'Shift',
    shiftA: 'A Shift',
    shiftB: 'B Shift',
    shiftC: 'C Shift',
    notes: 'Notes',
    adjustment: 'Adjustment',
    plus: 'Plus (+)',
    minus: 'Minus (-)',
    none: 'None',
    finalAmount: 'Final Amount',
    success: 'Record saved successfully',
    errorReading: 'Closing reading cannot be less than starting reading',
    login: 'Login',
    pin: 'Enter PIN',
    owner: 'Owner',
    staff: 'Staff',
    backup: 'Backup',
    restore: 'Restore'
  }
};
