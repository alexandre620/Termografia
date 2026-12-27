import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Wrench, 
  ThermometerSnowflake, 
  ClipboardList, 
  DollarSign, 
  CalendarDays,
  LogOut,
  QrCode,
  PieChart,
  Bell,
  X,
  ClipboardCheck,
  Package,
  Briefcase,
  CalendarClock,
  ShoppingCart,
  Settings,
  Menu,
  FileSignature,
  FileText,
  Search,
  ChevronRight
} from 'lucide-react';
import { Notification, SystemUser, SystemSettings, AppData } from '../types';
import { AIAssistant } from './AIAssistant';

interface LayoutProps {
  children: React.ReactNode;
  currentView: string;
  onChangeView: (view: string) => void;
  notifications?: Notification[];
  onMarkNotificationsRead?: () => void;
  companyName?: string;
  companyTradeName?: string;
  companyLogo?: string;
  currentUser?: SystemUser | null;
  onLogout?: () => void;
  settings?: SystemSettings;
  data: AppData;
}

// Modern Theme Helper with Gradients
const getThemeColors = (theme?: string) => {
    switch (theme) {
        case 'emerald': return { 
            sidebar: 'from-emerald-900 to-emerald-950', 
            activeItem: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
            accent: 'text-emerald-500',
            badge: 'bg-emerald-500',
            glow: 'shadow-emerald-500/20'
        };
        case 'violet': return { 
            sidebar: 'from-violet-900 to-violet-950', 
            activeItem: 'bg-violet-500/20 text-violet-300 border-violet-500/50',
            accent: 'text-violet-500',
            badge: 'bg-violet-500',
            glow: 'shadow-violet-500/20'
        };
        case 'amber': return { 
            sidebar: 'from-amber-900 to-amber-950', 
            activeItem: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
            accent: 'text-amber-500',
            badge: 'bg-amber-500',
            glow: 'shadow-amber-500/20'
        };
        case 'slate': return { 
            sidebar: 'from-slate-800 to-slate-900', 
            activeItem: 'bg-slate-600/30 text-slate-200 border-slate-500/50',
            accent: 'text-slate-500',
            badge: 'bg-slate-500',
            glow: 'shadow-slate-500/20'
        };
        case 'blue': 
        default: return { 
            sidebar: 'from-slate-900 via-slate-900 to-blue-950', 
            activeItem: 'bg-blue-500/20 text-blue-300 border-blue-500/50',
            accent: 'text-blue-500',
            badge: 'bg-blue-600',
            glow: 'shadow-blue-500/20'
        };
    }
};

