
import React, { useState, useEffect, useRef } from 'react';
import { AppData, Page, Tenant, CustomField, Unit } from '../types';
import { compressImage, cropImage } from './services/imageService';
import { extractTenantInfoFromID, detectFaceCoordinates } from './services/aiService';
import { 
  User, Phone, Home, Calendar, CreditCard, 
  Camera, Plus, Trash2, X, Archive,
  Loader2, ScanLine, Zap, Trash, FileText, Image as ImageIcon, AlertTriangle, Layers, CheckCircle2
} from 'lucide-react';

interface Props {
  data: AppData;
  setData: (data: AppData) => void;
  setPage: (page: Page) => void;
  setNavVisible: (visible: boolean) => void;
  onOpenSettings: () => void;
  editingId: string | null;
  clearEditing: () => void;
}

const RentForm: React.FC<Props> = ({ data, setData, setPage, setNavVisible, editingId, clearEditing }) => {
  // --- CORE FIELDS ---
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [occupation, setOccupation] = useState(''); 
  const [unitId, setUnitId] = useState('');
  const [rentAmount, setRentAmount] = useState('');
  const [garbageBill, setGarbageBill] = useState('');
  const [advance, setAdvance] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  
  // --- METER INFO ---
  const [meterNumber, setMeterNumber] = useState('');
  const [startMeterReading, setStartMeterReading] = useState('');
  const [unitPrice, setUnitPrice] = useState('10'); // Default to 10 as requested

  // --- IMAGES ---
  const [idImage, setIdImage] = useState<string | null>(null);
  const [idBackImage, setIdBackImage] = useState<string | null>(null); 
  const [profileImage, setProfileImage] = useState<string | null>(null);
  
  // --- EXTRAS ---
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [extraCharge, setExtraCharge] = useState(''); // Manual Extra Charge Input
  
  const [showFieldModal, setShowFieldModal] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldAmount, setNewFieldAmount] = useState('');

  // --- POPUPS ---
  const [showUnitPopup, setShowUnitPopup] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isProfileScanning, setIsProfileScanning] = useState(false); // New state for profile auto-crop
  
  // CONFLICT POPUP STATE
  const [conflictTenantForModal, setConflictTenantForModal] = useState<Tenant | null>(null);

  // --- REFS ---
  const unitInputRef = useRef<HTMLDivElement>(null);
  const roomInputRef = useRef<HTMLInputElement>(null); 
  const footerRef = useRef<HTMLDivElement>(null); 
  
  const isLight = data.settings.theme === 'light';

  // Load editing data
  useEffect(() => {
    if (editingId) {
      const t = data.tenants.find(t => t.id === editingId);
      if (t) {
        setName(t.name);
        setPhone(t.phone);
        setOccupation(t.occupation || '');
        setUnitId(t.unitId);
        setRentAmount(t.rentAmount.toString());
        setGarbageBill(t.garbageBill ? t.garbageBill.toString() : '');
        setAdvance(t.advance.toString());
        setEntryDate(t.entryDate ? t.entryDate.split('T')[0] : new Date().toISOString().split('T')[0]);
        setMeterNumber(t.meterNumber || '');
        setStartMeterReading(t.startMeterReading?.toString() || '');
        setUnitPrice(t.unitPrice ? t.unitPrice.toString() : '10'); // Default 10 if missing
        setIdImage(t.idImage || null);
        setIdBackImage(t.idBackImage || null);
        setProfileImage(t.profileImage || null);
        
        // Handle Custom Fields & Extract Fixed Extra
        if (t.customFields) {
            const fixed = t.customFields.find(f => f.id === 'fixed_extra' || f.label === 'Extra Charge');
            if (fixed) {
                setExtraCharge(fixed.amount.toString());
                setCustomFields(t.customFields.filter(f => f.id !== 'fixed_extra' && f.label !== 'Extra Charge'));
            } else {
                setCustomFields(t.customFields);
            }
        } else {
            setCustomFields([]);
        }
      }
    } else {
        // Auto Focus Room Input on Add New
        setTimeout(() => {
            roomInputRef.current?.focus();
        }, 400); 
    }
  }, [editingId, data.tenants]);

  // Handlers
  const addCustomField = () => {
    if(newFieldLabel && newFieldAmount) {
        setCustomFields([...customFields, { id: Date.now().toString(), label: newFieldLabel, amount: Number(newFieldAmount) }]);
        setNewFieldLabel('');
        setNewFieldAmount('');
        setShowFieldModal(false);
    }
  };

  const removeCustomField = (id: string) => {
    setCustomFields(customFields.filter(f => f.id !== id));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'nid_combo' | 'profile') => {
      if (e.target.files && e.target.files.length > 0) {
          try {
              if (type === 'nid_combo') {
                  setIsScanning(true);
                  // Allow multi-selection handling
                  // Explicitly cast to File[] to avoid TS errors with Array.from on FileList in some envs
                  const files = Array.from(e.target.files) as File[];
                  
                  // Process First Image (Front)
                  if (files[0]) {
                      const frontBase64 = await compressImage(files[0], 600, 0.6);
                      setIdImage(frontBase64);
                      
                      // Optional: Scan the front image for name if not set
                      if (!name) {
                          const info = await extractTenantInfoFromID(frontBase64);
                          if (info?.name) setName(info.name);
                      }
                  }
                  
                  // Process Second Image (Back) if exists
                  if (files.length > 1) {
                      const backBase64 = await compressImage(files[1], 600, 0.6);
                      setIdBackImage(backBase64);
                  }

                  setIsScanning(false);
              } else {
                  // --- PROFILE PICTURE (AUTO FACE CROP) ---
                  setIsProfileScanning(true);
                  // Access file directly and ensure it exists
                  const file = e.target.files[0];
                  if (!file) {
                      setIsProfileScanning(false);
                      return;
                  }

                  const originalBase64 = await compressImage(file, 600, 0.7);
                  
                  // Temporarily show original while processing
                  setProfileImage(originalBase64);
                  
                  try {
                      // AI Face Detection
                      const faceBox = await detectFaceCoordinates(originalBase64);
                      if (faceBox && faceBox.xmin !== undefined) {
                          // Crop to Face
                          const cropped = await cropImage(originalBase64, faceBox);
                          setProfileImage(cropped);
                      }
                  } catch (e) {
                      console.warn("Auto-crop failed, keeping original image.");
                  } finally {
                      setIsProfileScanning(false);
                  }
              }
          } catch (err) {
              console.error(err);
              setIsScanning(false);
              setIsProfileScanning(false);
          }
      }
  };

  // --- ROOM INPUT HANDLER WITH CONFLICT DETECTION ---
  const handleRoomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setUnitId(val);

      // Check for conflict immediately (strict equality)
      // Only if not editing (or if changing the ID while editing)
      const conflict = data.tenants.find(t => 
          t.unitId.trim().toLowerCase() === val.trim().toLowerCase() && 
          t.status === 'Active' && 
          t.id !== editingId
      );

      if (conflict) {
          setConflictTenantForModal(conflict);
          // Blur input to stop typing
          e.target.blur();
      }
  };

  // --- ARCHIVE CONFLICT HANDLER ---
  const handleArchiveConflict = () => {
      if (!conflictTenantForModal) return;

      // Update data: Archive the old tenant
      const updatedTenants = data.tenants.map(t => 
          t.id === conflictTenantForModal.id ? { ...t, status: 'Archived' as const } : t
      );
      
      // Update Units status as well (optional, but good for consistency)
      const updatedUnits = data.units.map(u => 
          u.name.toLowerCase() === conflictTenantForModal.unitId.toLowerCase() 
            ? { ...u, status: 'vacant' as const } // Temporarily vacant until new one saves
            : u
      );

      setData({ ...data, tenants: updatedTenants, units: updatedUnits });
      
      // Close modal and allow proceeding
      setConflictTenantForModal(null);
      // Room Input stays populated with the number user typed
  };

  const handleCancelConflict = () => {
      setUnitId(''); // Clear the input
      setConflictTenantForModal(null);
      setTimeout(() => {
          roomInputRef.current?.focus();
      }, 100);
  };

  // --- IMPROVED AUTO SCROLL HANDLER (CENTER POSITION) ---
  const handleAutoScroll = (e: React.FocusEvent<HTMLInputElement>) => {
      const target = e.target.closest('div'); 
      if (target) {
          setTimeout(() => {
              // Changed from 'start' to 'center' for perfect positioning
              target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300); 
      }
  };

  const handleFooterScroll = () => {
      setTimeout(() => {
          footerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 300);
  };

  const handleSave = () => {
      if (!name || !rentAmount || !unitId) {
          alert("Name, Room and Rent Amount are required!");
          return;
      }

      // Final Check (just in case)
      const existingTenant = data.tenants.find(t => t.unitId === unitId && t.status === 'Active' && t.id !== editingId);
      if (existingTenant) {
          setConflictTenantForModal(existingTenant);
          return;
      }

      // Merge Manual Extra into Custom Fields
      const finalCustomFields = [...customFields];
      if (Number(extraCharge) > 0) {
          finalCustomFields.push({
              id: 'fixed_extra',
              label: 'Extra Charge',
              amount: Number(extraCharge)
          });
      }

      const tenantData: Tenant = {
          id: editingId || Date.now().toString(),
          name,
          phone,
          occupation,
          unitId,
          rentAmount: Number(rentAmount),
          garbageBill: Number(garbageBill) || 0,
          advance: Number(advance),
          entryDate: new Date(entryDate).toISOString(),
          meterNumber,
          startMeterReading: Number(startMeterReading),
          currentMeterReading: Number(startMeterReading), 
          unitPrice: unitPrice ? Number(unitPrice) : undefined,
          idImage: idImage || undefined,
          idBackImage: idBackImage || undefined,
          profileImage: profileImage || undefined,
          customFields: finalCustomFields,
          due: 0, 
          status: 'Active'
      };

      let updatedTenants;
      if (editingId) {
          const original = data.tenants.find(t => t.id === editingId);
          if (original) {
              tenantData.due = original.due;
              tenantData.status = original.status;
              tenantData.currentMeterReading = original.currentMeterReading; 
          }
          updatedTenants = data.tenants.map(t => t.id === editingId ? tenantData : t);
      } else {
          updatedTenants = [...data.tenants, tenantData];
      }

      // --- AUTO SYNC ESTATE/UNITS LOGIC ---
      // Check if unit exists in Estate Control (Units)
      const normalizedUnitId = unitId.trim().toLowerCase();
      const existingUnitIndex = data.units.findIndex(u => u.name.trim().toLowerCase() === normalizedUnitId);
      
      let updatedUnits = [...data.units];

      if (existingUnitIndex >= 0) {
          // Unit Exists: Just update status
          updatedUnits[existingUnitIndex] = {
              ...updatedUnits[existingUnitIndex],
              status: 'occupied',
              // Update meter details if provided in form
              meterNumber: meterNumber || updatedUnits[existingUnitIndex].meterNumber,
              currentMeterReading: Number(startMeterReading) || updatedUnits[existingUnitIndex].currentMeterReading
          };
      } else {
          // Unit DOES NOT Exist: Create it automatically
          const newAutoUnit: Unit = {
              id: 'auto_' + Date.now(),
              name: unitId, // Use exact casing user typed
              meterNumber: meterNumber || 'N/A',
              currentMeterReading: Number(startMeterReading) || 0,
              status: 'occupied'
          };
          updatedUnits.push(newAutoUnit);
      }

      // Save Tenants AND Units together
      setData({ ...data, tenants: updatedTenants, units: updatedUnits });

      clearEditing();
      setPage('tenants');
  };

  const totalExtraDisplay = customFields.reduce((acc, curr) => acc + curr.amount, 0) + (Number(extraCharge) || 0);

  const hasUploadedImages = !!idImage || !!profileImage || !!idBackImage;

  // Logic: Show Big Input ONLY if unitId is empty OR we are showing the conflict modal (to hide the form underneath)
  // We hide the form if conflict modal is present to focus user on the decision
  const showBigInput = !unitId || !!conflictTenantForModal;

  // Styles
  const inputContainer = `p-4 rounded-2xl flex items-center gap-3 border transition-all scroll-mt-24 ${isLight ? 'bg-white border-gray-200' : 'bg-[#1E1E24] border-gray-800 focus-within:border-gray-600'}`;
  const inputStyle = `w-full bg-transparent outline-none font-bold text-base ${isLight ? 'text-black placeholder-gray-400' : 'text-white placeholder-gray-500'}`;

  return (
    <div className={`h-screen flex flex-col animate-fade-in ${isLight ? 'bg-app-lightBg' : 'bg-[#14161F]'}`}>
      
      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-5 pb-32">
         <div className="space-y-4">
            
            {/* 1. INITIAL BIG UNIT INPUT (Centered Vertically Between Topbar & Keypad) */}
            {(!unitId || !!conflictTenantForModal) && (
                <div ref={unitInputRef} className="flex flex-col items-center justify-center h-[45vh] animate-fade-in">
                    <div className={`w-[75%] p-2 rounded-[28px] border-2 transition-all duration-300 shadow-2xl ${conflictTenantForModal ? 'border-red-500 shadow-red-500/30' : (isLight ? 'border-app-accent/50 shadow-app-accent/20' : 'border-app-accent shadow-[0_0_40px_rgba(204,243,129,0.15)]')}`}>
                        <div className={`flex items-center gap-3 p-5 rounded-[22px] ${isLight ? 'bg-white' : 'bg-[#1E1E24]'}`}>
                            <Home className={`${conflictTenantForModal ? 'text-red-500 animate-pulse' : 'text-app-accent'} shrink-0`} size={28} />
                            <input 
                                ref={roomInputRef}
                                value={unitId} 
                                onChange={handleRoomChange}
                                inputMode="numeric" 
                                placeholder="Room No" 
                                list="unit-suggestions"
                                className={`w-full bg-transparent outline-none font-black text-3xl text-center ${isLight ? 'text-black' : 'text-white'}`}
                                autoFocus={!editingId}
                            />
                            <datalist id="unit-suggestions">
                                {data.units.filter(u => u.status === 'vacant').map(u => <option key={u.id} value={u.name}/>)}
                            </datalist>
                        </div>
                    </div>
                </div>
            )}

            {/* CONDITIONAL CONTENT: SHOW FORM AS SOON AS UNIT ID EXISTS & NO CONFLICT */}
            {unitId && !conflictTenantForModal && (
            <div className="space-y-4 animate-slide-up">
                
                {/* 2. REDESIGNED IMAGE UPLOADS (PROFILE + NID COMBO) */}
                <div className="flex gap-3 h-[130px]">
                    {/* LEFT: Profile Photo (Auto Face Crop) */}
                    <label className={`w-[120px] h-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 cursor-pointer transition-all relative overflow-hidden group shadow-sm shrink-0 ${isLight ? 'border-gray-300 bg-gray-50' : 'border-gray-700 bg-[#1E1E24]'}`}>
                        {profileImage ? (
                            <img src={profileImage} className="w-full h-full object-cover object-center" />
                        ) : (
                            <div className="flex flex-col items-center gap-1">
                                <div className={`w-8 h-8 rounded-full border-2 border-dashed flex items-center justify-center ${isLight ? 'border-gray-400 text-gray-400' : 'border-gray-600 text-gray-500'}`}>
                                    <User size={14} />
                                </div>
                                <span className={`text-[9px] font-bold ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Face Photo</span>
                            </div>
                        )}
                        <input type="file" className="hidden" accept="image/*" onChange={e => handleImageUpload(e, 'profile')}/>
                        
                        {/* AI Loading Overlay */}
                        {isProfileScanning && (
                            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center backdrop-blur-[1px]">
                                <ScanLine size={24} className="text-app-accent animate-ping mb-1"/>
                                <span className="text-[8px] font-bold text-white uppercase tracking-widest">Detecting Face...</span>
                            </div>
                        )}
                    </label>

                    {/* RIGHT: NID Section (Multi-Select, Side-by-Side Preview) */}
                    <label className={`flex-1 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer relative overflow-hidden transition-all ${isLight ? 'border-gray-300 bg-gray-50' : 'border-gray-700 bg-[#1E1E24]'}`}>
                        
                        {idImage ? (
                            <div className="w-full h-full p-2 flex gap-2 items-center justify-center bg-black/5">
                                {/* Front Preview */}
                                <div className="h-full flex-1 relative rounded-lg overflow-hidden border border-gray-300 shadow-sm">
                                    <img src={idImage} className="w-full h-full object-cover" />
                                    <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[8px] font-bold text-center py-0.5">FRONT</div>
                                </div>
                                
                                {/* Back Preview */}
                                {idBackImage ? (
                                    <div className="h-full flex-1 relative rounded-lg overflow-hidden border border-gray-300 shadow-sm">
                                        <img src={idBackImage} className="w-full h-full object-cover" />
                                        <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[8px] font-bold text-center py-0.5">BACK</div>
                                    </div>
                                ) : (
                                    <div className="h-full flex-1 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg opacity-50">
                                        <Plus size={16} className="text-gray-400" />
                                        <span className="text-[8px] text-gray-400 font-bold">Back?</span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="text-center p-4">
                                <CreditCard size={28} className={`mx-auto mb-2 ${isLight ? 'text-gray-400' : 'text-gray-500'}`} />
                                <span className={`text-[12px] font-bold uppercase block ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>National ID</span>
                                <span className="text-[9px] text-gray-500 block mt-1">(Select Front & Back Together)</span>
                            </div>
                        )}
                        
                        {/* INPUT: Allows Multiple Selection */}
                        <input 
                            type="file" 
                            multiple 
                            className="hidden" 
                            accept="image/*" 
                            onChange={e => handleImageUpload(e, 'nid_combo')}
                        />
                        
                        {isScanning && <div className="absolute inset-0 bg-black/60 flex items-center justify-center"><Loader2 className="text-app-accent animate-spin"/></div>}
                    </label>
                </div>

                {/* 3. Main Inputs (Grid) */}
                <div className="grid grid-cols-2 gap-4">
                    <div className={`${inputContainer} col-span-1`}>
                        <User size={18} className="text-pink-500" />
                        <input 
                            value={name} 
                            onChange={e => setName(e.target.value)} 
                            onFocus={handleAutoScroll}
                            placeholder="Full Name" 
                            className={inputStyle}
                            autoComplete="off"
                            autoFocus // Focus moves here automatically after Room selection
                        />
                    </div>
                    <div className={`${inputContainer} col-span-1`}>
                        <Phone size={18} className="text-cyan-500" />
                        <input 
                            type="tel" 
                            value={phone} 
                            onChange={e => setPhone(e.target.value)} 
                            onFocus={handleAutoScroll}
                            placeholder="Phone" 
                            className={inputStyle}
                        />
                    </div>

                    <div className={`${inputContainer} col-span-1`}>
                        <span className="text-green-500 font-black text-lg">৳</span>
                        <input 
                            type="number" 
                            value={rentAmount} 
                            onChange={e => setRentAmount(e.target.value)} 
                            onFocus={handleAutoScroll}
                            placeholder="Rent" 
                            className={inputStyle}
                        />
                    </div>
                    <div className={`${inputContainer} col-span-1`}>
                        <span className="text-orange-500 font-black text-lg">৳</span>
                        <input 
                            type="number" 
                            value={advance} 
                            onChange={e => setAdvance(e.target.value)} 
                            onFocus={handleAutoScroll}
                            placeholder="Advance" 
                            className={inputStyle}
                        />
                    </div>

                    {/* Start Reading & Unit Price (Merged Row) */}
                    <div className={`${inputContainer} col-span-1`}>
                        <Zap size={18} className="text-yellow-500" />
                        <input 
                            type="number" 
                            value={startMeterReading} 
                            onChange={e => setStartMeterReading(e.target.value)} 
                            onFocus={handleAutoScroll}
                            placeholder="Start Reading" 
                            className={inputStyle}
                        />
                    </div>
                    
                    {/* UNIT PRICE FIELD - IMPROVED LABELING */}
                    <div className={`${inputContainer} col-span-1`} onClick={() => setShowUnitPopup(true)}>
                        <span className="text-yellow-600 font-black text-lg">@</span>
                        <div className="flex-1 flex flex-col justify-center">
                             <span className={`text-[10px] font-bold block uppercase tracking-wide ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>Unit Price</span>
                             <input 
                                value={unitPrice} 
                                readOnly 
                                placeholder="10" 
                                className={`w-full bg-transparent outline-none font-black text-lg ${isLight ? 'text-black' : 'text-white'} cursor-pointer`}
                            />
                        </div>
                    </div>

                    {/* Garbage & Total Extra (Merged Row) */}
                    <div className={`${inputContainer} col-span-1`}>
                        <Trash size={18} className="text-red-500" />
                        <input 
                            type="number" 
                            value={garbageBill} 
                            onChange={e => setGarbageBill(e.target.value)} 
                            onFocus={handleFooterScroll} 
                            placeholder="Garbage Bill" 
                            className={inputStyle}
                        />
                    </div>
                    <div className={`${inputContainer} col-span-1`}>
                        <FileText size={18} className="text-teal-500" />
                        <div className="flex-1 flex flex-col justify-center">
                            <span className={`text-[10px] font-bold block uppercase tracking-wide ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>Total Extra</span>
                            <input 
                                type="number"
                                value={extraCharge}
                                onChange={e => setExtraCharge(e.target.value)}
                                onFocus={handleFooterScroll}
                                placeholder="0"
                                className={`w-full bg-transparent outline-none font-black text-lg ${isLight ? 'text-black' : 'text-white'}`}
                            />
                        </div>
                    </div>
                </div>

                {/* 5. Extra Charges List (Chips) - INCREASED BUTTON SIZE */}
                <div className={`rounded-2xl p-4 border ${isLight ? 'bg-gray-100 border-gray-200' : 'bg-[#1E1E24] border-gray-800'}`}>
                    <div className="flex justify-between items-center mb-3">
                        <span className={`text-xs font-bold uppercase tracking-widest ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>EXTRA CHARGES</span>
                        <button onClick={() => setShowFieldModal(true)} className="w-8 h-8 rounded-full bg-app-accent flex items-center justify-center text-black active:scale-90 transition shadow-sm">
                            <Plus size={18} />
                        </button>
                    </div>
                    
                    {customFields.length === 0 ? (
                        <p className="text-xs text-gray-500 italic text-center py-2">No extra charges added</p>
                    ) : (
                        <div className="grid grid-cols-3 gap-2">
                            {customFields.map(f => (
                                <div key={f.id} className={`relative flex flex-col items-center justify-center p-2 rounded-xl border ${isLight ? 'bg-white border-gray-200 shadow-sm' : 'bg-black/20 border-white/5'}`}>
                                    <button onClick={() => removeCustomField(f.id)} className="absolute top-1 right-1 text-red-500 p-0.5 rounded-full active:bg-red-500/10"><X size={10}/></button>
                                    <span className={`text-[10px] font-bold uppercase truncate w-full text-center ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>{f.label}</span>
                                    <span className="text-sm font-black text-app-accent mt-0.5">৳{f.amount}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* 6. Footer Buttons */}
                <div ref={footerRef} className={`mt-4 flex gap-4 ${isLight ? '' : ''}`}>
                    <button 
                        onClick={() => { clearEditing(); setPage('tenants'); }} 
                        className={`flex-1 py-4 rounded-2xl font-bold text-sm border ${isLight ? 'bg-white border-red-200 text-red-500 shadow-sm' : 'bg-[#1E1E24] border-red-900/50 text-red-500'}`}
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleSave} 
                        className="flex-[2] py-4 rounded-2xl font-bold text-sm bg-app-accent text-black shadow-[0_0_20px_rgba(204,243,129,0.3)] flex items-center justify-center gap-2 active:scale-95 transition"
                    >
                        <FileText size={18} />
                        {editingId ? 'Update Tenant' : 'Save Tenant'}
                    </button>
                </div>
            </div>
            )}

         </div>
      </div>

      {/* --- CONFLICT MODAL --- */}
      {conflictTenantForModal && (
          <div className="fixed inset-0 z-[6000] bg-black/90 backdrop-blur-md flex items-center justify-center p-6 animate-fade-in">
              <div className={`w-full max-w-[280px] rounded-[32px] overflow-hidden border-2 shadow-2xl relative ${isLight ? 'bg-white border-red-200' : 'bg-[#1a0505] border-red-500'}`}>
                  <div className="bg-red-500 p-5 flex flex-col items-center text-white text-center">
                      <AlertTriangle size={40} className="mb-2 animate-bounce" />
                      <h2 className="text-xl font-black uppercase tracking-widest">Warning</h2>
                      <p className="text-sm font-bold mt-1">Room {unitId}: {conflictTenantForModal.name}</p>
                  </div>
                  
                  <div className="p-4">
                      <div className="flex flex-col gap-3">
                          <button 
                              onClick={handleArchiveConflict}
                              className="w-full py-3 bg-red-500 text-white font-bold rounded-xl shadow-lg active:scale-95 transition flex items-center justify-center gap-2"
                          >
                              <Archive size={18} /> Archive Old
                          </button>
                          
                          <button 
                              onClick={handleCancelConflict}
                              className={`w-full py-3 font-bold rounded-xl active:scale-95 transition ${isLight ? 'bg-gray-100 text-gray-600' : 'bg-white/10 text-gray-400'}`}
                          >
                              Cancel
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* Modal: Add Charge */}
      {showFieldModal && (
          <div className="fixed inset-0 z-[6000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 pb-safe" onClick={() => setShowFieldModal(false)}>
              <div className={`w-full max-w-xs p-6 rounded-[32px] shadow-2xl animate-slide-up mb-safe ${isLight ? 'bg-white' : 'bg-[#1E1E24] border border-gray-700'}`} onClick={e => e.stopPropagation()}>
                  <h3 className={`font-bold mb-4 ${isLight ? 'text-black' : 'text-white'}`}>Add Extra Charge</h3>
                  <input 
                      value={newFieldLabel} 
                      onChange={e => setNewFieldLabel(e.target.value)} 
                      placeholder="Label (e.g. WiFi)" 
                      autoFocus
                      className={`w-full p-4 rounded-2xl mb-3 outline-none font-bold ${isLight ? 'bg-gray-100 text-black' : 'bg-black/30 text-white border border-white/10'}`}
                  />
                  <input 
                      type="number"
                      value={newFieldAmount} 
                      onChange={e => setNewFieldAmount(e.target.value)} 
                      placeholder="Amount" 
                      className={`w-full p-4 rounded-2xl mb-4 outline-none font-bold ${isLight ? 'bg-gray-100 text-black' : 'bg-black/30 text-white border border-white/10'}`}
                  />
                  <button onClick={addCustomField} className="w-full py-4 bg-app-accent text-black font-bold rounded-2xl active:scale-95 transition">Add Charge</button>
              </div>
          </div>
      )}

      {/* Unit Price Popup (Grid Selector) */}
      {showUnitPopup && (
          <div className="fixed inset-0 z-[6000] flex items-center justify-center p-4 pb-safe bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setShowUnitPopup(false)}>
              <div 
                className={`w-64 p-4 rounded-[28px] shadow-2xl animate-scale-in relative border ${isLight ? 'bg-white/90 border-white/50 text-black' : 'bg-black/80 border-white/10 text-white'}`} 
                onClick={e => e.stopPropagation()}
                style={{ backdropFilter: 'blur(12px)' }}
              >
                  <h3 className="text-center font-bold text-sm mb-4 uppercase tracking-widest opacity-70">Select Unit Price</h3>
                  
                  <div className="grid grid-cols-3 gap-2">
                      {[10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((price) => (
                          <button 
                            key={price}
                            onClick={() => { setUnitPrice(price.toString()); setShowUnitPopup(false); }}
                            className={`py-3 rounded-xl font-black text-lg transition-all active:scale-90 ${
                                unitPrice === price.toString() 
                                    ? 'bg-app-accent text-black shadow-lg shadow-app-accent/30' 
                                    : (isLight ? 'bg-gray-100 hover:bg-gray-200 text-gray-800' : 'bg-white/10 hover:bg-white/20 text-white')
                            }`}
                          >
                              {price}
                          </button>
                      ))}
                  </div>
                  
                  <div className="mt-4 text-center">
                      <button onClick={() => setShowUnitPopup(false)} className={`text-xs font-bold px-4 py-2 rounded-lg ${isLight ? 'bg-gray-200 text-gray-600' : 'bg-white/5 text-gray-400'}`}>Cancel</button>
                  </div>
              </div>
          </div>
      )}

    </div>
  );
};

export default RentForm;
