
import React, { Component, useState, useEffect, useRef, Suspense, ReactNode, ErrorInfo } from 'react';
import { loadData, saveData } from './pages/services/storageService';
import { requestNotificationPermission, startContinuousAlarm, stopContinuousAlarm, initAudio, refreshAllSchedules } from './pages/services/notificationService';
import { initAnalytics, auth } from './pages/services/firebaseConfig';
import { syncDataToCloud, fetchDataFromCloud } from './pages/services/cloudService';
import { onAuthStateChanged } from 'firebase/auth';
import { AppData, Page, Tenant } from './types';
import BottomNav from './components/BottomNav';
import SettingsModal from './components/SettingsModal';
import { Lock, Unlock, Volume2, Square, Loader2, AlertTriangle, Siren, User, XCircle } from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

// --- LAZY LOADING COMPONENTS ---
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Tenants = React.lazy(() => import('./pages/Tenants'));
const RentForm = React.lazy(() => import('./pages/Form'));
const Units = React.lazy(() => import('./pages/Units'));
const SearchPage = React.lazy(() => import('./pages/Search'));
const Todos = React.lazy(() => import('./pages/Todos'));
const ServiceBook = React.lazy(() => import('./pages/HealthTracker'));
const Expenses = React.lazy(() => import('./pages/Expenses')); 
const Tools = React.lazy(() => import('./pages/Tools')); 

// --- ERROR BOUNDARY (CRASH PROTECTION) ---
interface ErrorBoundaryProps { children?: ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error?: Error; }

