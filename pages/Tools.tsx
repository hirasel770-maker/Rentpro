
import React, { useState, useEffect } from 'react';
import { AppData, Medicine, Page } from '../types';
import TopBar from '../components/TopBar';
import { scheduleRepeatingNotification, cancelNotification, requestNotificationPermission, triggerNavEmotion } from './services/notificationService';
import { 
  Pill, X, Trash2, Hourglass, 
  DollarSign, ArrowRightLeft, Calculator, ListTodo, RefreshCw, Stethoscope,
  ChevronUp, ChevronDown, Clock, Calendar, CheckCircle2, Search, Circle, CheckCircle,
  Droplets, Droplet, FlaskConical, Syringe, ClipboardList, Info, Plus
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';

interface Props {
  data: AppData;
  setData: (data: AppData) => void;
  onOpenSettings: () => void;
  setPage: (page: Page) => void;
}

const MED_TYPES = [
    { id: 'tablet', label: 'Tablet', icon: Pill },
    { id: 'capsule', label: 'Capsule', icon: FlaskConical },
    { id: 'syrup', label: 'Syrup', icon: Droplet },
    { id: 'injection', label: 'Injc.', icon: Syringe },
    { id: 'drops', label: 'Drops', icon: Droplets },
];

const COLORS = [
    { id: 'red', hex: '#FF3D57', bg: 'bg-[#FF3D57]' },
    { id: 'blue', hex: '#2196F3', bg: 'bg-[#2196F3]' },
    { id: 'green', hex: '#00C853', bg: 'bg-[#00C853]' },
    { id: 'yellow', hex: '#FFAB00', bg: 'bg-[#FFAB00]' },
    { id: 'purple', hex: '#AA00FF', bg: 'bg-[#AA00FF]' },
];

const UNITS = ['mg', 'mcg', 'g', 'ml', 'IU', 'Pill'];

const Tools: React.FC<Props> = ({ data, setData, onOpenSettings, setPage }) => {
  const isLight = data.settings.theme === 'light';
  const [activeTool, setActiveTool] = useState<string | null>(null);

  // Medicine State
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medUnit, setMedUnit] = useState('mg');
  const [medType, setMedType] = useState<any>('tablet');
  const [medColor, setMedColor] = useState('#FF3D57');
  const [clockHour, setClockHour] = useState(8);
  const [clockMinute, setClockMinute] = useState(0);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>('AM');
  const [medDuration, setMedDuration] = useState('');
  const [medInstruction, setMedInstruction] = useState('After Food');

  const getRemainingDays = (med: Medicine) => {
      if (!med.startDate || !med.duration) return null;
      const start = new Date(med.startDate);
      const end = new Date(start);
      end.setDate(start.getDate() + parseInt(med.duration));
      const diff = end.getTime() - new Date().getTime();
      return Math.max(0, Math.ceil(diff / (1000 * 3600 * 24)));
  };

  const addMedicine = async () => {
      if (!medName || !medDosage) {
          alert("Please enter medicine details");
          return;
      }
      
      if (Capacitor.isNativePlatform()) {
          const granted = await requestNotificationPermission();
          if (!granted) {
              alert("Please allow notifications for the alarm to work.");
              return;
          }
      }

      const id = Date.now().toString();
      let hour24 = clockHour;
      if (ampm === 'PM' && clockHour !== 12) hour24 += 12;
      if (ampm === 'AM' && clockHour === 12) hour24 = 0;
      
      const timeString = `${hour24.toString().padStart(2, '0')}:${clockMinute.toString().padStart(2, '0')}`;

      const newMed: Medicine = {
          id,
          name: medName,
          time: timeString, 
          instruction: medInstruction as any,
          duration: medDuration,
          startDate: new Date().toISOString(),
          type: medType,
          color: medColor,
          dosage: medDosage,
          unit: medUnit
      };
      
      const updatedMeds = [...(data.medicines || []), newMed];
      setData({ ...data, medicines: updatedMeds });

      const notifId = parseInt(id.slice(-8));
      await scheduleRepeatingNotification(
          notifId, 
          medName, 
          `🚨 TIME TO TAKE: ${medName} (${medDosage}${medUnit}) - ${medInstruction}`,
          hour24, 
          clockMinute
      );

      triggerNavEmotion('success');
      setMedName(''); setMedDosage(''); setMedDuration('');
  };

  const deleteMedicine = (id: string) => {
      if(!confirm("Remove this medicine?")) return;
      const updated = (data.medicines || []).filter(m => m.id !== id);
      setData({ ...data, medicines: updated });
      cancelNotification(parseInt(id.slice(-8)));
  };

  return (
    <div className={`h-screen flex flex-col animate-fade-in ${isLight ? 'bg-app-lightBg' : 'bg-[#0F1014]'}`}>
        <div className="flex-none z-50">
            <TopBar title={<><span className={isLight ? 'text-black' : 'text-white'}>Utility</span><span className="text-blue-500">Box</span></>} data={data} onOpenSettings={onOpenSettings} />
        </div>

        <div className="flex-1 overflow-y-auto p-5 pb-32">
            {!activeTool ? (
                <div className="grid grid-cols-2 gap-4">
                    <button onClick={() => setActiveTool('medicine')} className={`p-6 rounded-[32px] border flex flex-col items-center justify-center gap-3 transition-all active:scale-95 ${isLight ? 'bg-white border-gray-200 shadow-sm' : 'bg-[#18191F] border-gray-800'}`}>
                        <div className="w-16 h-16 rounded-full flex items-center justify-center bg-rose-500/10 text-rose-500"><Pill size={32} /></div>
                        <span className="font-black text-sm">Pill Reminder</span>
                    </button>
                    <button onClick={() => setPage('todos')} className={`p-6 rounded-[32px] border flex flex-col items-center justify-center gap-3 transition-all active:scale-95 ${isLight ? 'bg-white border-gray-200 shadow-sm' : 'bg-[#18191F] border-gray-800'}`}>
                        <div className="w-16 h-16 rounded-full flex items-center justify-center bg-blue-500/10 text-blue-500"><ListTodo size={32} /></div>
                        <span className="font-black text-sm">Task List</span>
                    </button>
                </div>
            ) : (
                <div className="animate-slide-up space-y-6">
                    <div className="flex items-center justify-between">
                        <button onClick={() => setActiveTool(null)} className="flex items-center gap-2 font-bold text-gray-500 active:scale-95 transition"><ArrowRightLeft size={16} className="rotate-180"/> Back</button>
                    </div>

                    {/* PILL REMINDER FORM - INTEGRATED PER IMAGE */}
                    <div className={`p-6 rounded-[36px] space-y-6 shadow-2xl ${isLight ? 'bg-white border border-gray-100' : 'bg-[#1E1F26] border border-white/5'}`}>
                        {/* Medicine Name */}
                        <div className={`px-5 py-4 rounded-2xl ${isLight ? 'bg-gray-100' : 'bg-black/20'}`}>
                            <input 
                              value={medName} 
                              onChange={e => setMedName(e.target.value)} 
                              placeholder="Medicine Name" 
                              className={`w-full bg-transparent outline-none font-black text-xl ${isLight ? 'text-gray-800 placeholder-gray-400' : 'text-white placeholder-white/20'}`} 
                            />
                        </div>

                        {/* Dose & Unit */}
                        <div className="flex gap-3">
                            <div className={`flex-1 px-5 py-4 rounded-2xl ${isLight ? 'bg-gray-100' : 'bg-black/20'}`}>
                                <input 
                                  value={medDosage} 
                                  type="number" 
                                  onChange={e => setMedDosage(e.target.value)} 
                                  placeholder="Dose (e.g. 500)" 
                                  className={`w-full bg-transparent outline-none font-bold text-base ${isLight ? 'text-gray-700' : 'text-white'}`} 
                                />
                            </div>
                            <div className={`w-24 px-4 py-4 rounded-2xl flex items-center relative ${isLight ? 'bg-gray-100' : 'bg-black/20'}`}>
                                <select 
                                  value={medUnit} 
                                  onChange={e => setMedUnit(e.target.value)} 
                                  className={`w-full bg-transparent outline-none font-bold text-base appearance-none ${isLight ? 'text-gray-700' : 'text-white'}`}
                                >
                                    {UNITS.map(u => <option key={u} value={u} className="text-black">{u}</option>)}
                                </select>
                                <ChevronDown size={14} className="absolute right-4 text-gray-500 pointer-events-none" />
                            </div>
                        </div>

                        {/* Digital Clock Grid Selector */}
                        <div className={`p-4 rounded-3xl ${isLight ? 'bg-gray-50' : 'bg-black/30'}`}>
                            <div className="flex justify-center items-center gap-4">
                                {/* Hour */}
                                <div className="text-center">
                                    <div className="text-[10px] font-bold text-gray-500 mb-1 tracking-widest uppercase">Hour</div>
                                    <div className="flex flex-col items-center">
                                        <button onClick={() => setClockHour(h => h === 12 ? 1 : h + 1)} className="p-1.5 hover:bg-white/5 rounded-lg active:scale-75 transition"><ChevronUp size={18} className="text-gray-400"/></button>
                                        <span className={`text-4xl font-black font-mono w-14 my-1 ${isLight ? 'text-gray-800' : 'text-white'}`}>{clockHour.toString().padStart(2, '0')}</span>
                                        <button onClick={() => setClockHour(h => h === 1 ? 12 : h - 1)} className="p-1.5 hover:bg-white/5 rounded-lg active:scale-75 transition"><ChevronDown size={18} className="text-gray-400"/></button>
                                    </div>
                                </div>
                                
                                <span className="text-2xl font-black text-gray-700 pb-2">:</span>

                                {/* Min */}
                                <div className="text-center">
                                    <div className="text-[10px] font-bold text-gray-500 mb-1 tracking-widest uppercase">Min</div>
                                    <div className="flex flex-col items-center">
                                        <button onClick={() => setClockMinute(m => m >= 55 ? 0 : m + 5)} className="p-1.5 hover:bg-white/5 rounded-lg active:scale-75 transition"><ChevronUp size={18} className="text-gray-400"/></button>
                                        <span className={`text-4xl font-black font-mono w-14 my-1 ${isLight ? 'text-gray-800' : 'text-white'}`}>{clockMinute.toString().padStart(2, '0')}</span>
                                        <button onClick={() => setClockMinute(m => m < 5 ? 55 : m - 5)} className="p-1.5 hover:bg-white/5 rounded-lg active:scale-75 transition"><ChevronDown size={18} className="text-gray-400"/></button>
                                    </div>
                                </div>

                                {/* AM/PM Toggle */}
                                <button 
                                  onClick={() => setAmpm(p => p === 'AM' ? 'PM' : 'AM')} 
                                  className="ml-4 w-16 h-12 rounded-2xl bg-[#FF3D57] text-white font-black text-base shadow-lg shadow-rose-500/30 active:scale-90 transition"
                                >
                                    {ampm}
                                </button>
                            </div>
                        </div>

                        {/* Type Selector */}
                        <div className="grid grid-cols-5 gap-2 px-1">
                            {MED_TYPES.map(t => (
                                <button 
                                  key={t.id} 
                                  onClick={() => setMedType(t.id)} 
                                  className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl transition-all border-2 ${medType === t.id ? 'border-rose-500 bg-rose-500/5 text-rose-500' : 'border-transparent opacity-30 text-gray-400'}`}
                                >
                                    <t.icon size={24} />
                                    <span className="text-[8px] font-black uppercase tracking-tight">{t.label}</span>
                                </button>
                            ))}
                        </div>

                        {/* Color Selector */}
                        <div className="flex justify-center gap-4 py-1">
                            {COLORS.map(c => (
                                <button 
                                  key={c.id} 
                                  onClick={() => setMedColor(c.hex)} 
                                  className={`w-9 h-9 rounded-full transition-all relative ${c.bg} ${medColor === c.hex ? 'scale-110 shadow-lg' : 'scale-90 opacity-60'}`}
                                >
                                    {medColor === c.hex && (
                                        <div className="absolute -inset-1 border-2 border-white rounded-full"></div>
                                    )}
                                </button>
                            ))}
                        </div>

                        {/* Instruction & Duration */}
                        <div className="flex gap-3">
                            <div className={`flex-1 px-4 py-4 rounded-2xl flex items-center relative ${isLight ? 'bg-gray-100' : 'bg-black/20'}`}>
                                <select 
                                  value={medInstruction} 
                                  onChange={e => setMedInstruction(e.target.value)} 
                                  className={`w-full bg-transparent outline-none font-bold text-sm appearance-none ${isLight ? 'text-gray-700' : 'text-white'}`}
                                >
                                    <option className="text-black">After Food</option>
                                    <option className="text-black">Before Food</option>
                                    <option className="text-black">Empty Stomach</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-4 text-gray-500 pointer-events-none" />
                            </div>
                            <div className={`w-32 px-5 py-4 rounded-2xl ${isLight ? 'bg-gray-100' : 'bg-black/20'}`}>
                                <input 
                                  value={medDuration} 
                                  type="number" 
                                  onChange={e => setMedDuration(e.target.value)} 
                                  placeholder="Days (e.g. 7)" 
                                  className={`w-full bg-transparent outline-none font-bold text-sm ${isLight ? 'text-gray-700' : 'text-white'}`} 
                                />
                            </div>
                        </div>

                        <button 
                          onClick={addMedicine} 
                          className="w-full py-5 bg-[#FF3D57] text-white font-black rounded-[24px] shadow-xl shadow-rose-500/20 active:scale-95 transition text-lg tracking-widest uppercase"
                        >
                            Set Reminder
                        </button>
                    </div>

                    {/* ALARM LIST */}
                    <div className="space-y-3 pt-4">
                        <div className="flex items-center justify-between px-2">
                             <h4 className="text-[11px] font-black uppercase tracking-[2px] text-gray-500">Daily Schedule</h4>
                             {data.medicines && data.medicines.length > 0 && <span className="text-[10px] bg-white/5 text-gray-400 px-2 py-0.5 rounded-full font-bold">{data.medicines.length} Alarms</span>}
                        </div>
                        {(!data.medicines || data.medicines.length === 0) ? (
                            <div className="text-center py-10 opacity-20 border-2 border-dashed border-gray-700 rounded-[36px]">
                                <Pill size={40} className="mx-auto mb-2" />
                                <p className="font-bold text-xs">Your schedule is empty</p>
                            </div>
                        ) : (
                            data.medicines.map(med => {
                                const daysLeft = getRemainingDays(med);
                                const isFinished = daysLeft !== null && daysLeft <= 0;
                                const [h, m] = med.time.split(':');
                                const ampm_l = parseInt(h) >= 12 ? 'PM' : 'AM';
                                const h12 = parseInt(h) % 12 || 12;
                                const MedIcon = MED_TYPES.find(t => t.id === med.type)?.icon || Pill;

                                return (
                                    <div key={med.id} className={`p-4 rounded-[28px] border flex items-center justify-between transition-all ${isFinished ? 'opacity-40 grayscale' : 'hover:scale-[1.02]'} ${isLight ? 'bg-white border-gray-100 shadow-sm' : 'bg-[#1E1F26] border-white/5 shadow-xl'}`}>
                                        <div className="flex items-center gap-4">
                                            <div className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center text-white shadow-lg" style={{ backgroundColor: med.color }}>
                                                <span className="text-sm font-black font-mono leading-none">{h12}:{m}</span>
                                                <span className="text-[8px] font-bold uppercase mt-0.5 opacity-80">{ampm_l}</span>
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <MedIcon size={14} style={{ color: med.color }} />
                                                    <h4 className={`font-black text-base leading-tight ${isLight ? 'text-black' : 'text-white'}`}>{med.name}</h4>
                                                </div>
                                                <div className="flex items-center gap-2 text-[9px] mt-1 font-bold">
                                                    <span className={`px-1.5 py-0.5 rounded ${isLight ? 'bg-gray-100 text-gray-500' : 'bg-white/5 text-gray-400'}`}>{med.dosage}{med.unit}</span>
                                                    <span className="text-blue-500 px-1.5 py-0.5 rounded bg-blue-500/10">{med.instruction}</span>
                                                    {daysLeft !== null && !isFinished && (
                                                        <span className="text-emerald-500 flex items-center gap-1 font-black"><Hourglass size={8}/> {daysLeft}d left</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <button onClick={() => deleteMedicine(med.id)} className="p-3 text-red-500 bg-red-500/10 rounded-full active:scale-90 transition"><Trash2 size={18}/></button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};

export default Tools;
