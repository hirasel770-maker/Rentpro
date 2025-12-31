
import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  User, Home, Phone, Search,
  Archive, RotateCcw, Bell, Share2,
  Camera, X, FileText,
  History, Calendar, Clock, CheckCircle, AlertTriangle, ChevronLeft, ChevronRight, Trash2, DollarSign, Sparkles, Loader2, ScanLine, Wallet, ListFilter, Power, ArrowDownLeft, ArrowUpRight, HelpCircle, Zap, CheckCircle2
} from 'lucide-react';
import TopBar from '../components/TopBar';
import { compressImage } from './services/imageService';
import { analyzeMeterImage } from './services/aiService';
import { triggerNavEmotion } from './services/notificationService'; 
import { AppData, Tenant, Bill, WeatherData, Unit } from '../types';

interface Props {
  data: AppData;
  setData: (data: AppData) => void;
  weather: WeatherData;
  onOpenSettings: () => void;
  onEditTenant: (id: string) => void;
}

const CARD_THEMES = [
    { light: 'bg-red-50 border-red-200', dark: 'bg-[#200A0A] border-red-500/30 shadow-[0_0_15px_-5px_rgba(239,68,68,0.3)]' },
    { light: 'bg-orange-50 border-orange-200', dark: 'bg-[#20100A] border-orange-500/30 shadow-[0_0_15px_-5px_rgba(249,115,22,0.3)]' },
    { light: 'bg-amber-50 border-amber-200', dark: 'bg-[#20180A] border-amber-500/30 shadow-[0_0_15px_-5px_rgba(245,158,11,0.3)]' },
    { light: 'bg-lime-50 border-lime-200', dark: 'bg-[#15200A] border-lime-500/30 shadow-[0_0_15px_-5px_rgba(132,204,22,0.3)]' },
    { light: 'bg-emerald-50 border-emerald-200', dark: 'bg-[#0A2015] border-emerald-500/30 shadow-[0_0_15px_-5px_rgba(16,185,129,0.3)]' },
    { light: 'bg-teal-50 border-teal-200', dark: 'bg-[#0A2020] border-teal-500/30 shadow-[0_0_15px_-5px_rgba(20,184,166,0.3)]' },
    { light: 'bg-cyan-50 border-cyan-200', dark: 'bg-[#0A1A20] border-cyan-500/30 shadow-[0_0_15px_-5px_rgba(6,182,212,0.3)]' },
    { light: 'bg-sky-50 border-sky-200', dark: 'bg-[#0A1520] border-sky-500/30 shadow-[0_0_15px_-5px_rgba(14,165,233,0.3)]' },
    { light: 'bg-blue-50 border-blue-200', dark: 'bg-[#0A1020] border-blue-500/30 shadow-[0_0_15px_-5px_rgba(59,130,246,0.3)]' },
    { light: 'bg-indigo-50 border-indigo-200', dark: 'bg-[#100A20] border-indigo-500/30 shadow-[0_0_15px_-5px_rgba(99,102,241,0.3)]' },
    { light: 'bg-violet-50 border-violet-200', dark: 'bg-[#180A20] border-violet-500/30 shadow-[0_0_15px_-5px_rgba(139,92,246,0.3)]' },
    { light: 'bg-purple-50 border-purple-200', dark: 'bg-[#200A20] border-purple-500/30 shadow-[0_0_15px_-5px_rgba(168,85,247,0.3)]' },
    { light: 'bg-fuchsia-50 border-fuchsia-200', dark: 'bg-[#200A18] border-fuchsia-500/30 shadow-[0_0_15px_-5px_rgba(217,70,239,0.3)]' },
    { light: 'bg-pink-50 border-pink-200', dark: 'bg-[#200A10] border-pink-500/30 shadow-[0_0_15px_-5px_rgba(236,72,153,0.3)]' },
    { light: 'bg-rose-50 border-rose-200', dark: 'bg-[#200A0D] border-rose-500/30 shadow-[0_0_15px_-5px_rgba(244,63,94,0.3)]' },
];

const getTenantTheme = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
    return CARD_THEMES[Math.abs(hash) % CARD_THEMES.length];
};