// Fixed: Explicitly using React.Component and defining the state property to ensure 'state', 'props', and 'setState' are correctly identified by TypeScript
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // Explicitly defining state property to resolve property existence errors
  state: ErrorBoundaryState = { hasError: false };

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState { 
    return { hasError: true, error }; 
  }
  
  componentDidCatch(error: Error, info: ErrorInfo) { 
    console.error("Crash:", error, info); 
  }
  
  handleRestart = () => { 
    this.setState({ hasError: false }); 
    window.location.reload(); 
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen flex flex-col items-center justify-center bg-[#14161F] text-white p-6 text-center">
          <AlertTriangle size={64} className="text-red-500 mb-6 animate-pulse" />
          <h2 className="text-2xl font-black mb-2">Something went wrong</h2>
          <button onClick={this.handleRestart} className="mt-6 px-8 py-3 bg-app-accent text-black font-bold rounded-xl">RESTART</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- SWIPE NAVIGATION ORDER ---
const PAGE_ORDER: Page[] = ['dashboard', 'tenants', 'units', 'services', 'tools', 'expenses', 'todos', 'search'];

const App: React.FC = () => {
  const [page, setPage] = useState<Page>('dashboard');
  const [data, setData] = useState<AppData | null>(null); 
  const [navVisible, setNavVisible] = useState(true); 
  const [showSettings, setShowSettings] = useState(false);
  
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPin, setUnlockPin] = useState('');
  const lastActivity = useRef<number>(Date.now());
  
  // Custom Alert State
  const [alertMsg, setAlertMsg] = useState<{title: string, body: string} | null>(null);
  const [defaulterList, setDefaulterList] = useState<Tenant[] | null>(null);
  
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'done'>('idle');
  
  // Ref to track last alerted minute/day to prevent duplicates
  const lastAlertMinute = useRef<string | null>(null);
  const isRingingRef = useRef<boolean>(false);

  // --- SWIPE GESTURE STATE (Updated for X/Y tracking) ---
  const [touchStart, setTouchStart] = useState<{x: number, y: number} | null>(null);
  const [touchEnd, setTouchEnd] = useState<{x: number, y: number} | null>(null);
  
  const isLight = data?.settings?.theme === 'light';
  const themeClass = isLight ? 'bg-[#F2F4F7] text-gray-800' : 'bg-[#0F1014] text-gray-200';

  // --- 1. INITIALIZATION & AUDIO WARMUP ---
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
        console.warn("Prevented Crash:", event.reason);
        event.preventDefault(); 
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    const init = async () => {
        try {
            const loadedData = await loadData();
            
            // SECURITY CHECK: Lock immediately on load if enabled
            if (loadedData.settings.security.isEnabled) {
                setIsLocked(true);
            }

            setData(loadedData);
            
            // Setup Native Permissions & Schedules
            if (Capacitor.isNativePlatform()) {
                await requestNotificationPermission();
                await refreshAllSchedules(loadedData);

                // NOTE: We handle appStateChange separately for Security to access latest 'data'
                await LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
                    console.log('Notification action performed', notification);
                    stopContinuousAlarm();
                    setAlertMsg(null);
                });
                
                await LocalNotifications.addListener('localNotificationReceived', (notification) => {
                    console.log('Notification received in foreground', notification);
                    triggerAlarm(notification.title, notification.body);
                });
            }

            await initAnalytics();

            const warmUpAudio = () => {
                initAudio(); 
                window.removeEventListener('click', warmUpAudio);
                window.removeEventListener('touchstart', warmUpAudio);
            };
            window.addEventListener('click', warmUpAudio);
            window.addEventListener('touchstart', warmUpAudio);

            // --- LAYER 3: INTELLIGENT AUTH STATE MERGING ---
            onAuthStateChanged(auth, async (user) => {
                if (user) {
                    setSyncStatus('syncing');
                    console.log("🔥 Valid Session Detected:", user.email);
                    
                    const cloudData = await fetchDataFromCloud(user.uid);
                    
                    if (cloudData) {
                        setData(prev => {
                            return { 
                                ...cloudData, 
                                ...prev, // Keep local ephemeral state if needed, but usually cloud wins. Actually previous implementation kept local settings owner meta.
                                settings: { 
                                    ...cloudData.settings, 
                                    owner: { 
                                        ...cloudData.settings.owner, 
                                        isLoggedIn: true, 
                                        uid: user.uid,
                                        name: user.displayName || cloudData.settings.owner.name,
                                        photo: user.photoURL || cloudData.settings.owner.photo,
                                        email: user.email || cloudData.settings.owner.email
                                    } 
                                } 
                            };
                        });
                    } else {
                        if (loadedData) await syncDataToCloud(user.uid, loadedData);
                    }
                    setSyncStatus('done');
                    setTimeout(() => setSyncStatus('idle'), 2000);
                } else {
                    console.log("ℹ️ No active session.");
                }
            });
        } catch (e) {
            console.error("Initialization Error:", e);
        }
    };
    init();

    return () => {
        window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  // --- 2. SECURITY & LIFECYCLE MANAGEMENT ---
  useEffect(() => {
      // Hardware Back Button
      if (Capacitor.isNativePlatform()) {
          const handleBack = async () => {
              if (defaulterList || alertMsg) {
                  stopContinuousAlarm();
                  setDefaulterList(null);
                  setAlertMsg(null);
              } else if (showSettings) {
                  setShowSettings(false);
              } else if (page !== 'dashboard') {
                  setPage('dashboard');
                  setEditingTenantId(null);
              } else {
                  await CapacitorApp.exitApp();
              }
          };
          const backListener = CapacitorApp.addListener('backButton', handleBack);
          return () => { backListener.then(l => l.remove()); };
      }
  }, [page, showSettings, defaulterList, alertMsg]);

  // APP STATE, SECURITY & DATA PERSISTENCE LISTENER
  useEffect(() => {
      if (!data) return;

      const handleAppState = async ({ isActive }: { isActive: boolean }) => {
          if (isActive) {
              console.log("App Resumed");
              // SECURITY: Lock screen immediately on resume
              if (data.settings.security.isEnabled) {
                  setIsLocked(true);
                  setUnlockPin('');
              }
              await refreshAllSchedules(data);
          } else {
              // BACKGROUNDING: FORCE SAVE IMMEDIATELY (Prevents Data Loss)
              saveData(data);
              // Attempt Cloud Sync if possible
              if (data.settings.owner.isLoggedIn && data.settings.owner.uid) {
                   syncDataToCloud(data.settings.owner.uid, data).catch(e => console.warn("Bg Sync skipped", e));
              }
          }
      };

      const listener = CapacitorApp.addListener('appStateChange', handleAppState);
      return () => { listener.then(l => l.remove()); };
  }, [data]); // Re-bind when data changes to ensure we have latest security settings

  // --- 3. DATA SAVING (DEBOUNCED) ---
  useEffect(() => {
    if (!data) return;
    const handler = setTimeout(async () => {
      saveData(data);
      if (!document.hidden && data.settings.owner.isLoggedIn && data.settings.owner.uid) {
          setSyncStatus('syncing');
          await syncDataToCloud(data.settings.owner.uid, data);
          setSyncStatus('done');
          setTimeout(() => setSyncStatus('idle'), 2000);
      }
    }, 2000);
    return () => clearTimeout(handler);
  }, [data]);

  // --- 4. ROBUST ALARM LOGIC ---
  const triggerAlarm = (title: string, body: string) => {
      if (isRingingRef.current) return; 
      console.log("ALARM TRIGGERED:", title);
      isRingingRef.current = true;
      setAlertMsg({ title, body });
      startContinuousAlarm(); 
  };

  const stopAlarm = () => {
      stopContinuousAlarm();
      setAlertMsg(null);
      isRingingRef.current = false;
      if (navigator.vibrate) navigator.vibrate(50);
  };

  const handleDefaulterAcknowledge = () => {
      const now = new Date();
      // const deadline = data?.settings.rentPaymentDeadline || 8; // Unused
      const alertKey = `defaulter_alert_${now.getFullYear()}_${now.getMonth()}`;
      localStorage.setItem(alertKey, 'true'); 
      setDefaulterList(null);
      stopContinuousAlarm();
  };

  useEffect(() => {
      if (!data) return;

      const checkAlarms = () => {
          const now = new Date();
          const deadline = data.settings.rentPaymentDeadline || 8;
          
          if (now.getDate() >= deadline) {
              const alertKey = `defaulter_alert_${now.getFullYear()}_${now.getMonth()}`;
              const hasAcknowledged = localStorage.getItem(alertKey);

              if (!hasAcknowledged && !defaulterList && !isRingingRef.current) {
                  const latePayers = data.tenants.filter(t => t.due > 0 && t.status === 'Active');
                  if (latePayers.length > 0) {
                      setDefaulterList(latePayers);
                      startContinuousAlarm();
                      isRingingRef.current = true;
                  }
              }
          }

          const currentHour = String(now.getHours()).padStart(2, '0');
          const currentMin = String(now.getMinutes()).padStart(2, '0');
          const currentTimeStr = `${currentHour}:${currentMin}`;
          
          if (lastAlertMinute.current === currentTimeStr) return;

          if (data.medicines && !defaulterList) {
              data.medicines.forEach(med => {
                  if (med.time === currentTimeStr) {
                      triggerAlarm("Medicine Time!", `Take ${med.name} (${med.instruction})`);
                      lastAlertMinute.current = currentTimeStr;
                  }
              });
          }
      };

      if (!defaulterList) checkAlarms();
      const interval = setInterval(checkAlarms, 2000); 
      return () => clearInterval(interval);
  }, [data, defaulterList]);

  // --- VISIBILITY & KEYBOARD ---
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
        const t = e.target as HTMLElement;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) setNavVisible(false);
    };
    const handleFocusOut = () => {
        setTimeout(() => {
            const tag = document.activeElement?.tagName;
            if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag || '')) setNavVisible(true);
        }, 150);
    };
    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
        window.removeEventListener('focusin', handleFocusIn);
        window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  // --- LOCK SCREEN TIMER LOGIC ---
  useEffect(() => {
    if (!data || !data.settings.security.isEnabled) return;
    const resetTimer = () => { lastActivity.current = Date.now(); };
    const interval = setInterval(() => {
        if (isLocked) return;
        if ((Date.now() - lastActivity.current) / 60000 >= data.settings.security.lockTimerMinutes) {
            setIsLocked(true); setUnlockPin('');
        }
    }, 10000); 
    window.addEventListener('click', resetTimer);
    window.addEventListener('keydown', resetTimer);
    window.addEventListener('touchstart', resetTimer);
    return () => {
        clearInterval(interval);
        window.removeEventListener('click', resetTimer);
        window.removeEventListener('keydown', resetTimer);
        window.removeEventListener('touchstart', resetTimer);
    };
  }, [data?.settings.security, isLocked]);

  // --- SWIPE GESTURE HANDLERS (Improved to prevent Scroll interference) ---
  const handleTouchStart = (e: React.TouchEvent) => {
      setTouchEnd(null);
      setTouchStart({
          x: e.targetTouches[0].clientX,
          y: e.targetTouches[0].clientY
      });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
      setTouchEnd({
          x: e.targetTouches[0].clientX,
          y: e.targetTouches[0].clientY
      });
  };

  const handleTouchEnd = () => {
      if (!touchStart || !touchEnd) return;
      if (page === 'form') return;

      const xDiff = touchStart.x - touchEnd.x;
      const yDiff = touchStart.y - touchEnd.y;

      // CRITICAL FIX: Only treat as swipe if horizontal movement is greater than vertical.
      // This allows scrolling (vertical) without triggering page change.
      if (Math.abs(xDiff) > Math.abs(yDiff)) {
          if (Math.abs(xDiff) > 50) { // Threshold
              const currentIndex = PAGE_ORDER.indexOf(page);
              if (currentIndex === -1) return;

              if (xDiff > 0 && currentIndex < PAGE_ORDER.length - 1) {
                  setPage(PAGE_ORDER[currentIndex + 1]);
              }
              if (xDiff < 0 && currentIndex > 0) {
                  setPage(PAGE_ORDER[currentIndex - 1]);
              }
          }
      }
  };

  const LoadingFallback = () => (
      <div className="flex flex-col items-center justify-center min-h-[50vh] animate-fade-in">
          <Loader2 size={32} className="text-[#CCF381] animate-spin mb-2" />
          <p className="text-xs text-gray-500 font-bold">Loading...</p>
      </div>
  );

  if (!data) return <div className="flex flex-col items-center justify-center h-screen bg-[#14161F] text-white"><Loader2 size={40} className="text-app-accent animate-spin mb-4"/><h1 className="font-black tracking-widest">NEONRENT</h1></div>;

  if (isLocked) {
      return (
          <div className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center p-6 ${isLight ? 'bg-[#F2F4F7]' : 'bg-[#0F1014]'}`}>
              <Lock size={40} className={`mb-6 animate-pulse ${isLight ? 'text-blue-500' : 'text-app-accent'}`} />
              <h2 className={`text-2xl font-bold mb-8 ${isLight ? 'text-black' : 'text-white'}`}>App Locked</h2>
              <div className="grid grid-cols-3 gap-4 w-full max-w-[280px]">
                 {[1,2,3,4,5,6,7,8,9,0].map(n => (
                     <button key={n} onClick={() => setUnlockPin(p => p + n)} className={`text-xl font-bold p-4 rounded-2xl active:scale-95 transition ${isLight ? 'bg-white text-black shadow-md' : 'bg-white/5 text-white'} ${n===0 ? 'col-start-2' : ''}`}>{n}</button>
                 ))}
                 <button onClick={() => { if(unlockPin === data.settings.security.pin) { setIsLocked(false); setUnlockPin(''); } else setUnlockPin(''); }} className="col-start-3 bg-app-accent text-black p-4 rounded-2xl flex items-center justify-center active:scale-95"><Unlock size={24}/></button>
              </div>
          </div>
      );
  }

  return (
    <div className={`min-h-screen font-sans transition-colors duration-300 overflow-x-hidden ${themeClass}`} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
        {showSettings && <SettingsModal data={data} setData={setData} onClose={() => setShowSettings(false)} />}
        
        {syncStatus === 'syncing' && <div className="fixed top-0 left-1/2 -translate-x-1/2 z-[5000] bg-black/60 backdrop-blur-md px-3 py-1 rounded-b-xl flex items-center gap-2 border border-white/10"><Loader2 size={10} className="text-[#CCF381] animate-spin"/><span className="text-[10px] text-white font-bold">Syncing...</span></div>}
        
        {/* --- DEFAULTER LIST MODAL (RED SIREN POPUP) --- */}
        {defaulterList && (
            <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-red-950/90 backdrop-blur-md px-6 animate-fade-in">
                <div className="bg-[#1a0505] border-2 border-red-500 w-full max-w-sm rounded-[32px] overflow-hidden shadow-[0_0_50px_rgba(239,68,68,0.5)] flex flex-col max-h-[85vh]">
                    <div className="bg-red-600 p-6 flex flex-col items-center text-white shrink-0 animate-pulse">
                        <Siren size={48} className="mb-2" />
                        <h2 className="text-2xl font-black uppercase tracking-widest text-center">সতর্কবার্তা</h2>
                        <p className="text-xs font-bold bg-white/20 px-3 py-1 rounded-full mt-1">{data.settings.rentPaymentDeadline || 8} তারিখ অতিক্রম হয়েছে!</p>
                    </div>
                    
                    <div className="p-4 bg-red-900/20 flex-1 overflow-y-auto min-h-0">
                        <div className="text-center mb-4">
                            <p className="text-red-400 text-sm font-bold">নিচের ভাড়াটিয়াদের ভাড়া এখনো বাকি:</p>
                        </div>
                        <div className="space-y-3">
                            {defaulterList.map(t => (
                                <div key={t.id} className="flex items-center justify-between p-3 rounded-xl bg-red-500/10 border border-red-500/30">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-red-900/50 flex items-center justify-center border border-red-500/50">
                                            <User size={20} className="text-red-400"/>
                                        </div>
                                        <div>
                                            <h4 className="text-white font-bold text-sm">{t.name}</h4>
                                            <p className="text-red-400 text-[10px]">রুম: {t.unitId}</p>
                                        </div>
                                    </div>
                                    <span className="text-red-500 font-black text-lg">৳{t.due}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <button 
                        onClick={handleDefaulterAcknowledge}
                        className="m-4 py-4 bg-white text-red-600 font-black text-lg rounded-2xl shadow-xl active:scale-95 transition uppercase tracking-wider flex items-center justify-center gap-2"
                    >
                        <XCircle size={24} /> ঠিক আছে, বুঝেছি
                    </button>
                </div>
            </div>
        )}

        {/* --- GENERAL ALARM MODAL (Foreground) --- */}
        {alertMsg && !defaulterList && (
            <div className="fixed inset-0 z-[6000] flex items-center justify-center bg-black/90 backdrop-blur-md px-6 animate-fade-in">
                <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl relative animate-bounce border-4 border-red-500">
                    <div className="flex flex-col items-center text-center">
                        <div className="bg-red-100 p-4 rounded-full mb-4 animate-pulse">
                            <Volume2 size={40} className="text-red-600"/>
                        </div>
                        <h3 className="text-2xl font-black text-red-600 mb-2 uppercase tracking-wide animate-pulse">{alertMsg.title}</h3>
                        <p className="text-gray-800 mb-8 font-bold text-lg">{alertMsg.body}</p>
                        
                        <button 
                            onClick={stopAlarm} 
                            className="w-full py-5 bg-red-600 text-white font-black text-xl rounded-2xl shadow-lg shadow-red-500/40 active:scale-95 transition flex items-center justify-center gap-3"
                        >
                            <Square size={20} fill="currentColor" /> STOP ALARM
                        </button>
                    </div>
                </div>
            </div>
        )}
        
        <ErrorBoundary>
            <main className="w-full max-w-md mx-auto relative pb-safe">
                <Suspense fallback={<LoadingFallback />}>
                    {page === 'dashboard' && <Dashboard data={data} setData={setData} onOpenSettings={() => setShowSettings(true)} setPage={setPage} />}
                    {page === 'tenants' && <Tenants data={data} setData={setData} weather={null as any} onOpenSettings={() => setShowSettings(true)} onEditTenant={(id) => { setEditingTenantId(id); setPage('form'); }} />}
                    {page === 'form' && <RentForm data={data} setData={setData} setPage={setPage} setNavVisible={setNavVisible} onOpenSettings={() => setShowSettings(true)} editingId={editingTenantId} clearEditing={() => setEditingTenantId(null)} />}
                    {page === 'units' && <Units data={data} setData={setData} onOpenSettings={() => setShowSettings(true)} />}
                    {page === 'tools' && <Tools data={data} setData={setData} onOpenSettings={() => setShowSettings(true)} setPage={setPage} />} 
                    {page === 'todos' && <Todos data={data} setData={setData} onOpenSettings={() => setShowSettings(true)} />}
                    {page === 'search' && <SearchPage data={data} onOpenSettings={() => setShowSettings(true)} setNavVisible={setNavVisible} onResultClick={(id, type) => { if(type === 'tenant') { setEditingTenantId(id); setPage('form'); } else setPage('units'); }} setPage={(p) => { if(p==='form') setEditingTenantId(null); setPage(p); }} />}
                    {page === 'services' && <ServiceBook data={data} setData={setData} onOpenSettings={() => setShowSettings(true)} />}
                    {page === 'expenses' && <Expenses data={data} setData={setData} onOpenSettings={() => setShowSettings(true)} />}
                </Suspense>
            </main>
        </ErrorBoundary>
        <BottomNav data={data} activePage={page} setPage={(p) => { if(p==='form') setEditingTenantId(null); setPage(p); }} visible={navVisible} />
    </div>
  );
};

export default App;
