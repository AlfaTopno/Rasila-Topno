import React, { useState, useEffect, useMemo, useRef } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { 
  Plus, History, Home, FileText, 
  Mic, LogIn, ChevronRight, Save, Trash2, Printer, Share2,
  AlertCircle, CheckCircle2, User, Fuel, CreditCard, Wallet,
  Smartphone, Banknote, ArrowUpRight, ArrowDownRight, Menu, X, Edit2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { db, initSettings, DailyEntry, AppSettings } from './db';
import { formatCurrency, formatDate, speakEnglish, translations, safeNumber, calculateEntryAmount } from './utils';
import { generateDailyPDF, generateReportPDF } from './pdfUtils';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- UI Components ---

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const Card = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
  <div className={cn("bg-white rounded-2xl p-4 card-shadow border border-slate-100", className)} {...props}>
    {children}
  </div>
);

const Button = ({ 
  children, 
  onClick, 
  variant = 'primary', 
  className, 
  disabled,
  type = 'button'
}: { 
  children: React.ReactNode; 
  onClick?: () => void; 
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) => {
  const variants = {
    primary: 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95',
    secondary: 'bg-blue-600 text-white hover:bg-blue-700 active:scale-95',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 active:scale-95',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100',
    outline: 'bg-transparent border border-slate-200 text-slate-700 hover:bg-slate-50'
  };

  return (
    <button 
      type={type}
      onClick={onClick} 
      disabled={disabled}
      className={cn(
        "flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium transition-all duration-200 disabled:opacity-50 disabled:scale-100",
        variants[variant],
        className
      )}
    >
      {children}
    </button>
  );
};

const Input = ({ 
  label, 
  value, 
  onChange, 
  type = 'text', 
  placeholder, 
  required,
  error,
  className
}: { 
  label: string; 
  value: any; 
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  className?: string;
}) => (
  <div className={cn("flex flex-col gap-1.5", className)}>
    <label className="text-sm font-semibold text-slate-600 ml-1">{label} {required && '*'}</label>
    <input 
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      className={cn(
        "px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all bg-slate-50/50",
        error && "border-rose-500 focus:ring-rose-500/20 focus:border-rose-500"
      )}
    />
    {error && <span className="text-xs text-rose-500 ml-1 font-medium">{error}</span>}
  </div>
);

const Select = ({ 
  label, 
  value, 
  onChange, 
  options,
  className
}: { 
  label: string; 
  value: string; 
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: { label: string; value: string }[];
  className?: string;
}) => (
  <div className={cn("flex flex-col gap-1.5", className)}>
    <label className="text-sm font-semibold text-slate-600 ml-1">{label}</label>
    <select 
      value={value}
      onChange={onChange}
      className="px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all bg-slate-50/50 appearance-none"
    >
      {options.map(opt => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  </div>
);

// --- Hooks ---

function useDB<T>(query: () => Promise<T>, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = async () => {
    try {
      const result = await query();
      setData(result);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Simple polling for "live" updates since we don't have dexie-react-hook
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, deps);

  return { data, loading, error, refresh: fetchData };
}

// --- Screens ---

const Dashboard = () => {
  const navigate = useNavigate();
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data: entries } = useDB(() => db.entries.where('date').equals(today).toArray(), []);
  const { data: settings } = useDB(() => db.settings.toCollection().first(), []);

  const stats = useMemo(() => {
    if (!entries) return { petrol: 0, diesel: 0, powerPetrol: 0, total: 0 };
    return entries.reduce((acc, curr) => {
      const amount = calculateEntryAmount(curr, settings);
      if (curr.fuelType === 'Petrol') acc.petrol += curr.litersSold;
      if (curr.fuelType === 'Diesel') acc.diesel += curr.litersSold;
      if (curr.fuelType === 'Power Petrol') acc.powerPetrol += curr.litersSold;
      acc.total += amount;
      return acc;
    }, { petrol: 0, diesel: 0, powerPetrol: 0, total: 0 });
  }, [entries, settings]);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-slate-800">Hello, {settings?.ownerName || 'Owner'}</h1>
        <p className="text-slate-500 font-medium">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Link to="/history?fuel=Petrol" className="flex flex-col items-center justify-center text-center p-3 bg-white rounded-2xl border border-slate-100 shadow-sm active:scale-95 transition-all">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Petrol</p>
          <p className="text-lg font-bold text-emerald-600 mt-1">{stats.petrol.toFixed(1)}L</p>
        </Link>
        <Link to="/history?fuel=Diesel" className="flex flex-col items-center justify-center text-center p-3 bg-white rounded-2xl border border-slate-100 shadow-sm active:scale-95 transition-all">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Diesel</p>
          <p className="text-lg font-bold text-blue-600 mt-1">{stats.diesel.toFixed(1)}L</p>
        </Link>
        <Link to="/history?fuel=Power Petrol" className="flex flex-col items-center justify-center text-center p-3 bg-white rounded-2xl border border-slate-100 shadow-sm active:scale-95 transition-all">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Power</p>
          <p className="text-lg font-bold text-amber-600 mt-1">{stats.powerPetrol.toFixed(1)}L</p>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Link to="/add" className="col-span-2">
          <Button className="w-full py-6 text-lg shadow-lg shadow-emerald-500/20">
            <Plus className="w-6 h-6" /> Add New Entry
          </Button>
        </Link>
        <Link to="/history">
          <Button variant="outline" className="w-full flex-col py-4 h-auto gap-2">
            <History className="w-6 h-6 text-blue-600" /> History
          </Button>
        </Link>
        <Link to="/reports">
          <Button variant="outline" className="w-full flex-col py-4 h-auto gap-2">
            <FileText className="w-6 h-6 text-amber-600" /> Reports
          </Button>
        </Link>
      </div>

      <section className="mt-2">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800">Recent Entries</h3>
          <Link to="/history" className="text-sm font-semibold text-emerald-600">View All</Link>
        </div>
        <div className="flex flex-col gap-3">
          {entries?.slice(0, 3).map(entry => (
            <Card 
              key={entry.id} 
              className="flex justify-between items-center py-3 cursor-pointer active:scale-[0.98] transition-all hover:bg-slate-50 border-slate-100"
              onClick={() => navigate(`/history?fuel=${encodeURIComponent(entry.fuelType)}&shift=${encodeURIComponent(entry.shift)}&tank=${encodeURIComponent(entry.tankNumber)}`)}
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center",
                  entry.fuelType === 'Petrol' ? "bg-emerald-100 text-emerald-600" :
                  entry.fuelType === 'Diesel' ? "bg-blue-100 text-blue-600" : "bg-amber-100 text-amber-600"
                )}>
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-800">{entry.fuelType}</p>
                  <p className="text-xs text-slate-500 font-medium">{entry.shift} • {entry.tankNumber}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-800">{formatCurrency(calculateEntryAmount(entry, settings))}</p>
                <p className="text-xs text-slate-400 font-medium">{entry.litersSold.toFixed(2)} L</p>
              </div>
            </Card>
          ))}
          {entries?.length === 0 && (
            <div className="text-center py-8 text-slate-400 font-medium">
              No entries for today
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

const AddEntry = ({ showToast }: { showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const [step, setStep] = useState(1);
  const [rateInput, setRateInput] = useState('0.00');
  const [formData, setFormData] = useState<Partial<DailyEntry>>({
    date: format(new Date(), 'yyyy-MM-dd'),
    shift: 'A Shift',
    fuelType: 'Petrol',
    dutyAttended: true,
    rate: 0,
    cashPayment: 0,
    onlinePayment: 0,
    upiPayment: 0,
    cardPayment: 0,
    creditPayment: 0,
  });

  const { data: settings } = useDB(() => db.settings.toCollection().first(), []);

  // Default rates states
  const [petrolRateDefault, setPetrolRateDefault] = useState('0.00');
  const [dieselRateDefault, setDieselRateDefault] = useState('0.00');
  const [powerRateDefault, setPowerRateDefault] = useState('0.00');

  const isInitialized = useRef(false);

  // Load entry for editing or set defaults for new entry
  useEffect(() => {
    if (editId) {
      db.entries.get(Number(editId)).then(entry => {
        if (entry) {
          setFormData(entry);
          setRateInput(entry.rate.toFixed(2));
        }
      });
    } else if (settings && !isInitialized.current) {
      setPetrolRateDefault(settings.defaultPetrolRate.toFixed(2));
      setDieselRateDefault(settings.defaultDieselRate.toFixed(2));
      setPowerRateDefault(settings.defaultPowerPetrolRate.toFixed(2));

      // For new entry, set initial rate from settings based on default fuel type
      let initialRate = settings.defaultPetrolRate;
      if (formData.fuelType === 'Diesel') initialRate = settings.defaultDieselRate;
      if (formData.fuelType === 'Power Petrol') initialRate = settings.defaultPowerPetrolRate;
      
      setFormData(prev => ({ ...prev, rate: initialRate }));
      setRateInput(initialRate.toFixed(2));
      isInitialized.current = true;
    }
  }, [editId, settings]);

  // Sync current rate when default rates change (for new entries)
  // ONLY sync if the user is NOT currently typing (i.e., when settings are loaded or saved)
  useEffect(() => {
    if (!editId && settings) {
      let currentDefault = petrolRateDefault;
      if (formData.fuelType === 'Diesel') currentDefault = dieselRateDefault;
      if (formData.fuelType === 'Power Petrol') currentDefault = powerRateDefault;
      
      const numericRate = parseFloat(currentDefault) || 0;
      setFormData(prev => ({ ...prev, rate: numericRate }));
      setRateInput(currentDefault);
    }
  }, [formData.fuelType, editId]); // Removed rate defaults from dependencies to prevent overwriting while typing

  const diff = Math.max(0, safeNumber(formData.closingReading) - safeNumber(formData.startingReading));
  const salesAmount = diff * safeNumber(formData.rate);
  const totalPayment = safeNumber(formData.cashPayment) + safeNumber(formData.onlinePayment) + safeNumber(formData.upiPayment) + safeNumber(formData.cardPayment) + safeNumber(formData.creditPayment);
  
  const mismatch = totalPayment - salesAmount;
  const finalStatus = mismatch > 0 ? 'Plus' : (mismatch < 0 ? 'Minus' : 'Matched');

  const handleSave = async () => {
    if (!formData.startingReading || !formData.closingReading || !formData.tankNumber) {
      showToast('Please fill all required fields', 'error');
      return;
    }
    if (formData.closingReading < formData.startingReading) {
      showToast('Closing reading cannot be less than starting reading', 'error');
      return;
    }

    const entry: DailyEntry = {
      ...formData as DailyEntry,
      litersSold: diff,
      salesAmount,
      totalPayment,
      difference: mismatch,
      finalStatus,
      timestamp: Date.now()
    };

    if (editId) {
      await db.entries.put(entry);
    } else {
      await db.entries.add(entry);
    }

    navigate('/');
  };

  return (
    <div className="pb-24">
      <header className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={() => navigate(-1)} className="p-2">
          <X className="w-6 h-6" />
        </Button>
        <h1 className="text-xl font-bold text-slate-800">{editId ? 'Edit Entry' : 'New Entry'}</h1>
      </header>

      <div className="flex gap-2 mb-6">
        {[1, 2, 3, 4].map(s => (
          <div key={s} className={cn(
            "h-1.5 flex-1 rounded-full transition-all duration-300",
            step >= s ? "bg-emerald-500" : "bg-slate-200"
          )} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div 
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col gap-4"
          >
            <h2 className="text-lg font-bold text-slate-800 mb-2">Basic Information</h2>
            <Input 
              label="Date" 
              type="date" 
              value={formData.date} 
              onChange={e => setFormData({...formData, date: e.target.value})} 
            />
            <Select 
              label="Shift" 
              value={formData.shift || 'A Shift'} 
              options={[
                {label: 'A Shift', value: 'A Shift'}, 
                {label: 'B Shift', value: 'B Shift'},
                {label: 'C Shift', value: 'C Shift'}
              ]}
              onChange={e => setFormData({...formData, shift: e.target.value as any})} 
            />
            <Input 
              label="Staff Name" 
              value={formData.staffName || ''} 
              onChange={e => setFormData({...formData, staffName: e.target.value})} 
            />
            <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200">
              <span className="font-semibold text-slate-700">On Duty?</span>
              <button 
                onClick={() => setFormData({...formData, dutyAttended: !formData.dutyAttended})}
                className={cn(
                  "w-12 h-6 rounded-full transition-all relative",
                  formData.dutyAttended ? "bg-emerald-500" : "bg-slate-300"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                  formData.dutyAttended ? "right-1" : "left-1"
                )} />
              </button>
            </div>
            <Button onClick={() => setStep(2)} className="mt-4">Next <ChevronRight className="w-4 h-4" /></Button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div 
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col gap-4"
          >
            <h2 className="text-lg font-bold text-slate-800 mb-2">Readings & Fuel</h2>
            
            {/* Default Rates Configuration */}
            {!editId && (
              <Card className="bg-slate-50 border-slate-200 mb-4 p-3">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Default Rates Configuration</h3>
                  <button 
                    onClick={async () => {
                      if (settings?.id) {
                        const pRate = parseFloat(petrolRateDefault) || 0;
                        const dRate = parseFloat(dieselRateDefault) || 0;
                        const pwRate = parseFloat(powerRateDefault) || 0;
                        
                        await db.settings.update(settings.id, {
                          defaultPetrolRate: pRate,
                          defaultDieselRate: dRate,
                          defaultPowerPetrolRate: pwRate
                        });
                        
                        // Update current form rate if it's a new entry
                        if (!editId) {
                          let newRate = pRate;
                          let newRateInput = petrolRateDefault;
                          if (formData.fuelType === 'Diesel') {
                            newRate = dRate;
                            newRateInput = dieselRateDefault;
                          }
                          if (formData.fuelType === 'Power Petrol') {
                            newRate = pwRate;
                            newRateInput = powerRateDefault;
                          }
                          setFormData(prev => ({ ...prev, rate: newRate }));
                          setRateInput(newRateInput);
                        }
                        
                        showToast('Default rates saved successfully!');
                      }
                    }}
                    className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100 active:scale-95 transition-all"
                  >
                    <Save className="w-3 h-3" /> SAVE AS DEFAULT
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Normal Petrol Rate</label>
                    <input 
                      type="text" 
                      value={petrolRateDefault} 
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^[0-9]*\.?[0-9]*$/.test(val)) {
                          setPetrolRateDefault(val);
                        }
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Diesel Rate</label>
                    <input 
                      type="text" 
                      value={dieselRateDefault} 
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^[0-9]*\.?[0-9]*$/.test(val)) {
                          setDieselRateDefault(val);
                        }
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Power Petrol Rate</label>
                    <input 
                      type="text" 
                      value={powerRateDefault} 
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^[0-9]*\.?[0-9]*$/.test(val)) {
                          setPowerRateDefault(val);
                        }
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                    />
                  </div>
                </div>
              </Card>
            )}

            <Select 
              label="Fuel Type" 
              value={formData.fuelType || 'Petrol'} 
              options={[
                {label: 'Petrol', value: 'Petrol'}, 
                {label: 'Diesel', value: 'Diesel'}, 
                {label: 'Power Petrol', value: 'Power Petrol'}
              ]}
              onChange={e => {
                const newFuelType = e.target.value as any;
                const newFormData = { ...formData, fuelType: newFuelType };
                
                {/* Auto-fill rate from local defaults for new entries */}
                if (!editId) {
                  let newRateStr = petrolRateDefault;
                  if (newFuelType === 'Diesel') newRateStr = dieselRateDefault;
                  if (newFuelType === 'Power Petrol') newRateStr = powerRateDefault;
                  
                  const newRate = parseFloat(newRateStr) || 0;
                  newFormData.rate = newRate;
                  setRateInput(newRateStr);
                }
                
                setFormData(newFormData);
              }} 
            />
            <Input 
              label="Tank Number" 
              value={formData.tankNumber || ''} 
              onChange={e => setFormData({...formData, tankNumber: e.target.value})} 
            />
            <div className="grid grid-cols-2 gap-4">
              <Input 
                label="Starting Reading" 
                type="number"
                value={formData.startingReading ?? ''} 
                onChange={e => setFormData({...formData, startingReading: safeNumber(e.target.value)})} 
              />
              <Input 
                label="Closing Reading" 
                type="number"
                value={formData.closingReading ?? ''} 
                onChange={e => setFormData({...formData, closingReading: safeNumber(e.target.value)})} 
              />
            </div>
            <Input 
              label="Rate (per Liter)" 
              type="text"
              value={rateInput} 
              onChange={e => {
                const val = e.target.value;
                if (val === '' || /^[0-9]*\.?[0-9]*$/.test(val)) {
                  setRateInput(val);
                  setFormData(prev => ({ ...prev, rate: parseFloat(val) || 0 }));
                }
              }} 
            />
            
            <Card className="bg-slate-900 text-white border-none mt-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-sm">Total Liters:</span>
                <span className="text-xl font-bold">{diff.toFixed(2)} L</span>
              </div>
              <div className="flex justify-between items-center mt-2">
                <span className="text-slate-400 text-sm">Sales Amount:</span>
                <span className="text-xl font-bold text-emerald-400">{formatCurrency(salesAmount)}</span>
              </div>
            </Card>

            <div className="flex gap-3 mt-4">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">Back</Button>
              <Button onClick={() => setStep(3)} className="flex-1">Next <ChevronRight className="w-4 h-4" /></Button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div 
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col gap-4"
          >
            <h2 className="text-lg font-bold text-slate-800 mb-2">Payment Details</h2>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Cash" type="number" value={formData.cashPayment ?? ''} onChange={e => setFormData({...formData, cashPayment: safeNumber(e.target.value)})} />
              <Input label="UPI" type="number" value={formData.upiPayment ?? ''} onChange={e => setFormData({...formData, upiPayment: safeNumber(e.target.value)})} />
              <Input label="Online" type="number" value={formData.onlinePayment ?? ''} onChange={e => setFormData({...formData, onlinePayment: safeNumber(e.target.value)})} />
              <Input label="Card" type="number" value={formData.cardPayment ?? ''} onChange={e => setFormData({...formData, cardPayment: safeNumber(e.target.value)})} />
              <Input label="Credit" type="number" value={formData.creditPayment ?? ''} onChange={e => setFormData({...formData, creditPayment: safeNumber(e.target.value)})} className="col-span-2" />
            </div>

            <Card className="bg-blue-600 text-white border-none mt-2">
              <div className="flex justify-between items-center">
                <span className="text-blue-100 text-sm">Total Received Payment:</span>
                <span className="text-xl font-bold">{formatCurrency(totalPayment)}</span>
              </div>
            </Card>

            <div className="flex gap-3 mt-4">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1">Back</Button>
              <Button onClick={() => setStep(4)} className="flex-1">Next <ChevronRight className="w-4 h-4" /></Button>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div 
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col gap-4"
          >
            <h2 className="text-lg font-bold text-slate-800 mb-2">Summary & Save</h2>
            
            <Card className="bg-slate-900 text-white border-none mt-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-sm">Total Sales Amount:</span>
                <span className="font-medium">{formatCurrency(salesAmount)}</span>
              </div>
              <div className="flex justify-between items-center mt-1">
                <span className="text-slate-400 text-sm">Total Deposit Amount:</span>
                <span className="font-medium text-blue-400">{formatCurrency(totalPayment)}</span>
              </div>
              
              <div className="h-px bg-slate-700 my-4" />
              
              <div className="flex flex-col items-center gap-2 py-2">
                <span className="text-slate-400 text-sm uppercase tracking-wider font-semibold">Final Comparison Status</span>
                <div className={cn(
                  "px-6 py-2 rounded-full text-xl font-black uppercase tracking-widest",
                  finalStatus === 'Plus' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50" :
                  finalStatus === 'Minus' ? "bg-rose-500/20 text-rose-400 border border-rose-500/50" :
                  "bg-blue-500/20 text-blue-400 border border-blue-500/50"
                )}>
                  {finalStatus === 'Matched' ? 'Exact Match' : finalStatus}
                </div>
                <span className={cn(
                  "text-2xl font-bold mt-1",
                  mismatch > 0 ? "text-emerald-400" : mismatch < 0 ? "text-rose-400" : "text-blue-400"
                )}>
                  {mismatch > 0 ? '+' : ''}{formatCurrency(mismatch)}
                </span>
              </div>

              {formData.notes && (
                <div className="mt-4 p-3 bg-slate-800 rounded-lg border border-slate-700">
                  <span className="text-slate-400 text-xs uppercase font-bold block mb-1">Notes:</span>
                  <p className="text-sm text-slate-200 italic">{formData.notes}</p>
                </div>
              )}
            </Card>

            <div className="flex flex-col gap-3 mt-4">
              <Input 
                label="Additional Notes (Optional)" 
                placeholder="Add any extra details..."
                value={formData.notes || ''} 
                onChange={e => setFormData({...formData, notes: e.target.value})} 
              />
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(3)} className="flex-1">Back</Button>
                <Button onClick={handleSave} className="flex-1 bg-emerald-600">Save Record <Save className="w-4 h-4" /></Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const HistoryScreen = ({ showToast }: { showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fuelFilter = searchParams.get('fuel');
  const shiftFilter = searchParams.get('shift');
  const tankFilter = searchParams.get('tank');
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { data: entries, refresh } = useDB(() => db.entries.orderBy('timestamp').reverse().toArray(), []);
  const { data: settings } = useDB(() => db.settings.toCollection().first(), []);

  const filteredEntries = useMemo(() => {
    if (!entries) return [];
    return entries.filter(e => {
      const matchesSearch = e.staffName.toLowerCase().includes(search.toLowerCase()) ||
        e.date.includes(search) ||
        e.fuelType.toLowerCase().includes(search.toLowerCase()) ||
        e.shift.toLowerCase().includes(search.toLowerCase());
      
      const matchesFuel = !fuelFilter || e.fuelType === fuelFilter;
      const matchesShift = !shiftFilter || e.shift === shiftFilter;
      const matchesTank = !tankFilter || e.tankNumber === tankFilter;
      
      return matchesSearch && matchesFuel && matchesShift && matchesTank;
    });
  }, [entries, search, fuelFilter, shiftFilter, tankFilter]);

  const confirmDelete = async () => {
    if (deleteId === null) return;
    
    try {
      console.log(`Attempting to delete record with ID: ${deleteId}`);
      await db.entries.delete(deleteId);
      console.log('Delete successful');
      
      setDeleteId(null);
      await refresh();
      showToast('Record deleted successfully');
    } catch (err) {
      console.error('Failed to delete record:', err);
      showToast('Failed to delete record. Please try again.', 'error');
    }
  };

  const [isGenerating, setIsGenerating] = useState(false);

  const handlePrint = async (selectedEntry: DailyEntry) => {
    if (!settings || isGenerating) return;
    setIsGenerating(true);
    try {
      // Find all entries for the same date and shift to provide a complete daily report
      const allEntries = await db.entries
        .where('date')
        .equals(selectedEntry.date)
        .and(e => e.shift === selectedEntry.shift)
        .toArray();
      
      await generateDailyPDF(selectedEntry.date, selectedEntry.shift, allEntries, settings);
      showToast('PDF generated successfully');
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      showToast('Failed to generate PDF. Please try again.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVoice = (entry: DailyEntry) => {
    const amount = calculateEntryAmount(entry, settings);
    const text = `Date ${formatDate(entry.date)}, Shift ${entry.shift}, Fuel ${entry.fuelType}, Total Sales ${entry.litersSold.toFixed(2)} Liters, Sales Amount ${amount.toFixed(2)} Rupees, Total Deposit ${entry.totalPayment.toFixed(2)} Rupees. Status is ${entry.finalStatus === 'Matched' ? 'Exact Match' : entry.finalStatus}.`;
    speakEnglish(text);
  };

  return (
    <div className="pb-24">
      <header className="mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-800">
            {fuelFilter ? `${fuelFilter} History` : (shiftFilter || tankFilter ? 'Filtered History' : 'History')}
          </h1>
          {(fuelFilter || shiftFilter || tankFilter) && (
            <button 
              onClick={() => {
                setSearchParams({});
              }}
              className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Clear Filter
            </button>
          )}
        </div>
        <div className="mt-4 relative">
          <input 
            type="text" 
            placeholder="Search date, staff or shift..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full px-4 py-3 pl-11 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
          <Plus className="w-5 h-5 text-slate-400 absolute left-4 top-3.5 rotate-45" />
        </div>
      </header>

      <div className="flex flex-col gap-4">
        {filteredEntries.map(entry => (
          <div key={entry.id}>
            <Card className="flex flex-col gap-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">{formatDate(entry.date)} • {entry.shift}</p>
                  <h3 className="text-lg font-bold text-slate-800 mt-1">{entry.fuelType} - {entry.tankNumber}</h3>
                  <p className="text-sm text-slate-500 font-medium">Staff: {entry.staffName}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleVoice(entry)} className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Mic className="w-5 h-5" /></button>
                  <button onClick={() => navigate(`/add?edit=${entry.id}`)} className="p-2 bg-slate-50 text-slate-600 rounded-lg"><Edit2 className="w-5 h-5" /></button>
                  <button 
                    onClick={() => handlePrint(entry)} 
                    disabled={isGenerating}
                    className={cn("p-2 rounded-lg transition-colors", isGenerating ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100")}
                  >
                    <Printer className="w-5 h-5" />
                  </button>
                  <button onClick={() => setDeleteId(entry.id!)} className="p-2 bg-rose-50 text-rose-600 rounded-lg"><Trash2 className="w-5 h-5" /></button>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-50">
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Liters</p>
                  <p className="font-bold text-slate-700">{entry.litersSold.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Sales</p>
                  <p className="font-bold text-slate-700">{formatCurrency(calculateEntryAmount(entry, settings))}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Deposit</p>
                  <p className="font-bold text-blue-600">{formatCurrency(entry.totalPayment)}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs font-bold bg-slate-50 p-2 rounded-lg">
                <div className="flex items-center gap-1.5">
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    entry.finalStatus === 'Plus' ? "bg-emerald-500" :
                    entry.finalStatus === 'Minus' ? "bg-rose-500" :
                    "bg-blue-500"
                  )} />
                  <span className="uppercase tracking-wider">
                    {entry.finalStatus === 'Matched' ? 'Exact Match' : entry.finalStatus}
                  </span>
                </div>
                <span className={cn(
                  "font-black",
                  entry.difference > 0 ? "text-emerald-600" : entry.difference < 0 ? "text-rose-600" : "text-blue-600"
                )}>
                  {entry.difference > 0 ? '+' : ''}{formatCurrency(entry.difference)}
                </span>
              </div>

              {entry.notes && (
                <div className="flex items-start gap-2 text-[10px] text-slate-500 italic px-1">
                  <AlertCircle className="w-3 h-3 mt-0.5" />
                  <span>{entry.notes}</span>
                </div>
              )}
            </Card>
          </div>
        ))}
        {filteredEntries.length === 0 && (
          <div className="text-center py-12 text-slate-400 font-medium">
            No records found
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AnimatePresence>
        {isGenerating && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl flex flex-col items-center gap-4"
            >
              <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-slate-600 font-bold text-lg">Generating PDF...</p>
              <p className="text-slate-400 text-sm text-center">Please wait while we prepare your daily record.</p>
            </motion.div>
          </div>
        )}
        {deleteId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl"
            >
              <div className="flex items-center gap-3 text-rose-600 mb-4">
                <Trash2 className="w-6 h-6" />
                <h2 className="text-xl font-bold">Delete Record</h2>
              </div>
              <p className="text-slate-600 mb-6 font-medium">Are you sure you want to delete this record?</p>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1">Cancel</Button>
                <Button onClick={confirmDelete} className="flex-1 bg-rose-600 hover:bg-rose-700">Delete</Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ReportsScreen = ({ showToast }: { showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [dateRange, setDateRange] = useState({ start: format(new Date(), 'yyyy-MM-01'), end: format(new Date(), 'yyyy-MM-dd') });
  const { data: entries } = useDB(() => db.entries.where('date').between(dateRange.start, dateRange.end, true, true).toArray(), [dateRange]);
  const { data: settings } = useDB(() => db.settings.toCollection().first(), []);

  const reportStats = useMemo(() => {
    if (!entries) return null;
    return entries.reduce((acc, curr) => {
      const amount = calculateEntryAmount(curr, settings);
      
      // Fuel stats
      if (curr.fuelType === 'Petrol') { acc.petrolLiters += curr.litersSold; acc.petrolAmount += amount; }
      if (curr.fuelType === 'Diesel') { acc.dieselLiters += curr.litersSold; acc.dieselAmount += amount; }
      if (curr.fuelType === 'Power Petrol') { acc.powerLiters += curr.litersSold; acc.powerAmount += amount; }
      
      // Shift stats
      if (curr.shift === 'A Shift') { acc.shiftALiters += curr.litersSold; acc.shiftAAmount += amount; }
      if (curr.shift === 'B Shift') { acc.shiftBLiters += curr.litersSold; acc.shiftBAmount += amount; }
      if (curr.shift === 'C Shift') { acc.shiftCLiters += curr.litersSold; acc.shiftCAmount += amount; }
      
      // Collection stats
      acc.cash += curr.cashPayment;
      acc.online += curr.onlinePayment;
      acc.upi += curr.upiPayment;
      acc.card += curr.cardPayment;
      acc.credit += curr.creditPayment;
      acc.totalReceived += curr.totalPayment;
      acc.totalSales += amount;
      
      return acc;
    }, {
      petrolLiters: 0, petrolAmount: 0, dieselLiters: 0, dieselAmount: 0, powerLiters: 0, powerAmount: 0,
      shiftALiters: 0, shiftAAmount: 0, shiftBLiters: 0, shiftBAmount: 0, shiftCLiters: 0, shiftCAmount: 0,
      cash: 0, online: 0, upi: 0, card: 0, credit: 0, totalReceived: 0, totalSales: 0
    });
  }, [entries, settings]);

  if (!reportStats) return null;

  return (
    <div className="pb-24">
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Reports</h1>
      
      <Card className="mb-6 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Start" type="date" value={dateRange.start} onChange={e => setDateRange({...dateRange, start: e.target.value})} />
          <Input label="End" type="date" value={dateRange.end} onChange={e => setDateRange({...dateRange, end: e.target.value})} />
        </div>
        <Button 
          variant="secondary" 
          onClick={() => generateReportPDF(dateRange, entries || [], settings!, reportStats)}
          className="w-full flex items-center justify-center gap-2"
        >
          <Printer size={18} />
          Download PDF Report
        </Button>
      </Card>

      <div className="flex flex-col gap-8">
        <section>
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3 ml-1">Fuel-wise Report</h2>
          <div className="grid grid-cols-1 gap-3">
            <FuelCard label="Petrol" liters={reportStats.petrolLiters} amount={reportStats.petrolAmount} color="emerald" />
            <FuelCard label="Diesel" liters={reportStats.dieselLiters} amount={reportStats.dieselAmount} color="blue" />
            <FuelCard label="Power Petrol" liters={reportStats.powerLiters} amount={reportStats.powerAmount} color="amber" />
          </div>
        </section>

        <section>
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3 ml-1">Shift-wise Report</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="flex flex-col gap-1 border-l-4 border-l-emerald-500">
              <p className="text-xs font-bold text-slate-400">A Shift</p>
              <p className="text-lg font-bold text-slate-800">{formatCurrency(reportStats.shiftAAmount)}</p>
              <p className="text-xs text-slate-500">{reportStats.shiftALiters.toFixed(2)} L</p>
            </Card>
            <Card className="flex flex-col gap-1 border-l-4 border-l-blue-500">
              <p className="text-xs font-bold text-slate-400">B Shift</p>
              <p className="text-lg font-bold text-slate-800">{formatCurrency(reportStats.shiftBAmount)}</p>
              <p className="text-xs text-slate-500">{reportStats.shiftBLiters.toFixed(2)} L</p>
            </Card>
            <Card className="flex flex-col gap-1 border-l-4 border-l-amber-500">
              <p className="text-xs font-bold text-slate-400">C Shift</p>
              <p className="text-lg font-bold text-slate-800">{formatCurrency(reportStats.shiftCAmount)}</p>
              <p className="text-xs text-slate-500">{reportStats.shiftCLiters.toFixed(2)} L</p>
            </Card>
          </div>
        </section>

        <section>
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3 ml-1">Collection Report</h2>
          <Card className="flex flex-col gap-3">
            <CollectionRow label="Cash" value={reportStats.cash} />
            <CollectionRow label="UPI" value={reportStats.upi} />
            <CollectionRow label="Online" value={reportStats.online} />
            <CollectionRow label="Card" value={reportStats.card} />
            <CollectionRow label="Credit" value={reportStats.credit} />
            <div className="h-px bg-slate-100 my-1" />
            <div className="flex justify-between items-center font-bold text-slate-800">
              <span>Total Received:</span>
              <span>{formatCurrency(reportStats.totalReceived)}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-medium text-slate-500">
              <span>Total Sales:</span>
              <span>{formatCurrency(reportStats.totalSales)}</span>
            </div>
            <div className="flex justify-between items-center font-bold">
              <span>Difference:</span>
              <span className={reportStats.totalReceived - reportStats.totalSales < 0 ? "text-rose-600" : "text-emerald-600"}>
                {formatCurrency(reportStats.totalReceived - reportStats.totalSales)}
              </span>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
};

const FuelCard = ({ label, liters, amount, color }: { label: string; liters: number; amount: number; color: string }) => (
  <Card className="flex justify-between items-center">
    <div>
      <p className="text-xs font-bold text-slate-400 uppercase">{label}</p>
      <p className="text-lg font-bold text-slate-800 mt-0.5">{liters.toFixed(2)} L</p>
    </div>
    <div className="text-right">
      <p className={cn("text-lg font-bold", `text-${color}-600`)}>{formatCurrency(amount)}</p>
    </div>
  </Card>
);

const CollectionRow = ({ label, value }: { label: string; value: number }) => (
  <div className="flex justify-between items-center text-sm">
    <span className="text-slate-500 font-medium">{label}</span>
    <span className="font-bold text-slate-700">{formatCurrency(value)}</span>
  </div>
);

// --- Main App ---

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [pin, setPin] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    initSettings().then(() => setIsReady(true));
  }, []);

  if (!isReady) return null;

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-emerald-600 flex flex-col items-center justify-center p-6 text-white">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full max-w-sm flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-white/20 rounded-3xl backdrop-blur-md flex items-center justify-center mb-6">
            <Fuel className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Petrol Pump Daily Record</h1>
          <p className="text-emerald-100 mb-8">Secure Login</p>
          
          <div className="w-full flex flex-col gap-4">
            <div className="flex gap-4 justify-center mb-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className={cn(
                  "w-4 h-4 rounded-full border-2 border-white transition-all",
                  pin.length >= i ? "bg-white" : "bg-transparent"
                )} />
              ))}
            </div>
            
            <div className="grid grid-cols-3 gap-4 w-full">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map(val => (
                <button
                  key={val}
                  onClick={() => {
                    if (val === 'C') setPin('');
                    else if (val === 'OK') {
                      if (pin === '1234') setIsLoggedIn(true);
                      else {
                        showToast('Invalid PIN', 'error');
                        setPin('');
                      }
                    }
                    else if (pin.length < 4) setPin(pin + val);
                  }}
                  className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-xl font-bold backdrop-blur-sm transition-all"
                >
                  {val}
                </button>
              ))}
            </div>
            <p className="text-center text-xs text-emerald-200 mt-4">Default PIN: 1234</p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 pb-20">
        <div className="max-w-md mx-auto px-4 pt-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/add" element={<AddEntry showToast={showToast} />} />
            <Route path="/history" element={<HistoryScreen showToast={showToast} />} />
            <Route path="/reports" element={<ReportsScreen showToast={showToast} />} />
          </Routes>
        </div>

        {toast && (
          <motion.div 
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className={cn(
              "fixed bottom-24 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-lg z-[100] flex items-center gap-2 text-sm font-bold min-w-[200px] justify-center",
              toast.type === 'success' ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
            )}
          >
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {toast.message}
          </motion.div>
        )}

        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 py-3 flex justify-between items-center z-50 max-w-md mx-auto">
          <NavLink to="/" icon={<Home />} label="Home" />
          <NavLink to="/history" icon={<History />} label="History" />
          <div className="relative -top-8">
            <Link to="/add">
              <div className="w-14 h-14 bg-emerald-600 rounded-full flex items-center justify-center text-white shadow-lg shadow-emerald-500/40 active:scale-90 transition-all">
                <Plus className="w-8 h-8" />
              </div>
            </Link>
          </div>
          <NavLink to="/reports" icon={<FileText />} label="Reports" />
          <div className="w-[44px]" /> {/* Spacer to balance the 4th slot since Settings was removed */}
        </nav>
      </div>
    </BrowserRouter>
  );
}

function NavLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link to={to} className="flex flex-col items-center gap-1">
      <div className={cn(
        "transition-all duration-200",
        isActive ? "text-emerald-600 scale-110" : "text-slate-400"
      )}>
        {React.cloneElement(icon as React.ReactElement, { size: 24 })}
      </div>
      <span className={cn(
        "text-[10px] font-bold uppercase tracking-wider transition-all duration-200",
        isActive ? "text-emerald-600" : "text-slate-400"
      )}>{label}</span>
    </Link>
  );
}
