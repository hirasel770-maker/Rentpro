
import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { AppData } from '../types';

interface Props {
  title?: React.ReactNode; 
  data: AppData;
  onOpenSettings: () => void;
  onSearchClick?: () => void; // New prop
  rightAction?: React.ReactNode; 
}

const DEMO_AVATAR = "https://cdn-icons-png.flaticon.com/512/4140/4140048.png";

const TopBar: React.FC<Props> = ({ title, data, onOpenSettings, onSearchClick, rightAction }) => {
  const isLight = data.settings.theme === 'light';
  const { owner } = data.settings;
  const [dateStr, setDateStr] = useState(new Date().toDateString());

  useEffect(() => {
    const timer = setInterval(() => {
        setDateStr(new Date().toDateString());
    }, 60000); 
    return () => clearInterval(timer);
  }, []);

  return (
    // Updated classes for Glassmorphism in BOTH Light and Dark modes
    <div className={`sticky top-0 left-0 w-full h-[70px] flex items-center justify-between px-5 z-40 transition-all duration-300 border-b 
        ${isLight 
            ? 'bg-white/40 backdrop-blur-xl border-white/30 shadow-[0_4px_30px_rgba(0,0,0,0.03)]' 
            : 'bg-black/30 backdrop-blur-xl border-white/5 shadow-[0_4px_30px_rgba(0,0,0,0.2)]'
        }`}>
        
        {/* Left: Title & Date */}
        <div className="flex flex-col justify-center">
            {title ? (
                <h1 className={`text-lg font-black tracking-tight leading-tight ${isLight ? 'text-gray-800' : 'text-white'}`}>{title}</h1>
            ) : (
                <h1 className={`text-xl font-black tracking-tight leading-tight ${isLight ? 'text-gray-800' : 'text-white'}`}>Rent<span className="text-app-accent">Manager</span></h1>
            )}
            <p className={`text-[10px] font-bold uppercase tracking-widest ${isLight ? 'text-gray-600' : 'text-gray-400 opacity-60'}`}>{dateStr}</p>
        </div>

        {/* Right: Profile */}
        <div className="flex items-center gap-3">
            
            {/* Optional Right Action */}
            {rightAction}

            {/* NEW: Quick Search Icon (Only if onSearchClick is passed) */}
            {onSearchClick && (
                <button 
                    onClick={onSearchClick}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-90 ${isLight ? 'bg-white/50 text-gray-600 hover:bg-white' : 'bg-white/5 text-gray-300 hover:bg-white/10'}`}
                >
                    <Search size={18} />
                </button>
            )}

            {/* Profile / Settings Trigger */}
            <button onClick={onOpenSettings} className="relative group active:scale-95 transition">
                <div className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-all ${isLight ? 'border-white/50 shadow-md' : 'border-white/10 bg-white/5 hover:border-app-accent'}`}>
                    <img 
                        src={owner.photo || DEMO_AVATAR} 
                        className="w-full h-full object-cover" 
                        alt="Profile" 
                    />
                </div>
            </button>
        </div>
    </div>
  );
};

export default TopBar;