const getLocalDateString = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${d.toTimeString().split(' ')[0]}`;
};

const norm = (str: string) => str ? str.trim().toLowerCase() : '';

const CustomCalendarModal = ({ isOpen, onClose, onSelect }: { isOpen: boolean; onClose: () => void; onSelect: (date: string) => void }) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    if (!isOpen) return null;
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay(); 
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(<div key={`empty-${i}`} className="w-8 h-8"></div>);
    for (let d = 1; d <= daysInMonth; d++) {
        const isToday = new Date().getDate() === d && new Date().getMonth() === month;
        days.push(<button key={d} onClick={() => { onSelect(`${year}-${(month + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`); onClose(); }} className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold transition-all active:scale-90 ${(isToday ? 'bg-blue-500 text-white border border-blue-400' : 'text-gray-300 hover:bg-white/5')}`}>{d}</button>);
    }
    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in pb-safe" onClick={onClose}>
            <div className="w-[320px] bg-[#1E1E24] rounded-[32px] overflow-hidden shadow-2xl border border-gray-700 p-5 relative mb-safe" onClick={e => e.stopPropagation()}>
                <div className="bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl p-4 mb-4 flex justify-between items-center"><button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="p-1 rounded-full hover:bg-white/20 text-white"><ChevronLeft size={20}/></button><span className="text-white font-bold text-lg">{monthNames[month]} {year}</span><button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="p-1 rounded-full hover:bg-white/20 text-white"><ChevronRight size={20}/></button></div>
                <div className="grid grid-cols-7 gap-1 mb-2 text-center">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (<div key={day} className="text-[10px] font-bold text-gray-500 uppercase">{day}</div>))}</div>
                <div className="grid grid-cols-7 gap-1 place-items-center">{days}</div>
                <button onClick={onClose} className="mt-4 w-full py-3 bg-gray-800 rounded-xl text-gray-400 text-xs font-bold">Cancel</button>
            </div>
        </div>
    );
};

const VerticalPowerSwitch = ({ type, onClick, disabled }: { type: 'due' | 'paid' | 'generate', onClick: (e: any) => void, disabled: boolean }) => {
    let containerClass = ""; let knobClass = ""; let icon = null;
    if (type === 'due') { containerClass = "bg-[#1a0505] border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]"; knobClass = "top-[6px] bg-gradient-to-b from-red-500 to-red-700 shadow-[0_0_10px_#ef4444]"; icon = <Power size={18} className="text-white" />; }
    else if (type === 'paid') { containerClass = "bg-[#051a05] border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.3)] opacity-90"; knobClass = "top-[calc(100%-46px)] bg-gradient-to-b from-green-400 to-green-600 shadow-[0_0_10px_#22c55e]"; icon = <CheckCircle size={18} className="text-white" />; }
    else if (type === 'generate') { containerClass = "bg-[#1a1505] border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.3)]"; knobClass = "top-[6px] bg-gradient-to-b from-yellow-300 to-yellow-500 shadow-[0_0_10px_#facc15] animate-pulse"; icon = <Sparkles size={18} className="text-black" />; }
    return (<button onClick={(e) => { e.stopPropagation(); if (!disabled) onClick(e); }} disabled={disabled} className={`relative w-[50px] h-[90px] rounded-[30px] border-2 transition-all duration-500 flex flex-col items-center justify-between py-2 ${containerClass} ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer active:scale-95'}`}><div className={`absolute left-[3px] w-[40px] h-[40px] rounded-full flex items-center justify-center border border-white/20 transition-all duration-500 z-10 ${knobClass}`}>{icon}</div><div className="flex-1 w-full flex flex-col items-center justify-between text-[8px] font-black tracking-widest text-white/30 pt-1 pb-1"><span className={type === 'paid' ? 'opacity-20' : 'opacity-100'}>ON</span><span className={type === 'paid' ? 'opacity-100' : 'opacity-20'}>OFF</span></div></button>);
};

