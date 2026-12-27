
import React, { useState, useEffect } from 'react';
import { AppData, ServiceOrder, OSStatus, SystemUser, OSType, ChecklistFrequency, ChecklistItem } from '../types';
import { 
  Wrench, 
  Clock, 
  MapPin, 
  Calendar, 
  ChevronRight, 
  CheckCircle2, 
  Circle, 
  Camera, 
  FileText, 
  CheckSquare, 
  User, 
  ArrowLeft, 
  Save, 
  Loader2, 
  X, 
  Trash2, 
  Plus,
  LogOut,
  Info,
  AlertTriangle
} from 'lucide-react';
import { firebaseService } from '../services/firebaseService';
import { generateTechnicalReport } from '../services/geminiService';

// Reusing SignaturePad from ServiceOrderManager logic (compacted)
const SignaturePad = ({ label, initialSignature, onSave }: { label: string, initialSignature?: string, onSave: (sig: string) => void }) => {
    const canvasRef = React.useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [signature, setSignature] = useState<string | null>(initialSignature || null);
    const [isEditing, setIsEditing] = useState(!initialSignature);
    const [hasDrawn, setHasDrawn] = useState(false);

    const getCoordinates = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        let clientX, clientY;
        if ('touches' in e) { clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; }
        else { clientX = (e as React.MouseEvent).clientX; clientY = (e as React.MouseEvent).clientY; }
        return { offsetX: clientX - rect.left, offsetY: clientY - rect.top };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        setIsDrawing(true);
        setHasDrawn(true);
        const { offsetX, offsetY } = getCoordinates(e, canvas);
        ctx.beginPath();
        ctx.moveTo(offsetX, offsetY);
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#000';
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const { offsetX, offsetY } = getCoordinates(e, canvas);
        ctx.lineTo(offsetX, offsetY);
        ctx.stroke();
    };

    const handleConfirm = () => {
        const canvas = canvasRef.current;
        if (canvas && hasDrawn) {
            const dataUrl = canvas.toDataURL();
            setSignature(dataUrl);
            setIsEditing(false);
            onSave(dataUrl);
        }
    };

    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-500 uppercase">{label}</span>
                {signature && !isEditing && (
                    <button onClick={() => { setIsEditing(true); setHasDrawn(false); }} className="text-[10px] text-blue-600 font-bold uppercase">Refazer</button>
                )}
            </div>
            <div className="relative border-2 border-slate-200 rounded-xl h-40 bg-white overflow-hidden shadow-inner">
                {signature && !isEditing ? (
                    <img src={signature} className="w-full h-full object-contain p-4" alt="Signature" />
                ) : (
                    <>
                        <canvas
                            ref={canvasRef}
                            className="w-full h-full touch-none"
                            onMouseDown={startDrawing}
                            onMouseMove={draw}
                            onMouseUp={() => setIsDrawing(false)}
                            onTouchStart={startDrawing}
                            onTouchMove={draw}
                            onTouchEnd={() => setIsDrawing(false)}
                        />
                        <div className="absolute bottom-2 right-2 flex gap-2">
                            {hasDrawn && (
                                <button onClick={handleConfirm} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg">Confirmar</button>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

interface Props {
  data: AppData;
  currentUser: SystemUser;
  onUpdate: (newData: AppData) => void;
  onLogout: () => void;
}

export const TechnicianPortal: React.FC<Props> = ({ data, currentUser, onUpdate, onLogout }) => {
  const [selectedOS, setSelectedOS] = useState<ServiceOrder | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'completed'>('pending');
  const [saving, setSaving] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);

  // Filter OS for the current technician
  const myOS = data.serviceOrders.filter(os => os.technicianId === currentUser.id);
  const pendingOS = myOS.filter(os => os.status !== OSStatus.FINALIZADA && os.status !== OSStatus.CANCELADA);
  const completedOS = myOS.filter(os => os.status === OSStatus.FINALIZADA);

  const handleUpdateOS = async (updatedOS: ServiceOrder) => {
    setSaving(true);
    try {
        // Persist to Firestore directly
        await firebaseService.save('serviceOrders', updatedOS);
        // The local state will be updated via the subscription in App.tsx
        // but we update the selected state immediately for UI smoothness
        setSelectedOS(updatedOS);
    } catch (e: any) {
        if (e.message?.includes('Missing or insufficient permissions')) {
            alert("Erro: Você não tem permissão para salvar esta OS no servidor. Certifique-se de estar autenticado corretamente.");
        } else {
            console.error(e);
            alert("Erro ao salvar alterações no servidor.");
        }
    } finally {
        setSaving(false);
    }
  };

  const handleStatusChange = (status: OSStatus) => {
    if (!selectedOS) return;
    handleUpdateOS({ ...selectedOS, status });
  };

  const handleToggleChecklist = (id: string) => {
    if (!selectedOS) return;
    const checklist = (selectedOS.checklist || []).map(item => 
        item.id === id ? { ...item, isChecked: !item.isChecked } : item
    );
    handleUpdateOS({ ...selectedOS, checklist });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedOS) return;
    const file = e.target.files?.[0];
    if (file) {
        setPhotoLoading(true);
        const reader = new FileReader();
        reader.onloadend = () => {
            const newPhoto = {
                id: Math.random().toString(36).substr(2, 9),
                url: reader.result as string,
                timestamp: new Date().toISOString(),
                description: ''
            };
            handleUpdateOS({ 
                ...selectedOS, 
                photos: [...(selectedOS.photos || []), newPhoto] 
            }).finally(() => setPhotoLoading(false));
        };
        reader.readAsDataURL(file);
    }
  };

  const handleFinalize = () => {
      if (!selectedOS) return;
      
      // Validações
      if (!selectedOS.clientSignature) return alert("Assinatura do cliente é obrigatória para finalizar.");
      if (!selectedOS.clientSignatureName) return alert("Nome do responsável é obrigatório.");
      if (!selectedOS.technicalReport) return alert("O laudo técnico é obrigatório.");

      handleUpdateOS({ 
          ...selectedOS, 
          status: OSStatus.FINALIZADA,
          closeDate: new Date().toISOString()
      });
  };

  if (selectedOS) {
    const client = data.clients.find(c => c.id === selectedOS.clientId);
    const equipment = data.equipments.find(e => e.id === selectedOS.equipmentId);
    
    return (
        <div className="fixed inset-0 bg-slate-50 z-50 flex flex-col animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
                <button onClick={() => setSelectedOS(null)} className="p-2 -ml-2 text-slate-500">
                    <ArrowLeft className="w-6 h-6" />
                </button>
                <div className="text-center flex-1">
                    <h2 className="font-bold text-slate-800 text-sm">OS #{selectedOS.id}</h2>
                    <p className="text-[10px] text-slate-500 font-medium uppercase">{selectedOS.type}</p>
                </div>
                <div className="w-10" />
            </div>

            <div className="flex-1 overflow-y-auto pb-24 px-4 pt-4 space-y-6">
                {/* Client & Equipment Card */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                            <User className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 leading-tight">{client?.name || 'Cliente não encontrado'}</h3>
                            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-red-400" /> {client?.address}
                            </p>
                        </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600 shrink-0">
                            <Wrench className="w-4 h-4" />
                        </div>
                        <div className="text-xs">
                            <p className="font-bold text-slate-800">{equipment?.name} <span className="text-slate-400 font-normal">({equipment?.brand})</span></p>
                            <p className="text-slate-500">S/N: {equipment?.serialNumber}</p>
                        </div>
                    </div>
                </div>

                {/* Status Switcher */}
                <div className="flex gap-2">
                    <button 
                        onClick={() => handleStatusChange(OSStatus.EM_ANDAMENTO)}
                        className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all border-2 ${selectedOS.status === OSStatus.EM_ANDAMENTO ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200' : 'bg-white border-slate-200 text-slate-500'}`}
                    >
                        Em Andamento
                    </button>
                    <button 
                        onClick={() => handleStatusChange(OSStatus.AGUARDANDO_PECAS)}
                        className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all border-2 ${selectedOS.status === OSStatus.AGUARDANDO_PECAS ? 'bg-orange-500 border-orange-500 text-white shadow-lg shadow-orange-200' : 'bg-white border-slate-200 text-slate-500'}`}
                    >
                        Pausar p/ Peças
                    </button>
                </div>

                {/* Technical Report */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                            <FileText className="w-4 h-4 text-blue-500" /> Laudo Técnico do Serviço
                        </label>
                        <button 
                            onClick={async () => {
                                if (!selectedOS ) return;
                                setSaving(true);
                                try {
                                    const equip = data.equipments.find(e => e.id === selectedOS.equipmentId);
                                    const modelInfo = equip ? `${equip.brand} ${equip.model}` : 'Ar Condicionado';
                                    const report = await generateTechnicalReport(selectedOS.technicalReport || selectedOS.description || "Manutenção", modelInfo, data.settings.geminiApiKey);
                                    setSelectedOS({...selectedOS, technicalReport: report});
                                } catch (e) { alert("Erro ao gerar laudo."); }
                                finally { setSaving(false); }
                            }}
                            disabled={saving}
                            className="text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded-md font-bold flex items-center gap-1"
                        >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                            Gerar com IA
                        </button>
                    </div>
                    <textarea 
                        className="w-full bg-white border-2 border-slate-200 rounded-2xl p-4 text-sm focus:border-blue-500 outline-none min-h-[120px] shadow-inner"
                        placeholder="Descreva o serviço realizado e as condições técnicas..."
                        value={selectedOS.technicalReport || ''}
                        onChange={(e) => setSelectedOS({...selectedOS, technicalReport: e.target.value})}
                        onBlur={() => handleUpdateOS(selectedOS)}
                    />
                </div>

                {/* Checklist */}
                <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                        <CheckSquare className="w-4 h-4 text-emerald-500" /> Procedimentos Realizados
                    </label>
                    <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                        {(selectedOS.checklist || []).length > 0 ? (
                            selectedOS.checklist?.map(item => (
                                <button 
                                    key={item.id}
                                    onClick={() => handleToggleChecklist(item.id)}
                                    className="w-full flex items-center gap-3 p-4 text-left active:bg-slate-50 transition-colors"
                                >
                                    {item.isChecked ? (
                                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                    ) : (
                                        <Circle className="w-5 h-5 text-slate-300" />
                                    )}
                                    <span className={`text-sm ${item.isChecked ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}`}>
                                        {item.task}
                                    </span>
                                </button>
                            ))
                        ) : (
                            <div className="p-8 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                                <AlertTriangle className="w-8 h-8 opacity-20" />
                                <p>Nenhum checklist associado a esta OS.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Photos */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                         <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                            <Camera className="w-4 h-4 text-purple-500" /> Fotos da Execução
                        </label>
                        <label className="cursor-pointer bg-purple-50 text-purple-600 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1">
                            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoUpload} />
                            {photoLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                            Adicionar Foto
                        </label>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                        {(selectedOS.photos || []).map(photo => (
                            <div key={photo.id} className="relative group rounded-xl overflow-hidden aspect-square border border-slate-200 bg-white">
                                <img src={photo.url} className="w-full h-full object-cover" alt="OS Photo" />
                                <button 
                                    onClick={() => {
                                        const photos = selectedOS.photos?.filter(p => p.id !== photo.id);
                                        handleUpdateOS({...selectedOS, photos});
                                    }}
                                    className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full backdrop-blur-sm"
                                >
                                    <Trash2 className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Finalization Section */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-6">
                    <h4 className="font-bold text-slate-800 flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" /> Finalização do Serviço
                    </h4>
                    
                    <div>
                        <label className="text-xs font-bold text-slate-500 mb-1 block">NOME DO RESPONSÁVEL (CLIENTE)</label>
                        <input 
                            type="text"
                            value={selectedOS.clientSignatureName || ''}
                            onChange={(e) => setSelectedOS({...selectedOS, clientSignatureName: e.target.value})}
                            className="w-full border-2 border-slate-100 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none"
                            placeholder="Nome de quem recebeu"
                        />
                    </div>

                    <SignaturePad 
                        label="Assinatura do Cliente" 
                        initialSignature={selectedOS.clientSignature}
                        onSave={(sig) => handleUpdateOS({...selectedOS, clientSignature: sig})}
                    />

                    <SignaturePad 
                        label="Assinatura do Técnico" 
                        initialSignature={selectedOS.technicianSignature}
                        onSave={(sig) => handleUpdateOS({...selectedOS, technicianSignature: sig})}
                    />

                    <button 
                        onClick={handleFinalize}
                        disabled={saving}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-2xl shadow-xl shadow-emerald-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                        Finalizar Ordem de Serviço
                    </button>
                </div>
            </div>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans max-w-md mx-auto">
      {/* Top Header */}
      <div className="bg-blue-600 text-white px-6 py-8 rounded-b-[40px] shadow-lg relative overflow-hidden">
         <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-3xl opacity-50" />
         
         <div className="flex items-center justify-between relative z-10">
            <div>
                <p className="text-blue-100 text-xs font-medium uppercase tracking-wider mb-1">Bem-vindo, Técnico</p>
                <h1 className="text-2xl font-bold">{currentUser.name}</h1>
            </div>
            <button onClick={onLogout} className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-md">
                <LogOut className="w-5 h-5" />
            </button>
         </div>

         <div className="mt-8 flex gap-4 relative z-10">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 flex-1 flex flex-col">
                <span className="text-[10px] text-blue-200 font-bold uppercase">Pendentes</span>
                <span className="text-xl font-bold">{pendingOS.length}</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 flex-1 flex flex-col">
                <span className="text-[10px] text-blue-200 font-bold uppercase">Finalizadas</span>
                <span className="text-xl font-bold">{completedOS.length}</span>
            </div>
         </div>
      </div>

      {/* Tabs */}
      <div className="px-6 -mt-6 relative z-10 flex gap-2">
          <button 
            onClick={() => setActiveTab('pending')}
            className={`flex-1 py-3 px-4 rounded-2xl text-xs font-bold shadow-md transition-all ${activeTab === 'pending' ? 'bg-white text-blue-600' : 'bg-slate-200 text-slate-500 shadow-none'}`}
          >
              Agenda de Hoje
          </button>
          <button 
            onClick={() => setActiveTab('completed')}
            className={`flex-1 py-3 px-4 rounded-2xl text-xs font-bold shadow-md transition-all ${activeTab === 'completed' ? 'bg-white text-blue-600' : 'bg-slate-200 text-slate-500 shadow-none'}`}
          >
              Histórico
          </button>
      </div>

      {/* OS List */}
      <div className="flex-1 px-6 pt-6 pb-20 space-y-4">
          <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold text-slate-800">
                {activeTab === 'pending' ? 'Serviços Designados' : 'Serviços Finalizados'}
              </h2>
          </div>

          {(activeTab === 'pending' ? pendingOS : completedOS).length > 0 ? (
              (activeTab === 'pending' ? pendingOS : completedOS).map(os => {
                  const client = data.clients.find(c => c.id === os.clientId);
                  return (
                      <button 
                        key={os.id}
                        onClick={() => setSelectedOS(os)}
                        className="w-full bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4 active:scale-[0.98] transition-all"
                      >
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${os.status === OSStatus.EM_ANDAMENTO ? 'bg-blue-50 text-blue-600' : os.status === OSStatus.AGUARDANDO_PECAS ? 'bg-orange-50 text-orange-600' : 'bg-slate-50 text-slate-400'}`}>
                              <Wrench className="w-6 h-6" />
                          </div>
                          <div className="flex-1 text-left min-w-0">
                                <div className="flex justify-between items-start mb-0.5">
                                    <h3 className="font-bold text-slate-800 text-sm truncate">{client?.name}</h3>
                                    <span className="text-[10px] font-bold text-slate-400">#{os.id}</span>
                                </div>
                                <p className="text-xs text-slate-500 flex items-center gap-1 mb-2">
                                    <MapPin className="w-3 h-3 text-red-400" /> {client?.city}
                                </p>
                                <div className="flex items-center gap-3">
                                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                                        <Clock className="w-3 h-3" /> {os.scheduledDate ? new Date(os.scheduledDate).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '--:--'}
                                    </div>
                                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                                        <Calendar className="w-3 h-3" /> {os.scheduledDate ? new Date(os.scheduledDate).toLocaleDateString() : 'Sem data'}
                                    </div>
                                </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-300" />
                      </button>
                  );
              })
          ) : (
                <div className="py-20 text-center space-y-3">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-300">
                        <Calendar className="w-8 h-8" />
                    </div>
                    <div>
                        <p className="font-bold text-slate-400">Nenhum serviço encontrado</p>
                        <p className="text-xs text-slate-300">Sua agenda está livre por enquanto.</p>
                    </div>
                </div>
          )}
      </div>

      {/* Info Bar */}
      <div className="bg-blue-600/5 px-6 py-4 border-t border-blue-100 flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
          <p className="text-[11px] text-blue-700 font-medium leading-relaxed">
              Dica: Tire fotos de antes e depois dos serviços de manutenção preventiva para anexar como evidência de execução.
          </p>
      </div>
    </div>
  );
};
