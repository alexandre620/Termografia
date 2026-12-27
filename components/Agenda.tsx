
import React, { useState, useMemo, useEffect } from 'react';
import { AppData, ServiceOrder, OSStatus } from '../types';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, MapPin, User, Circle, RefreshCcw, ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

interface GoogleEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime: string; date?: string };
  end: { dateTime: string; date?: string };
  location?: string;
}

export const Agenda: React.FC<Props> = ({ data, onUpdate }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [googleEvents, setGoogleEvents] = useState<GoogleEvent[]>([]);
  const [isGoogleAuth, setIsGoogleAuth] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [showGoogleEvents, setShowGoogleEvents] = useState(true);

  useEffect(() => {
    checkGoogleAuth();
  }, []);

  useEffect(() => {
    if (isGoogleAuth && showGoogleEvents) {
      fetchGoogleEvents();
    }
  }, [currentDate, isGoogleAuth, showGoogleEvents]);

  const checkGoogleAuth = async () => {
    try {
      const res = await fetch('/api/auth/status');
      const data = await res.json();
      setIsGoogleAuth(data.authenticated);
    } catch (e) {
      console.error('Error checking auth', e);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const res = await fetch('/api/auth/google/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: data.settings.googleDriveClientId,
          clientSecret: data.settings.googleDriveClientSecret
        })
      });
      const { url } = await res.json();
      
      const authWindow = window.open(url, 'Google Auth', 'width=600,height=600');
      
      const handleMessage = async (event: MessageEvent) => {
        if (event.data?.type === 'OAUTH_CODE_RECEIVED') {
          const { code, state } = event.data;
          const completeRes = await fetch('/api/auth/google/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, state })
          });
          
          if (completeRes.ok) {
            setIsGoogleAuth(true);
            window.removeEventListener('message', handleMessage);
          }
        }
      };
      
      window.addEventListener('message', handleMessage);
    } catch (e) {
      console.error('Login error', e);
    }
  };

  const fetchGoogleEvents = async () => {
    setLoadingGoogle(true);
    try {
      const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
      
      const res = await fetch(`/api/calendar/events?timeMin=${firstDay.toISOString()}&timeMax=${lastDay.toISOString()}`);
      const result = await res.json();
      if (result.events) {
        setGoogleEvents(result.events);
      }
    } catch (e) {
      console.error('Error fetching google events', e);
    } finally {
      setLoadingGoogle(false);
    }
  };

  const syncToGoogle = async (os: ServiceOrder) => {
    if (!isGoogleAuth) return;
    
    const client = data.clients.find(c => c.id === os.clientId);
    const equipment = data.equipments.find(e => e.id === os.equipmentId);
    
    const startTime = os.scheduledDate ? new Date(os.scheduledDate) : new Date(os.openDate);
    const endTime = new Date(startTime.getTime() + (2 * 60 * 60 * 1000)); // 2 hours duration by default

    const event = {
      summary: `OS #${os.id.slice(0, 8)} - ${client?.name || 'Cliente'}`,
      location: client?.address || '',
      description: `
        Equipamento: ${equipment?.name || 'N/A'}
        Tipo: ${os.type}
        Descrição: ${os.description}
        Link: ${window.location.origin}/os/${os.id}
      `.trim(),
      start: { dateTime: startTime.toISOString() },
      end: { dateTime: endTime.toISOString() }
    };

    try {
      const res = await fetch('/api/calendar/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event })
      });
      
      if (res.ok) {
        const result = await res.json();
        const updatedOrders = data.serviceOrders.map(order => 
          order.id === os.id ? { ...order, googleEventId: result.event.id } : order
        );
        onUpdate({ ...data, serviceOrders: updatedOrders });
        fetchGoogleEvents(); // Refresh list
      }
    } catch (e) {
      console.error('Sync error', e);
    }
  };

  // Helper to get days in month
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => new Date(year, month, i + 1));
  };

  const getFirstDayPadding = (date: Date) => {
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    return Array.from({ length: firstDay }, (_, i) => i);
  };

  const days = getDaysInMonth(currentDate);
  const padding = getFirstDayPadding(currentDate);

  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const isSameDay = (d1: Date, d2: Date) => {
    return d1.getDate() === d2.getDate() && 
           d1.getMonth() === d2.getMonth() && 
           d1.getFullYear() === d2.getFullYear();
  };

  const getOrdersForDay = (date: Date) => {
      return data.serviceOrders.filter(os => {
          const targetDate = os.scheduledDate ? new Date(os.scheduledDate) : new Date(os.openDate);
          return isSameDay(targetDate, date);
      });
  };

  const getGoogleEventsForDay = (date: Date) => {
      return googleEvents.filter(event => {
          const start = event.start.dateTime || event.start.date;
          if (!start) return false;
          return isSameDay(new Date(start), date);
      });
  };

  const getStatusColor = (status: OSStatus) => {
      switch(status) {
          case OSStatus.FINALIZADA: return 'bg-emerald-500';
          case OSStatus.ABERTA: return 'bg-blue-500';
          case OSStatus.AGUARDANDO_PECAS: return 'bg-red-500';
          case OSStatus.EM_ORCAMENTO: return 'bg-purple-500';
          case OSStatus.FATURAMENTO: return 'bg-indigo-500';
          case OSStatus.EM_ANDAMENTO: return 'bg-amber-500';
          case OSStatus.CANCELADA: return 'bg-slate-500';
          default: return 'bg-slate-400';
      }
  };

  const getStatusLabel = (status: OSStatus) => {
      switch(status) {
          case OSStatus.AGUARDANDO_PECAS: return 'Aguard. Peças';
          case OSStatus.EM_ORCAMENTO: return 'Orçamento';
          default: return status;
      }
  }

  const selectedDayItems = useMemo(() => {
    const orders = getOrdersForDay(selectedDate).map(os => ({ type: 'os' as const, data: os }));
    const gEvents = getGoogleEventsForDay(selectedDate).map(ge => ({ type: 'google' as const, data: ge }));
    
    return [...orders, ...gEvents].sort((a, b) => {
        const timeA = a.type === 'os' 
            ? (a.data.scheduledDate ? new Date(a.data.scheduledDate).getTime() : 0)
            : new Date(a.data.start.dateTime || a.data.start.date || 0).getTime();
            
        const timeB = b.type === 'os' 
            ? (b.data.scheduledDate ? new Date(b.data.scheduledDate).getTime() : 0)
            : new Date(b.data.start.dateTime || b.data.start.date || 0).getTime();
            
        return timeA - timeB;
    });
  }, [data.serviceOrders, googleEvents, selectedDate]);

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">
      {/* Calendar Section */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-4">
             <h2 className="text-xl font-bold text-slate-800 capitalize flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-blue-600" />
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
             </h2>
             {loadingGoogle && <RefreshCcw className="w-4 h-4 text-slate-400 animate-spin" />}
          </div>
          <div className="flex gap-2">
             <div className="flex items-center bg-slate-100 rounded-lg p-1 mr-2">
                {isGoogleAuth ? (
                    <button 
                        onClick={() => setShowGoogleEvents(!showGoogleEvents)}
                        className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all ${showGoogleEvents ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
                    >
                        <img src="https://www.gstatic.com/images/branding/product/1x/calendar_2020q4_48dp.png" className="w-4 h-4" alt="Google" />
                        Google Calendar
                    </button>
                ) : (
                    <button 
                        onClick={handleGoogleLogin}
                        className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-blue-600 transition-all"
                    >
                        <ExternalLink className="w-3 h-3" />
                         Conectar Google
                    </button>
                )}
             </div>
             <button onClick={prevMonth} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"><ChevronLeft className="w-5 h-5" /></button>
             <button onClick={() => setCurrentDate(new Date())} className="px-3 py-2 text-sm font-medium hover:bg-slate-100 rounded-lg text-slate-600">Hoje</button>
             <button onClick={nextMonth} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"><ChevronRight className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-3 mb-4 text-xs text-slate-600 px-2">
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500"></div> Aberta</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-500"></div> Andamento</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-purple-500"></div> Orçamento</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500"></div> Peças</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-500"></div> Faturamento</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> Finalizada</div>
            {isGoogleAuth && <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-slate-300"></div> Google Calendar</div>}
        </div>

        <div className="grid grid-cols-7 gap-2 mb-2">
           {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => (
             <div key={day} className="text-center text-xs font-bold text-slate-400 uppercase tracking-wider py-2">
                {day}
             </div>
           ))}
        </div>

        <div className="grid grid-cols-7 gap-2 flex-1 auto-rows-fr">
           {padding.map(i => <div key={`pad-${i}`} />)}
           {days.map(day => {
             const dayOrders = getOrdersForDay(day);
             const dayGoogleEvents = showGoogleEvents ? getGoogleEventsForDay(day) : [];
             const isSelected = isSameDay(day, selectedDate);
             const isToday = isSameDay(day, new Date());

             return (
               <button
                 key={day.toISOString()}
                 onClick={() => setSelectedDate(day)}
                 className={`
                   relative rounded-xl p-2 flex flex-col items-start justify-between min-h-[80px] border transition-all
                   ${isSelected ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200' : 'border-slate-100 hover:border-blue-300 hover:bg-slate-50'}
                   ${isToday ? 'bg-slate-50 font-bold' : 'bg-white'}
                 `}
               >
                 <span className={`text-sm ${isToday ? 'text-blue-600 bg-blue-100 w-6 h-6 rounded-full flex items-center justify-center' : 'text-slate-700'}`}>
                    {day.getDate()}
                 </span>
                 
                 <div className="flex flex-wrap gap-1 mt-2 w-full content-start">
                   {dayOrders.slice(0, 6).map(os => (
                     <div 
                        key={os.id} 
                        className={`w-2 h-2 rounded-full ${getStatusColor(os.status)}`}
                        title={`${os.status} - ${os.id}`}
                     />
                   ))}
                   {dayGoogleEvents.slice(0, 6).map(ge => (
                     <div 
                        key={ge.id} 
                        className={`w-2 h-2 rounded-full bg-slate-300`}
                        title={`Google: ${ge.summary}`}
                     />
                   ))}
                   {(dayOrders.length + dayGoogleEvents.length) > 6 && <span className="text-[10px] text-slate-400 leading-none">+</span>}
                 </div>
               </button>
             );
           })}
        </div>
      </div>

      {/* Details Sidebar */}
      <div className="w-full lg:w-96 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
         <div className="p-6 border-b border-slate-100 bg-slate-50">
            <h3 className="font-bold text-slate-800">Agenda do Dia</h3>
            <p className="text-slate-500 text-sm capitalize">
                {selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
         </div>
         
         <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {selectedDayItems.length === 0 ? (
                <div className="text-center py-12 text-slate-400 flex flex-col items-center">
                    <CalendarIcon className="w-12 h-12 mb-2 opacity-20" />
                    <p>Nenhum agendamento.</p>
                </div>
            ) : (
                selectedDayItems.map((item, idx) => {
                    if (item.type === 'os') {
                        const os = item.data;
                        const client = data.clients.find(c => c.id === os.clientId);
                        const tech = data.technicians.find(t => t.id === os.technicianId);
                        const time = os.scheduledDate ? new Date(os.scheduledDate).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--:--';
                        
                        // Determine border color based on status
                        let borderColor = 'border-slate-200';
                        if (os.status === OSStatus.AGUARDANDO_PECAS) borderColor = 'border-red-200';
                        if (os.status === OSStatus.EM_ORCAMENTO) borderColor = 'border-purple-200';
                        if (os.status === OSStatus.FATURAMENTO) borderColor = 'border-indigo-200';

                        return (
                            <div key={os.id} className={`bg-white border ${borderColor} rounded-lg p-4 hover:shadow-md transition-shadow group`}>
                                 <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                        <Clock className="w-4 h-4 text-blue-500" />
                                        {time}
                                    </div>
                                    <div className="flex flex-col items-end gap-2">
                                        <span className={`text-[10px] font-bold px-2 py-1 rounded-full text-white ${getStatusColor(os.status)}`}>
                                            {getStatusLabel(os.status)}
                                        </span>
                                        {isGoogleAuth && (
                                            os.googleEventId ? (
                                                <div className="flex items-center gap-1 text-[10px] text-emerald-600 font-bold" title="Sincronizado com Google">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    Sincronizado
                                                </div>
                                            ) : (
                                                <button 
                                                    onClick={() => syncToGoogle(os)}
                                                    className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-700 font-bold transition-all"
                                                >
                                                    <RefreshCcw className="w-3 h-3" />
                                                    Sincronizar Google
                                                </button>
                                            )
                                        )}
                                    </div>
                                 </div>
                                 
                                 <h4 className="font-medium text-slate-800 mb-1">{client?.name || 'Cliente não identificado'}</h4>
                                 <div className="flex items-start gap-2 text-xs text-slate-500 mb-3">
                                    <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                                    <span className="truncate">{client?.address || 'Sem endereço'}</span>
                                 </div>

                                 <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                                    <div className="flex items-center gap-1.5 text-xs text-slate-600">
                                        <User className="w-3 h-3" />
                                        {tech?.name || 'Sem técnico'}
                                    </div>
                                    <span className="text-xs font-medium px-2 py-0.5 bg-slate-100 rounded text-slate-500">{os.type}</span>
                                 </div>
                            </div>
                        );
                    } else {
                        const ge = item.data;
                        const time = new Date(ge.start.dateTime || ge.start.date || 0).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                        return (
                            <div key={ge.id} className="bg-slate-50 border border-slate-200 border-dashed rounded-lg p-4">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2 text-sm font-bold text-slate-600">
                                        <img src="https://www.gstatic.com/images/branding/product/1x/calendar_2020q4_48dp.png" className="w-4 h-4 opacity-70" alt="Google" />
                                        {time}
                                    </div>
                                    <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-slate-200 text-slate-600">
                                        Google
                                    </span>
                                </div>
                                <h4 className="font-medium text-slate-700 mb-1">{ge.summary}</h4>
                                {ge.location && (
                                    <div className="flex items-start gap-2 text-xs text-slate-500 italic">
                                        <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                                        <span className="truncate">{ge.location}</span>
                                    </div>
                                )}
                            </div>
                        );
                    }
                })
            )}
         </div>
      </div>
    </div>
  );
};
