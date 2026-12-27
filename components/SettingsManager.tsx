
import React, { useState } from 'react';
import { AppData, SystemSettings, SystemUser, UserRole, LayoutStyle } from '../types';
import { Save, Building2, Settings, Palette, CreditCard, FileText, FileDigit, Users, Database, Search, Upload, Trash2, Wallet, QrCode, Landmark, LayoutList, Eye, EyeOff, Download, AlertTriangle, Shield, Check, X, UserPlus, Lock, RefreshCw, PanelLeft, PanelTop, Sidebar, Square, Sparkles, Cloud, CloudCog, Info } from 'lucide-react';
import { hashPassword, generateStrongPassword } from '../utils/auth';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const SettingsManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [settings, setSettings] = useState<SystemSettings>(data.settings);
  const [activeTab, setActiveTab] = useState<'dados' | 'os' | 'pagamentos' | 'gov' | 'aparencia' | 'usuarios' | 'backup' | 'ia' | 'notificacoes'>('dados');
  const [loadingCep, setLoadingCep] = useState(false);

  // Helper to resolve API URLs correctly even in subdirectories (Hostinger fix)
  const getApiUrl = (endpoint: string) => {
    const appPath = window.location.pathname.replace(/\/[^/]*$/, '');
    return `${appPath}/api/${endpoint.replace(/^\//, '')}`.replace(/\/+/g, '/');
  };

  // Google Drive State
  const [googleAuthenticated, setGoogleAuthenticated] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  // Check Google Auth Status
  React.useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch(getApiUrl('auth/status'));
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const { authenticated } = await response.json();
          setGoogleAuthenticated(authenticated);
        }
      } catch (error) {
        console.error('Failed to check Google auth status:', error);
      }
    };
    checkAuth();

    // Listen for OAuth messages from the popup
    const handleMessage = async (event: MessageEvent) => {
      // In a real production app, we'd check event.origin here
      if (event.data?.type === 'OAUTH_CODE_RECEIVED') {
        const { code, state } = event.data;
        try {
          const response = await fetch(getApiUrl('auth/google/complete'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, state })
          });
          
          if (response.ok) {
            setGoogleAuthenticated(true);
            alert('Conectado ao Google Drive com sucesso!');
          } else {
            const err = await response.json();
            throw new Error(err.error || 'Falha ao completar autenticação');
          }
        } catch (error: any) {
          console.error('OAuth complete error:', error);
          alert('Erro ao finalizar conexão: ' + error.message);
        }
      } else if (event.data?.type === 'OAUTH_ERROR') {
        alert('Erro na autenticação: ' + event.data.error);
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleGoogleConnect = async () => {
    try {
      const response = await fetch(getApiUrl('auth/google/url'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: settings.googleDriveClientId,
          clientSecret: settings.googleDriveClientSecret
        })
      });
      
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        const status = response.status;
        console.error(`Non-JSON response (${status}):`, text);
        
        if (status === 404) {
          throw new Error(`Servidor retornou 404 (Não Encontrado) ao acessar ${response.url}. No Hostinger, verifique se o arquivo '.htaccess' não está interferindo ou se o Node.js está configurado para servir a rota /api corretamente.`);
        }
        
        if (text.includes('Action required to load your app')) {
          throw new Error('O sistema de segurança está bloqueando a conexão. Tente abrir o app em uma aba separada.');
        }
        
        throw new Error(`Resposta inválida do servidor (Status ${status}). O servidor pode estar em manutenção ou mal configurado.`);
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao gerar URL do Google');
      }

      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      
      window.open(data.url, 'google_oauth', `width=${width},height=${height},left=${left},top=${top}`);
    } catch (error: any) {
      console.error('Google Connect error:', error);
      alert('Erro ao iniciar conexão: ' + error.message);
    }
  };

  const handleGoogleBackup = async () => {
    setBackingUp(true);
    try {
      const response = await fetch(getApiUrl('backup/drive'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      });
      
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        throw new Error('Servidor retornou resposta inválida (Html em vez de JSON).');
      }

      const result = await response.json();
      if (result.success) {
        alert(`Backup realizado com sucesso no Google Drive: ${result.fileName}`);
      } else {
        throw new Error(result.error || 'Erro desconhecido no backup');
      }
    } catch (error: any) {
      alert('Erro no backup Google Drive: ' + error.message);
    } finally {
      setBackingUp(false);
    }
  };

  // User Management State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [tempUserName, setTempUserName] = useState('');
  const [tempUserEmail, setTempUserEmail] = useState('');
  const [tempUserRole, setTempUserRole] = useState<UserRole>('technician');
  const [tempUserActive, setTempUserActive] = useState(true);
  const [tempUserPassword, setTempUserPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sync settings with data.settings if props change externally
  React.useEffect(() => {
    setSettings(data.settings);
  }, [data.settings]);

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    // Simulate minor delay for visual feedback
    await new Promise(resolve => setTimeout(resolve, 600));
    onUpdate({ ...data, settings });
    setSaving(false);
    alert('Configurações salvas com sucesso!');
  };

  const handleCepSearch = async () => {
    const cep = settings.companyZipCode?.replace(/\D/g, '') || '';
    if (cep.length !== 8) {
        alert('CEP inválido. Digite 8 números.');
        return;
    }
    
    setLoadingCep(true);
    try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const addressData = await response.json();
        if (!addressData.erro) {
            setSettings(prev => ({
                ...prev,
                companyAddress: addressData.logradouro,
                companyNeighborhood: addressData.bairro,
                companyCity: addressData.localidade,
                companyState: addressData.uf
            }));
        } else {
            alert('CEP não encontrado.');
        }
    } catch (error) {
        console.error(error);
        alert('Erro ao buscar CEP.');
    } finally {
        setLoadingCep(false);
    }
  };

  const handleExportData = () => {
    const dataStr = JSON.stringify(data, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup_arlclima_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsedData = JSON.parse(content);
        
        if (!parsedData.settings || !Array.isArray(parsedData.clients)) {
            throw new Error("Formato inválido");
        }

        if (confirm(`Deseja restaurar o backup de ${parsedData.settings.companyName}? Isso substituirá todos os dados atuais.`)) {
            onUpdate(parsedData);
            alert('Dados restaurados com sucesso!');
        }
      } catch (error) {
        alert('Erro ao processar arquivo de backup. Verifique se é um arquivo JSON válido do ARL CLIMA.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleFactoryReset = () => {
      if (confirm("ATENÇÃO: Esta ação apagará TODOS os clientes, ordens de serviço, financeiro e configurações. O sistema voltará ao estado inicial. Deseja realmente continuar?")) {
          if(confirm("Tem certeza absoluta? Essa ação não pode ser desfeita.")) {
              const emptyData: AppData = {
                  ...data,
                  clients: [],
                  technicians: [],
                  equipments: [],
                  serviceOrders: [],
                  notifications: [],
                  products: [],
                  services: [],
                  maintenancePlans: [],
                  maintenanceEvents: [],
                  contracts: [],
                  sales: [],
                  financialTransactions: [],
                  invoices: [],
              };
              onUpdate(emptyData);
              alert('Sistema resetado com sucesso.');
          }
      }
  };

  // ... (User management handlers remain the same) ...
  const handleNewUser = () => {
      setEditingUserId(null);
      setTempUserName('');
      setTempUserEmail('');
      setTempUserRole('technician');
      setTempUserActive(true);
      setTempUserPassword('');
      setShowPassword(false);
      setIsEditingUser(true);
  };

  const handleEditUser = (user: SystemUser) => {
      setEditingUserId(user.id);
      setTempUserName(user.name);
      setTempUserEmail(user.email);
      setTempUserRole(user.role);
      setTempUserActive(user.active);
      setTempUserPassword('');
      setShowPassword(false);
      setIsEditingUser(true);
  };

  const handleSaveUser = async () => {
      if (!tempUserName || !tempUserEmail) {
          alert("Nome e Email são obrigatórios.");
          return;
      }

      if (!editingUserId && !tempUserPassword) {
          alert("Defina uma senha inicial para o novo usuário.");
          return;
      }

      if (tempUserPassword && tempUserPassword.length < 10) {
          alert("A senha deve possuir no mínimo 10 caracteres.");
          return;
      }

      let passwordHash = undefined;
      if (tempUserPassword) {
          passwordHash = await hashPassword(tempUserPassword);
      }

      const updatedUsers = [...data.systemUsers];
      
      if (editingUserId) {
          const index = updatedUsers.findIndex(u => u.id === editingUserId);
          if (index !== -1) {
              updatedUsers[index] = {
                  ...updatedUsers[index],
                  name: tempUserName,
                  email: tempUserEmail,
                  role: tempUserRole,
                  active: tempUserActive,
                  passwordHash: passwordHash ? passwordHash : updatedUsers[index].passwordHash
              };
          }
      } else {
          if (data.systemUsers.some(u => u.email === tempUserEmail)) {
              alert("Este email já está em uso.");
              return;
          }

          updatedUsers.push({
              id: Math.random().toString(36).substr(2, 9),
              name: tempUserName,
              email: tempUserEmail,
              role: tempUserRole,
              active: tempUserActive,
              passwordHash: passwordHash
          });
      }

      onUpdate({ ...data, systemUsers: updatedUsers });
      setIsEditingUser(false);
  };

  const handleDeleteUser = (id: string) => {
      if (data.systemUsers.length <= 1) {
          alert("Não é possível remover o último usuário do sistema.");
          return;
      }
      if (confirm("Tem certeza que deseja remover este usuário? Ele perderá o acesso imediatamente.")) {
          onUpdate({
              ...data,
              systemUsers: data.systemUsers.filter(u => u.id !== id)
          });
      }
  };

  const getRoleBadge = (role: UserRole) => {
      switch(role) {
          case 'admin': return <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-bold flex items-center gap-1"><Shield className="w-3 h-3" /> Administrador</span>;
          case 'manager': return <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-bold flex items-center gap-1"><Building2 className="w-3 h-3" /> Gerente</span>;
          case 'technician': return <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs font-bold flex items-center gap-1"><Users className="w-3 h-3" /> Técnico</span>;
      }
  };

  const layoutOptions: { id: LayoutStyle; name: string; description: string; icon: any }[] = [
      { id: 'sidebar-modern', name: 'Moderno (Flutuante)', description: 'Menu lateral destacado com bordas arredondadas. Ideal para telas largas.', icon: PanelLeft },
      { id: 'sidebar-classic', name: 'Clássico (Lateral)', description: 'Menu lateral tradicional de altura completa. Foco no conteúdo.', icon: Sidebar },
      { id: 'top-nav', name: 'Navegação Superior', description: 'Menu no topo, maximizando a largura da área de trabalho.', icon: PanelTop },
      { id: 'minimal', name: 'Minimalista (Ícones)', description: 'Menu lateral recolhido, exibindo apenas ícones. Expande ao passar o mouse.', icon: Square },
      { id: 'glass', name: 'Futurista (Glass)', description: 'Visual moderno com transparências e desfoque (Glassmorphism).', icon: Sparkles }
  ];

  const tabs = [
      { id: 'dados', label: 'Dados da Empresa', icon: Building2 },
      { id: 'os', label: 'Configurações de OS', icon: FileText },
      { id: 'pagamentos', label: 'Pagamentos e Pix', icon: Wallet },
      { id: 'gov', label: 'Fiscal (NFS-e)', icon: Landmark },
      { id: 'aparencia', label: 'Aparência', icon: Palette },
      { id: 'notificacoes', label: 'Notificações', icon: Sparkles },
      { id: 'usuarios', label: 'Usuários', icon: Users },
      { id: 'ia', label: 'Inteligência Artificial', icon: Sparkles },
      { id: 'backup', label: 'Backup e Dados', icon: Database },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Configurações do Sistema</h2>
        <p className="text-slate-500 text-sm">Gerencie dados da empresa e preferências globais</p>
      </div>

      {/* Redesigned Navigation Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <div className="border-b border-slate-100 overflow-x-auto scrollbar-hide">
             <nav className="flex min-w-max px-2" aria-label="Tabs">
                 {tabs.map(tab => (
                     <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`
                            group flex items-center gap-2 py-4 px-5 text-sm font-medium border-b-2 transition-all duration-200 whitespace-nowrap relative
                            ${activeTab === tab.id 
                                ? 'border-blue-600 text-blue-700' 
                                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}
                        `}
                     >
                        <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-500'}`} />
                        {tab.label}
                     </button>
                 ))}
             </nav>
         </div>

         <div className="p-8 bg-white min-h-[500px]">
             {/* DADOS DA EMPRESA */}
             {activeTab === 'dados' && (
                 // ... existing content for 'dados' ...
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                     {/* Logo Section */}
                     <div className="flex items-start gap-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                         <div className="w-24 h-24 bg-white rounded-lg border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                             {settings.companyLogo ? (
                                 <img src={settings.companyLogo} alt="Logo" className="w-full h-full object-contain" />
                             ) : (
                                 <Building2 className="w-10 h-10 text-slate-300" />
                             )}
                         </div>
                         <div className="flex-1">
                             <h4 className="font-bold text-slate-800 mb-1">Logo da Empresa</h4>
                             <p className="text-sm text-slate-500 mb-3">Sua marca aparecerá no Menu, Login e em todos os Relatórios.</p>
                             <div className="flex gap-2">
                                 <div className="relative">
                                     <input 
                                         type="file"
                                         accept="image/*"
                                         className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                                         onChange={(e) => {
                                             const file = e.target.files?.[0];
                                             if (file) {
                                                 const reader = new FileReader();
                                                 reader.onload = (event) => {
                                                     const base64 = event.target?.result as string;
                                                     setSettings({...settings, companyLogo: base64});
                                                 };
                                                 reader.readAsDataURL(file);
                                             }
                                         }}
                                     />
                                     <button type="button" className="px-3 py-1.5 bg-blue-600 border border-blue-700 rounded text-sm font-medium text-white hover:bg-blue-700 flex items-center gap-2">
                                         <Upload className="w-3 h-3" /> Escolher Imagem
                                     </button>
                                 </div>
                                 {settings.companyLogo && (
                                     <button 
                                        type="button"
                                        onClick={() => setSettings({...settings, companyLogo: ''})}
                                        className="px-3 py-1.5 text-red-600 hover:bg-red-50 rounded text-sm font-medium"
                                     >
                                         Remover logo
                                     </button>
                                 )}
                             </div>
                             <input 
                                 className="mt-2 w-full text-xs text-slate-400 bg-transparent border-none focus:ring-0 p-0"
                                 placeholder="Ou cole a URL da imagem aqui..."
                                 value={settings.companyLogo || ''}
                                 onChange={e => setSettings({...settings, companyLogo: e.target.value})}
                             />
                         </div>
                     </div>

                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                         <div>
                             <label className="block text-sm font-medium text-slate-700 mb-1">Razão Social *</label>
                             <input 
                                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                value={settings.companyName || ''}
                                onChange={e => setSettings({...settings, companyName: e.target.value})}
                             />
                         </div>
                         <div>
                             <label className="block text-sm font-medium text-slate-700 mb-1">Nome Fantasia (Menu / Cabeçalhos)</label>
                              <input 
                                 className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                 value={settings.companyTradeName || ''}
                                 onChange={e => setSettings({...settings, companyTradeName: e.target.value})}
                              />
                          </div>
                          <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">CNPJ / CPF</label>
                             <input 
                                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                value={settings.companyDocument || ''}
                                onChange={e => setSettings({...settings, companyDocument: e.target.value})}
                             />
                         </div>
                         <div>
                             <label className="block text-sm font-medium text-slate-700 mb-1">Email de Contato</label>
                             <input 
                                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                value={settings.companyEmail || ''}
                                onChange={e => setSettings({...settings, companyEmail: e.target.value})}
                             />
                         </div>
                         <div>
                             <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                             <input 
                                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                value={settings.companyPhone || ''}
                                onChange={e => setSettings({...settings, companyPhone: e.target.value})}
                             />
                         </div>
                         <div>
                             <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-2">
                                 Domínio Atual (Para QR Codes) <QrCode className="w-4 h-4 text-slate-400" />
                             </label>
                             <input 
                                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                value={settings.qrCodeDomain || ''}
                                onChange={e => setSettings({...settings, qrCodeDomain: e.target.value})}
                                placeholder="Ex: https://meu-sistema.com.br"
                             />
                             <p className="text-[10px] text-slate-500 mt-1">
                               Se vazio, usará o endereço atual do navegador. Use para garantir que os QR Codes funcionem fora da rede local.
                             </p>
                         </div>
                     </div>

                     <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
                         <h4 className="font-bold text-slate-700 mb-4 flex items-center gap-2 text-sm uppercase">
                             <Building2 className="w-4 h-4" /> Endereço da Empresa
                         </h4>
                         <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4">
                             <div className="col-span-2">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">CEP</label>
                                 <div className="flex gap-2">
                                     <input 
                                        className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                        value={settings.companyZipCode || ''}
                                        onChange={e => setSettings({...settings, companyZipCode: e.target.value})}
                                        placeholder="00000-000"
                                     />
                                     <button 
                                        onClick={handleCepSearch}
                                        disabled={loadingCep}
                                        className="p-2.5 bg-slate-200 rounded-lg hover:bg-slate-300 text-slate-600"
                                     >
                                         <Search className="w-4 h-4" />
                                     </button>
                                 </div>
                             </div>
                             <div className="col-span-3">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">Logradouro (Rua, Av)</label>
                                 <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.companyAddress || ''}
                                    onChange={e => setSettings({...settings, companyAddress: e.target.value})}
                                 />
                             </div>
                             <div className="col-span-1">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">Número</label>
                                 <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.companyAddressNumber || ''}
                                    onChange={e => setSettings({...settings, companyAddressNumber: e.target.value})}
                                 />
                             </div>
                             
                             <div className="col-span-2">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">Complemento</label>
                                 <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.companyAddressComplement || ''}
                                    onChange={e => setSettings({...settings, companyAddressComplement: e.target.value})}
                                 />
                             </div>
                             <div className="col-span-2">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">Bairro</label>
                                 <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.companyNeighborhood || ''}
                                    onChange={e => setSettings({...settings, companyNeighborhood: e.target.value})}
                                 />
                             </div>
                             <div className="col-span-1">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">Cidade</label>
                                 <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.companyCity || ''}
                                    onChange={e => setSettings({...settings, companyCity: e.target.value})}
                                 />
                             </div>
                             <div className="col-span-1">
                                 <label className="block text-xs font-medium text-slate-500 mb-1">Estado (UF)</label>
                                 <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.companyState || ''}
                                    onChange={e => setSettings({...settings, companyState: e.target.value})}
                                    maxLength={2}
                                 />
                             </div>
                         </div>
                     </div>
                     
                     <div className="flex justify-end pt-4">
                         <button 
                           onClick={handleSave}
                           disabled={saving}
                           className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all disabled:opacity-50"
                         >
                            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Salvando...' : 'Salvar Alterações'}
                         </button>
                     </div>
                 </div>
             )}

             {/* CONFIGURAÇÕES DE OS */}
             {activeTab === 'os' && (
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                     <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <FileDigit className="w-5 h-5 text-slate-400" /> Numeração e Sequência
                     </h3>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-3">Tipo de Numeração</label>
                            <div className="space-y-3">
                                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                                    <input 
                                        type="radio" 
                                        name="osNumbering" 
                                        checked={settings.osNumberingType === 'random'}
                                        onChange={() => setSettings({...settings, osNumberingType: 'random'})}
                                        className="w-4 h-4 text-blue-600"
                                    />
                                    <div>
                                        <span className="block text-sm font-bold text-slate-800">Aleatória (Hash)</span>
                                        <span className="block text-xs text-slate-500">Ex: 9x8k2m1p</span>
                                    </div>
                                </label>

                                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                                    <input 
                                        type="radio" 
                                        name="osNumbering" 
                                        checked={settings.osNumberingType === 'sequential'}
                                        onChange={() => setSettings({...settings, osNumberingType: 'sequential'})}
                                        className="w-4 h-4 text-blue-600"
                                    />
                                    <div>
                                        <span className="block text-sm font-bold text-slate-800">Sequencial (8 dígitos)</span>
                                        <span className="block text-xs text-slate-500">Formato YYYY00000001</span>
                                    </div>
                                </label>
                            </div>
                        </div>
                        
                        {settings.osNumberingType === 'sequential' && (
                            <div className="w-full md:w-64 animate-in fade-in slide-in-from-left-2">
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                                    <FileDigit className="w-4 h-4" /> Próximo Número
                                </label>
                                <input 
                                    type="number"
                                    className="w-full border border-slate-300 rounded-lg p-3 text-lg font-mono font-bold text-blue-600"
                                    value={settings.nextOSSequence}
                                    onChange={e => setSettings({...settings, nextOSSequence: parseInt(e.target.value) || 1})}
                                    min="1"
                                />
                                <p className="text-xs text-slate-500 mt-2">
                                    Próximo ID: <strong className="text-slate-700">{new Date().getFullYear()}{(settings.nextOSSequence || 1).toString().padStart(8, '0')}</strong>
                                </p>
                            </div>
                        )}
                    </div>
                    <div className="flex justify-end pt-4 border-t border-slate-100">
                         <button 
                            onClick={handleSave}
                            disabled={saving}
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50"
                         >
                            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Salvando...' : 'Salvar Alterações'}
                         </button>
                     </div>
                 </div>
             )}

             {/* PAGAMENTOS E PIX */}
             {activeTab === 'pagamentos' && (
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                      {/* Mercado Pago */}
                      <div>
                         <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                             <Wallet className="w-5 h-5 text-blue-500" /> Integração Mercado Pago / Mercado Livre
                         </h3>
                         <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
                             <div className="flex items-center justify-between mb-4">
                                 <label className="flex items-center gap-3 cursor-pointer">
                                     <input 
                                         type="checkbox" 
                                         className="w-5 h-5 text-blue-600 rounded"
                                         checked={settings.enableMercadoPago}
                                         onChange={e => setSettings({...settings, enableMercadoPago: e.target.checked})}
                                     />
                                     <span className="font-bold text-slate-700">Habilitar Pagamentos Online</span>
                                 </label>
                                 <div className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                     <Info className="w-3 h-3" /> Use suas credenciais do Mercado Pago
                                 </div>
                             </div>
                            
                            {settings.enableMercadoPago && (
                                <div className="grid grid-cols-1 gap-4 animate-in slide-in-from-top-2">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Access Token</label>
                                        <input 
                                            className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                            type="password"
                                            value={settings.mercadoPagoAccessToken || ''}
                                            onChange={e => setSettings({...settings, mercadoPagoAccessToken: e.target.value})}
                                            placeholder="APP_USR-..."
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Public Key</label>
                                        <input 
                                            className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                            value={settings.mercadoPagoPublicKey || ''}
                                            onChange={e => setSettings({...settings, mercadoPagoPublicKey: e.target.value})}
                                            placeholder="TEST-..."
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                     </div>

                     {/* Pix Próprio */}
                     <div>
                        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <QrCode className="w-5 h-5 text-emerald-600" /> Pix (Conta Própria)
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Chave Pix</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.pixKey || ''}
                                    onChange={e => setSettings({...settings, pixKey: e.target.value})}
                                    placeholder="CPF, CNPJ, Email..."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Chave</label>
                                <select 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.pixKeyType || 'RANDOM'}
                                    onChange={e => setSettings({...settings, pixKeyType: e.target.value as any})}
                                >
                                    <option value="CPF">CPF</option>
                                    <option value="CNPJ">CNPJ</option>
                                    <option value="EMAIL">Email</option>
                                    <option value="PHONE">Telefone</option>
                                    <option value="RANDOM">Chave Aleatória</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Beneficiário</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.pixBeneficiaryName || ''}
                                    onChange={e => setSettings({...settings, pixBeneficiaryName: e.target.value})}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Cidade</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.pixBeneficiaryCity || ''}
                                    onChange={e => setSettings({...settings, pixBeneficiaryCity: e.target.value})}
                                />
                            </div>
                        </div>
                     </div>
                     <div className="flex justify-end pt-4 border-t border-slate-100">
                         <button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50">
                            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Salvando...' : 'Salvar Pagamentos'}
                         </button>
                     </div>
                 </div>
             )}

             {/* INTEGRAÇÃO GOV */}
             {activeTab === 'gov' && (
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                     <div>
                        <div className="flex items-center justify-between mb-4">
                           <h3 className="font-bold text-slate-800 flex items-center gap-2">
                               <Landmark className="w-5 h-5 text-purple-600" /> Nota Fiscal de Serviço (NFS-e)
                           </h3>
                           <div className="flex items-center gap-2 px-3 py-1 bg-purple-50 text-purple-700 text-xs font-bold rounded-full">
                               <Shield className="w-3 h-3" /> Padrão Nacional MEI
                           </div>
                        </div>
                        
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                               <div>
                                   <h4 className="font-bold text-slate-700 text-sm">Status da Integração</h4>
                                   <p className="text-xs text-slate-500">Habilite para começar a emitir notas reais.</p>
                               </div>
                               <label className="relative inline-flex items-center cursor-pointer">
                                   <input 
                                       type="checkbox" 
                                       className="sr-only peer"
                                       checked={settings.nfseGovEnabled}
                                       onChange={e => setSettings({...settings, nfseGovEnabled: e.target.checked})}
                                   />
                                   <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                               </label>
                           </div>

                           {settings.nfseGovEnabled && (
                               <>
                                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                       <div>
                                           <label className="block text-sm font-medium text-slate-700 mb-2">Provedor de API</label>
                                           <select 
                                               className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                               value={settings.nfseGovApiProvider || 'focusnfe'}
                                               onChange={e => setSettings({...settings, nfseGovApiProvider: e.target.value as any})}
                                           >
                                               <option value="focusnfe">Focus NFe (Recomendado)</option>
                                               <option value="plugnotas">PlugNotas (Tecnospeed)</option>
                                               <option value="webmanianfe">WebmaniaBR</option>
                                           </select>
                                           <p className="text-[10px] text-slate-500 mt-2">
                                               * Estas APIs simplificam a comunicação com o portal nacional do governo.
                                           </p>
                                       </div>
                                       <div>
                                           <label className="block text-sm font-medium text-slate-700 mb-2">Token / API Key</label>
                                           <div className="relative">
                                               <input 
                                                   type={showPassword ? "text" : "password"}
                                                   className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono pr-10"
                                                   value={settings.nfseGovApiKey || ''}
                                                   onChange={e => setSettings({...settings, nfseGovApiKey: e.target.value})}
                                                   placeholder="Sua chave secreta da API"
                                               />
                                               <button 
                                                   onClick={() => setShowPassword(!showPassword)}
                                                   className="absolute right-3 top-2.5 text-slate-400"
                                               >
                                                   {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                               </button>
                                           </div>
                                       </div>
                                   </div>

                                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                       <div>
                                           <label className="block text-sm font-medium text-slate-700 mb-2">Ambiente</label>
                                           <div className="flex gap-2">
                                               <button 
                                                   onClick={() => setSettings({...settings, nfseGovEnvironment: 'homologation'})}
                                                   className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${settings.nfseGovEnvironment === 'homologation' ? 'bg-amber-50 border-amber-500 text-amber-700' : 'bg-white border-slate-200 text-slate-500'}`}
                                               >
                                                   Homologação (Testes)
                                               </button>
                                               <button 
                                                   onClick={() => setSettings({...settings, nfseGovEnvironment: 'production'})}
                                                   className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${settings.nfseGovEnvironment === 'production' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white border-slate-200 text-slate-500'}`}
                                               >
                                                   Produção (VALE NOTA)
                                               </button>
                                           </div>
                                       </div>
                                       <div>
                                           <label className="block text-sm font-medium text-slate-700 mb-2">CNAE Principal</label>
                                           <input 
                                               className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                               value={settings.nfseGovCnae || ''}
                                               onChange={e => setSettings({...settings, nfseGovCnae: e.target.value})}
                                               placeholder="Ex: 4322-3/02"
                                           />
                                       </div>
                                   </div>

                                   <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                                       <h5 className="text-xs font-bold text-slate-600 mb-3 flex items-center gap-2">
                                           <Shield className="w-3 h-3" /> Certificado Digital (A1)
                                       </h5>
                                       <div className="flex items-center gap-4">
                                           <div className="flex-1">
                                               {settings.nfseGovCertificateName ? (
                                                   <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm bg-white p-2 rounded border border-emerald-100">
                                                       <Check size={16} /> {settings.nfseGovCertificateName}
                                                       <button 
                                                           onClick={() => setSettings({...settings, nfseGovCertificateName: '', nfseGovCertificateBase64: ''})}
                                                           className="ml-auto text-red-500 hover:bg-red-50 p-1 rounded"
                                                       >
                                                           <X size={14} />
                                                       </button>
                                                   </div>
                                               ) : (
                                                   <label className="flex items-center justify-center gap-2 w-full p-3 bg-white border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all">
                                                       <Upload size={18} className="text-slate-400" />
                                                       <span className="text-sm text-slate-500">Carregar Certificado ou Arquivo .PFX</span>
                                                       <input 
                                                           type="file" 
                                                           accept=".pfx,.p12" 
                                                           className="hidden" 
                                                           onChange={(e) => {
                                                               const file = e.target.files?.[0];
                                                               if (file) {
                                                                   const reader = new FileReader();
                                                                   reader.onload = (event) => {
                                                                       const base64 = (event.target?.result as string).split(',')[1];
                                                                       setSettings({
                                                                           ...settings, 
                                                                           nfseGovCertificateName: file.name,
                                                                           nfseGovCertificateBase64: base64
                                                                       });
                                                                   };
                                                                   reader.readAsDataURL(file);
                                                               }
                                                           }}
                                                       />
                                                   </label>
                                               )}
                                           </div>
                                           <div className="w-1/3">
                                               <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Senha do Certificado</label>
                                               <input 
                                                   type="password"
                                                   className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                                   value={settings.nfseGovPassword || ''}
                                                   onChange={e => setSettings({...settings, nfseGovPassword: e.target.value})}
                                                   placeholder="****"
                                               />
                                           </div>
                                       </div>
                                   </div>
                               </>
                           )}
                        </div>

                        <div className="mt-4 p-4 bg-blue-50 border border-blue-100 rounded-lg flex items-start gap-3">
                           <Info className="w-5 h-5 text-blue-500 shrink-0" />
                           <div className="text-xs text-blue-800 leading-relaxed">
                               <p className="font-bold mb-1">Dica técnica para MEI:</p>
                               <p>No Hostinger, a emissão via certificado requer que nossa API esteja ativa. Se você ainda não configurou o token no provedor, a nota será gerada apenas como 'Rascunho' no sistema local.</p>
                           </div>
                        </div>
                     </div>
                     
                     <div className="flex justify-end pt-4">
                         <button 
                           onClick={handleSave}
                           disabled={saving}
                           className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all disabled:opacity-50"
                         >
                            {saving ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                            {saving ? 'Salvando...' : 'Salvar Configurações Fiscais'}
                         </button>
                     </div>
                 </div>
             )}

             {/* APARÊNCIA */}
             {activeTab === 'aparencia' && (
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                    <div>
                        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <Palette className="w-5 h-5 text-slate-400" /> Personalização Visual
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">Cor do Tema</label>
                                <select 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.themeColor}
                                    onChange={e => setSettings({...settings, themeColor: e.target.value})}
                                >
                                    <option value="blue">Blue (Padrão)</option>
                                    <option value="emerald">Emerald (Verde)</option>
                                    <option value="violet">Violet (Roxo)</option>
                                    <option value="slate">Slate (Cinza)</option>
                                    <option value="amber">Amber (Laranja)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">Densidade</label>
                                <select 
                                    className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                    value={settings.layoutMode}
                                    onChange={e => setSettings({...settings, layoutMode: e.target.value as any})}
                                >
                                    <option value="modern">Normal (Expandido)</option>
                                    <option value="compact">Compacto (Alta Densidade)</option>
                                </select>
                            </div>
                        </div>

                        <h4 className="text-sm font-bold text-slate-600 uppercase mb-4">Estilo do Layout</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {layoutOptions.map(layout => (
                                <div 
                                    key={layout.id}
                                    onClick={() => setSettings({...settings, layoutStyle: layout.id})}
                                    className={`
                                        cursor-pointer p-4 rounded-xl border-2 transition-all relative group
                                        ${settings.layoutStyle === layout.id 
                                            ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' 
                                            : 'border-slate-200 hover:border-blue-300 bg-white hover:shadow-md'}
                                    `}
                                >
                                    <div className="flex items-start gap-3 mb-2">
                                        <div className={`p-2 rounded-lg ${settings.layoutStyle === layout.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                            <layout.icon className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h5 className={`font-bold text-sm ${settings.layoutStyle === layout.id ? 'text-blue-800' : 'text-slate-800'}`}>
                                                {layout.name}
                                            </h5>
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-500 leading-relaxed">
                                        {layout.description}
                                    </p>
                                    {settings.layoutStyle === layout.id && (
                                        <div className="absolute top-3 right-3">
                                            <Check className="w-5 h-5 text-blue-600" />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-slate-100">
                         <button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50">
                            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Salvando...' : 'Salvar Aparência'}
                         </button>
                     </div>
                 </div>
             )}

             {/* NOTIFICAÇÕES */}
             {activeTab === 'notificacoes' && (
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                      <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex gap-3 mb-6">
                           <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                           <div className="text-sm text-blue-700">
                               <p className="font-bold mb-1">Atenção</p>
                               <p>Para que as notificações automáticas funcionem, as chaves de API e os provedores devem estar configurados corretamente. O sistema disparará alertas por SMS e E-mail baseado nos eventos configurados.</p>
                           </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          {/* E-mail Configuration */}
                          <div className="space-y-4 border border-slate-200 rounded-xl p-6 bg-white shadow-sm">
                              <div className="flex items-center justify-between">
                                   <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                       <FileText className="w-5 h-5 text-blue-500" /> Notificações por E-mail
                                   </h3>
                                   <label className="relative inline-flex items-center cursor-pointer">
                                       <input 
                                           type="checkbox" 
                                           className="sr-only peer" 
                                           checked={settings.enableEmailNotifications}
                                           onChange={e => setSettings({...settings, enableEmailNotifications: e.target.checked})}
                                       />
                                       <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                                   </label>
                              </div>

                              <div className={`space-y-4 transition-opacity ${settings.enableEmailNotifications ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">Provedor de E-mail</label>
                                       <select 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                           value={settings.emailProvider || 'resend'}
                                           onChange={e => setSettings({...settings, emailProvider: e.target.value as any})}
                                       >
                                           <option value="resend">Resend (Recomendado)</option>
                                           <option value="sendgrid">SendGrid</option>
                                           <option value="smtp">SMTP Customizado</option>
                                       </select>
                                   </div>
                                   
                                   {settings.emailProvider === 'sendgrid' && (
                                       <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-[10px] text-blue-700 animate-in fade-in">
                                           <p className="font-bold flex items-center gap-1"><Info className="w-3 h-3" /> Configuração SendGrid:</p>
                                           <ul className="list-disc ml-4 mt-1 space-y-0.5">
                                               <li>Obtenha sua <strong>API Key</strong> no painel do SendGrid.</li>
                                               <li>Garanta que o <strong>Email do Remetente</strong> abaixo esteja verificado (Sender Authentication) no SendGrid.</li>
                                           </ul>
                                       </div>
                                   )}
                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">E-mail do Remetente</label>
                                       <input 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                           placeholder="no-reply@suaempresa.com.br"
                                           value={settings.emailFromAddress || ''}
                                           onChange={e => setSettings({...settings, emailFromAddress: e.target.value})}
                                       />
                                   </div>
                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">Chave da API</label>
                                       <input 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                           type="password"
                                           placeholder="re_..."
                                           value={settings.emailApiKey || ''}
                                           onChange={e => setSettings({...settings, emailApiKey: e.target.value})}
                                       />
                                   </div>
                              </div>
                          </div>

                          {/* SMS Configuration */}
                          <div className="space-y-4 border border-slate-200 rounded-xl p-6 bg-white shadow-sm">
                              <div className="flex items-center justify-between">
                                   <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                       <Database className="w-5 h-5 text-emerald-500" /> Notificações por SMS
                                   </h3>
                                   <label className="relative inline-flex items-center cursor-pointer">
                                       <input 
                                           type="checkbox" 
                                           className="sr-only peer" 
                                           checked={settings.enableSMSNotifications}
                                           onChange={e => setSettings({...settings, enableSMSNotifications: e.target.checked})}
                                       />
                                       <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                                   </label>
                              </div>

                              <div className={`space-y-4 transition-opacity ${settings.enableSMSNotifications ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">Provedor de SMS</label>
                                       <select 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                           value={settings.smsProvider || 'totalvoice'}
                                           onChange={e => setSettings({...settings, smsProvider: e.target.value as any})}
                                       >
                                           <option value="totalvoice">TotalVoice / Zenvia</option>
                                           <option value="twilio">Twilio</option>
                                           <option value="aws-sns">AWS SNS</option>
                                       </select>
                                   </div>

                                   {settings.smsProvider === 'aws-sns' && (
                                       <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100 text-[10px] text-emerald-700 animate-in fade-in">
                                           <p className="font-bold flex items-center gap-1"><Info className="w-3 h-3" /> Configuração AWS SNS:</p>
                                           <ul className="list-disc ml-4 mt-1 space-y-0.5">
                                               <li><strong>Access Key ID:</strong> Insira no campo abaixo (Account SID).</li>
                                               <li><strong>Secret Access Key:</strong> Insira no campo Chave Secreta.</li>
                                               <li><strong>Região:</strong> Insira a região (ex: us-east-1) no campo Número do Remetente.</li>
                                           </ul>
                                       </div>
                                   )}

                                   {settings.smsProvider === 'twilio' && (
                                       <div className="bg-red-50 p-3 rounded-lg border border-red-100 text-[10px] text-red-700 animate-in fade-in">
                                           <p className="font-bold flex items-center gap-1"><Info className="w-3 h-3" /> Configuração Twilio:</p>
                                           <ul className="list-disc ml-4 mt-1 space-y-0.5">
                                               <li><strong>Account SID:</strong> Encontrado no console do Twilio.</li>
                                               <li><strong>Auth Token:</strong> Encontrado no console do Twilio (Chave Secreta).</li>
                                               <li><strong>Phone Number:</strong> Seu número do Twilio (Número do Remetente).</li>
                                           </ul>
                                       </div>
                                   )}

                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">
                                           {settings.smsProvider === 'aws-sns' ? 'AWS Access Key ID' : 
                                            settings.smsProvider === 'twilio' ? 'Twilio Account SID' : 'Account SID / API Token'}
                                       </label>
                                       <input 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                           value={settings.smsAccountSid || ''}
                                           onChange={e => setSettings({...settings, smsAccountSid: e.target.value})}
                                           placeholder={settings.smsProvider === 'aws-sns' ? "AKIA..." : 
                                                        settings.smsProvider === 'twilio' ? "AC..." : ""}
                                       />
                                   </div>
                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">
                                           {settings.smsProvider === 'aws-sns' ? 'AWS Secret Access Key' : 
                                            settings.smsProvider === 'twilio' ? 'Twilio Auth Token' : 'Chave Secreta da API'}
                                       </label>
                                       <input 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                           type="password"
                                           value={settings.smsApiKey || ''}
                                           onChange={e => setSettings({...settings, smsApiKey: e.target.value})}
                                           placeholder={settings.smsProvider === 'twilio' ? "Chave de 32 caracteres" : ""}
                                       />
                                   </div>
                                   <div>
                                       <label className="block text-xs font-medium text-slate-500 mb-1">
                                           {settings.smsProvider === 'aws-sns' ? 'AWS Region (Ex: us-east-1)' : 
                                            settings.smsProvider === 'twilio' ? 'Número do Twilio' : 'Número do Remetente'}
                                       </label>
                                       <input 
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                                           value={settings.smsFromNumber || ''}
                                           onChange={e => setSettings({...settings, smsFromNumber: e.target.value})}
                                           placeholder={settings.smsProvider === 'aws-sns' ? "us-east-1" : "+55..."}
                                       />
                                   </div>
                              </div>
                          </div>
                      </div>

                      <div className="flex justify-end pt-4 border-t border-slate-100">
                         <button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50">
                            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Salvando...' : 'Salvar Notificações'}
                         </button>
                     </div>
                 </div>
             )}

             {/* INTELIGÊNCIA ARTIFICIAL */}
             {activeTab === 'ia' && (
                 <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
                     <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 rounded-2xl text-white shadow-lg">
                         <div className="flex items-center gap-4 mb-4">
                             <div className="bg-white/20 p-3 rounded-xl">
                                 <Sparkles className="w-8 h-8" />
                             </div>
                             <div>
                                 <h3 className="text-xl font-bold">ARL CLIMA IA</h3>
                                 <p className="text-white/80 text-sm">Aumente sua produtividade com assistente inteligente.</p>
                             </div>
                         </div>
                         <p className="text-sm leading-relaxed bg-white/10 p-4 rounded-lg border border-white/10">
                             Habilite recursos de inteligência artificial para gerar laudos técnicos, analisar PMOC e tirar dúvidas com o assistente do sistema.
                         </p>
                     </div>

                     <div className="bg-white border border-slate-200 rounded-xl p-6">
                         <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                             <Lock className="w-5 h-5 text-slate-500" /> API do Google Gemini
                         </h4>
                         
                         <div className="space-y-4">
                             <div>
                                 <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center justify-between">
                                     <span>Google Gemini API Key</span>
                                     <a 
                                        href="https://aistudio.google.com/app/apikey" 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                                     >
                                         Obter chave grátis <X className="w-3 h-3 rotate-45" aria-hidden="true" />
                                     </a>
                                 </label>
                                 <div className="relative">
                                    <input 
                                        type={showPassword ? "text" : "password"}
                                        className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono pr-10"
                                        placeholder="AIzaSy..."
                                        value={settings.geminiApiKey || ''}
                                        onChange={e => setSettings({...settings, geminiApiKey: e.target.value})}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                 </div>
                                 <p className="mt-2 text-xs text-slate-500">
                                     A chave é salva apenas localmente no seu sistema. Não a compartilhe com ninguém.
                                 </p>
                             </div>

                             <div className="pt-4 border-t border-slate-100">
                                 <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center justify-between">
                                     <span>Google reCAPTCHA v2 Site Key</span>
                                     <a 
                                        href="https://www.google.com/recaptcha/admin" 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                                     >
                                         Configurar chaves <X className="w-3 h-3 rotate-45" aria-hidden="true" />
                                     </a>
                                 </label>
                                 <input 
                                     type="text"
                                     className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-mono"
                                     placeholder="6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"
                                     value={settings.recaptchaSiteKey || ''}
                                     onChange={e => setSettings({...settings, recaptchaSiteKey: e.target.value})}
                                 />
                                 <p className="mt-2 text-xs text-slate-500">
                                     Esta chave é necessária para a segurança da tela de login.
                                 </p>
                             </div>
                         </div>

                         <div className="mt-6 flex justify-end">
                             <button 
                                onClick={handleSave}
                                disabled={saving}
                                className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50"
                             >
                                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                {saving ? 'Salvando...' : 'Salvar Configuração de IA'}
                             </button>
                         </div>
                     </div>
                 </div>
             )}

             {/* USUÁRIOS */}
             {activeTab === 'usuarios' && (
                 <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                     {isEditingUser ? (
                         <div className="bg-slate-50 border border-slate-200 rounded-xl p-6">
                             <div className="flex justify-between items-center mb-4">
                                 <h3 className="font-bold text-slate-800 text-lg">
                                     {editingUserId ? 'Editar Usuário' : 'Novo Usuário'}
                                 </h3>
                                 <button onClick={() => setIsEditingUser(false)} className="text-slate-500 hover:text-slate-700">
                                     <X className="w-5 h-5" />
                                 </button>
                             </div>
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                 <div>
                                     <label className="block text-sm font-medium text-slate-700 mb-1">Nome Completo</label>
                                     <input 
                                         className="w-full border border-slate-300 rounded-lg p-2.5"
                                         value={tempUserName}
                                         onChange={e => setTempUserName(e.target.value)}
                                     />
                                 </div>
                                 <div>
                                     <label className="block text-sm font-medium text-slate-700 mb-1">Email de Acesso</label>
                                     <input 
                                         type="email"
                                         className="w-full border border-slate-300 rounded-lg p-2.5"
                                         value={tempUserEmail}
                                         onChange={e => setTempUserEmail(e.target.value)}
                                     />
                                 </div>
                                 <div>
                                     <label className="block text-sm font-medium text-slate-700 mb-1">Senha</label>
                                     <div className="flex gap-2">
                                         <div className="relative flex-1">
                                             <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                                             <input 
                                                 type={showPassword ? "text" : "password"}
                                                 className={`w-full pl-10 pr-10 border rounded-lg p-2.5 ${
                                                     tempUserPassword && tempUserPassword.length < 10 ? 'border-red-300 focus:ring-red-200' : 'border-slate-300'
                                                 }`}
                                                 placeholder={editingUserId ? "Deixe em branco para não alterar" : "Senha inicial"}
                                                 value={tempUserPassword}
                                                 onChange={e => setTempUserPassword(e.target.value)}
                                             />
                                             <button
                                                 type="button"
                                                 onClick={() => setShowPassword(!showPassword)}
                                                 className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                                                 tabIndex={-1}
                                             >
                                                 {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                             </button>
                                         </div>
                                         <button 
                                             type="button"
                                             onClick={() => {
                                                 setTempUserPassword(generateStrongPassword(10));
                                                 setShowPassword(true);
                                             }}
                                             className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                                             title="Gerar senha aleatória segura"
                                         >
                                             <RefreshCw className="w-4 h-4" />
                                         </button>
                                     </div>
                                     {tempUserPassword && tempUserPassword.length < 10 && (
                                         <p className="text-[10px] text-red-500 font-bold mt-1 flex items-center gap-1">
                                             <AlertTriangle className="w-3 h-3" /> Mínimo 10 caracteres
                                         </p>
                                     )}
                                 </div>
                                 <div>
                                     <label className="block text-sm font-medium text-slate-700 mb-1">Cargo / Permissão</label>
                                     <select 
                                         className="w-full border border-slate-300 rounded-lg p-2.5"
                                         value={tempUserRole}
                                         onChange={e => setTempUserRole(e.target.value as UserRole)}
                                     >
                                         <option value="admin">Administrador (Acesso Total)</option>
                                         <option value="manager">Gerente (Operacional + Financeiro)</option>
                                         <option value="technician">Técnico (Apenas OS e Agenda)</option>
                                     </select>
                                 </div>
                             </div>
                             <div className="flex justify-end gap-3">
                                 <button onClick={() => setIsEditingUser(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg">Cancelar</button>
                                 <button onClick={handleSaveUser} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 flex items-center gap-2">
                                     <Save className="w-4 h-4" /> Salvar Usuário
                                 </button>
                             </div>
                         </div>
                     ) : (
                         <>
                             <div className="flex justify-between items-center mb-4">
                                 <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                     <Users className="w-5 h-5 text-slate-400" /> Usuários do Sistema
                                 </h3>
                                 <button onClick={handleNewUser} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700 flex items-center gap-2">
                                     <UserPlus className="w-4 h-4" /> Adicionar Usuário
                                 </button>
                             </div>
                             <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                 <table className="w-full text-left text-sm">
                                     <thead className="bg-slate-50 text-slate-700 font-medium border-b border-slate-200">
                                         <tr>
                                             <th className="px-6 py-4">Nome / Email</th>
                                             <th className="px-6 py-4">Cargo</th>
                                             <th className="px-6 py-4 text-center">Status</th>
                                             <th className="px-6 py-4 text-right">Ações</th>
                                         </tr>
                                     </thead>
                                     <tbody className="divide-y divide-slate-100">
                                         {data.systemUsers.map(user => (
                                             <tr key={user.id} className="hover:bg-slate-50">
                                                 <td className="px-6 py-4">
                                                     <div className="font-bold text-slate-800">{user.name}</div>
                                                     <div className="text-xs text-slate-500">{user.email}</div>
                                                 </td>
                                                 <td className="px-6 py-4">
                                                     {getRoleBadge(user.role)}
                                                 </td>
                                                 <td className="px-6 py-4 text-center">
                                                     <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold ${user.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                                         {user.active ? 'Ativo' : 'Inativo'}
                                                     </span>
                                                 </td>
                                                 <td className="px-6 py-4 text-right flex justify-end gap-2">
                                                     <button 
                                                         onClick={() => handleEditUser(user)}
                                                         className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" 
                                                         title="Editar"
                                                     >
                                                         <Settings className="w-4 h-4" />
                                                     </button>
                                                     <button 
                                                         onClick={() => handleDeleteUser(user.id)}
                                                         className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" 
                                                         title="Excluir"
                                                     >
                                                         <Trash2 className="w-4 h-4" />
                                                     </button>
                                                 </td>
                                             </tr>
                                         ))}
                                     </tbody>
                                 </table>
                             </div>
                         </>
                     )}
                 </div>
             )}

             {/* BACKUP E DADOS */}
             {activeTab === 'backup' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                    <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex items-start gap-3">
                        <Database className="w-6 h-6 text-blue-600 mt-1" />
                        <div>
                            <h4 className="font-bold text-blue-800">Backup e Restauração</h4>
                            <p className="text-sm text-blue-600 mt-1">
                                Mantenha seus dados seguros. Realize backups periódicos baixando o arquivo JSON do sistema.
                                Para restaurar, basta fazer o upload do arquivo gerado anteriormente.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Google Drive Card */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 col-span-1 md:col-span-2">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                    <Cloud className="w-5 h-5 text-blue-500" /> Integração Google Drive
                                </h3>
                                <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${googleAuthenticated ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                    {googleAuthenticated ? <><Check className="w-3 h-3" /> Conectado</> : 'Desconectado'}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Google Client ID</label>
                                    <input 
                                        type="text"
                                        className="w-full border border-slate-300 rounded-lg p-2 text-xs font-mono"
                                        value={settings.googleDriveClientId || ''}
                                        onChange={e => setSettings({...settings, googleDriveClientId: e.target.value})}
                                        placeholder="000000000000-xxx.apps.googleusercontent.com"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Google Client Secret</label>
                                    <input 
                                        type="password"
                                        className="w-full border border-slate-300 rounded-lg p-2 text-xs font-mono"
                                        value={settings.googleDriveClientSecret || ''}
                                        onChange={e => setSettings({...settings, googleDriveClientSecret: e.target.value})}
                                        placeholder="GOCSPX-..."
                                    />
                                    <p className="mt-1 text-[10px] text-slate-400">
                                        URI de Redirecionamento autorizada: <code className="bg-slate-100 px-1 rounded">{window.location.origin}/auth/google/callback</code>
                                    </p>
                                </div>
                                <div className="col-span-1 md:col-span-2 pt-4">
                                    <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg">
                                        <h5 className="text-amber-800 font-bold text-xs flex items-center gap-2 mb-2">
                                            <AlertTriangle className="w-3 h-3" /> Como configurar no Google Cloud Console:
                                        </h5>
                                        <ol className="text-[10px] text-amber-700 space-y-1 list-decimal ml-4">
                                            <li>Acesse o <a href="https://console.cloud.google.com/" target="_blank" className="underline font-bold">Google Cloud Console</a> e crie um projeto.</li>
                                            <li>Em <strong>APIs e Serviços</strong>, clique em "Ativar APIs" e procure por <strong>Google Drive API</strong> e ative-a.</li>
                                            <li>Configure a <strong>Tela de Consentimento OAuth</strong> (OAuth Consent Screen). Escolha "Externo" se não tiver conta Google Workspace.</li>
                                            <li>Na aba <strong>Credenciais</strong>, clique em "Criar Credenciais" &gt; "ID do cliente OAuth".</li>
                                            <li><strong>MUITO IMPORTANTE:</strong> Selecione Tipo de Aplicativo: <strong className="text-red-600">Web Application</strong> (Aplicativo da Web). Outros tipos como "Desktop" causarão erro de <em>invalid_client</em>.</li>
                                            <li>Em <strong>Origens JavaScript autorizadas</strong>, adicione: <code className="bg-amber-100 px-1 rounded">{window.location.origin}</code></li>
                                            <li>Em <strong>URIs de Redirecionamento autorizados</strong>, adicione: <code className="bg-amber-100 px-1 rounded">{window.location.origin}/auth/google/callback</code></li>
                                            <li>Copie o <strong>Client ID</strong> e o <strong>Client Secret</strong> gerados e cole nos campos acima.</li>
                                        </ol>
                                        <p className="mt-3 text-[9px] text-amber-600 font-medium italic">
                                            * Nota: Se o aplicativo estiver em modo de teste, adicione seu email como "Usuário de teste" na tela de consentimento.
                                        </p>
                                        <p className="mt-2 text-[10px] text-amber-800 font-bold p-2 bg-amber-100 rounded border border-amber-200">
                                            ⚠️ Erro "Unexpected token" ou HTML? Isso ocorre quando o navegador bloqueia cookies no iframe. 
                                            Abra o aplicativo em uma <strong>nova aba</strong> ou verifique se o seu navegador não está bloqueando cookies de terceiros.
                                        </p>
                                        
                                        <div className="mt-4 p-3 bg-slate-100 rounded-lg border border-slate-200">
                                            <h4 className="text-[11px] font-bold text-slate-700 mb-2 flex items-center gap-1">
                                                <Info size={14} className="text-blue-500" /> 
                                                Guia de Hospedagem (Hostinger/cPanel)
                                            </h4>
                                            <ul className="text-[10px] text-slate-600 space-y-1 list-disc pl-4 text-left">
                                                <li><strong>Subpasta:</strong> Se o app não estiver na raiz (ex: /app), limpe os cookies e reconecte.</li>
                                                <li><strong>404 na API:</strong> No painel da Hostinger, certifique-se que o "Arquivo de inicialização" é <code>server.ts</code> e que você rodou <code>npm install</code>.</li>
                                                <li><strong>.htaccess:</strong> Em alguns casos, você precisa de um arquivo .htaccess na raiz para encaminhar as requisições para o Node.js.</li>
                                            </ul>
                                            <button 
                                                onClick={() => window.open(getApiUrl('health'), '_blank')}
                                                className="mt-2 text-[9px] text-blue-600 hover:underline font-medium"
                                            >
                                                Verificar diagnóstico do servidor (Status 200 OK?)
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Google API Key (Opcional)</label>
                                    <input 
                                        type="text"
                                        className="w-full border border-slate-300 rounded-lg p-2 text-xs font-mono"
                                        value={settings.googleDriveApiKey || ''}
                                        onChange={e => setSettings({...settings, googleDriveApiKey: e.target.value})}
                                        placeholder="AIzaSy..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Intervalo de Backup Automático</label>
                                    <select 
                                        className="w-full border border-slate-300 rounded-lg p-2 text-xs"
                                        value={settings.googleDriveBackupInterval || 'manual'}
                                        onChange={e => setSettings({...settings, googleDriveBackupInterval: e.target.value as any})}
                                    >
                                        <option value="manual">Apenas Manual</option>
                                        <option value="on_change">Sempre que houver alteração</option>
                                        <option value="daily">Diário</option>
                                        <option value="weekly">Semanal</option>
                                    </select>
                                </div>
                            </div>
                            
                            <p className="text-sm text-slate-500 mb-6">
                                Salve seus dados diretamente na sua conta do Google Drive com um clique. 
                                Ideal para evitar perda de dados e manter um histórico de versões seguro.
                            </p>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-1 bg-emerald-500 text-white text-[8px] font-bold uppercase tracking-wider rounded-bl-lg animate-pulse">
                                        Ativo
                                    </div>
                                    <h4 className="text-sm font-bold text-emerald-900 mb-2 flex items-center gap-2">
                                        <Database size={18} className="text-emerald-600" /> Local Automático
                                    </h4>
                                    <p className="text-[10px] text-emerald-700 mb-4 h-8">
                                        Dados salvos em tempo real no seu navegador. Funciona sem internet.
                                    </p>
                                    <div className="space-y-1 mb-4">
                                        <div className="flex justify-between text-[9px] text-emerald-800">
                                            <span>Estado:</span>
                                            <span className="font-bold">Sincronizado</span>
                                        </div>
                                        <div className="flex justify-between text-[9px] text-emerald-800">
                                            <span>Snapshots:</span>
                                            <span className="font-bold">
                                                {localStorage.getItem('arlclima_data_bak2') ? '3 versões' : localStorage.getItem('arlclima_data_bak1') ? '2 versões' : '1 versão'}
                                            </span>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => {
                                            const bak1 = localStorage.getItem('arlclima_data_bak1');
                                            const bak2 = localStorage.getItem('arlclima_data_bak2');
                                            if (!bak1) {
                                                alert('Ainda não há snapshots automáticos criados (o sistema cria a cada 30 min).');
                                                return;
                                            }
                                            
                                            const restore = confirm(`Deseja restaurar um snapshot anterior?\n\nBackup 1: ${bak1 ? 'Disponível' : 'Vazio'}\nBackup 2: ${bak2 ? 'Disponível' : 'Vazio'}\n\nIsso substituirá os dados atuais.`);
                                            if (restore) {
                                                const version = prompt('Qual versão deseja restaurar? (Digite 1 ou 2)');
                                                const selected = version === '2' ? bak2 : bak1;
                                                if (selected) {
                                                    try {
                                                        const parsed = JSON.parse(selected);
                                                        onUpdate(parsed);
                                                        alert('Dados restaurados com sucesso!');
                                                    } catch (err) {
                                                        alert('Erro ao processar snapshot.');
                                                    }
                                                }
                                            }
                                        }}
                                        className="w-full py-1.5 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-lg hover:bg-emerald-200 transition-all border border-emerald-200"
                                    >
                                        Gerenciar Snapshots
                                    </button>
                                </div>

                                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-1 bg-amber-500 text-white text-[8px] font-bold uppercase tracking-wider rounded-bl-lg">
                                        Novo
                                    </div>
                                    <h4 className="text-sm font-bold text-amber-900 mb-2 flex items-center gap-2">
                                        <Download size={18} className="text-amber-600" /> Download Automático
                                    </h4>
                                    <p className="text-[10px] text-amber-700 mb-4 h-8">
                                        Baixa o arquivo de backup automaticamente para sua pasta de Downloads.
                                    </p>
                                    <div className="space-y-3 mb-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input 
                                                type="checkbox"
                                                className="w-4 h-4 text-emerald-600 rounded"
                                                checked={settings.localBackupEnabled}
                                                onChange={e => setSettings({...settings, localBackupEnabled: e.target.checked})}
                                            />
                                            <span className="text-[10px] font-bold text-amber-800">Ativar Auto-Download</span>
                                        </label>
                                        <select 
                                            className="w-full border border-amber-300 rounded-lg p-1.5 text-[10px]"
                                            value={settings.localBackupInterval || 'daily'}
                                            onChange={e => setSettings({...settings, localBackupInterval: e.target.value as any})}
                                            disabled={!settings.localBackupEnabled}
                                        >
                                            <option value="daily">Diário</option>
                                            <option value="weekly">Semanal</option>
                                            <option value="monthly">Mensal</option>
                                            <option value="on_change">Sempre que houver alteração</option>
                                        </select>
                                    </div>
                                    <div className="flex justify-between text-[9px] text-amber-800 pt-2 border-t border-amber-200">
                                        <span>Último:</span>
                                        <span className="font-bold">{settings.lastLocalBackup ? new Date(settings.lastLocalBackup).toLocaleDateString() : 'Nunca'}</span>
                                    </div>
                                    <p className="mt-2 text-[9px] text-amber-600 italic">
                                        * No PC/Celular, os arquivos serão salvos na pasta 'Downloads'. Você pode configurar seu navegador para 'Sempre perguntar onde salvar' se desejar escolher uma pasta específica.
                                    </p>
                                </div>

                                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                                    <h4 className="text-sm font-bold text-amber-900 mb-2 flex items-center gap-2">
                                        <Download size={18} className="text-amber-600" /> Exportação Manual
                                    </h4>
                                    <p className="text-[10px] text-amber-700 mb-4 h-8">
                                        Segurança extra: baixe o arquivo .json para guardar fora do navegador.
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        <button 
                                            onClick={() => {
                                                const dataStr = JSON.stringify(data, null, 2);
                                                const blob = new Blob([dataStr], { type: 'application/json' });
                                                const url = URL.createObjectURL(blob);
                                                const link = document.createElement('a');
                                                link.href = url;
                                                link.download = `backup-arl-clima-${new Date().toISOString().split('T')[0]}.json`;
                                                link.click();
                                                URL.revokeObjectURL(url);
                                            }}
                                            className="px-4 py-2 bg-amber-600 text-white text-[11px] font-bold rounded-lg hover:bg-amber-700 transition-all flex items-center gap-2"
                                        >
                                            <Download size={14} /> Baixar .JSON
                                        </button>
                                        <label className="px-4 py-2 bg-white border border-amber-200 text-amber-600 text-[11px] font-bold rounded-lg hover:bg-amber-50 cursor-pointer flex items-center gap-2">
                                            <Upload size={14} /> Restaurar
                                            <input 
                                                type="file" 
                                                accept=".json"
                                                className="hidden"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (!file) return;
                                                    const reader = new FileReader();
                                                    reader.onload = (event) => {
                                                        try {
                                                            const importedData = JSON.parse(event.target?.result as string);
                                                            if (importedData.settings) {
                                                                onUpdate(importedData);
                                                                alert('Dados restaurados com sucesso!');
                                                            } else {
                                                                alert('Arquivo inválido.');
                                                            }
                                                        } catch (err) {
                                                            alert('Erro ao ler arquivo.');
                                                        }
                                                    };
                                                    reader.readAsText(file);
                                                }}
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl relative opacity-80 md:opacity-100">
                                    <h4 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2">
                                        <Cloud size={18} className="text-blue-500" /> Google Drive
                                    </h4>
                                    <p className="text-[10px] text-slate-500 mb-4 h-8">
                                        Requer Node.js. Ideal para quem possui servidor configurado.
                                    </p>
                                    {!googleAuthenticated ? (
                                        <button 
                                            onClick={handleGoogleConnect}
                                            className="w-full px-4 py-2 bg-slate-200 text-slate-600 text-[11px] font-bold rounded-lg hover:bg-slate-300 transition-all flex items-center justify-center gap-2"
                                        >
                                            <Cloud size={14} /> Conectar Conta
                                        </button>
                                    ) : (
                                        <div className="flex gap-2">
                                            <button 
                                                onClick={handleGoogleBackup}
                                                disabled={backingUp}
                                                className="flex-1 px-4 py-2 bg-blue-600 text-white text-[11px] font-bold rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
                                            >
                                                {backingUp ? <RefreshCw size={14} className="animate-spin" /> : <Cloud size={14} />}
                                                Sincronizar
                                            </button>
                                            <button 
                                                onClick={async () => {
                                                    await fetch(getApiUrl('auth/logout'), { method: 'POST' });
                                                    setGoogleAuthenticated(false);
                                                }}
                                                className="px-2 py-2 bg-white border border-slate-200 text-slate-600 text-[10px] font-bold rounded-lg hover:bg-slate-50"
                                            >
                                                Sair
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                            
                            <div className="mt-6 flex justify-end border-t border-slate-100 pt-6">
                                <button 
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    {saving ? 'Salvando...' : 'Salvar Configurações de Backup'}
                                </button>
                            </div>
                        </div>

                        {/* Export Card */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <Download className="w-5 h-5 text-emerald-600" /> Exportar Dados
                            </h3>
                            <p className="text-sm text-slate-500 mb-6">
                                Gera um arquivo completo (.json) com todos os clientes, ordens de serviço, financeiro e configurações atuais.
                            </p>
                            <button 
                                onClick={handleExportData}
                                className="w-full py-3 bg-emerald-50 text-emerald-700 font-bold rounded-lg border border-emerald-100 hover:bg-emerald-100 flex items-center justify-center gap-2 transition-colors"
                            >
                                <Download className="w-4 h-4" /> Baixar Backup
                            </button>
                        </div>

                        {/* Import Card */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <Upload className="w-5 h-5 text-blue-600" /> Restaurar Backup
                            </h3>
                            <p className="text-sm text-slate-500 mb-6">
                                Carregue um arquivo de backup (.json) para restaurar o sistema. 
                                <strong className="text-red-500"> Atenção: Isso substituirá os dados atuais.</strong>
                            </p>
                            <div className="relative">
                                <input 
                                    type="file" 
                                    accept=".json"
                                    onChange={handleImportData}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                                <button className="w-full py-3 bg-blue-50 text-blue-700 font-bold rounded-lg border border-blue-100 hover:bg-blue-100 flex items-center justify-center gap-2 transition-colors">
                                    <Upload className="w-4 h-4" /> Selecionar Arquivo
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Danger Zone */}
                    <div className="mt-8 border-t border-slate-200 pt-8">
                        <h3 className="font-bold text-red-600 mb-4 flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5" /> Zona de Perigo
                        </h3>
                        <div className="bg-red-50 border border-red-100 p-6 rounded-xl flex items-center justify-between">
                            <div>
                                <h4 className="font-bold text-red-800">Resetar Sistema</h4>
                                <p className="text-sm text-red-600 mt-1">
                                    Apaga todos os registros (clientes, OS, financeiro, etc) mantendo apenas as configurações básicas e usuários.
                                </p>
                            </div>
                            <button 
                                onClick={handleFactoryReset}
                                className="px-4 py-2 bg-white border border-red-200 text-red-600 font-bold rounded-lg hover:bg-red-100 flex items-center gap-2"
                            >
                                <Trash2 className="w-4 h-4" /> Limpar Tudo
                            </button>
                        </div>
                    </div>
                </div>
             )}
         </div>
      </div>
    </div>
  );
};
