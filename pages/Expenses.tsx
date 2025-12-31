
import React, { useState, useMemo } from 'react';
import { AppData, Expense, Bill } from '../types';
import TopBar from '../components/TopBar';
import FixChartWrapper from '../components/FixChartWrapper'; // Import the safe wrapper
import { triggerNavEmotion } from './services/notificationService'; // IMPORT TRIGGER
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { 
  Plus, X, Trash2, TrendingDown, TrendingUp, 
  Hammer, PaintBucket, Zap, User, HelpCircle, 
  DollarSign, Calendar, ChevronLeft, ChevronRight, 
  FileText, CheckCircle2, Download, Share2, Wallet
} from 'lucide-react';

interface Props {
  data: AppData;
  setData: (data: AppData) => void;
  onOpenSettings: () => void;
}

const CATEGORIES = [
    { id: 'Repair', label: 'Repair', icon: Hammer, color: 'text-orange-500', bg: 'bg-orange-500/10', hex: '#F97316' },
    { id: 'Paint', label: 'Paint', icon: PaintBucket, color: 'text-purple-500', bg: 'bg-purple-500/10', hex: '#A855F7' },
    { id: 'Utility', label: 'Utility', icon: Zap, color: 'text-yellow-500', bg: 'bg-yellow-500/10', hex: '#EAB308' },
    { id: 'Salary', label: 'Salary', icon: User, color: 'text-blue-500', bg: 'bg-blue-500/10', hex: '#3B82F6' },
    { id: 'Other', label: 'Other', icon: HelpCircle, color: 'text-gray-500', bg: 'bg-gray-500/10', hex: '#6B7280' },
];

