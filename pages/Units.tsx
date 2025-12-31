
import React, { useState, useEffect } from 'react';
import { AppData, Unit, Tenant, Bill } from '../types';
import TopBar from '../components/TopBar';
import { Zap, Home, Plus, X, User, Phone, Eye, CreditCard, Rotate3D, Share2, Layers, RefreshCw, Wallet, AlertCircle, CheckCircle2, Sparkles, ArrowRightLeft, RotateCw, Trash2, Camera } from 'lucide-react';

interface Props {
  data: AppData;
  setData: (data: AppData) => void;
  onOpenSettings: () => void;
}

const EstateControlRoom: React.FC<Props> = ({ data, setData, onOpenSettings }) => {
  const isLight = data.settings.theme === 'light';
  
  const [isAdding, setIsAdding] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newMeterNo, setNewMeterNo] = useState('');
  
  // Modal State
  const [selectedUnit, setSelectedUnit] = useState<{ unit: Unit, tenant?: Tenant } | null>(null);
  
  // LIGHTBOX STATE
  const [activeDoc, setActiveDoc] = useState<'profile' | 'nid' | 'meter' | null>(null);
  const [nidSide, setNidSide] = useState<'front' | 'back'>('front'); // Track which side is showing
  const [rotation, setRotation] = useState(0); // Track rotation angle

  // Helper: Normalize strings for comparison
  const norm = (str: string) => str ? str.trim().toLowerCase() : '';

  const handleAddUnit = () => {
      if (!newUnitName.trim()) {
          alert("Please enter a room name (e.g. 105)");
          return;
      }
      if (data.units.some(u => norm(u.name) === norm(newUnitName))) {
          alert("Unit name already exists!");
          return;
      }
      const newUnit: Unit = {
          id: Date.now().toString(),
          name: newUnitName,
          meterNumber: newMeterNo || 'N/A',
          currentMeterReading: 0,
          status: 'vacant'
      };
      setData({ ...data, units: [...data.units, newUnit] });
      setNewUnitName('');
      setNewMeterNo('');
      setIsAdding(false);
  };

  // NEW FEATURE: Sync Rooms from Tenants List
  const syncRoomsFromTenants = () => {
      const existingNames = new Set(data.units.map(u => norm(u.name)));
      const newUnits: Unit[] = [];
      
      data.tenants.forEach(t => {
          if (t.status === 'Active' && t.unitId && !existingNames.has(norm(t.unitId))) {
              newUnits.push({
                  id: 'auto_' + Date.now() + Math.random(),
                  name: t.unitId,
                  meterNumber: t.meterNumber || 'N/A',
                  currentMeterReading: t.currentMeterReading || 0,
                  status: 'occupied'
              });
              existingNames.add(norm(t.unitId));
          }
      });

      if (newUnits.length > 0) {
          setData({ ...data, units: [...data.units, ...newUnits] });
          alert(`✅ ${newUnits.length} rooms auto-created from tenant list!`);
      } else {
          alert("All active tenants already have rooms assigned.");
      }
  };

  const handleDeleteUnit = (id: string, name: string) => {
      const isOccupied = data.tenants.some(t => norm(t.unitId) === norm(name) && t.status === 'Active');
      if (isOccupied) {
          alert("🚫 Cannot delete this room!\n\nThere is an active tenant living here.");
          return;
      }
      if(confirm(`Destroy Room ${name} from the map?`)) {
          setData({ ...data, units: data.units.filter(u => u.id !== id) });
          setSelectedUnit(null);
      }
  };

  const handleCardClick = (unit: Unit) => {
      // Robust matching
      const tenant = data.tenants.find(t => norm(t.unitId) === norm(unit.name) && t.status === 'Active');
      setSelectedUnit({ unit, tenant });
  };

  const shareDocument = async (imgBase64: string, name: string) => {
      if (!imgBase64) return;
      if (navigator.share) {
          try {
              const fetchRes = await fetch(imgBase64);
              const blob = await fetchRes.blob();
              const file = new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
              await navigator.share({
                  files: [file],
                  title: name,
              });
          } catch (e: any) {
              if (e.name !== 'AbortError') console.error(e);
          }
      } else {
          alert("Sharing not supported on this device.");
      }
  };

  const toggleNidSide = () => {
      if (selectedUnit?.tenant?.idBackImage) {
          setNidSide(prev => prev === 'front' ? 'back' : 'front');
          setRotation(0); // Reset rotation on flip
      }
  };

  // Get Latest Meter Image for the Selected Tenant
  const getLatestMeterImage = (tenantId?: string) => {
      if (!tenantId) return null;
      const latestWithImg = data.bills
          .filter(b => b.tenantId === tenantId && b.meterImage)
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
      return latestWithImg?.meterImage || null;
  };

  const latestMeterPhoto = selectedUnit?.tenant ? getLatestMeterImage(selectedUnit.tenant.id) : null;

  return (
    <div className={`h-screen flex flex-col animate-fade-in ${isLight ? 'bg-[#F2F4F7]' : 'bg-[#0F1014]'}`}>
      
      <div className="flex-none z-50">
          <TopBar 
            title={<><span className={isLight ? 'text-gray-800' : 'text-white'}>Estate</span><span className="text-emerald-500">Control</span></>} 
            data={data} 
            onOpenSettings={onOpenSettings} 
          />
      </div>
      
      <div className="flex-1 overflow-y-auto pb-32">
          <div className="px-5 mt-4">
              {/* Header Actions */}
              <div className="flex justify-between items-center mb-6">
                   <div>
                       <h3 className={`text-sm font-black uppercase tracking-wider ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>Floor Plan</h3>
                       <p className="text-[10px] text-gray-400 font-bold">{data.units.length} Properties Configured</p>
                   </div>
                   <div className="flex gap-2">
                       {/* Auto Sync Button */}
                       <button onClick={syncRoomsFromTenants} className={`w-9 h-9 rounded-xl flex items-center justify-center border shadow-sm active:scale-95 transition ${isLight ? 'bg-white border-gray-200 text-blue-500 hover:bg-blue-50' : 'bg-white/5 border-white/10 text-blue-400 hover:bg-white/10'}`}>
                           <RefreshCw size={16} />
                       </button>
                       <button onClick={() => setIsAdding(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/30 active:scale-95 transition">
                           <Plus size={14} strokeWidth={3} /> Add Room
                       </button>
                   </div>
              </div>

              {/* Empty State Helper */}
              {data.units.length === 0 && (
                  <div className="text-center py-12 border-2 border-dashed rounded-[32px] opacity-60 flex flex-col items-center">
                      <div className="bg-gray-100 dark:bg-white/5 p-4 rounded-full mb-3">
                        <Home size={32} className="text-gray-400"/>
                      </div>
                      <p className="text-sm font-bold mb-2">No Rooms Created Yet</p>
                      <button onClick={syncRoomsFromTenants} className="px-5 py-2.5 bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg active:scale-95 transition mt-2">
                          ⚡ Auto-Create from Tenants
                      </button>
                  </div>
              )}

              <div className="grid grid-cols-2 gap-3 pb-4">
                  {data.units.map(unit => {
                      const tenant = data.tenants.find(t => norm(t.unitId) === norm(unit.name) && t.status === 'Active');
                      const isOccupied = !!tenant;
                      const hasDue = tenant && tenant.due > 0;
                      const hasAdvance = tenant && tenant.advance > 0;

                      // --- DYNAMIC CARD STYLING ---
                      let cardBg = "";
                      let borderColor = "";
                      let shadow = "";
                      let roomNumColor = "";
                      let statusBadge = null;

                      if (!isOccupied) {
                          // VACANT STATE
                          cardBg = isLight ? "bg-white/60" : "bg-white/5";
                          borderColor = isLight ? "border-gray-200 border-dashed" : "border-white/10 border-dashed";
                          roomNumColor = isLight ? "text-gray-400" : "text-gray-500";
                          statusBadge = <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Vacant</span>;
                      } else if (hasDue) {
                          // DUE STATE (ALERT)
                          cardBg = isLight ? "bg-gradient-to-br from-white to-red-50" : "bg-gradient-to-br from-[#1a0505] to-[#2a0a0a]";
                          borderColor = "border-red-500/50";
                          shadow = isLight ? "shadow-[0_8px_20px_-6px_rgba(239,68,68,0.2)]" : "shadow-[0_0_20px_-5px_rgba(239,68,68,0.3)]";
                          roomNumColor = "text-red-500";
                          statusBadge = (
                              <div className="flex items-center gap-1 bg-red-500 text-white px-2 py-0.5 rounded-md shadow-sm">
                                  <AlertCircle size={8} fill="currentColor" className="text-red-800" />
                                  <span className="text-[9px] font-bold uppercase">Due</span>
                              </div>
                          );
                      } else {
                          // OK STATE (CLEAN)
                          cardBg = isLight ? "bg-gradient-to-br from-white to-emerald-50" : "bg-gradient-to-br from-[#051a10] to-[#0a2015]";
                          borderColor = "border-emerald-500/30";
                          shadow = isLight ? "shadow-[0_8px_20px_-6px_rgba(16,185,129,0.2)]" : "shadow-[0_0_20px_-5px_rgba(16,185,129,0.2)]";
                          roomNumColor = "text-emerald-500";
                          statusBadge = (
                              <div className="flex items-center gap-1 bg-emerald-500 text-white px-2 py-0.5 rounded-md shadow-sm">
                                  <CheckCircle2 size={8} />
                                  <span className="text-[9px] font-bold uppercase">Paid</span>
                              </div>
                          );
                      }

                      return (
                          <div 
                            key={unit.id} 
                            onClick={() => handleCardClick(unit)}
                            className={`relative min-h-[140px] w-full rounded-[24px] flex flex-col p-3.5 cursor-pointer transition-all duration-300 active:scale-95 border group ${cardBg} ${borderColor} ${shadow}`}
                          >
                              {/* Background Glow for Dark Mode */}
                              {!isLight && isOccupied && (
                                  <div className={`absolute top-0 right-0 w-20 h-20 bg-gradient-to-br ${hasDue ? 'from-red-500' : 'from-emerald-500'} to-transparent opacity-10 blur-2xl rounded-full pointer-events-none`}></div>
                              )}

                              {/* HEADER: Room Name & Status */}
                              <div className="flex justify-between items-start mb-3 relative z-10">
                                  <div className="flex flex-col">
                                      <span className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>Room</span>
                                      <h3 className={`text-xl font-black leading-none ${roomNumColor}`}>{unit.name}</h3>
                                  </div>
                                  {statusBadge}
                              </div>

                              {/* BODY: Tenant Info or Vacant Placeholder */}
                              <div className="flex-1 flex flex-col justify-end relative z-10">
                                  {isOccupied ? (
                                      <>
                                          <div className="flex items-center gap-2 mb-3">
                                              <div className={`w-8 h-8 rounded-full flex items-center justify-center overflow-hidden border shadow-sm ${isLight ? 'border-white bg-gray-200' : 'border-white/10 bg-gray-700'}`}>
                                                  {tenant.profileImage ? (
                                                      <img src={tenant.profileImage} className="w-full h-full object-cover"/>
                                                  ) : (
                                                      <User size={14} className="text-gray-500"/>
                                                  )}
                                              </div>
                                              <div className="min-w-0">
                                                  <p className={`text-xs font-bold truncate ${isLight ? 'text-gray-800' : 'text-gray-200'}`}>{tenant.name}</p>
                                                  <p className={`text-[9px] font-medium truncate ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>{tenant.phone}</p>
                                              </div>
                                          </div>

                                          {/* FINANCIAL PILLS */}
                                          <div className="space-y-1.5">
                                              {/* Rent/Due Pill */}
                                              <div className={`flex justify-between items-center px-2 py-1 rounded-lg border ${isLight ? 'bg-white border-gray-100' : 'bg-black/20 border-white/5'}`}>
                                                  <span className={`text-[9px] font-bold uppercase ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>{hasDue ? 'Due' : 'Rent'}</span>
                                                  <span className={`text-xs font-black ${hasDue ? 'text-red-500' : (isLight ? 'text-gray-700' : 'text-white')}`}>৳{hasDue ? tenant.due : tenant.rentAmount}</span>
                                              </div>

                                              {/* Advance Pill (Smart Logic) */}
                                              <div className={`flex justify-between items-center px-2 py-1 rounded-lg border ${hasAdvance ? (isLight ? 'bg-blue-50 border-blue-100' : 'bg-blue-900/10 border-blue-500/20') : (isLight ? 'bg-orange-50 border-orange-100' : 'bg-orange-900/10 border-orange-500/20')}`}>
                                                  <div className="flex items-center gap-1">
                                                      <Wallet size={8} className={hasAdvance ? 'text-blue-500' : 'text-orange-500'} />
                                                      <span className={`text-[9px] font-bold uppercase ${hasAdvance ? 'text-blue-600 dark:text-blue-400' : 'text-orange-600 dark:text-orange-400'}`}>Adv</span>
                                                  </div>
                                                  <span className={`text-[10px] font-bold ${hasAdvance ? 'text-blue-600 dark:text-blue-400' : 'text-orange-600 dark:text-orange-400'}`}>
                                                      {hasAdvance ? `৳${tenant.advance}` : 'Pending'}
                                                  </span>
                                              </div>
                                          </div>
                                      </>
                                  ) : (
                                      <div className="flex flex-col items-center justify-center h-full opacity-40 mb-2">
                                          <Plus size={24} className={isLight ? 'text-gray-400' : 'text-gray-600'} />
                                          <span className="text-[9px] font-bold mt-1">Tap to Add</span>
                                      </div>
                                  )}
                              </div>
                          </div>
                      );
                  })}
              </div>
          </div>
      </div>

      {/* 3. ADD UNIT MODAL */}
      {isAdding && (
          <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in pb-safe" onClick={() => setIsAdding(false)}>
              <div className={`w-full max-w-xs p-6 rounded-[32px] shadow-2xl relative flex flex-col ${isLight ? 'bg-white' : 'bg-[#18191F] border border-gray-700'}`} onClick={e => e.stopPropagation()}>
                  <h3 className={`font-bold mb-4 ${isLight ? 'text-black' : 'text-white'}`}>New Room</h3>
                  <input value={newUnitName} onChange={e => setNewUnitName(e.target.value)} placeholder="Room Name (e.g. 105)" className={`w-full p-4 rounded-2xl outline-none font-bold mb-3 ${isLight ? 'bg-gray-100 text-black' : 'bg-black/30 text-white border border-white/10'}`} autoFocus />
                  <input value={newMeterNo} onChange={e => setNewMeterNo(e.target.value)} placeholder="Meter Number (Optional)" className={`w-full p-4 rounded-2xl outline-none font-bold ${isLight ? 'bg-gray-100 text-black' : 'bg-black/30 text-white border border-white/10'}`} />
                  <button onClick={handleAddUnit} className="w-full py-4 bg-emerald-500 text-black font-bold rounded-2xl mt-4 active:scale-95 transition">Build Room</button>
              </div>
          </div>
      )}

      {/* 4. ROOM DETAILS MODAL (The Profile View) */}
      {selectedUnit && (
          <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 pb-safe" onClick={() => setSelectedUnit(null)}>
              <div className={`w-full sm:max-w-sm max-h-[85vh] rounded-[32px] p-6 animate-slide-up relative flex flex-col overflow-hidden mb-20 ${isLight ? 'bg-white' : 'bg-[#18191F] border border-gray-700'}`} onClick={e => e.stopPropagation()}>
                  
                  {/* Header */}
                  <div className="flex justify-between items-start mb-6 shrink-0">
                      <div>
                          <h2 className={`text-2xl font-black ${isLight ? 'text-black' : 'text-white'}`}>{selectedUnit.unit.name}</h2>
                          <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                              <Zap size={12} className="text-yellow-500"/> <span className="font-mono">{selectedUnit.unit.meterNumber}</span>
                          </div>
                      </div>
                      <button onClick={() => setSelectedUnit(null)} className={`p-2 rounded-xl transition ${isLight ? 'bg-gray-100 hover:bg-gray-200 text-gray-600' : 'bg-white/10 hover:bg-white/20 text-white'}`}><X size={18} /></button>
                  </div>

                  {/* Body */}
                  <div className="flex-1 overflow-y-auto min-h-0">
                      {selectedUnit.tenant ? (
                          <>
                            <div className={`p-4 rounded-2xl border mb-4 ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-black/20 border-gray-700'}`}>
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="w-16 h-16 rounded-2xl bg-gray-300 overflow-hidden shrink-0 border-2 border-white/20">
                                        {selectedUnit.tenant.profileImage ? <img src={selectedUnit.tenant.profileImage} className="w-full h-full object-cover"/> : <User size={24} className="m-auto mt-4 text-gray-500"/>}
                                    </div>
                                    <div>
                                        <h3 className={`font-bold text-lg ${isLight ? 'text-black' : 'text-white'}`}>{selectedUnit.tenant.name}</h3>
                                        <a href={`tel:${selectedUnit.tenant.phone}`} className="flex items-center gap-1 text-xs text-blue-500 font-bold mt-1"><Phone size={12}/> {selectedUnit.tenant.phone}</a>
                                        {selectedUnit.tenant.entryDate && <p className="text-[10px] text-gray-500 mt-1">Joined: {new Date(selectedUnit.tenant.entryDate).toLocaleDateString()}</p>}
                                    </div>
                                </div>
                                
                                {/* 3-COLUMN GRID: RENT | DUE | UNIT RATE */}
                                <div className="grid grid-cols-3 gap-2 text-center">
                                    {/* RENT */}
                                    <div className={`p-3 rounded-xl ${isLight ? 'bg-white' : 'bg-white/5'}`}>
                                        <span className="text-[10px] text-gray-500 font-bold uppercase">RENT</span>
                                        <div className={`text-lg font-black ${isLight ? 'text-black' : 'text-white'}`}>৳{selectedUnit.tenant.rentAmount}</div>
                                    </div>
                                    
                                    {/* DUE */}
                                    <div className={`p-3 rounded-xl ${selectedUnit.tenant.due > 0 ? 'bg-red-500/10' : (isLight ? 'bg-white' : 'bg-white/5')}`}>
                                        <span className="text-[10px] text-gray-500 font-bold uppercase">DUE</span>
                                        <div className={`text-lg font-black ${selectedUnit.tenant.due > 0 ? 'text-red-500' : 'text-emerald-500'}`}>৳{selectedUnit.tenant.due}</div>
                                    </div>

                                    {/* UNIT RATE (NEW FEATURE) */}
                                    <div className={`p-3 rounded-xl border ${isLight ? 'bg-yellow-50 border-yellow-100' : 'bg-yellow-500/10 border-yellow-500/20'}`}>
                                        <span className="text-[10px] text-gray-500 font-bold uppercase">RATE</span>
                                        <div className="text-lg font-black text-yellow-600 dark:text-yellow-500">
                                            {/* Show Tenant Unit Price or fallback to Global Setting */}
                                            ৳{selectedUnit.tenant.unitPrice !== undefined ? selectedUnit.tenant.unitPrice : data.settings.unitPrice}
                                        </div>
                                    </div>
                                </div>
                                
                                {/* ADVANCE INFO IN MODAL */}
                                <div className={`mt-2 p-3 rounded-xl text-center border ${selectedUnit.tenant.advance > 0 ? (isLight ? 'bg-blue-50 border-blue-100' : 'bg-blue-900/10 border-blue-500/20') : (isLight ? 'bg-orange-50 border-orange-100' : 'bg-orange-900/10 border-orange-500/20')}`}>
                                    <span className={`text-[10px] font-bold uppercase tracking-widest block mb-1 ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Security Deposit (Advance)</span>
                                    <div className={`text-xl font-black ${selectedUnit.tenant.advance > 0 ? 'text-blue-500' : 'text-orange-500 animate-pulse'}`}>
                                        {selectedUnit.tenant.advance > 0 ? `৳${selectedUnit.tenant.advance}` : 'Payment Pending'}
                                    </div>
                                </div>
                            </div>

                            {/* DOCUMENT GALLERY */}
                            <div>
                                <h4 className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Documents & ID</h4>
                                <div className="grid grid-cols-3 gap-2">
                                    {/* Profile Photo Button */}
                                    <button 
                                        onClick={() => { setActiveDoc('profile'); setRotation(0); }}
                                        className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 relative overflow-hidden group active:scale-95 transition ${isLight ? 'bg-white border-gray-200' : 'bg-black/20 border-gray-700'}`}
                                    >
                                        {selectedUnit.tenant.profileImage ? (
                                            <>
                                              <img src={selectedUnit.tenant.profileImage} className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                              <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-transparent transition-all">
                                                  <User className="text-white drop-shadow-md" size={20} />
                                              </div>
                                            </>
                                        ) : (
                                            <>
                                              <User size={18} className="text-gray-500"/>
                                              <span className="text-[8px] font-bold text-gray-500">Profile</span>
                                            </>
                                        )}
                                    </button>

                                    {/* NID Card Button */}
                                    <button 
                                        onClick={() => { if(selectedUnit.tenant?.idImage) { setActiveDoc('nid'); setRotation(0); setNidSide('front'); } }}
                                        className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 relative overflow-hidden group active:scale-95 transition ${isLight ? 'bg-white border-gray-200' : 'bg-black/20 border-gray-700'}`}
                                    >
                                        {selectedUnit.tenant.idImage ? (
                                            <>
                                              <img src={selectedUnit.tenant.idImage} className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                              <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-transparent transition-all">
                                                  <CreditCard className="text-white drop-shadow-md" size={20} />
                                              </div>
                                              {selectedUnit.tenant.idBackImage && (
                                                  <div className="absolute top-1 right-1 bg-black/50 text-white text-[7px] font-bold px-1 rounded flex items-center gap-0.5">
                                                      <Layers size={6} /> 2
                                                  </div>
                                              )}
                                            </>
                                        ) : (
                                            <>
                                              <CreditCard size={18} className="text-gray-500"/>
                                              <span className="text-[8px] font-bold text-gray-500">NID</span>
                                            </>
                                        )}
                                    </button>

                                    {/* Meter Photo Button (NEW ITEM) */}
                                    <button 
                                        onClick={() => { if(latestMeterPhoto) { setActiveDoc('meter'); setRotation(0); } }}
                                        className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 relative overflow-hidden group active:scale-95 transition ${isLight ? 'bg-white border-gray-200' : 'bg-black/20 border-gray-700'}`}
                                    >
                                        {latestMeterPhoto ? (
                                            <>
                                              <img src={latestMeterPhoto} className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                              <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-transparent transition-all">
                                                  <Camera className="text-white drop-shadow-md" size={20} />
                                              </div>
                                            </>
                                        ) : (
                                            <>
                                              <Zap size={18} className="text-gray-500"/>
                                              <span className="text-[8px] font-bold text-gray-500 text-center">মিটার ছবি</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                          </>
                      ) : (
                          <div className="flex flex-col items-center justify-center h-40 opacity-50">
                              <Home size={40} className="text-gray-500 mb-2"/>
                              <p className="text-sm font-bold text-gray-500">Room is Vacant</p>
                          </div>
                      )}
                      
                      {/* --- SAFE DELETE BUTTON --- */}
                      <div className="mt-6 pt-4 border-t border-dashed border-gray-700/50">
                          <button 
                              onClick={() => handleDeleteUnit(selectedUnit.unit.id, selectedUnit.unit.name)} 
                              className="w-full py-3 rounded-xl border border-red-500/30 text-red-500 font-bold text-xs flex items-center justify-center gap-2 hover:bg-red-500/10 transition"
                          >
                              <Trash2 size={16} /> Delete Room
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* 5. LIGHTBOX OVERLAY (Fullscreen Image Viewer) */}
      {activeDoc && selectedUnit?.tenant && (
          <div className="fixed inset-0 z-[6000] bg-black flex flex-col animate-fade-in" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className="flex justify-between items-center p-4 bg-black/50 backdrop-blur-md absolute top-0 left-0 right-0 z-10">
                  <div className="text-white">
                      <h3 className="font-bold text-sm">
                        {activeDoc === 'profile' ? 'Profile Photo' : 
                         activeDoc === 'meter' ? 'মিটার রিডিং ছবি' :
                         `National ID (${nidSide.toUpperCase()})`}
                      </h3>
                      <p className="text-[10px] opacity-70">{selectedUnit.tenant.name}</p>
                  </div>
                  <div className="flex gap-4">
                      {/* Rotate Button */}
                      <button onClick={() => setRotation(r => r + 90)} className="p-2 bg-white/10 rounded-full text-white hover:bg-white/20">
                          <RotateCw size={20} />
                      </button>
                      
                      {/* Flip Button (Only for NID if back exists) */}
                      {activeDoc === 'nid' && selectedUnit.tenant.idBackImage && (
                          <button onClick={toggleNidSide} className="p-2 bg-blue-500 rounded-full text-white hover:bg-blue-600 shadow-lg active:scale-95 transition">
                              <RefreshCw size={20} />
                          </button>
                      )}

                      {/* Share Button */}
                      <button 
                        onClick={() => {
                            let src = "";
                            if (activeDoc === 'profile') src = selectedUnit.tenant!.profileImage || "";
                            else if (activeDoc === 'meter') src = latestMeterPhoto || "";
                            else src = nidSide === 'front' ? (selectedUnit.tenant!.idImage || "") : (selectedUnit.tenant!.idBackImage || "");
                            
                            if(src) shareDocument(src, `${selectedUnit.tenant!.name}_${activeDoc}`);
                        }}
                        className="p-2 bg-white/10 rounded-full text-white hover:bg-white/20"
                      >
                          <Share2 size={20} />
                      </button>

                      {/* Close */}
                      <button onClick={() => setActiveDoc(null)} className="p-2 bg-red-500/80 rounded-full text-white hover:bg-red-500">
                          <X size={20} />
                      </button>
                  </div>
              </div>

              {/* Main Image Area */}
              <div className="flex-1 flex items-center justify-center overflow-hidden p-4 relative">
                  {(() => {
                      let src = "";
                      if (activeDoc === 'profile') src = selectedUnit.tenant.profileImage || "";
                      else if (activeDoc === 'meter') src = latestMeterPhoto || "";
                      else if (activeDoc === 'nid') src = nidSide === 'front' ? (selectedUnit.tenant.idImage || "") : (selectedUnit.tenant.idBackImage || "");
                      
                      if (!src) return <p className="text-white font-bold">Image Unavailable</p>;

                      return (
                          <img 
                              src={src} 
                              className="max-w-full max-h-full object-contain transition-transform duration-300 shadow-2xl"
                              style={{ transform: `rotate(${rotation}deg)` }}
                          />
                      );
                  })()}
              </div>
          </div>
      )}

    </div>
  );
};

export default EstateControlRoom;