export const Layout: React.FC<LayoutProps> = ({ 
  children, 
  currentView, 
  onChangeView, 
  notifications = [],
  onMarkNotificationsRead,
  companyName = 'ARL CLIMA',
  companyTradeName,
  companyLogo,
  currentUser,
  onLogout,
  settings,
  data
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const theme = getThemeColors(settings?.themeColor);
  const isCompact = settings?.layoutMode === 'compact';
  const layoutStyle = settings?.layoutStyle || 'sidebar-modern';

  // Determine Layout Flags
  const isTopNav = layoutStyle === 'top-nav';
  const isMinimal = layoutStyle === 'minimal';
  const isClassic = layoutStyle === 'sidebar-classic';
  const isGlass = layoutStyle === 'glass';
  const isFloating = layoutStyle === 'sidebar-modern';

  const menuItems = [
    { category: 'Principal', items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'agenda', label: 'Agenda', icon: CalendarDays },
        { id: 'os', label: 'Ordens de Serviço', icon: ClipboardList },
    ]},
    { category: 'Comercial', items: [
        { id: 'sales', label: 'Vendas (PDV)', icon: ShoppingCart },
        { id: 'contracts', label: 'Contratos PMOC', icon: FileSignature },
        { id: 'financial', label: 'Financeiro', icon: DollarSign },
        { id: 'invoices', label: 'Notas Fiscais', icon: FileText },
    ]},
    { category: 'Operacional', items: [
        { id: 'pmoc-schedule', label: 'Cronograma PMOC', icon: CalendarClock },
        { id: 'checklists', label: 'Modelos Checklist', icon: ClipboardCheck },
        { id: 'equipments', label: 'Equipamentos', icon: ThermometerSnowflake },
        { id: 'technicians', label: 'Técnicos', icon: Wrench },
    ]},
    { category: 'Cadastros', items: [
        { id: 'clients', label: 'Clientes', icon: Users },
        { id: 'products', label: 'Produtos', icon: Package },
        { id: 'services', label: 'Serviços', icon: Briefcase },
    ]},
    { category: 'Sistema', items: [
        { id: 'reports', label: 'Relatórios', icon: PieChart },
        { id: 'client-portal', label: 'Simular QR Code', icon: QrCode },
        { id: 'settings', label: 'Configurações', icon: Settings },
    ]}
  ];

  // Sort items based on settings.moduleSectionsOrder
  const sortedMenuItems = [...menuItems].sort((a, b) => {
      const order = settings?.moduleSectionsOrder || ['Principal', 'Comercial', 'Operacional', 'Cadastros', 'Sistema'];
      let indexA = order.indexOf(a.category);
      let indexB = order.indexOf(b.category);
      
      // If not found (new category?), put at end
      if (indexA === -1) indexA = 99;
      if (indexB === -1) indexB = 99;
      
      return indexA - indexB;
  });

  // Filter modules based on settings.enabledModules
  const filteredMenuItems = sortedMenuItems.map(group => ({
      ...group,
      items: group.items.filter(item => {
          return !settings?.enabledModules || settings.enabledModules.includes(item.id);
      })
  })).filter(group => group.items.length > 0);

  const unreadCount = notifications.filter(n => !n.read).length;

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const handleNavigation = (viewId: string) => {
    onChangeView(viewId);
    setIsSidebarOpen(false); 
  };

  // Sidebar Classes Configuration
  const getSidebarClasses = () => {
      // If top nav, we only show sidebar when explicitly opened as a drawer/overlay
      if (isTopNav && !isSidebarOpen) return 'hidden';
      
      let classes = `
        fixed inset-y-0 left-0 z-[60] flex flex-col transition-all duration-300 ease-in-out
        bg-gradient-to-b ${theme.sidebar} text-white shadow-2xl
      `;

      if (isClassic) {
          classes += ` w-64 md:translate-x-0 border-r border-white/5`;
      } else if (isFloating) {
          classes += ` w-72 md:w-64 md:m-4 md:rounded-3xl md:translate-x-0 border border-white/5 ring-1 ring-white/10 shadow-slate-900/20`;
      } else if (isMinimal) {
          classes += ` w-20 hover:w-64 group md:translate-x-0 border-r border-white/5 overflow-hidden`;
      } else if (isGlass) {
          classes += ` w-72 md:w-64 md:m-6 md:rounded-[2rem] md:translate-x-0 border border-white/10 backdrop-blur-xl bg-black/40`;
      } else if (isTopNav) {
          // Top nav sidebar (acting as a mobile/extra menu drawer)
          classes += ` w-72 border-r border-white/5 shadow-2xl`;
      }

      // Mobile Handling + Top Nav Overlay Handling
      classes += ` ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`;

      return classes;
  };

  // Main Content Wrapper Classes
  const getMainClasses = () => {
      let classes = "flex-1 flex flex-col min-h-screen print:min-h-0 print:h-auto w-full relative transition-all duration-300";
      
      // Add margins based on sidebar type to prevent overlap
      if (isClassic) {
          classes += " md:ml-64";
      } else if (isFloating) {
          classes += " md:ml-72"; // w-64 + margin compensation
      } else if (isMinimal) {
          classes += " md:ml-20"; // w-20
      } else if (isGlass) {
          classes += " md:ml-80"; // w-64 + larger margins
      }
      
      if (isGlass) classes += " bg-slate-900 text-slate-100";
      return classes;
    };

  const renderMenuItems = () => {
      return filteredMenuItems.map((group, idx) => (
        <div key={idx} className={`${isMinimal ? 'px-2' : ''}`}>
          {!isMinimal && (
              <h3 className="px-4 text-[10px] font-bold text-white/40 uppercase tracking-widest mb-2">
                {group.category}
              </h3>
          )}
          <div className="space-y-1">
            {group.items.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigation(item.id)}
                  title={isMinimal ? item.label : ''}
                  className={`
                    w-full flex items-center ${isMinimal ? 'justify-center px-2' : 'justify-between px-4'} py-2.5 rounded-xl transition-all duration-200 relative group/item
                    ${isActive 
                      ? `${theme.activeItem} border border-l-4 font-medium shadow-lg ${theme.glow}` 
                      : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent hover:border-white/5'
                    }
                    ${isCompact ? 'text-xs py-2' : 'text-sm'}
                  `}
                >
                  <div className={`flex items-center gap-3 ${isMinimal ? 'justify-center w-full' : ''}`}>
                    <item.icon className={`shrink-0 transition-colors ${isActive ? 'text-white' : 'group-hover/item:text-white'} ${isCompact ? 'w-4 h-4' : 'w-[18px] h-[18px]'}`} />
                    <span className={`${isMinimal ? 'hidden group-hover:inline-block absolute left-14 bg-slate-800 text-white p-2 rounded shadow-xl z-50 whitespace-nowrap' : 'truncate'}`}>{item.label}</span>
                  </div>
                  {isActive && !isMinimal && (
                    <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] animate-pulse"></div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ));
  };

  return (
    <div className={`flex h-screen overflow-hidden print:h-auto print:overflow-visible font-sans selection:bg-blue-100 selection:text-blue-900 ${isGlass ? 'bg-slate-950 text-slate-200' : 'bg-[#F3F4F6]'}`}>
      
      {/* Glassmorphism Background Elements */}
      {isGlass && (
          <div className="fixed inset-0 z-0 pointer-events-none print:hidden">
              <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-purple-900/20 blur-[100px]"></div>
              <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-900/20 blur-[100px]"></div>
          </div>
      )}

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[55] md:hidden transition-opacity duration-300"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR (Conditionally Rendered based on layout) */}
      <aside className={`${getSidebarClasses()} print:hidden`}>
        {/* Brand Header */}
        <div className={`p-6 pb-2 flex items-center ${isMinimal ? 'justify-center' : 'justify-between'}`}>
          <div className={`flex items-center gap-3 overflow-hidden ${isMinimal ? 'justify-center' : ''}`}>
            {companyLogo ? (
              <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 shadow-lg">
                  <img src={companyLogo} alt="Logo" className="w-full h-full object-contain rounded-lg" />
              </div>
            ) : (
              <div className="bg-gradient-to-br from-blue-500 to-cyan-400 p-2.5 rounded-xl shrink-0 shadow-lg shadow-blue-500/30">
                <ThermometerSnowflake className="w-5 h-5 text-white" />
              </div>
            )}
            <div className={`flex flex-col min-w-0 ${isMinimal ? 'hidden group-hover:flex absolute left-20 top-6 bg-slate-800 p-2 rounded shadow-xl z-50' : ''}`}>
              <h1 className="font-bold text-base leading-tight truncate tracking-tight">
                  {companyTradeName || companyName}
              </h1>
              <span className="text-[10px] font-medium text-white/50 uppercase tracking-widest">Pro Admin</span>
            </div>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden text-white/50 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6 scrollbar-hide">
          {renderMenuItems()}
        </nav>

        {/* User Profile Footer */}
        <div className="p-4 mt-auto">
          <div className={`bg-white/5 border border-white/5 rounded-2xl p-3 flex items-center gap-3 hover:bg-white/10 transition-colors cursor-pointer group relative ${isMinimal ? 'justify-center' : ''}`}>
             <div className={`w-9 h-9 rounded-xl ${theme.badge} flex items-center justify-center font-bold text-white text-xs shadow-lg shrink-0`}>
                {currentUser ? getInitials(currentUser.name) : 'AD'}
             </div>
             <div className={`flex-1 min-w-0 ${isMinimal ? 'hidden group-hover:block absolute left-16 bottom-4 bg-slate-800 p-3 rounded shadow-xl w-48 z-50' : ''}`}>
                <p className="text-xs font-bold text-white truncate">{currentUser?.name || 'Admin'}</p>
                <p className="text-[10px] text-white/50 truncate capitalize">{currentUser?.role || 'Gestor'}</p>
             </div>
             <button 
                onClick={onLogout} 
                className={`p-1.5 text-white/40 hover:text-red-400 hover:bg-white/10 rounded-lg transition-colors ${isMinimal ? 'hidden' : ''}`}
                title="Sair"
             >
                <LogOut className="w-4 h-4" />
             </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={getMainClasses()}>
        
        {/* Floating Header */}
        <header className={`h-20 px-6 flex items-center justify-between shrink-0 z-20 print:hidden ${isGlass ? 'bg-transparent' : ''} ${isTopNav ? 'bg-white border-b border-slate-200 shadow-sm' : ''}`}>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 text-slate-500 hover:bg-white hover:shadow-sm rounded-xl md:hidden transition-all"
            >
              <Menu className="w-6 h-6" />
            </button>
            
            <div className="flex flex-col">
               {isTopNav ? (
                   // Top Nav Brand
                   <div className="flex items-center gap-2 mr-8">
                        {companyLogo ? (
                            <img src={companyLogo} className="h-8 w-8 object-contain" />
                        ) : (
                            <ThermometerSnowflake className="w-6 h-6 text-blue-600" />
                        )}
                        <span className="font-bold text-slate-800">{companyTradeName || companyName}</span>
                   </div>
               ) : (
                   <>
                       <h2 className={`font-bold text-lg leading-tight ${isGlass ? 'text-white' : 'text-slate-800'}`}>
                         {menuItems.flatMap(g => g.items).find(m => m.id === currentView)?.label || 'Painel'}
                       </h2>
                       <p className={`text-xs ${isGlass ? 'text-slate-400' : 'text-slate-400'}`}>
                         {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
                       </p>
                   </>
               )}
            </div>

            {/* Top Nav Horizontal Menu */}
            {isTopNav && (
                <nav className="hidden md:flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[50vw]">
                    {filteredMenuItems.flatMap(g => g.items).slice(0, 10).map(item => (
                        <button
                            key={item.id}
                            onClick={() => handleNavigation(item.id)}
                            className={`px-3 py-2 text-sm rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap ${
                                currentView === item.id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <item.icon className="w-4 h-4" />
                            {item.label}
                        </button>
                    ))}
                    {filteredMenuItems.flatMap(g => g.items).length > 10 && (
                        <button 
                            onClick={() => setIsSidebarOpen(true)} 
                            className="text-slate-500 hover:bg-slate-50 p-2 rounded-lg flex items-center gap-1 text-sm font-medium"
                        >
                            <Menu className="w-5 h-5" />
                            <span>Mais</span>
                        </button>
                    )}
                </nav>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            {/* Global Search (Visual Only for now) */}
            <div className={`hidden lg:flex items-center border rounded-full px-4 py-2 shadow-sm focus-within:ring-2 focus-within:ring-blue-100 transition-all w-64 ${isGlass ? 'bg-white/10 border-white/10 text-white placeholder-white/50' : 'bg-white border-slate-200 text-slate-600'}`}>
                <Search className={`w-4 h-4 mr-2 ${isGlass ? 'text-white/50' : 'text-slate-400'}`} />
                <input 
                    type="text" 
                    placeholder="Buscar..." 
                    className={`bg-transparent text-sm outline-none w-full ${isGlass ? 'placeholder:text-white/30 text-white' : 'placeholder:text-slate-400 text-slate-600'}`} 
                />
            </div>

            {/* Notifications */}
            <div className="relative">
              <button 
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  if (!showNotifications && onMarkNotificationsRead) onMarkNotificationsRead();
                }}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all ${isGlass ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200 hover:shadow-md'}`}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
                )}
              </button>

              {/* Notification Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden animate-in slide-in-from-top-2 ring-1 ring-black/5">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h3 className="text-sm font-bold text-slate-800">Notificações</h3>
                    <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
                  </div>
                  <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 text-xs">Nenhuma notificação recente</div>
                    ) : (
                      notifications.slice().reverse().map(notif => (
                        <div key={notif.id} className={`p-3 rounded-xl transition-colors ${!notif.read ? 'bg-blue-50 border border-blue-100' : 'hover:bg-slate-50 border border-transparent'}`}>
                          <div className="flex justify-between items-start mb-1">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${
                              notif.type === 'warning' ? 'bg-amber-100 text-amber-700' :
                              notif.type === 'success' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>{notif.type === 'warning' ? 'Alerta' : 'Info'}</span>
                            <span className="text-[10px] text-slate-400">{new Date(notif.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-800 mt-1">{notif.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notif.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            
            {/* User Menu Top (Visible on Top Nav) */}
            {isTopNav && (
                <div className="flex items-center gap-2 pl-4 border-l border-slate-200">
                    <div className="text-right hidden md:block">
                        <p className="text-xs font-bold text-slate-800">{currentUser?.name}</p>
                        <p className="text-[10px] text-slate-500 capitalize">{currentUser?.role}</p>
                    </div>
                    <button onClick={onLogout} className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-full" title="Sair">
                        <LogOut className="w-5 h-5" />
                    </button>
                </div>
            )}
          </div>
        </header>

        {/* Page Content Container */}
        <div className={`flex-1 overflow-y-auto print:overflow-visible px-4 md:px-6 pb-6 scrollbar-thin ${isGlass ? 'scrollbar-thumb-white/20 scrollbar-track-transparent' : 'scrollbar-thumb-slate-200 scrollbar-track-transparent'}`}>
           <div className={`max-w-[1600px] mx-auto ${isCompact ? 'space-y-4' : 'space-y-6'}`}>
              {children}
           </div>
        </div>
      </main>
      
      <AIAssistant data={data} />
    </div>
  );
};