// --- TIMEZONE SAFE HELPER ---
const getLocalDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const Expenses: React.FC<Props> = ({ data, setData, onOpenSettings }) => {
  const isLight = data.settings.theme === 'light';
  
  // --- STATE MANAGEMENT ---
  const [activeTab, setActiveTab] = useState<'income' | 'expense'>('income');
  
  // Expense State
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Expense['category']>('Repair');
  const [date, setDate] = useState(getLocalDateString());

  // Income State
  const [viewDate, setViewDate] = useState(new Date()); // For filtering month/year
  const [selectedReceipt, setSelectedReceipt] = useState<Bill | null>(null);

  // --- DERIVED DATA ---
  const expenses = data.expenses || [];
  const bills = data.bills || [];

  // Filtered Income Data
  const monthlyIncome = useMemo(() => {
      const targetMonth = viewDate.getMonth();
      const targetYear = viewDate.getFullYear();

      return bills.filter(b => {
          const bDate = new Date(b.date);
          // Check if paid AND matches selected month/year
          return b.isPaid && bDate.getMonth() === targetMonth && bDate.getFullYear() === targetYear;
      }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [bills, viewDate]);

  const totalIncomeThisMonth = monthlyIncome.reduce((acc, curr) => acc + curr.paidAmount, 0);
  const totalExpenseAllTime = expenses.reduce((acc, curr) => acc + curr.amount, 0);

  // --- CHART DATA PREPARATION ---
  const chartData = useMemo(() => {
      const grouped = expenses.reduce((acc, curr) => {
          acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
          return acc;
      }, {} as Record<string, number>);

      return Object.keys(grouped).map(key => {
          const catDef = CATEGORIES.find(c => c.id === key);
          return {
              name: key,
              value: grouped[key],
              color: catDef ? catDef.hex : '#8884d8'
          };
      }).filter(i => i.value > 0);
  }, [expenses]);

  // --- ACTIONS ---
  const handleAddExpense = () => {
      const safeAmount = Number(amount);
      if (!title || !amount || isNaN(safeAmount)) return;
      
      const newExpense: Expense = {
          id: Date.now().toString(),
          title,
          amount: safeAmount,
          category,
          date 
      };

      setData({ ...data, expenses: [newExpense, ...expenses] });
      
      // TRIGGER SAD EMOTION (Money going out)
      triggerNavEmotion('sad');

      setTitle(''); setAmount(''); setShowExpenseModal(false);
  };

  const deleteExpense = (id: string) => {
      if(confirm("Delete this expense record?")) {
          setData({ ...data, expenses: expenses.filter(e => e.id !== id) });
      }
  };

  const changeMonth = (dir: number) => {
      const newDate = new Date(viewDate);
      newDate.setMonth(newDate.getMonth() + dir);
      setViewDate(newDate);
  };

  const handleShareReceipt = () => {
      if (!selectedReceipt) return;
      const t = data.tenants.find(x => x.id === selectedReceipt.tenantId);
      const text = `*Rent Receipt*\nTenant: ${t?.name}\nAmount: ${selectedReceipt.paidAmount} Tk\nDate: ${new Date(selectedReceipt.date).toLocaleDateString()}`;
      
      if (navigator.share) {
          navigator.share({
              title: 'Rent Receipt',
              text: text
          }).catch((e) => {
              if (e.name !== 'AbortError') console.error(e);
          });
      } else {
          window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
      }
  };

  // --- STYLES ---
  const tabActive = isLight ? "bg-white text-black shadow-md" : "bg-[#2A2B35] text-white shadow-glow border border-white/10";
  const tabInactive = isLight ? "text-gray-500 hover:bg-gray-200" : "text-gray-500 hover:bg-white/5";
  
  const listCard = isLight
    ? "bg-white border border-gray-100 shadow-[0_4px_10px_rgb(0,0,0,0.03)] hover:shadow-[0_10px_20px_rgb(0,0,0,0.08)]"
    : "bg-[#1E1E24] border border-white/5 hover:bg-[#25252b]";

  return (
    <div className={`h-screen flex flex-col animate-fade-in ${isLight ? 'bg-app-lightBg' : 'bg-app-bg'}`}>
        <div className="flex-none z-50">
            <TopBar 
                title={<><span className={isLight ? 'text-black' : 'text-white'}>Finance</span><span className="text-blue-500">Manager</span></>}
                data={data} 
                onOpenSettings={onOpenSettings} 
            />
        </div>

        <div className="flex-1 overflow-y-auto p-5 pb-32">
            
            {/* TAB SWITCHER */}
            <div className={`flex p-1.5 rounded-2xl mb-6 ${isLight ? 'bg-gray-200' : 'bg-black/40 border border-white/5'}`}>
                <button onClick={() => setActiveTab('income')} className={`flex-1 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${activeTab === 'income' ? tabActive : tabInactive}`}>
                    <TrendingUp size={16} className={activeTab === 'income' ? 'text-green-500' : ''} /> Income
                </button>
                <button onClick={() => setActiveTab('expense')} className={`flex-1 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${activeTab === 'expense' ? tabActive : tabInactive}`}>
                    <TrendingDown size={16} className={activeTab === 'expense' ? 'text-red-500' : ''} /> Expense
                </button>
            </div>

            {/* --- INCOME TAB CONTENT --- */}
            {activeTab === 'income' && (
                <div className="animate-slide-up space-y-5">
                    {/* Month Selector */}
                    <div className="flex items-center justify-between px-2">
                        <button onClick={() => changeMonth(-1)} className={`p-2 rounded-full ${isLight ? 'bg-white shadow-sm' : 'bg-white/10'}`}><ChevronLeft size={20}/></button>
                        <div className="text-center">
                            <h2 className={`text-lg font-black ${isLight ? 'text-black' : 'text-white'}`}>
                                {viewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                            </h2>
                            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Collection History</p>
                        </div>
                        <button onClick={() => changeMonth(1)} className={`p-2 rounded-full ${isLight ? 'bg-white shadow-sm' : 'bg-white/10'}`}><ChevronRight size={20}/></button>
                    </div>

                    {/* Summary Card */}
                    <div className={`p-5 rounded-[24px] relative overflow-hidden ${isLight ? 'bg-gradient-to-br from-emerald-400 to-teal-500 shadow-xl shadow-emerald-500/20' : 'bg-[#051a05] border border-green-500/30'}`}>
                        <div className="absolute top-0 right-0 p-4 opacity-20"><Wallet size={80} className="text-white"/></div>
                        <p className={`text-sm font-bold uppercase tracking-widest mb-1 ${isLight ? 'text-white/80' : 'text-green-400'}`}>Total Collected</p>
                        <h2 className="text-4xl font-black text-white">৳{totalIncomeThisMonth.toLocaleString()}</h2>
                        <div className="mt-2 text-[10px] font-bold text-white/70 bg-black/10 w-max px-2 py-0.5 rounded-lg backdrop-blur-sm">
                            {monthlyIncome.length} Transactions
                        </div>
                    </div>

                    {/* List */}
                    <div className="space-y-3">
                        {monthlyIncome.length === 0 ? (
                            <div className="text-center py-10 opacity-40">
                                <FileText size={40} className="mx-auto mb-2 text-gray-500"/>
                                <p className="text-sm">No collections in this month.</p>
                            </div>
                        ) : (
                            monthlyIncome.map(bill => {
                                const tenant = data.tenants.find(t => t.id === bill.tenantId);
                                return (
                                    <div 
                                        key={bill.id} 
                                        onClick={() => setSelectedReceipt(bill)}
                                        className={`flex items-center justify-between p-4 rounded-2xl border transition-all active:scale-95 cursor-pointer ${listCard}`}
                                    >
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center text-xs font-bold shadow-md">
                                                {new Date(bill.date).getDate()}
                                            </div>
                                            <div>
                                                <h4 className={`font-bold text-sm ${isLight ? 'text-black' : 'text-white'}`}>{tenant?.name || 'Unknown'}</h4>
                                                <p className="text-[10px] text-gray-500 font-medium">Room {tenant?.unitId} • Paid</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="block font-black text-green-500">+৳{bill.paidAmount}</span>
                                            <span className="text-[9px] text-blue-500 font-bold underline decoration-dotted">View Proof</span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* --- EXPENSE TAB CONTENT --- */}
            {activeTab === 'expense' && (
                <div className="animate-slide-up space-y-5">
                    {/* EXPENSE VISUALIZER (NEW CHART) */}
                    <div className={`p-5 rounded-[24px] border relative overflow-hidden ${isLight ? 'bg-white border-gray-100 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.1)]' : 'bg-[#18191F] border-white/5'}`}>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className={`text-[10px] font-bold uppercase tracking-widest ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>Total Expenses</p>
                                <h2 className="text-3xl font-black text-red-500">৳{totalExpenseAllTime.toLocaleString()}</h2>
                            </div>
                            <button onClick={() => setShowExpenseModal(true)} className="p-2.5 bg-red-500 text-white rounded-xl shadow-lg shadow-red-500/30 active:scale-95 transition">
                                <Plus size={20} />
                            </button>
                        </div>

                        {chartData.length > 0 ? (
                            <div className="flex items-center justify-between">
                                {/* CHART */}
                                <div className="w-[120px] h-[120px] relative">
                                    <FixChartWrapper height={120}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={chartData}
                                                    innerRadius={40}
                                                    outerRadius={55}
                                                    paddingAngle={5}
                                                    dataKey="value"
                                                    stroke="none"
                                                >
                                                    {chartData.map((entry, index) => (
                                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                                    ))}
                                                </Pie>
                                                <Tooltip 
                                                    contentStyle={{ borderRadius: '12px', background: isLight ? '#fff' : '#333', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}
                                                    itemStyle={{ color: isLight ? '#000' : '#fff', fontSize: '12px', fontWeight: 'bold' }}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </FixChartWrapper>
                                </div>
                                
                                {/* LEGEND */}
                                <div className="flex-1 pl-4 grid grid-cols-2 gap-2">
                                    {chartData.map(d => (
                                        <div key={d.name} className="flex items-center gap-1.5">
                                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }}></div>
                                            <div className="flex flex-col">
                                                <span className={`text-[9px] font-bold ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>{d.name}</span>
                                                <span className={`text-[10px] font-black ${isLight ? 'text-black' : 'text-white'}`}>৳{d.value}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-6 text-xs text-gray-400 font-bold border-t border-dashed border-gray-700 mt-2 pt-4">
                                No expenses to visualize yet.
                            </div>
                        )}
                    </div>

                    {/* List */}
                    <div className="space-y-3">
                        {expenses.length === 0 && (
                            <div className="text-center py-10 opacity-40">
                                <TrendingDown size={40} className="mx-auto mb-2 text-gray-500"/>
                                <p className="text-sm">No expenses recorded.</p>
                            </div>
                        )}
                        {expenses.map(exp => {
                            const cat = CATEGORIES.find(c => c.id === exp.category) || CATEGORIES[4];
                            const Icon = cat.icon;
                            return (
                                <div key={exp.id} className={`flex items-center justify-between p-3 rounded-2xl border ${listCard}`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${cat.bg} ${cat.color}`}>
                                            <Icon size={20} />
                                        </div>
                                        <div>
                                            <h4 className={`font-bold text-sm ${isLight ? 'text-black' : 'text-white'}`}>{exp.title}</h4>
                                            <p className="text-[10px] text-gray-500">{new Date(exp.date).toLocaleDateString()} • {exp.category}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-black text-red-500">-৳{exp.amount}</span>
                                        <button onClick={() => deleteExpense(exp.id)} className={`p-2 rounded-lg ${isLight ? 'hover:bg-red-50 text-gray-400 hover:text-red-500' : 'hover:bg-red-500/10 text-gray-500 hover:text-red-500'}`}>
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>

        {/* --- EXPENSE ADD MODAL --- */}
        {showExpenseModal && (
            <div className="fixed inset-0 z-[2000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 pb-safe" onClick={() => setShowExpenseModal(false)}>
                <div className={`w-full max-w-xs max-h-[85vh] rounded-[32px] p-6 animate-slide-up relative flex flex-col mb-safe overflow-hidden ${isLight ? 'bg-white' : 'bg-[#18191F] border border-gray-700'}`} onClick={e => e.stopPropagation()}>
                    <div className="flex justify-between items-center mb-6 shrink-0">
                        <h3 className={`text-xl font-bold ${isLight ? 'text-black' : 'text-white'}`}>Add Expense</h3>
                        <button onClick={() => setShowExpenseModal(false)}><X size={20} className="text-gray-500"/></button>
                    </div>
                    <div className="space-y-4 flex-1 overflow-y-auto min-h-0">
                        <div className={`flex items-center gap-2 p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-black/20 border-gray-700'}`}>
                            <DollarSign size={18} className="text-red-500" />
                            <input type="number" autoFocus autoComplete="off" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount" className={`bg-transparent w-full outline-none font-bold ${isLight ? 'text-black' : 'text-white'}`} />
                        </div>
                        <input value={title} autoComplete="off" onChange={e => setTitle(e.target.value)} placeholder="Description" className={`w-full p-3 rounded-xl border outline-none font-bold ${isLight ? 'bg-gray-50 border-gray-200 text-black' : 'bg-black/20 border-gray-700 text-white'}`} />
                        <div className={`flex items-center gap-2 p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-black/20 border-gray-700'}`}>
                            <Calendar size={18} className="text-gray-500" />
                            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={`bg-transparent w-full outline-none font-bold ${isLight ? 'text-black' : 'text-white'}`} />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                            {CATEGORIES.map(cat => (
                                <button key={cat.id} onClick={() => setCategory(cat.id as any)} className={`p-2 rounded-lg text-[10px] font-bold border transition-all ${category === cat.id ? 'bg-red-500 text-white border-red-500' : (isLight ? 'bg-white border-gray-200 text-gray-600' : 'bg-black/20 border-gray-700 text-gray-400')}`}>
                                    {cat.label}
                                </button>
                            ))}
                        </div>
                        <button onClick={handleAddExpense} className="w-full py-4 bg-red-500 text-white font-black rounded-2xl mt-2 active:scale-95 transition shadow-lg shadow-red-500/20 shrink-0">Save Cost</button>
                    </div>
                </div>
            </div>
        )}

        {/* --- DIGITAL RECEIPT MODAL --- */}
        {selectedReceipt && (
            <div className="fixed inset-0 z-[6000] bg-black/90 backdrop-blur-md flex items-center justify-center p-6 pb-safe" onClick={() => setSelectedReceipt(null)}>
                <div className={`w-full max-w-xs relative overflow-hidden rounded-[24px] shadow-2xl animate-scale-in mb-safe ${isLight ? 'bg-white' : 'bg-[#1a1a20] border border-white/10'}`} onClick={e => e.stopPropagation()}>
                    {/* Decorative Top */}
                    <div className="h-3 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500"></div>
                    <div className="absolute -top-10 -right-10 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl"></div>
                    
                    <div className="p-6 relative">
                        <div className="text-center mb-6">
                            <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-3 shadow-lg shadow-green-500/30">
                                <CheckCircle2 size={24} className="text-white" />
                            </div>
                            <h2 className={`text-xl font-black uppercase tracking-wider ${isLight ? 'text-black' : 'text-white'}`}>Payment Receipt</h2>
                            <p className="text-[10px] text-gray-500 font-mono mt-1">ID: {selectedReceipt.id.slice(-8)}</p>
                        </div>

                        {/* Details */}
                        <div className={`space-y-3 p-4 rounded-xl border-2 border-dashed ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-black/30 border-white/10'}`}>
                            {(() => {
                                const t = data.tenants.find(x => x.id === selectedReceipt.tenantId);
                                return (
                                    <>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-gray-500 font-bold">Paid By</span>
                                            <span className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>{t?.name || "Unknown"}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-gray-500 font-bold">Room No</span>
                                            <span className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>{t?.unitId}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-gray-500 font-bold">Month</span>
                                            <span className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>{selectedReceipt.month}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-gray-500 font-bold">Date</span>
                                            <span className={`font-bold ${isLight ? 'text-black' : 'text-white'}`}>{new Date(selectedReceipt.date).toLocaleDateString()}</span>
                                        </div>
                                        <div className="h-[1px] bg-gray-300 dark:bg-gray-700 w-full my-1"></div>
                                        <div className="flex justify-between items-center text-lg">
                                            <span className={`font-black ${isLight ? 'text-gray-800' : 'text-white'}`}>TOTAL</span>
                                            <span className="font-black text-green-500">৳{selectedReceipt.paidAmount}</span>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        {/* Footer Actions */}
                        <div className="grid grid-cols-2 gap-3 mt-6">
                            <button onClick={() => setSelectedReceipt(null)} className={`py-3 rounded-xl font-bold text-xs ${isLight ? 'bg-gray-100 text-gray-600' : 'bg-gray-800 text-gray-300'}`}>Close</button>
                            <button onClick={handleShareReceipt} className="py-3 rounded-xl font-bold text-xs bg-blue-500 text-white shadow-lg flex items-center justify-center gap-2">
                                <Share2 size={14} /> Share
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default Expenses;