const Tenants: React.FC<Props> = ({ data, setData, weather, onOpenSettings, onEditTenant }) => {
  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [billTenant, setBillTenant] = useState<Tenant | null>(null);
  const [payTenant, setPayTenant] = useState<Tenant | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [currReading, setCurrReading] = useState<string>('');
  const [meterImg, setMeterImg] = useState<string | null>(null);
  const [isAiReading, setIsAiReading] = useState(false);
  const [aiSuccess, setAiSuccess] = useState(false);
  const [payAmount, setPayAmount] = useState<string>('');
  const [nextDate, setNextDate] = useState<string>('');
  const [useAdvance, setUseAdvance] = useState(false); 

  const [deleteConfirmation, setDeleteConfirmation] = useState<Tenant | null>(null);
  const [restoreConflict, setRestoreConflict] = useState<Tenant | null>(null);
  const [newRoomId, setNewRoomId] = useState('');
  const [newRoomReading, setNewRoomReading] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [restoreMeterImg, setRestoreMeterImg] = useState<string | null>(null);

  const isLight = data.settings.theme === 'light';
  const currentMonth = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  // --- SMART BREAKDOWN: FETCH UNPAID BILLS FOR PAYMENT DIALOG ---
  const unpaidBreakdown = useMemo(() => {
    if (!payTenant) return [];
    return (data.bills || [])
      .filter(b => b.tenantId === payTenant.id && !b.isPaid && b.month !== 'Payment')
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [payTenant, data.bills]);

  const handleMeterUpload = async (e: React.ChangeEvent<HTMLInputElement>, context: 'bill' | 'restore' = 'bill') => {
      const file = e.target.files?.[0];
      if (file) {
          try {
              setIsAiReading(true); setAiSuccess(false);
              const compressed = await compressImage(file, 800, 0.7);
              if (context === 'bill') setMeterImg(compressed);
              else setRestoreMeterImg(compressed);
              const reading = await analyzeMeterImage(compressed);
              if (reading !== null) { 
                  if (context === 'bill') setCurrReading(reading.toString());
                  else setNewRoomReading(reading.toString());
                  setAiSuccess(true); 
              }
          } catch (err) { console.error(err); } finally { setIsAiReading(false); }
      }
  };

  const deadlineDay = data.settings.rentPaymentDeadline || 8;
  const cycleDate = new Date(); cycleDate.setMonth(cycleDate.getMonth() + 1); cycleDate.setDate(deadlineDay);
  const nextPayDateStr = cycleDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  const filtered = (data.tenants || []).filter(t => {
      const statusMatch = viewMode === 'active' ? t.status !== 'Archived' : t.status === 'Archived';
      const searchMatch = t.name.toLowerCase().includes(searchTerm.toLowerCase()) || t.unitId.toLowerCase().includes(searchTerm.toLowerCase()) || t.phone.includes(searchTerm);
      return statusMatch && searchMatch;
  }).sort((a,b) => b.due - a.due);

  const shareTenantDetails = (t: Tenant) => {
      let phone = t.phone.replace(/\D/g, ""); if (phone.length === 11 && phone.startsWith("01")) phone = "88" + phone; 
      const curBill = (data.bills || []).find(b => b.tenantId === t.id && b.month === currentMonth);
      let totalP = t.due; if (!curBill) totalP += t.rentAmount + (t.garbageBill || 0);
      let msg = `*ভাড়ার বিস্তারিত হিসাব (${currentMonth})*\n👤 নাম: ${t.name}\n🏠 রুম: ${t.unitId}\n\n*💰 সর্বমোট বকেয়া: ${Math.round(totalP)} TK*\nধন্যবাদ!`;
      if (navigator.share) navigator.share({ title: `Rent Bill: ${t.name}`, text: msg }).catch(e => console.error(e));
      else window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const moveToRecycleBin = (id: string) => {
      const t = data.tenants.find(x => x.id === id); if (!t) return;
      triggerNavEmotion('angry');
      const updatedTenants = data.tenants.map(tenant => tenant.id === id ? { ...tenant, status: 'Archived' as const } : tenant);
      setData({ ...data, tenants: updatedTenants, units: data.units.filter(u => norm(u.name) !== norm(t.unitId)) });
  };

  const handleRestoreAttempt = (t: Tenant) => {
      const unitInUse = data.tenants.some(x => x.status === 'Active' && norm(x.unitId) === norm(t.unitId));
      if (unitInUse) {
          // FEATURE: ENSURE INPUTS ARE COMPLETELY EMPTY FOR CONFLICT POPUP
          setNewRoomId(''); setNewRoomReading(''); setRestoreMeterImg(null);
          setRestoreConflict(t);
      } else {
          restoreTenant(t.id);
      }
  };

  const restoreTenant = (id: string, customRoom?: string, customReading?: string) => {
      const t = data.tenants.find(x => x.id === id); if (!t) return;
      triggerNavEmotion('success');
      const newReading = customReading ? Number(customReading) : (t.currentMeterReading || 0);
      const targetRoom = customRoom || t.unitId;
      const updatedTenants = data.tenants.map(tenant => tenant.id === id ? { ...tenant, status: 'Active' as const, unitId: targetRoom, currentMeterReading: newReading, startMeterReading: newReading } : tenant);
      setData({ ...data, tenants: updatedTenants, units: [...data.units.filter(u => norm(u.name) !== norm(targetRoom)), { id: 'auto_'+Date.now(), name: targetRoom, meterNumber: t.meterNumber || 'N/A', currentMeterReading: newReading, status: 'occupied' }] });
      setRestoreConflict(null);
  };

  const deleteForever = (id: string) => {
      triggerNavEmotion('delete');
      setData({ ...data, tenants: data.tenants.filter(t => t.id !== id), units: data.units.filter(u => !data.tenants.some(t => t.id === id && norm(u.name) === norm(t.unitId))) });
      setDeleteConfirmation(null);
  };

  const generateBill = () => {
      if(!billTenant) return;
      const current = Number(currReading); const previous = billTenant.currentMeterReading || billTenant.startMeterReading || 0;
      if(current < previous) { alert("Current reading cannot be less than previous"); return; }
      const rate = billTenant.unitPrice !== undefined ? billTenant.unitPrice : data.settings.unitPrice;
      const elecBill = Math.round((current - previous) * rate);
      const customT = (billTenant.customFields || []).reduce((acc, i) => acc + i.amount, 0);
      const total = Math.round(billTenant.rentAmount + elecBill + (billTenant.garbageBill || 0) + customT);
      
      const newBill: Bill = { id: Date.now().toString(), tenantId: billTenant.id, date: getLocalDateString(), month: currentMonth, rentAmount: billTenant.rentAmount, prevMeter: previous, currMeter: current, unitPrice: rate, electricityBill: elecBill, totalAmount: total, paidAmount: 0, isPaid: false, meterImage: meterImg || undefined };
      
      // FEATURE: AUTOMATICALLY DELETE ALL PREVIOUS METER IMAGES FOR THIS TENANT TO SAVE STORAGE
      const updatedBills = (data.bills || []).map(b => b.tenantId === billTenant.id ? { ...b, meterImage: undefined } : b);
      
      setData({ ...data, tenants: (data.tenants || []).map(t => t.id === billTenant.id ? { ...t, due: Math.round(t.due + total), currentMeterReading: current } : t), bills: [newBill, ...updatedBills] });
      triggerNavEmotion('magic'); setBillTenant(null); setCurrReading(''); setMeterImg(null);
  };

  // --- SMART FIFO PAYMENT LOGIC ---
  const receivePayment = () => {
      if(!payTenant) return;
      let cashInput = Math.round(Number(payAmount)) || 0;
      let originalCash = cashInput;
      let advDeducted = 0; 
      let totalDueBefore = payTenant.due;

      if (useAdvance && payTenant.advance > 0) { 
          advDeducted = Math.min(totalDueBefore, payTenant.advance); 
          totalDueBefore -= advDeducted; 
      }

      let remainingToApply = cashInput + advDeducted;
      const updatedBills = [...(data.bills || [])];
      
      // Get unpaid bills sorted by date (FIFO)
      const tenantUnpaidBills = updatedBills
          .filter(b => b.tenantId === payTenant.id && !b.isPaid && b.month !== 'Payment')
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // Apply money to oldest bills first
      tenantUnpaidBills.forEach(bill => {
          if (remainingToApply <= 0) return;
          const billRemainingDebt = bill.totalAmount - bill.paidAmount;
          const paymentToApply = Math.min(remainingToApply, billRemainingDebt);
          
          bill.paidAmount += paymentToApply;
          remainingToApply -= paymentToApply;
          
          if (bill.paidAmount >= bill.totalAmount) {
              bill.isPaid = true;
          }
      });

      const newTotalDue = Math.max(0, Math.round(payTenant.due - (originalCash + advDeducted)));
      
      if (newTotalDue > 0 && !nextDate) { 
          alert("Partial payment detected! Please select a reminder date."); 
          setShowCalendar(true); 
          return; 
      }

      const masterPayment: Bill = { 
          id: 'pay_'+Date.now(), 
          tenantId: payTenant.id, 
          date: getLocalDateString(), 
          month: 'Payment', 
          rentAmount: 0, prevMeter: 0, currMeter: 0, unitPrice: 0, electricityBill: 0, totalAmount: 0, 
          paidAmount: originalCash + advDeducted, 
          isPaid: true 
      };

      const updatedTenants = data.tenants.map(t => t.id === payTenant.id ? { ...t, due: newTotalDue, advance: Math.max(0, Math.round(t.advance - advDeducted)), reminderDate: nextDate || undefined } : t);
      
      setData({ ...data, tenants: updatedTenants, bills: [masterPayment, ...updatedBills] });
      triggerNavEmotion('rich'); setPayTenant(null); setPayAmount(''); setNextDate(''); setUseAdvance(false);
  };

  const handleSwitchClick = (tenant: Tenant) => { if (tenant.due > 0) { setPayTenant(tenant); setUseAdvance(false); } else setBillTenant(tenant); };
  const handleNewRoomChange = (val: string) => {
      setNewRoomId(val);
      if (data.tenants.some(t => t.status === 'Active' && norm(t.unitId) === norm(val)) && val !== '') {
          setIsShaking(true); triggerNavEmotion('error'); setTimeout(() => { setNewRoomId(''); setIsShaking(false); }, 600);
      }
  };

  return (
      <div className={`h-screen flex flex-col animate-fade-in ${isLight ? 'bg-app-lightBg' : 'bg-app-bg'}`}>
          <div className="flex-none z-50"><TopBar title="Tenants" data={data} weather={weather} onOpenSettings={onOpenSettings} /></div>
          <div className="flex-1 overflow-y-auto pb-32">
              <div className={`sticky top-0 z-30 px-5 py-3 backdrop-blur-md ${isLight ? 'bg-white/80' : 'bg-app-bg/80'}`}>
                  <div className="flex gap-2 mb-3">
                      <div className={`flex-1 flex items-center px-3 rounded-xl border ${isLight ? 'bg-white border-gray-200' : 'bg-[#18191F] border-gray-800'}`}><Search size={16} className="text-gray-400 mr-2"/><input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search..." className={`w-full py-3 bg-transparent outline-none text-sm font-bold ${isLight ? 'text-black' : 'text-white'}`}/></div>
                      <button onClick={() => setViewMode(viewMode === 'active' ? 'archived' : 'active')} className={`px-4 rounded-xl border font-bold text-xs flex flex-col items-center justify-center ${viewMode === 'active' ? (isLight ? 'bg-white text-gray-600' : 'bg-[#18191F] text-gray-400') : 'bg-red-500 text-white border-red-500'}`}>{viewMode === 'active' ? <Archive size={14}/> : <RotateCcw size={14}/>}<span>{viewMode === 'active' ? 'আর্কাইভ লিস্ট' : 'ভাড়াটিয়া লিস্ট'}</span></button>
                  </div>
              </div>
              <div className="px-5 space-y-4">
                  {filtered.map(t => {
                      const curBill = (data.bills || []).find(b => b.tenantId === t.id && b.month === currentMonth);
                      const theme = getTenantTheme(t.id); const cardStyle = isLight ? theme.light : theme.dark;
                      let switchType: 'due' | 'paid' | 'generate' = (t.due <= 0) ? (!!curBill ? 'paid' : 'generate') : 'due';
                      return (
                      <div key={t.id} className={`p-4 rounded-[24px] border relative overflow-hidden transition-all ${cardStyle}`}>
                          <div className="flex gap-4 items-center">
                              <div className="flex-1 min-w-0">
                                  <div className="flex gap-3 mb-2">
                                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-700 shrink-0 border border-white/10">{t.profileImage ? <img src={t.profileImage} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-gray-500"><User size={20}/></div>}</div>
                                      <div><h3 className={`font-black text-xl leading-tight mb-0.5 tracking-wide ${isLight ? 'text-[#6002EE]' : 'text-[#CCF381]'}`}>{t.name}</h3><div className="flex flex-col gap-0.5 mt-1"><div className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 w-max ${isLight ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-cyan-900/30 text-cyan-400 border-cyan-500/50'}`}><Home size={10} /> Room: {t.unitId}</div><div className="mt-0.5">{t.due > 0 ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border border-red-500/30 bg-red-900/30 text-red-400 flex items-center gap-1 w-max"><AlertTriangle size={10} /> Due: ৳{t.due}</span> : <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border border-green-500/30 bg-green-900/30 text-green-400 flex items-center gap-1 w-max">Paid: ✅</span>}</div></div></div>
                                  </div>
                                  {viewMode === 'active' ? (
                                      <div className="flex items-end justify-between mr-2"><div className="flex gap-3"><button onClick={() => onEditTenant(t.id)} className={`h-12 w-12 rounded-lg flex items-center justify-center transition-all active:scale-90 ${isLight ? 'bg-gray-100 text-blue-500' : 'bg-[#1f2128] text-blue-400'}`}><FileText size={20}/></button><button onClick={() => shareTenantDetails(t)} className={`h-12 w-12 rounded-lg flex items-center justify-center transition-all active:scale-90 ${isLight ? 'bg-gray-100 text-green-500' : 'bg-[#1a2520] text-green-400'}`}><Share2 size={20}/></button><button onClick={() => moveToRecycleBin(t.id)} className={`h-12 w-12 rounded-lg flex items-center justify-center transition-all active:scale-90 ${isLight ? 'bg-red-50 text-red-500' : 'bg-red-500/10 text-red-500'}`}><Archive size={20}/></button></div><div className="flex flex-col items-end gap-1"><span className={`text-[9px] font-bold ${isLight ? 'text-blue-600' : 'text-blue-400'}`}>🏠 Rent: ৳{t.rentAmount}</span></div></div>
                                  ) : (
                                      <div className="flex gap-4 mt-2">
                                          {t.due > 0 && (<button onClick={() => setPayTenant(t)} className="h-10 px-4 bg-blue-500 text-white rounded-xl text-[10px] font-black active:scale-95 transition flex items-center gap-1"><DollarSign size={14}/> PAY</button>)}
                                          <button onClick={() => handleRestoreAttempt(t)} className="h-10 px-4 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-xl text-[10px] font-black active:scale-95 transition flex items-center gap-1"><RotateCcw size={14}/> RESTORE</button>
                                          <button onClick={() => { if(t.due <= 0) setDeleteConfirmation(t); }} className={`h-10 px-4 rounded-xl text-[10px] font-black active:scale-95 transition flex items-center gap-1 ${t.due > 0 ? 'bg-gray-800 text-gray-600 opacity-40 cursor-not-allowed' : 'bg-red-500/10 text-red-500 border border-red-500/20'}`}><Trash2 size={14}/> DELETE</button>
                                      </div>
                                  )}
                              </div>
                              <div className="flex flex-col items-center gap-1">{viewMode === 'active' && <><VerticalPowerSwitch type={switchType} disabled={switchType === 'paid'} onClick={() => handleSwitchClick(t)}/><span className={`text-[9px] font-bold uppercase mt-1 ${t.due > 0 ? 'text-red-500' : (!!curBill ? 'text-green-500' : 'text-yellow-500')}`}>{t.due > 0 ? `Rent: ৳${t.due}` : (!!curBill ? `Paid ✅` : 'Make Bill')}</span></>}</div>
                          </div>
                      </div>
                  )})}
              </div>
          </div>

          {/* RESTORE DIALOG - FEATURE: ENSURE INPUTS ARE ALWAYS EMPTY */}
          {restoreConflict && (
              <div className="fixed inset-0 z-[6000] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in pb-safe">
                  <div className={`w-full max-w-[320px] rounded-[32px] p-6 shadow-2xl relative border mb-safe flex flex-col overflow-hidden ${isLight ? 'bg-white border-gray-200' : 'bg-[#18191F] border-gray-700'}`}>
                      <div className="flex flex-col items-center text-center mb-6">
                          <div className="bg-orange-500/10 p-3 rounded-full mb-2 text-orange-500 shrink-0"><AlertTriangle size={32}/></div>
                          <h3 className={`text-xl font-black mb-1 ${isLight ? 'text-black' : 'text-white'}`}>রুম দখল আছে!</h3>
                          <p className="text-[10px] text-gray-500 italic">নতুন রুম ও রিডিং দিন (ঘরটি খালি রাখুন):</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 mb-6">
                          <div>
                              <label className="text-[9px] font-bold text-gray-500 uppercase block mb-1">New Room No</label>
                              <input value={newRoomId} onChange={e => handleNewRoomChange(e.target.value)} placeholder="..." className={`w-full p-2.5 rounded-xl border font-black text-lg outline-none ${isLight ? 'bg-gray-50 border-gray-200 text-black' : 'bg-black/30 border-gray-700 text-white'}`}/>
                          </div>
                          <div>
                              <label className="text-[9px] font-bold text-gray-500 uppercase block mb-1">Start Reading</label>
                              <div className="relative">
                                  <input type="number" value={newRoomReading} onChange={e => setNewRoomReading(e.target.value)} placeholder="..." className={`w-full p-2.5 rounded-xl border font-black text-lg outline-none pr-8 ${isLight ? 'bg-gray-50 border-gray-200 text-black' : 'bg-black/30 border-gray-700 text-white'}`}/>
                                  <label className="absolute right-1 top-1 p-1.5 bg-app-accent rounded-lg cursor-pointer active:scale-90 transition-all"><input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handleMeterUpload(e, 'restore')} /><Camera size={14} className="text-black"/></label>
                              </div>
                          </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                          <button onClick={() => setRestoreConflict(null)} className={`py-3.5 rounded-xl font-black text-xs uppercase ${isLight ? 'bg-gray-100 text-gray-600' : 'bg-gray-800 text-gray-400'}`}>Cancel</button>
                          <button onClick={() => { if(newRoomId && newRoomReading) restoreTenant(restoreConflict.id, newRoomId, newRoomReading); }} disabled={!newRoomId || !newRoomReading} className="py-3.5 bg-emerald-500 text-black font-black rounded-xl text-xs uppercase disabled:opacity-30">UPDATE</button>
                      </div>
                  </div>
              </div>
          )}

          {/* COLLECT RENT MODAL - FEATURE: SMART FIFO BREAKDOWN */}
          {payTenant && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 pb-safe" onClick={() => setPayTenant(null)}>
                  <div className={`w-full max-w-[340px] p-5 rounded-[32px] shadow-2xl animate-slide-up relative mb-safe flex flex-col max-h-[90vh] ${isLight ? 'bg-white' : 'bg-[#18191F] border border-gray-700'}`} onClick={e => e.stopPropagation()}>
                      <div className="flex justify-between items-start mb-4">
                          <div>
                              <h3 className={`text-lg font-black mb-0.5 ${isLight ? 'text-black' : 'text-white'}`}>Collect Rent</h3>
                              <div className="flex items-baseline gap-1.5">
                                  <span className="text-sm font-bold text-red-400">Total Due:</span>
                                  <span className="text-2xl font-black text-red-600">৳{payTenant.due - (useAdvance ? Math.min(payTenant.due, payTenant.advance) : 0)}</span>
                              </div>
                          </div>
                          <button onClick={() => setPayTenant(null)} className="p-1.5 bg-gray-800 rounded-full text-white"><X size={14}/></button>
                      </div>

                      {/* --- UNPAID BREAKDOWN LIST (FIFO PREVIEW) --- */}
                      <div className="flex-1 overflow-y-auto mb-4 min-h-0">
                          <h4 className="text-[10px] font-black uppercase text-gray-500 tracking-widest mb-3 flex items-center gap-2">
                              <ListFilter size={12}/> বকেয়া তালিকা (Breakdown)
                          </h4>
                          <div className="space-y-2">
                              {unpaidBreakdown.map((bill) => {
                                  const cashInput = Number(payAmount) || 0;
                                  const advInput = useAdvance ? Math.min(payTenant.due, payTenant.advance) : 0;
                                  let availableMoney = cashInput + advInput;
                                  
                                  // Check if this specific bill would be paid with the current input
                                  let priorDebtSum = unpaidBreakdown
                                      .filter(b => new Date(b.date).getTime() < new Date(bill.date).getTime())
                                      .reduce((sum, b) => sum + (b.totalAmount - b.paidAmount), 0);
                                  
                                  const billDebt = bill.totalAmount - bill.paidAmount;
                                  const isCovered = (availableMoney - priorDebtSum) >= billDebt;

                                  return (
                                      <div key={bill.id} className={`p-3 rounded-2xl border transition-all flex items-center justify-between ${isCovered ? 'bg-green-500/10 border-green-500/30' : (isLight ? 'bg-gray-50 border-gray-100' : 'bg-black/20 border-white/5')}`}>
                                          <div className="flex items-center gap-3">
                                              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isCovered ? 'bg-green-500 text-white shadow-lg' : 'bg-gray-500/20 text-gray-500'}`}>
                                                  {isCovered ? <CheckCircle2 size={16}/> : <Clock size={16}/>}
                                              </div>
                                              <div>
                                                  <h5 className={`text-[11px] font-black ${isLight ? 'text-black' : 'text-white'}`}>{bill.month}</h5>
                                                  <p className="text-[9px] text-gray-500 font-bold">{new Date(bill.date).toLocaleDateString('en-GB')}</p>
                                              </div>
                                          </div>
                                          <div className="text-right">
                                              <p className={`text-sm font-black ${isCovered ? 'text-green-500' : 'text-red-500'}`}>৳{bill.totalAmount - bill.paidAmount}</p>
                                              {isCovered && <span className="text-[8px] font-black text-green-600 uppercase">Paid ✅</span>}
                                          </div>
                                      </div>
                                  );
                              })}
                              {unpaidBreakdown.length === 0 && <p className="text-xs text-gray-500 text-center italic py-4">No specific month records found.</p>}
                          </div>
                      </div>

                      <div className="space-y-3 shrink-0">
                          <div className={`p-3 rounded-xl border flex items-center gap-2 border-green-500 bg-green-500/10`}>
                              <span className="text-green-500 font-bold text-lg">৳</span>
                              <input type="number" autoFocus placeholder="Cash Amount" value={payAmount} onChange={e => setPayAmount(e.target.value)} className={`bg-transparent w-full outline-none font-black text-xl ${isLight ? 'text-black' : 'text-white'}`}/>
                              <button onClick={() => setShowCalendar(true)} className="p-2 rounded-lg bg-gray-700 text-blue-400"><Calendar size={18}/></button>
                          </div>
                          {payTenant.advance > 0 && <div className="p-2.5 rounded-xl border flex items-center justify-between bg-blue-900/10 border-blue-500/20"><div className="flex items-center gap-2"><Wallet size={16} className="text-blue-500"/><div><p className="text-[9px] font-bold text-gray-400 uppercase">Advance Available</p><p className="font-bold text-xs text-blue-400">৳{payTenant.advance}</p></div></div><input type="checkbox" checked={useAdvance} onChange={e => setUseAdvance(e.target.checked)} className="w-4 h-4 accent-blue-500"/></div>}
                          {nextDate && <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[10px] text-center font-bold text-blue-500">Reminder: {new Date(nextDate).toDateString()}</div>}
                          <button onClick={receivePayment} disabled={!payAmount && !useAdvance} className="w-full py-4 bg-green-500 text-white font-black rounded-xl text-base shadow-lg shadow-green-500/20 active:scale-95 transition">Confirm Pay</button>
                      </div>
                  </div>
              </div>
          )}
          <CustomCalendarModal isOpen={showCalendar} onClose={() => setShowCalendar(false)} onSelect={(date) => setNextDate(date)} />
      </div>
  );
};
export default Tenants;
