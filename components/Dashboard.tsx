
import React, { useMemo } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
  ComposedChart,
  Line
} from 'recharts';
import { AppData, OSStatus, OSType } from '../types';
import { 
  AlertCircle, 
  Clock, 
  DollarSign, 
  CalendarDays, 
  ArrowRight, 
  Plus, 
  ShoppingCart, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle,
  Activity,
  Wrench,
  FileText,
  MoreHorizontal,
  PackageX,
  Banknote,
  CheckCircle2
} from 'lucide-react';

interface DashboardProps {
  data: AppData;
  onNavigate?: (view: string) => void;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export const Dashboard: React.FC<DashboardProps> = ({ data, onNavigate }) => {
  // 0. Greeting Logic
  const greeting = useMemo(() => {
      const hour = new Date().getHours();
      if (hour < 12) return 'Bom dia';
      if (hour < 18) return 'Boa tarde';
      return 'Boa noite';
  }, []);

  // 1. Calculate Financial Data (Composed Chart)
  const financialChartData = useMemo(() => {
    const months = [];
    const today = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const monthName = d.toLocaleString('pt-BR', { month: 'short' });
      const year = d.getFullYear();
      const month = d.getMonth();

      const monthTransactions = data.financialTransactions.filter(t => {
        const tDate = new Date(t.date);
        return tDate.getMonth() === month && tDate.getFullYear() === year;
      });

      const income = monthTransactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
      const expense = monthTransactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);

      months.push({
        name: monthName.charAt(0).toUpperCase() + monthName.slice(1),
        Receita: income,
        Despesa: expense,
        Lucro: income - expense
      });
    }
    return months;
  }, [data.financialTransactions]);

  // 2. OS Distribution Data (Pie Chart)
  const osDistributionData = useMemo(() => {
      const distribution = data.serviceOrders.reduce((acc, os) => {
          if (os.status !== OSStatus.CANCELADA) {
              acc[os.type] = (acc[os.type] || 0) + 1;
          }
          return acc;
      }, {} as Record<string, number>);

      return Object.keys(distribution).map(key => ({
          name: key,
          value: distribution[key]
      }));
  }, [data.serviceOrders]);

  // 3. KPIs & Alerts
  const activeOS = data.serviceOrders.filter(os => os.status !== OSStatus.FINALIZADA && os.status !== OSStatus.CANCELADA).length;
  
  // Radar de Atenção (Alerts Logic)
  const alerts = useMemo(() => {
      const list = [];
      
      // 1. Late OS
      const lateOS = data.serviceOrders.filter(os => 
          os.status !== OSStatus.FINALIZADA && 
          os.status !== OSStatus.CANCELADA && 
          os.scheduledDate && 
          new Date(os.scheduledDate) < new Date()
      ).length;
      if (lateOS > 0) list.push({ type: 'error', message: `${lateOS} Ordens de Serviço atrasadas`, icon: Clock });

      // 2. Low Stock
      const lowStock = data.products.filter(p => p.stock <= p.minStock).length;
      if (lowStock > 0) list.push({ type: 'warning', message: `${lowStock} produtos com estoque baixo`, icon: PackageX });

      // 3. Pending Bills (Today or Late)
      const today = new Date().toISOString().split('T')[0];
      const pendingBills = data.financialTransactions.filter(t => 
          t.type === 'expense' && 
          t.status === 'pending' && 
          t.date <= today
      ).length;
      if (pendingBills > 0) list.push({ type: 'error', message: `${pendingBills} contas a pagar vencidas/hoje`, icon: Banknote });

      return list;
  }, [data.serviceOrders, data.products, data.financialTransactions]);

  // Current Month Revenue
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  
  const currentMonthRevenue = data.financialTransactions
    .filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear && t.type === 'income';
    })
    .reduce((acc, t) => acc + t.amount, 0);

  const lastMonthRevenue = data.financialTransactions
    .filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === (currentMonth - 1) && d.getFullYear() === currentYear && t.type === 'income';
    })
    .reduce((acc, t) => acc + t.amount, 0);

  const revenueTrend = lastMonthRevenue > 0 
    ? ((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 
    : 0;

  // Technician Status
  const technicianStatus = useMemo(() => {
      const activeTechs = data.systemUsers.filter(u => u.active && u.role === 'technician');
      return activeTechs.map(tech => {
          const activeOS = data.serviceOrders.find(os => os.technicianId === tech.id && os.status === OSStatus.EM_ANDAMENTO);
          return {
              ...tech,
              status: activeOS ? 'busy' : 'available',
              currentOS: activeOS
          };
      });
  }, [data.systemUsers, data.serviceOrders]);

  // Modern Stat Card Component
  const StatCard = ({ title, value, icon: Icon, colorClass, trend, trendLabel, bgClass, onClick }: any) => (
    <div 
        onClick={onClick}
        className={`bg-white p-5 rounded-2xl shadow-sm border border-slate-200 relative overflow-hidden group hover:shadow-md transition-all duration-300 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex justify-between items-start mb-4 relative z-10">
        <div className={`p-3 rounded-xl ${bgClass} bg-opacity-10 text-${colorClass.split('-')[1]}-600`}>
            <Icon className={`w-6 h-6 ${colorClass}`} />
        </div>
        {trend !== undefined && (
            <div className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${trend >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                <span>{Math.abs(trend).toFixed(0)}%</span>
            </div>
        )}
      </div>
      
      <div className="relative z-10">
          <h3 className="text-2xl font-bold text-slate-800 mb-1">{value}</h3>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">{title}</p>
          {trendLabel && <p className="text-[10px] text-slate-400 mt-1">{trendLabel}</p>}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-8">
      
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
              <h1 className="text-2xl font-bold text-slate-800">{greeting}, {data.settings.companyTradeName || data.settings.companyName}</h1>
              <p className="text-slate-500 text-sm">Visão geral da operação em {new Date().toLocaleDateString()}</p>
          </div>
          <div className="flex gap-3 w-full md:w-auto">
              <button onClick={() => onNavigate && onNavigate('os')} className="flex-1 md:flex-none bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-200">
                  <Plus className="w-4 h-4" /> Nova OS
              </button>
              <button onClick={() => onNavigate && onNavigate('sales')} className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-200">
                  <ShoppingCart className="w-4 h-4" /> Venda
              </button>
          </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Receita (Mês)" 
          value={`R$ ${currentMonthRevenue.toLocaleString('pt-BR', { compactDisplay: 'short', maximumFractionDigits: 0 })}`} 
          icon={DollarSign} 
          colorClass="text-emerald-600"
          bgClass="bg-emerald-500"
          trend={revenueTrend}
          onClick={() => onNavigate && onNavigate('financial')}
        />
        <StatCard 
          title="OS em Andamento" 
          value={activeOS} 
          icon={Activity} 
          colorClass="text-blue-600"
          bgClass="bg-blue-500"
          trendLabel="Ordens ativas agora"
          onClick={() => onNavigate && onNavigate('os')}
        />
        <StatCard 
          title="Aguardando Peças" 
          value={data.serviceOrders.filter(o => o.status === OSStatus.AGUARDANDO_PECAS).length} 
          icon={Wrench} 
          colorClass="text-amber-600"
          bgClass="bg-amber-500"
          trendLabel="Paradas no fluxo"
          onClick={() => onNavigate && onNavigate('os')}
        />
        <StatCard 
          title="Ticket Médio" 
          value={`R$ ${(data.sales.length > 0 ? data.sales.reduce((a,b) => a+b.totalValue,0)/data.sales.length : 0).toFixed(0)}`} 
          icon={TrendingUp} 
          colorClass="text-purple-600"
          bgClass="bg-purple-500"
          trendLabel="Por venda realizada"
          onClick={() => onNavigate && onNavigate('reports')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-auto">
          
          {/* Main Financial Chart */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[400px]">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h3 className="text-lg font-bold text-slate-800">Fluxo Financeiro</h3>
                    <p className="text-xs text-slate-400">Comparativo Semestral</p>
                </div>
                <button onClick={() => onNavigate && onNavigate('reports')} className="text-xs text-blue-600 font-bold hover:underline">
                    Ver Relatórios
                </button>
            </div>
            <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={financialChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(value) => `${value/1000}k`} />
                    <Tooltip 
                        cursor={{fill: '#f8fafc'}}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{fontSize: '12px', paddingTop: '10px'}} />
                    <Bar dataKey="Receita" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                    <Bar dataKey="Despesa" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={20} />
                    <Line type="monotone" dataKey="Lucro" stroke="#3b82f6" strokeWidth={3} dot={{r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff'}} />
                </ComposedChart>
                </ResponsiveContainer>
            </div>
          </div>

          {/* Side Column: Alerts & Distribution */}
          <div className="space-y-6 flex flex-col">
             
             {/* Radar de Atenção (Alerts) */}
             <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
                 <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                     <AlertTriangle className="w-4 h-4 text-amber-500" /> Radar de Atenção
                 </h3>
                 <div className="space-y-3">
                     {alerts.length === 0 && (
                         <div className="flex flex-col items-center justify-center py-4 text-slate-400 text-center">
                             <CheckCircle2 className="w-8 h-8 mb-2 text-emerald-400 opacity-50" />
                             <p className="text-xs">Tudo operando normalmente.</p>
                         </div>
                     )}
                     {alerts.map((alert, idx) => (
                         <div key={idx} className={`flex items-center gap-3 p-3 rounded-xl text-xs font-medium border ${
                             alert.type === 'error' ? 'bg-red-50 text-red-700 border-red-100' : 'bg-amber-50 text-amber-700 border-amber-100'
                         }`}>
                             <alert.icon className="w-4 h-4 shrink-0" />
                             <span>{alert.message}</span>
                         </div>
                     ))}
                 </div>
             </div>

             {/* OS Distribution Chart */}
             <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex-1 flex flex-col">
                 <h3 className="font-bold text-slate-800 text-sm mb-2">Tipos de Serviço</h3>
                 <div className="flex-1 min-h-[150px]">
                    {osDistributionData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={osDistributionData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={40}
                                    outerRadius={60}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {osDistributionData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{fontSize: '10px'}} />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400">Sem dados suficientes</div>
                    )}
                 </div>
             </div>
          </div>
      </div>

      {/* Bottom Row: Technicians & Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
           {/* Technician Status */}
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
               <div className="flex justify-between items-center mb-4">
                   <h3 className="font-bold text-slate-800 text-sm">Status da Equipe</h3>
                   <span className="text-[10px] bg-slate-100 px-2 py-1 rounded text-slate-500">{technicianStatus.length} Técnicos</span>
               </div>
               <div className="space-y-3 max-h-64 overflow-y-auto">
                   {technicianStatus.map(tech => (
                       <div key={tech.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-xl transition-colors cursor-default">
                           <div className="relative">
                               <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                                   {tech.name.slice(0,2).toUpperCase()}
                               </div>
                               <div className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${tech.status === 'busy' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                           </div>
                           <div className="flex-1 min-w-0">
                               <p className="text-xs font-bold text-slate-700 truncate">{tech.name}</p>
                               <p className="text-[10px] text-slate-400 truncate">{tech.specialty}</p>
                           </div>
                           {tech.status === 'busy' && (
                               <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded-lg font-medium">
                                   Em OS
                               </span>
                           )}
                       </div>
                   ))}
                   {technicianStatus.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Nenhum técnico cadastrado.</p>}
               </div>
           </div>

           {/* Upcoming Schedule */}
           <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <CalendarDays className="w-5 h-5 text-blue-500" /> Próximos Agendamentos
                    </h3>
                    {onNavigate && (
                        <button onClick={() => onNavigate('agenda')} className="text-xs font-bold text-slate-500 hover:text-blue-600 flex items-center gap-1">
                            Ver tudo <ArrowRight className="w-3 h-3" />
                        </button>
                    )}
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {data.serviceOrders
                        .filter(os => os.status !== OSStatus.FINALIZADA && os.status !== OSStatus.CANCELADA && os.scheduledDate && new Date(os.scheduledDate) >= new Date(new Date().setHours(0,0,0,0)))
                        .sort((a, b) => new Date(a.scheduledDate!).getTime() - new Date(b.scheduledDate!).getTime())
                        .slice(0, 3)
                        .map(os => {
                            const client = data.clients.find(c => c.id === os.clientId);
                            const date = new Date(os.scheduledDate!);
                            
                            return (
                                <div key={os.id} onClick={() => onNavigate && onNavigate('os')} className="group bg-slate-50 hover:bg-blue-50 border border-slate-100 hover:border-blue-100 p-4 rounded-2xl transition-all cursor-pointer flex flex-col justify-between h-32">
                                    <div>
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="flex flex-col">
                                                <span className="text-xs font-bold text-slate-800 group-hover:text-blue-700 truncate max-w-[120px]">{client?.name}</span>
                                                <span className="text-[10px] text-slate-500">{os.type}</span>
                                            </div>
                                            <div className="text-center bg-white rounded-lg p-1 min-w-[36px] shadow-sm">
                                                <span className="block text-[10px] text-red-500 font-bold uppercase">{date.toLocaleString('pt-BR', {month: 'short'}).replace('.','')}</span>
                                                <span className="block text-sm font-bold text-slate-800">{date.getDate()}</span>
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-slate-500 line-clamp-2 mt-1 border-t border-slate-200/50 pt-2">"{os.description}"</p>
                                    </div>
                                    <div className="flex items-center gap-1 text-[10px] font-medium text-slate-400 mt-2">
                                        <Clock className="w-3 h-3" /> {date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                                    </div>
                                </div>
                            );
                        })
                    }
                    {data.serviceOrders.filter(os => os.scheduledDate && new Date(os.scheduledDate) >= new Date()).length === 0 && (
                        <div className="col-span-full flex flex-col items-center justify-center text-slate-400 py-8 border-2 border-dashed border-slate-100 rounded-xl">
                            <CalendarDays className="w-8 h-8 mb-2 opacity-20" />
                            <p className="text-sm">Agenda livre nos próximos dias.</p>
                        </div>
                    )}
                </div>
           </div>
      </div>
    </div>
  );
};
