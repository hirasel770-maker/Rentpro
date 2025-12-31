
import React, { useState, useRef, useEffect } from 'react';
import { AppData, Page } from '../types';
import { searchWebWithAI } from './services/aiService';
import TopBar from '../components/TopBar';
import { Search, User, Home, Phone, Zap, ArrowRight, Globe, Database, Newspaper, TrendingUp, CloudSun, Loader2, ExternalLink, PlusCircle, Settings, FileText } from 'lucide-react';

interface Props {
  data: AppData;
  onOpenSettings: () => void;
  setNavVisible: (visible: boolean) => void;
  onResultClick: (id: string, type: 'tenant' | 'unit') => void;
  setPage: (page: Page) => void;
}

type SearchMode = 'app' | 'web';

const SearchPage: React.FC<Props> = ({ data, onOpenSettings, setNavVisible, onResultClick, setPage }) => {
  const [mode, setMode] = useState<SearchMode>('app');
  const [query, setQuery] = useState('');
  
  // AI Web Search State
  const [aiResult, setAiResult] = useState<{ text: string, sources: any[] } | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  
  const isLight = data.settings.theme === 'light';
  const resultRef = useRef<HTMLDivElement>(null);
  
  // Track mounting to prevent memory leak on fast switch
  const isMounted = useRef(true);
  useEffect(() => {
      return () => { isMounted.current = false; };
  }, []);

  // --- LOCAL APP SEARCH LOGIC ---
  const filteredTenants = data.tenants.filter(t => 
    t.name.toLowerCase().includes(query.toLowerCase()) ||
    t.phone.includes(query) ||
    t.unitId.toLowerCase().includes(query.toLowerCase())
  );

  const filteredUnits = data.units.filter(u =>
    u.name.toLowerCase().includes(query.toLowerCase()) ||
    u.meterNumber.toLowerCase().includes(query.toLowerCase())
  );

  // --- APP ACTIONS SEARCH ---
  const appActions = [
      { id: 'add_tenant', label: 'Add New Tenant', keywords: ['add', 'tenant', 'new', 'create'], icon: PlusCircle, action: () => setPage('form') },
      { id: 'settings', label: 'Open Settings', keywords: ['setting', 'config', 'theme', 'dark'], icon: Settings, action: onOpenSettings },
      { id: 'bill', label: 'Check Bills', keywords: ['bill', 'payment', 'history'], icon: FileText, action: () => setPage('tenants') }
  ];

  const filteredActions = appActions.filter(a => 
      a.keywords.some(k => query.toLowerCase().includes(k)) || 
      a.label.toLowerCase().includes(query.toLowerCase())
  );

  // --- WEB SEARCH LOGIC ---
  const handleWebSearch = async (overrideQuery?: string) => {
      const q = overrideQuery || query;
      if (!q.trim()) return;

      setIsAiLoading(true);
      setAiResult(null);
      // Keyboard dismiss
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      const result = await searchWebWithAI(q);
      
      // Safety Check before updating state
      if (isMounted.current) {
          setAiResult(result);
          setIsAiLoading(false);
      }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
          if (mode === 'web') handleWebSearch();
      }
  };

  const handleFocus = () => {
      setNavVisible(false);
  };

  const handleBlur = () => {
      setTimeout(() => {
        if (isMounted.current) setNavVisible(true);
      }, 200);
  };

  // Scroll to result when it arrives
  useEffect(() => {
    if (aiResult && resultRef.current) {
        resultRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [aiResult]);

  // Helper to render bold text
  const renderFormattedText = (text: string) => {
    return text.split('\n').map((line, i) => {
      // Simple bold parser: **text** -> <strong>text</strong>
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <p key={i} className="mb-2">
          {parts.map((part, j) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={j} className={isLight ? 'text-black' : 'text-white'}>{part.slice(2, -2)}</strong>;
            }
            return part;
          })}
        </p>
      );
    });
  };

  return (
    <div className={`h-screen flex flex-col animate-fade-in ${isLight ? 'bg-app-lightBg' : 'bg-app-bg'}`}>
       
      <div className="flex-none z-50">
          <TopBar 
            title={<><span className="text-app-accent">Super</span> Search</>} 
            data={data} 
            onOpenSettings={onOpenSettings} 
          />
      </div>

      <div className="flex-1 overflow-y-auto pb-40">
          {/* Mode Switcher - Sticky Inside Scroll */}
          <div className={`sticky top-0 left-0 right-0 z-30 px-5 py-3 backdrop-blur-md ${isLight ? 'bg-white/80' : 'bg-app-bg/80'}`}>
              <div className={`p-1 rounded-xl flex ${isLight ? 'bg-gray-200' : 'bg-gray-800'}`}>
                  <button 
                    onClick={() => { setMode('app'); setAiResult(null); }}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${mode === 'app' ? (isLight ? 'bg-white shadow text-black' : 'bg-app-surface shadow text-white') : 'text-gray-500'}`}
                  >
                      <Database size={14} /> My Data
                  </button>
                  <button 
                    onClick={() => setMode('web')}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${mode === 'web' ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg' : 'text-gray-500'}`}
                  >
                      <Globe size={14} /> AI Web Search
                  </button>
              </div>
          </div>

          <div className="px-5 space-y-6 mt-2">
            
            {/* Search Input Box */}
            <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Search className={`transition-colors ${isLight ? 'text-gray-400 group-focus-within:text-blue-500' : 'text-gray-500 group-focus-within:text-app-accent'}`} size={20} />
                </div>
                <input 
                    type="text"
                    placeholder={mode === 'app' ? "Search Room, Phone, Name..." : "Ask anything..."}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyPress}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    className={`w-full border rounded-2xl py-4 pl-12 pr-12 outline-none shadow-sm transition-all ${
                        isLight 
                        ? 'bg-white border-gray-200 text-black focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10' 
                        : 'bg-app-surface border-gray-700 text-white focus:border-app-accent focus:shadow-glow'
                    }`}
                />
                {mode === 'web' && (
                    <button 
                        onClick={() => handleWebSearch()}
                        className="absolute inset-y-2 right-2 bg-blue-600 text-white p-2 rounded-xl flex items-center justify-center active:scale-95 transition"
                    >
                        {isAiLoading ? <Loader2 className="animate-spin" size={18}/> : <ArrowRight size={18} />}
                    </button>
                )}
            </div>

            {/* --- APP SEARCH MODE --- */}
            {mode === 'app' && (
                <div className="animate-slide-up">
                    {query && (
                        <div className="space-y-6">
                            
                            {/* App Actions/Help */}
                            {filteredActions.length > 0 && (
                                 <div>
                                    <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ml-2 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>App Actions</h3>
                                    <div className="space-y-2">
                                        {filteredActions.map(action => (
                                            <button 
                                                key={action.id}
                                                onClick={action.action}
                                                className={`w-full text-left p-3 rounded-xl border flex items-center gap-3 active:scale-95 transition-all ${
                                                    isLight ? 'bg-blue-50 border-blue-100 text-blue-700' : 'bg-blue-900/20 border-blue-500/30 text-blue-400'
                                                }`}
                                            >
                                                <action.icon size={18} />
                                                <span className="font-bold text-sm">{action.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                 </div>
                            )}

                            {/* Tenants Results */}
                            {filteredTenants.length > 0 && (
                                <div>
                                    <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ml-2 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Tenants ({filteredTenants.length})</h3>
                                    <div className="space-y-3">
                                        {filteredTenants.map(t => (
                                            <button 
                                                key={t.id} 
                                                onClick={() => onResultClick(t.id, 'tenant')}
                                                className={`w-full text-left p-4 rounded-2xl border flex items-center justify-between gap-4 active:scale-95 transition-all group ${
                                                    isLight 
                                                    ? 'bg-white border-gray-200 hover:border-blue-300 shadow-sm' 
                                                    : 'bg-app-surface border-gray-800 hover:border-gray-600'
                                                }`}
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center overflow-hidden border ${isLight ? 'bg-gray-100 border-gray-200' : 'bg-gray-800 border-gray-700'}`}>
                                                        {t.profileImage ? <img src={t.profileImage} className="w-full h-full object-cover"/> : <User size={20} className="text-gray-400"/>}
                                                    </div>
                                                    <div>
                                                        <h4 className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>{t.name}</h4>
                                                        <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                                                            <span className="flex items-center gap-1"><Home size={12}/> {t.unitId}</span>
                                                            <span className="flex items-center gap-1"><Phone size={12}/> {t.phone}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Units Results */}
                            {filteredUnits.length > 0 && (
                                <div>
                                    <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ml-2 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Units ({filteredUnits.length})</h3>
                                    <div className="space-y-3">
                                        {filteredUnits.map(u => (
                                            <button 
                                                key={u.id} 
                                                onClick={() => onResultClick(u.id, 'unit')}
                                                className={`w-full p-4 rounded-2xl border flex justify-between items-center active:scale-95 transition-all ${
                                                    isLight 
                                                    ? 'bg-white border-gray-200 shadow-sm' 
                                                    : 'bg-app-surface border-gray-800'
                                                }`}
                                            >
                                                <div className="text-left">
                                                    <h4 className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>{u.name}</h4>
                                                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1"><Zap size={12} className="text-yellow-500"/> {u.meterNumber}</p>
                                                </div>
                                                <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase ${u.status === 'occupied' ? 'bg-app-accent text-black' : 'bg-gray-700 text-gray-300'}`}>
                                                    {u.status}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            
                            {filteredTenants.length === 0 && filteredUnits.length === 0 && filteredActions.length === 0 && (
                                 <div className="text-center text-gray-500 py-10">No matches found.</div>
                            )}
                        </div>
                    )}
                    
                    {!query && (
                        <div className="text-center text-gray-500 py-20 opacity-50">
                            <Database size={48} className="mx-auto mb-4" strokeWidth={1.5} />
                            <p className="text-sm font-medium">Search Tenants, Phone, Room or Actions</p>
                        </div>
                    )}
                </div>
            )}

            {/* --- WEB SEARCH MODE --- */}
            {mode === 'web' && (
                <div className="animate-fade-in pb-10">
                    
                    {/* 1. Quick Action Presets (News, etc) */}
                    {!aiResult && !isAiLoading && (
                        <div className="mb-8">
                            <h3 className={`text-xs font-bold uppercase tracking-wider mb-4 ml-1 ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Trending Topics</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { icon: Newspaper, label: "Latest News", q: "What are the top news headlines in Bangladesh today? Summarize them." },
                                    { icon: TrendingUp, label: "Market Prices", q: "Current price of rod, cement, and eggs in Dhaka today." },
                                    { icon: CloudSun, label: "Weather Report", q: "Weather forecast for next 7 days in Dhaka." },
                                    { icon: Zap, label: "Energy News", q: "Latest updates on electricity prices in Bangladesh." },
                                ].map((item, i) => (
                                    <button 
                                        key={i}
                                        onClick={() => { setQuery(item.q); handleWebSearch(item.q); }}
                                        className={`p-4 rounded-2xl flex flex-col items-center justify-center gap-2 border active:scale-95 transition-all ${isLight ? 'bg-white border-gray-200 hover:bg-blue-50 shadow-sm' : 'bg-app-surface border-gray-800 hover:bg-gray-800'}`}
                                    >
                                        <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500">
                                            <item.icon size={20} />
                                        </div>
                                        <span className={`text-xs font-bold ${isLight ? 'text-gray-700' : 'text-white'}`}>{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 2. Loading State */}
                    {isAiLoading && (
                        <div className="flex flex-col items-center justify-center py-10 space-y-4">
                            <div className="relative w-16 h-16">
                                <div className="absolute inset-0 border-4 border-gray-200 rounded-full"></div>
                                <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin"></div>
                            </div>
                            <p className="text-sm font-medium text-gray-500 animate-pulse">Reading the internet...</p>
                        </div>
                    )}

                    {/* 3. AI Result Display */}
                    {aiResult && (
                        <div ref={resultRef} className={`rounded-[32px] p-6 border animate-slide-up ${isLight ? 'bg-white border-gray-200 shadow-xl' : 'bg-app-surface border-gray-700'}`}>
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center shadow-lg">
                                    <Globe size={20} className="text-white animate-pulse" />
                                </div>
                                <div>
                                    <h3 className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>AI Findings</h3>
                                    <p className="text-[10px] text-gray-500">Powered by Google Search</p>
                                </div>
                            </div>

                            {/* Result Text */}
                            <div className={`prose prose-sm max-w-none mb-6 leading-relaxed ${isLight ? 'text-gray-800' : 'text-gray-300'}`}>
                                {renderFormattedText(aiResult.text)}
                            </div>

                            {/* Source Citations */}
                            {aiResult.sources && aiResult.sources.length > 0 && (
                                <div className={`p-4 rounded-2xl ${isLight ? 'bg-gray-50' : 'bg-black/30'}`}>
                                    <h4 className="text-[10px] font-bold uppercase text-gray-500 mb-3 flex items-center gap-1">
                                        <ExternalLink size={10} /> Verified Sources
                                    </h4>
                                    <div className="flex flex-wrap gap-2">
                                        {aiResult.sources.map((s, i) => (
                                            <a 
                                                key={i} 
                                                href={s.uri} 
                                                target="_blank" 
                                                rel="noopener noreferrer"
                                                className={`text-[10px] font-medium px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1 truncate max-w-[200px] ${
                                                    isLight 
                                                    ? 'bg-white border-gray-200 text-blue-600 hover:bg-blue-50' 
                                                    : 'bg-gray-800 border-gray-700 text-blue-400 hover:bg-gray-700'
                                                }`}
                                            >
                                                <Globe size={8} /> {s.title || 'Source Link'}
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

          </div>
      </div>
    </div>
  );
};

export default SearchPage;
