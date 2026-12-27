
import React, { useState, useRef, useEffect } from 'react';
import { AppData, ServiceOrder, OSStatus, OSType, ServiceOrderProduct, ServiceOrderService, ChecklistItem, ChecklistFrequency } from '../types';
import { Plus, Search, Filter, Wrench, Calendar, User, MapPin, ArrowRight, Save, ArrowLeft, Printer, Trash2, Loader2, Sparkles, CheckSquare, Package, PenTool, Eraser, X, Download, Camera, Image, Upload, ListChecks, AlertTriangle, Check, FileText, Clock } from 'lucide-react';
import { generateTechnicalReport } from '../services/geminiService';
import { notificationService } from '../services/notificationService';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

// --- Helper Component: Signature Pad ---
const SignaturePad = ({ label, initialSignature, onSave }: { label: string, initialSignature?: string, onSave: (sig: string) => void }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [signature, setSignature] = useState<string | null>(initialSignature || null);
    const [isEditing, setIsEditing] = useState(!initialSignature);
    const [hasDrawn, setHasDrawn] = useState(false);

    useEffect(() => {
        setSignature(initialSignature || null);
        setIsEditing(!initialSignature);
        setHasDrawn(false);
    }, [initialSignature]);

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

    const stopDrawing = () => {
        if (!isDrawing) return;
        setIsDrawing(false);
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

    const getCoordinates = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        let clientX, clientY;

        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = (e as React.MouseEvent).clientX;
            clientY = (e as React.MouseEvent).clientY;
        }

        return {
            offsetX: clientX - rect.left,
            offsetY: clientY - rect.top
        };
    };

    const clearSignature = () => {
        setSignature(null);
        setIsEditing(true);
        setHasDrawn(false);
        onSave(''); 
        
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }
    };

    return (
        <div className="flex flex-col gap-2">
            <div className="flex justify-between items-end pb-1">
                <label className="text-xs font-bold text-slate-600 uppercase flex items-center gap-2">
                    <PenTool className="w-3 h-3" /> {label}
                </label>
                {!isEditing && signature && (
                     <button 
                        onClick={() => setIsEditing(true)}
                        className="text-[10px] font-bold text-blue-600 uppercase hover:underline"
                    >
                        Trocar Assinatura
                    </button>
                )}
            </div>
            <div className={`relative border-2 rounded-xl overflow-hidden w-full h-40 ${(!isEditing && signature) ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white shadow-inner'}`}>
                {signature && !isEditing ? (
                    <div className="relative h-full w-full flex items-center justify-center group p-4">
                        <img src={signature} alt="Assinatura" className="max-h-full max-w-full object-contain" />
                    </div>
                ) : (
                    <>
                        <canvas 
                            ref={canvasRef}
                            width={500}
                            height={160}
                            className="w-full h-full touch-none cursor-crosshair"
                            onMouseDown={startDrawing}
                            onMouseMove={draw}
                            onMouseUp={stopDrawing}
                            onMouseLeave={stopDrawing}
                            onTouchStart={startDrawing}
                            onTouchMove={draw}
                            onTouchEnd={stopDrawing}
                        />
                        <div className="absolute bottom-2 right-2 flex gap-2">
                            {hasDrawn && (
                                <>
                                    <button 
                                        onClick={clearSignature}
                                        className="bg-white/90 backdrop-blur border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 shadow-sm hover:bg-white"
                                    >
                                        <X className="w-3 h-3" /> Limpar
                                    </button>
                                    <button 
                                        onClick={handleConfirm}
                                        className="bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 shadow-sm hover:bg-emerald-700 transition-colors"
                                    >
                                        <Check className="w-3 h-3" /> Confirmar
                                    </button>
                                </>
                            )}
                        </div>
                        {!hasDrawn && (
                            <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-300 text-sm italic">
                                Assine aqui
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export const ServiceOrderManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form' | 'details'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OSStatus | 'ALL'>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState<Partial<ServiceOrder>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [newItemText, setNewItemText] = useState('');

  const addManualTask = () => {
    if (!newItemText.trim()) return;
    const newItem: ChecklistItem = {
        id: Math.random().toString(36).substr(2, 9),
        task: newItemText,
        isChecked: false
    };
    setFormData({
        ...formData,
        checklist: [...(formData.checklist || []), newItem]
    });
    setNewItemText('');
  };

  // Helper to get next ID
  const getNextOSId = () => {
      if (data.settings.osNumberingType === 'sequential') {
          const year = new Date().getFullYear();
          const sequence = data.settings.nextOSSequence || 1;
          return `${year}${sequence.toString().padStart(8, '0')}`;
      } else {
          return Math.random().toString(36).substr(2, 9);
      }
  };

  const handleNew = () => {
    setEditingId(null);
    setFormData({
      type: OSType.CORRETIVA,
      status: OSStatus.ABERTA,
      openDate: new Date().toISOString(),
      description: '',
      defectObs: '',
      generalObs: '',
      usedProducts: [],
      usedServices: [],
      partsCost: 0,
      laborCost: 0,
      totalValue: 0,
      clientSignature: '',
      clientSignatureName: '',
      technicianSignature: '',
      photos: [],
      checklist: []
    });
    setViewMode('form');
  };

  const handleEdit = (os: ServiceOrder) => {
    setEditingId(os.id);
    setFormData({ ...os, photos: os.photos || [], checklist: os.checklist || [] });
    setViewMode('form');
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja excluir esta OS?')) {
       onUpdate({
         ...data,
         serviceOrders: data.serviceOrders.filter(o => o.id !== id)
       });
    }
  };

  const handleGenerateReport = async () => {
      if (!formData.defectObs) {
          alert("Descreva o defeito observado para gerar o laudo.");
          return;
      }
      
      const equip = data.equipments.find(e => e.id === formData.equipmentId);
      const modelInfo = equip ? `${equip.brand} ${equip.model} (${equip.btu} BTUs)` : 'Ar Condicionado';

      setAiLoading(true);
      try {
          const report = await generateTechnicalReport(formData.defectObs, modelInfo, data.settings.geminiApiKey);
          setFormData({ ...formData, technicalReport: report });
      } catch (e) {
          alert("Erro ao gerar laudo com IA.");
      } finally {
          setAiLoading(false);
      }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              const newPhoto = {
                  id: Math.random().toString(36).substr(2, 9),
                  url: reader.result as string,
                  timestamp: new Date().toISOString(),
                  description: ''
              };
              setFormData({
                  ...formData,
                  photos: [...(formData.photos || []), newPhoto]
              });
          };
          reader.readAsDataURL(file);
      }
  };

  const updatePhotoDescription = (id: string, desc: string) => {
      const updatedPhotos = (formData.photos || []).map(p => 
          p.id === id ? { ...p, description: desc } : p
      );
      setFormData({ ...formData, photos: updatedPhotos });
  };

  const removePhoto = (id: string) => {
      const updatedPhotos = (formData.photos || []).filter(p => p.id !== id);
      setFormData({ ...formData, photos: updatedPhotos });
  };

  const handleAddTemplateItems = (templateId: string) => {
      if (!templateId) return;
      const template = data.checklistTemplates.find(t => t.id === templateId);
      if (template) {
          const newItems = template.items.map(item => ({ 
              ...item, 
              id: Math.random().toString(36).substr(2, 9), // New ID for this OS instance
              isChecked: false, 
              frequency: template.frequency 
          }));
          
          // Filter out duplicates if same task already exists
          const existingTasks = new Set((formData.checklist || []).map(i => i.task));
          const uniqueNewItems = newItems.filter(i => !existingTasks.has(i.task));
          
          setFormData({ 
              ...formData, 
              checklist: [...(formData.checklist || []), ...uniqueNewItems] 
          });
      }
  };

  const addFrequencyTasks = (freq: ChecklistFrequency) => {
      const equip = data.equipments.find(e => e.id === formData.equipmentId);
      if (!equip) {
          alert("Selecione um equipamento primeiro para carregar os checklists compatíveis.");
          return;
      }

      // Find templates for this equipment type and frequency
      const templates = data.checklistTemplates.filter(t => 
          (t.equipmentType.toLowerCase() === equip.name.split(' ')[0].toLowerCase() || 
           t.equipmentType.toLowerCase().includes('split')) && // fallback/match logic
          t.frequency === freq
      );

      if (templates.length === 0) {
          // If no specific match, just find any template for that frequency to suggest
          const anyFreqTemplates = data.checklistTemplates.filter(t => t.frequency === freq);
          if (anyFreqTemplates.length > 0) {
              handleAddTemplateItems(anyFreqTemplates[0].id);
          } else {
              alert(`Nenhum modelo cadastrado para a periodicidade ${freq}.`);
          }
      } else {
          handleAddTemplateItems(templates[0].id);
      }
  };

  const toggleChecklistItem = (itemId: string) => {
      const updatedChecklist = (formData.checklist || []).map(item => 
          item.id === itemId ? { ...item, isChecked: !item.isChecked } : item
      );
      setFormData({ ...formData, checklist: updatedChecklist });
  };

  const handleSave = async () => {
      setSaving(true);
      
      // Validação Básica (Obrigatória para salvar qualquer coisa)
      if (!formData.clientId) {
          alert("Por favor, selecione um Cliente.");
          setSaving(false);
          return;
      }
      if (!formData.equipmentId) {
          alert("Por favor, selecione um Equipamento.");
          setSaving(false);
          return;
      }
      if (!formData.description) {
          alert("Por favor, digite a Descrição da Solicitação.");
          setSaving(false);
          return;
      }

      // Validação Estrita (Obrigatória APENAS para FINALIZAR)
      if (formData.status === OSStatus.FINALIZADA) {
          if (!formData.clientSignature) {
              alert("Para FINALIZAR a ordem de serviço, a assinatura do cliente é obrigatória.");
              setSaving(false);
              return;
          }

          if (!formData.clientSignatureName?.trim()) {
              alert("Para FINALIZAR a ordem de serviço, digite o nome do responsável que assinou.");
              setSaving(false);
              return;
          }

          if (!formData.technicianSignature) {
              alert("Para FINALIZAR a ordem de serviço, a assinatura do técnico é obrigatória.");
              setSaving(false);
              return;
          }
      }

      try {
          let newId = editingId;
          let newSettings = data.settings;

          if (!newId) {
              newId = getNextOSId();
              if (data.settings.osNumberingType === 'sequential') {
                  newSettings = {
                      ...data.settings,
                      nextOSSequence: (data.settings.nextOSSequence || 1) + 1
                  };
              }
          }

          const totalProducts = (formData.usedProducts || []).reduce((acc, p) => acc + (p.quantity * p.unitPrice), 0);
          const totalServices = (formData.usedServices || []).reduce((acc, s) => acc + (s.quantity * s.unitPrice), 0);

          const newOS: ServiceOrder = {
              ...formData as ServiceOrder,
              id: newId,
              partsCost: totalProducts,
              laborCost: totalServices,
              totalValue: totalProducts + totalServices
          };

          let updatedOrders = [...data.serviceOrders];
          if (editingId) {
              updatedOrders = updatedOrders.map(o => o.id === editingId ? newOS : o);
          } else {
              updatedOrders.push(newOS);
          }

          // Create notification if new
          const notificationObj = !editingId ? {
              id: Math.random().toString(36).substr(2, 9),
              title: `Nova OS #${newOS.id}`,
              message: `Criada para ${data.clients.find(c => c.id === newOS.clientId)?.name}`,
              type: 'info' as const,
              read: false,
              date: new Date().toISOString()
          } : null;

          const newNotifications = notificationObj 
              ? [...data.notifications, notificationObj]
              : data.notifications;

          await onUpdate({
              ...data,
              serviceOrders: updatedOrders,
              settings: newSettings,
              notifications: newNotifications
          });

          // Dispatch SMS/Email notifications if enabled
          if (!editingId && notificationObj) {
              const client = data.clients.find(c => c.id === newOS.clientId);
              if (client) {
                  notificationService.dispatch(data.settings, notificationObj, {
                      email: client.email,
                      phone: client.phone
                  });
              }
          }

          setViewMode('list');
      } catch (error) {
          console.error("Erro ao salvar OS:", error);
          alert("Ocorreu um erro ao salvar. Tente novamente.");
      } finally {
          setSaving(false);
      }
  };

  const addItem = (type: 'product' | 'service', item: any) => {
      if (type === 'product') {
          const newItem: ServiceOrderProduct = {
              productId: item.id,
              name: item.name,
              quantity: 1,
              unitPrice: item.price
          };
          setFormData({
              ...formData,
              usedProducts: [...(formData.usedProducts || []), newItem]
          });
      } else {
          const newItem: ServiceOrderService = {
              serviceId: item.id,
              name: item.name,
              quantity: 1,
              unitPrice: item.price
          };
          setFormData({
              ...formData,
              usedServices: [...(formData.usedServices || []), newItem]
          });
      }
  };

  const filteredOrders = data.serviceOrders.filter(os => {
      const client = data.clients.find(c => c.id === os.clientId);
      const matchesSearch = os.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            client?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            os.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || os.status === statusFilter;
      return matchesSearch && matchesStatus;
  });

  if (viewMode === 'form') {
      const selectedClient = data.clients.find(c => c.id === formData.clientId);
      const clientEquipments = data.equipments.filter(e => e.clientId === formData.clientId);
      const selectedTechnician = data.systemUsers.find(t => t.id === formData.technicianId && t.role === 'technician');

      // Calculate live totals for display
      const currentProductsTotal = (formData.usedProducts || []).reduce((acc, p) => acc + (p.quantity * p.unitPrice), 0);
      const currentServicesTotal = (formData.usedServices || []).reduce((acc, s) => acc + (s.quantity * s.unitPrice), 0);
      const currentTotal = currentProductsTotal + currentServicesTotal;

      return (
          <div className="max-w-4xl mx-auto pb-20">
              <div className="flex items-center justify-between mb-6">
                  <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                      <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                  </button>
                  <h2 className="text-xl font-bold text-slate-800">{editingId ? `Editar OS #${editingId}` : 'Nova Ordem de Serviço'}</h2>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
                  {/* Header Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Cliente <span className="text-red-500">*</span></label>
                          <select 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={formData.clientId || ''}
                              onChange={e => setFormData({...formData, clientId: e.target.value, equipmentId: ''})}
                          >
                              <option value="">Selecione o Cliente</option>
                              {data.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Equipamento <span className="text-red-500">*</span></label>
                          <select 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={formData.equipmentId || ''}
                              onChange={e => setFormData({...formData, equipmentId: e.target.value})}
                              disabled={!formData.clientId}
                          >
                              <option value="">Selecione o Equipamento</option>
                              {clientEquipments.map(e => <option key={e.id} value={e.id}>{e.name} - {e.model}</option>)}
                          </select>
                      </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Serviço</label>
                          <select 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={formData.type}
                              onChange={e => setFormData({...formData, type: e.target.value as OSType})}
                          >
                              {(Object.values(OSType) as string[]).map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                          <select 
                              className={`w-full border rounded-lg p-2 text-sm font-bold ${formData.status === 'Finalizada' ? 'border-emerald-500 text-emerald-700' : 'border-slate-300'}`}
                              value={formData.status || ''}
                              onChange={e => setFormData({...formData, status: e.target.value as OSStatus})}
                          >
                              {(Object.values(OSStatus) as string[]).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Agendamento</label>
                          <input 
                              type="datetime-local"
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={formData.scheduledDate ? new Date(formData.scheduledDate).toISOString().slice(0,16) : ''}
                              onChange={e => setFormData({...formData, scheduledDate: e.target.value})}
                          />
                      </div>
                  </div>
                  
                  <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Descrição da Solicitação <span className="text-red-500">*</span></label>
                      <input 
                          className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                          value={formData.description || ''}
                          onChange={e => setFormData({...formData, description: e.target.value})}
                          placeholder="Ex: Ar condicionado não gela"
                      />
                  </div>

                  {/* Checklist Section */}
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                          <h4 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                              <ListChecks className="w-4 h-4" /> Checklist / Procedimentos (PMOC)
                          </h4>
                          
                          <div className="flex flex-wrap gap-2">
                             {Object.values(ChecklistFrequency).map(freq => (
                                 <button 
                                    key={freq}
                                    onClick={() => addFrequencyTasks(freq)}
                                    className="bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-slate-600 hover:border-blue-300 hover:text-blue-600 shadow-sm transition-all flex items-center gap-1"
                                 >
                                     <Plus className="w-3 h-3" /> {freq}
                                 </button>
                             ))}
                          </div>
                      </div>
                      
                      <div className="mb-4 flex gap-2">
                          <input 
                              type="text"
                              className="flex-1 border border-slate-300 rounded-lg p-2 text-sm bg-white"
                              placeholder="Adicionar tarefa manual..."
                              value={newItemText}
                              onChange={e => setNewItemText(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addManualTask())}
                          />
                          <button 
                             onClick={addManualTask}
                             className="bg-slate-200 text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-300 transition-colors"
                          >
                              <Plus className="w-4 h-4" />
                          </button>
                      </div>

                      <div className="mb-4">
                          <select 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm bg-white"
                              onChange={e => {
                                  handleAddTemplateItems(e.target.value);
                                  e.target.value = ""; // reset
                              }}
                              defaultValue=""
                          >
                              <option value="" disabled>Carregar tarefas de um modelo...</option>
                              {data.checklistTemplates.map(t => (
                                  <option key={t.id} value={t.id}>{t.name} ({t.frequency})</option>
                              ))}
                          </select>
                      </div>

                      {(formData.checklist || []).length > 0 ? (
                          <div className="space-y-2 bg-white p-3 rounded-lg border border-slate-200 shadow-inner max-h-80 overflow-y-auto">
                              {formData.checklist?.map((item, idx) => (
                                  <div key={item.id} className="flex items-start gap-3 p-2 hover:bg-slate-50 rounded group">
                                      <input 
                                          type="checkbox" 
                                          id={`check-${item.id}`}
                                          className="mt-1 rounded text-blue-600 cursor-pointer"
                                          checked={!!item.isChecked}
                                          onChange={() => toggleChecklistItem(item.id)}
                                      />
                                      <label htmlFor={`check-${item.id}`} className="flex-1 cursor-pointer flex flex-col">
                                          <span className={`text-sm ${item.isChecked ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                                              {item.task}
                                          </span>
                                          {item.frequency && (
                                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">{item.frequency}</span>
                                          )}
                                      </label>
                                      <button 
                                          onClick={() => {
                                              const updated = (formData.checklist || []).filter(i => i.id !== item.id);
                                              setFormData({...formData, checklist: updated});
                                          }}
                                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity"
                                      >
                                          <Trash2 className="w-3 h-3" />
                                      </button>
                                  </div>
                              ))}
                              
                              <div className="pt-3 mt-2 border-t border-slate-100 flex justify-between items-center">
                                  <span className="text-[10px] text-slate-400 font-medium">
                                      {formData.checklist?.filter(i => i.isChecked).length} de {formData.checklist?.length} tarefas concluídas
                                  </span>
                                  <button 
                                      onClick={() => setFormData({...formData, checklist: []})}
                                      className="text-[10px] text-red-500 hover:text-red-700 font-bold uppercase tracking-wider"
                                  >
                                      Limpar Tudo
                                  </button>
                              </div>
                          </div>
                      ) : (
                          <div className="text-center py-8 border-2 border-dashed border-slate-200 rounded-lg bg-white/50">
                              <ListChecks className="w-10 h-10 text-slate-200 mx-auto mb-2" />
                              <p className="text-xs text-slate-400">Nenhum procedimento selecionado. Escolha uma periodicidade acima ou um modelo.</p>
                          </div>
                      )}
                  </div>

                  {/* Technical Report Section */}
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                      <div className="flex justify-between items-center mb-2">
                          <h4 className="font-bold text-slate-700 text-sm">Laudo Técnico</h4>
                          <button 
                              onClick={handleGenerateReport}
                              disabled={aiLoading}
                              className="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-bold flex items-center gap-1 hover:bg-purple-200 transition-colors"
                          >
                              {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                              Gerar com IA
                          </button>
                      </div>
                      <div className="space-y-3">
                          <textarea 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm h-20"
                              placeholder="Defeito observado (entrada para IA)..."
                              value={formData.defectObs || ''}
                              onChange={e => setFormData({...formData, defectObs: e.target.value})}
                          />
                          <textarea 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm h-32 font-mono bg-white"
                              placeholder="Laudo técnico final..."
                              value={formData.technicalReport || ''}
                              onChange={e => setFormData({...formData, technicalReport: e.target.value})}
                          />
                      </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Técnico Responsável</label>
                          <select
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={formData.technicianId || ''}
                              onChange={e => setFormData({...formData, technicianId: e.target.value})}
                          >
                              <option value="">Selecione o Técnico</option>
                              {data.systemUsers.filter(t => t.active && t.role === 'technician').map(t => (
                                  <option key={t.id} value={t.id}>{t.name}</option>
                              ))}
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Observações Gerais</label>
                          <textarea 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm h-[38px] resize-none overflow-hidden"
                              style={{minHeight: '38px'}}
                              value={formData.generalObs || ''}
                              onChange={e => setFormData({...formData, generalObs: e.target.value})}
                              placeholder="Acesso, cuidados..."
                          />
                      </div>
                  </div>

                  {/* Photo Evidence Section */}
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                      <div className="flex justify-between items-center mb-3">
                          <h4 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                              <Camera className="w-4 h-4" /> Evidências Fotográficas
                          </h4>
                      </div>
                      
                      <div className="mb-4">
                          <label className="cursor-pointer group block w-full border-2 border-dashed border-slate-300 rounded-xl p-4 text-center hover:border-blue-400 hover:bg-blue-50 transition-all">
                              <input 
                                  type="file" 
                                  accept="image/*"
                                  capture="environment" // Prefer rear camera on mobile
                                  className="hidden" 
                                  onChange={handlePhotoUpload}
                              />
                              <div className="flex flex-col items-center justify-center text-slate-500 group-hover:text-blue-600">
                                  <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-2">
                                      <Camera className="w-6 h-6" />
                                  </div>
                                  <span className="font-bold text-sm">Tirar Foto ou Carregar da Galeria</span>
                                  <span className="text-xs opacity-70">Toque aqui para abrir a câmera</span>
                              </div>
                          </label>
                      </div>
                      
                      {(formData.photos || []).length === 0 ? (
                          <div className="text-center py-2 text-slate-400 text-xs italic">
                              Nenhuma foto anexada.
                          </div>
                      ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {(formData.photos || []).map((photo) => (
                                  <div key={photo.id} className="bg-white p-2 rounded-lg border border-slate-200 shadow-sm flex gap-3">
                                      <div className="w-20 h-20 shrink-0 bg-slate-100 rounded-md overflow-hidden border border-slate-100 relative">
                                          <img src={photo.url} alt="Evidência" className="w-full h-full object-cover" />
                                      </div>
                                      <div className="flex-1 flex flex-col justify-between">
                                          <input 
                                              className="w-full text-xs border-b border-slate-200 pb-1 outline-none focus:border-blue-400 placeholder:text-slate-400"
                                              placeholder="Descrição da foto..."
                                              value={photo.description || ''}
                                              onChange={(e) => updatePhotoDescription(photo.id, e.target.value)}
                                          />
                                          <div className="flex justify-between items-end mt-2">
                                              <span className="text-[10px] text-slate-400">{new Date(photo.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                                              <button 
                                                  onClick={() => removePhoto(photo.id)}
                                                  className="text-red-400 hover:text-red-600 p-1"
                                                  title="Remover foto"
                                              >
                                                  <Trash2 className="w-3 h-3" />
                                              </button>
                                          </div>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>

                  {/* Items Used */}
                  <div className="space-y-6">
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <h4 className="font-bold text-slate-700 text-sm mb-3 flex items-center gap-2">
                              <Package className="w-4 h-4" /> Peças / Produtos Utilizados
                          </h4>
                          <div className="flex gap-2 mb-3">
                             <select className="flex-1 border border-slate-300 rounded-lg p-2 text-sm bg-white" id="productSelect">
                                <option value="">Adicionar Produto...</option>
                                {data.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                             </select>
                             <button 
                                onClick={() => {
                                    const select = document.getElementById('productSelect') as HTMLSelectElement;
                                    const product = data.products.find(p => p.id === select.value);
                                    if (product) addItem('product', product);
                                }}
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm font-medium"
                             >
                                 <Plus className="w-4 h-4" /> Adicionar
                             </button>
                          </div>
                          
                          {formData.usedProducts && formData.usedProducts.length > 0 ? (
                        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto no-scrollbar">
                            <table className="w-full text-sm text-left min-w-[500px]">
                                      <thead className="bg-slate-100 text-slate-600">
                                          <tr>
                                              <th className="p-2 pl-3 font-medium">Item</th>
                                              <th className="p-2 text-center font-medium w-20">Qtd</th>
                                              <th className="p-2 text-right font-medium w-24">Unit.</th>
                                              <th className="p-2 text-right font-medium w-24">Total</th>
                                              <th className="p-2 w-10"></th>
                                          </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                          {formData.usedProducts.map((p, idx) => (
                                              <tr key={idx}>
                                                  <td className="p-2 pl-3">{p.name}</td>
                                                  <td className="p-2 text-center">{p.quantity}</td>
                                                  <td className="p-2 text-right">R$ {p.unitPrice.toFixed(2)}</td>
                                                  <td className="p-2 text-right font-bold text-slate-700">R$ {(p.quantity * p.unitPrice).toFixed(2)}</td>
                                                  <td className="p-2 text-center">
                                                      <button 
                                                          onClick={() => {
                                                              const newProducts = [...(formData.usedProducts || [])];
                                                              newProducts.splice(idx, 1);
                                                              setFormData({...formData, usedProducts: newProducts});
                                                          }}
                                                          className="text-red-400 hover:text-red-600"
                                                          title="Remover item"
                                                      >
                                                          <Trash2 className="w-4 h-4" />
                                                      </button>
                                                  </td>
                                              </tr>
                                          ))}
                                      </tbody>
                                  </table>
                              </div>
                          ) : (
                              <p className="text-xs text-slate-400 italic text-center py-4 border border-dashed border-slate-300 rounded-lg">Nenhuma peça ou produto adicionado.</p>
                          )}
                      </div>

                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <h4 className="font-bold text-slate-700 text-sm mb-3 flex items-center gap-2">
                              <Wrench className="w-4 h-4" /> Serviços Executados
                          </h4>
                          <div className="flex gap-2 mb-3">
                             <select className="flex-1 border border-slate-300 rounded-lg p-2 text-sm bg-white" id="serviceSelect">
                                <option value="">Adicionar Serviço...</option>
                                {data.services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                             </select>
                             <button 
                                onClick={() => {
                                    const select = document.getElementById('serviceSelect') as HTMLSelectElement;
                                    const service = data.services.find(s => s.id === select.value);
                                    if (service) addItem('service', service);
                                }}
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm font-medium"
                             >
                                 <Plus className="w-4 h-4" /> Adicionar
                             </button>
                          </div>

                          {formData.usedServices && formData.usedServices.length > 0 ? (
                        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto no-scrollbar">
                            <table className="w-full text-sm text-left min-w-[500px]">
                                      <thead className="bg-slate-100 text-slate-600">
                                          <tr>
                                              <th className="p-2 pl-3 font-medium">Serviço</th>
                                              <th className="p-2 text-center font-medium w-20">Qtd</th>
                                              <th className="p-2 text-right font-medium w-24">Unit.</th>
                                              <th className="p-2 text-right font-medium w-24">Total</th>
                                              <th className="p-2 w-10"></th>
                                          </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                          {formData.usedServices.map((s, idx) => (
                                              <tr key={idx}>
                                                  <td className="p-2 pl-3">{s.name}</td>
                                                  <td className="p-2 text-center">{s.quantity}</td>
                                                  <td className="p-2 text-right">R$ {s.unitPrice.toFixed(2)}</td>
                                                  <td className="p-2 text-right font-bold text-slate-700">R$ {(s.quantity * s.unitPrice).toFixed(2)}</td>
                                                  <td className="p-2 text-center">
                                                      <button 
                                                          onClick={() => {
                                                              const newServices = [...(formData.usedServices || [])];
                                                              newServices.splice(idx, 1);
                                                              setFormData({...formData, usedServices: newServices});
                                                          }}
                                                          className="text-red-400 hover:text-red-600"
                                                          title="Remover item"
                                                      >
                                                          <Trash2 className="w-4 h-4" />
                                                      </button>
                                                  </td>
                                              </tr>
                                          ))}
                                      </tbody>
                                  </table>
                              </div>
                          ) : (
                              <p className="text-xs text-slate-400 italic text-center py-4 border border-dashed border-slate-300 rounded-lg">Nenhum serviço adicionado.</p>
                          )}
                      </div>
                  </div>

                  {/* TOTALS SUMMARY SECTION */}
                  <div className="flex justify-end">
                      <div className="w-full md:w-1/2 lg:w-1/3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                          <div className="space-y-2">
                              <div className="flex justify-between text-sm text-slate-600">
                                  <span>Total de Produtos</span>
                                  <span className="font-medium">R$ {currentProductsTotal.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between text-sm text-slate-600">
                                  <span>Total Serviços / Mão de Obra</span>
                                  <span className="font-medium">R$ {currentServicesTotal.toFixed(2)}</span>
                              </div>
                              <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                                  <span className="font-bold text-slate-800">Valor Total</span>
                                  <span className="text-xl font-bold text-emerald-600">R$ {currentTotal.toFixed(2)}</span>
                              </div>
                          </div>
                      </div>
                  </div>

                  {/* Signature Validation */}
                  <div className={`border-t border-slate-100 pt-6 ${formData.status !== OSStatus.FINALIZADA ? 'opacity-50 hover:opacity-100 transition-opacity' : ''}`}>
                      <div className="flex items-center gap-2 mb-4">
                          <h4 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                              <CheckSquare className="w-4 h-4" /> Validação e Encerramento
                          </h4>
                          {formData.status !== OSStatus.FINALIZADA && (
                              <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" /> Obrigatório apenas para FINALIZAR
                              </span>
                          )}
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Client Side */}
                          <div className="flex flex-col gap-3">
                              <div className="h-20 flex flex-col justify-end pb-1">
                                  <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Responsável (Cliente)</label>
                                  <input 
                                      className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                                      value={formData.clientSignatureName || ''}
                                      onChange={e => setFormData({...formData, clientSignatureName: e.target.value})}
                                      placeholder="Digite o nome de quem assinou"
                                  />
                              </div>
                              <SignaturePad 
                                  label="Assinatura do Cliente"
                                  initialSignature={formData.clientSignature}
                                  onSave={(sig) => setFormData({...formData, clientSignature: sig})}
                              />
                          </div>

                          {/* Technician Side */}
                          <div className="flex flex-col gap-3">
                              <div className="h-20 flex items-end justify-end pb-1">
                                  {selectedTechnician?.signatureUrl && !formData.technicianSignature && (
                                      <button 
                                          onClick={() => setFormData({...formData, technicianSignature: selectedTechnician.signatureUrl})}
                                          className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg font-medium hover:bg-blue-100 border border-blue-200 flex items-center gap-2 transition-colors"
                                      >
                                          <Download className="w-3 h-3" /> Usar Assinatura do Perfil
                                      </button>
                                  )}
                              </div>
                              <SignaturePad 
                                  label="Assinatura do Técnico"
                                  initialSignature={formData.technicianSignature}
                                  onSave={(sig) => setFormData({...formData, technicianSignature: sig})}
                              />
                          </div>
                      </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                      <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancelar</button>
                      <button 
                        onClick={handleSave} 
                        disabled={saving}
                        className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 flex items-center gap-2 shadow-lg shadow-blue-200 disabled:opacity-50"
                      >
                          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          {formData.status === OSStatus.FINALIZADA ? 'Finalizar e Salvar' : 'Salvar Rascunho'}
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  if (viewMode === 'details' && editingId) {
    const os = data.serviceOrders.find(o => o.id === editingId);
    if (!os) return null;
    const client = data.clients.find(c => c.id === os.clientId);
    const equipment = data.equipments.find(e => e.id === os.equipmentId);
    const technician = data.technicians.find(t => t.id === os.technicianId);

    // Calculate live totals for display
    const currentProductsTotal = (os.usedProducts || []).reduce((acc, p) => acc + (p.quantity * p.unitPrice), 0);
    const currentServicesTotal = (os.usedServices || []).reduce((acc, s) => acc + (s.quantity * s.unitPrice), 0);
    const currentTotal = currentProductsTotal + currentServicesTotal;

    const exportToPDF = () => {
        const doc = new jsPDF() as any;
        const pageWidth = doc.internal.pageSize.getWidth();
        const margin = 15;

        // Header
        if (data.settings.companyLogo) {
            doc.addImage(data.settings.companyLogo, 'PNG', margin, 10, 30, 20);
        }
        
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text((data.settings.companyTradeName || data.settings.companyName).toUpperCase(), 50, 15);

        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text(`ORDEM DE SERVIÇO #${os.id.slice(0, 10)}`, pageWidth - margin, 15, { align: 'right' });
        
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text(`Data: ${new Date(os.openDate).toLocaleDateString()}`, pageWidth - margin, 20, { align: 'right' });

        doc.setLineWidth(0.5);
        doc.line(margin, 35, pageWidth - margin, 35);

        // Client & Equipment Info
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('DADOS DO CLIENTE', margin, 45);
        doc.text('EQUIPAMENTO', pageWidth / 2 + 5, 45);

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(`Nome: ${client?.name || 'N/A'}`, margin, 52);
        doc.text(`Doc: ${client?.document || 'N/A'}`, margin, 57);
        doc.text(`Endereço: ${client?.address || 'N/A'}`, margin, 62, { maxWidth: pageWidth/2 - 20 });

        doc.text(`Nome: ${equipment?.name || 'N/A'}`, pageWidth / 2 + 5, 52);
        doc.text(`Marca/Mod: ${equipment?.brand || ''} ${equipment?.model || ''}`, pageWidth / 2 + 5, 57);
        doc.text(`S/N: ${equipment?.serialNumber || 'N/A'} | BTUs: ${equipment?.btu || 'N/A'}`, pageWidth / 2 + 5, 62);

        // Service Info
        doc.setFont('helvetica', 'bold');
        doc.text('DETALHES DO SERVIÇO', margin, 80);
        doc.setFont('helvetica', 'normal');
        doc.text(`Tipo: ${os.type}`, margin, 87);
        doc.text(`Status: ${os.status}`, margin + 50, 87);
        doc.text(`Técnico: ${technician?.name || 'Não atribuído'}`, margin + 100, 87);

        // Description
        doc.setFont('helvetica', 'bold');
        doc.text('SOLICITAÇÃO / DEFEITO:', margin, 100);
        doc.setFont('helvetica', 'normal');
        doc.text(os.description || '', margin, 105, { maxWidth: pageWidth - 2 * margin });

        // Report
        if (os.technicalReport) {
            doc.setFont('helvetica', 'bold');
            doc.text('LAUDO TÉCNICO:', margin, 125);
            doc.setFont('helvetica', 'normal');
            doc.text(os.technicalReport, margin, 130, { maxWidth: pageWidth - 2 * margin });
        }

        let currentY = os.technicalReport ? 160 : 130;

        // Checklist
        if (os.checklist && os.checklist.length > 0) {
            doc.setFont('helvetica', 'bold');
            doc.text('CHECKLIST DE PROCEDIMENTOS:', margin, currentY);
            
            const checklistRows = os.checklist.map(item => [
                item.isChecked ? '[ X ]' : '[   ]',
                item.task,
                item.frequency || '-'
            ]);

            autoTable(doc, {
                startY: currentY + 5,
                head: [['Status', 'Tarefa', 'Frequência']],
                body: checklistRows,
                theme: 'grid',
                styles: { fontSize: 8 },
                headStyles: { fillStyle: [40, 40, 40] },
                margin: { left: margin, right: margin }
            });
            currentY = (doc as any).lastAutoTable.finalY + 15;
        }

        // Table Products/Services
        if ((os.usedProducts?.length || 0) > 0 || (os.usedServices?.length || 0) > 0) {
            if (currentY > pageWidth - 40) { doc.addPage(); currentY = 20; }
            doc.setFont('helvetica', 'bold');
            doc.text('MATERIAIS E SERVIÇOS:', margin, currentY);

            const itemsRows = [
                ...(os.usedProducts || []).map(p => [p.name, 'Produto', p.quantity.toString(), `R$ ${p.unitPrice.toFixed(2)}`, `R$ ${(p.quantity * p.unitPrice).toFixed(2)}`]),
                ...(os.usedServices || []).map(s => [s.name, 'Serviço', s.quantity.toString(), `R$ ${s.unitPrice.toFixed(2)}`, `R$ ${(s.quantity * s.unitPrice).toFixed(2)}`]),
            ];

            autoTable(doc, {
                startY: currentY + 5,
                head: [['Descrição', 'Tipo', 'Qtd', 'Unitário', 'Subtotal']],
                body: itemsRows,
                theme: 'striped',
                styles: { fontSize: 8 },
                foot: [['', '', '', 'TOTAL', `R$ ${currentTotal.toFixed(2)}`]],
                footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' }
            });
            currentY = (doc as any).lastAutoTable.finalY + 30;
        }

        // Signatures
        if (currentY > pageWidth - 50) { doc.addPage(); currentY = 30; }
        
        doc.setLineWidth(0.2);
        doc.line(margin, currentY + 15, margin + 80, currentY + 15);
        doc.text(os.clientSignatureName || client?.name || '', margin + 40, currentY + 20, { align: 'center' });
        doc.setFontSize(7);
        doc.text('Assinatura do Cliente', margin + 40, currentY + 24, { align: 'center' });

        doc.line(pageWidth - margin - 80, currentY + 15, pageWidth - margin, currentY + 15);
        doc.setFontSize(9);
        doc.text(technician?.name || 'Técnico Responsável', pageWidth - margin - 40, currentY + 20, { align: 'center' });
        doc.setFontSize(7);
        doc.text('Assinatura do Técnico', pageWidth - margin - 40, currentY + 24, { align: 'center' });

        // Add real signatures if exist
        if (os.clientSignature) {
            try { doc.addImage(os.clientSignature, 'PNG', margin + 15, currentY - 5, 50, 18); } catch(e) {}
        }
        if (os.technicianSignature) {
            try { doc.addImage(os.technicianSignature, 'PNG', pageWidth - margin - 65, currentY - 5, 50, 18); } catch(e) {}
        }

        doc.save(`OS-${os.id.slice(0, 8)}.pdf`);
    };

    return (
        <div className="max-w-4xl mx-auto pb-20">
            <div className="flex items-center justify-between mb-6 print:hidden">
                <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                    <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                </button>
                <div className="flex gap-3">
                    <button 
                        onClick={() => handleEdit(os)}
                        className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg hover:bg-slate-50 font-medium"
                    >
                        <PenTool className="w-4 h-4" /> Editar
                    </button>
                    <button 
                        onClick={exportToPDF}
                        className="flex items-center gap-2 px-4 py-2 border border-blue-200 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 font-bold"
                    >
                        <Download className="w-4 h-4" /> Exportar PDF
                    </button>
                    <button 
                        onClick={() => window.print()}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 font-bold"
                    >
                        <Printer className="w-4 h-4" /> Imprimir OS
                    </button>
                </div>
            </div>

            <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 print:shadow-none print:border-none print:p-0">
                {/* Header */}
                <div className="flex justify-between items-start border-b-2 border-slate-800 pb-6 mb-6">
                    <div className="flex gap-4 items-center">
                        {data.settings.companyLogo ? (
                             <img src={data.settings.companyLogo} className="h-16 w-auto object-contain" alt="Logo" />
                        ) : (
                             <div className="w-16 h-16 bg-slate-100 rounded flex items-center justify-center">
                                 <Wrench className="w-8 h-8 text-slate-400" />
                             </div>
                        )}
                        <div>
                            <h1 className="text-xl font-bold uppercase">{data.settings.companyTradeName || data.settings.companyName}</h1>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-1">Ordem de Serviço</div>
                        <div className="text-2xl font-black text-slate-800 font-mono">#{os.id.slice(0, 10)}</div>
                        <div className="text-xs text-slate-400 mt-1">{new Date(os.openDate).toLocaleDateString()} {new Date(os.openDate).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                    </div>
                </div>

                {/* Primary Info Grid */}
                <div className="grid grid-cols-2 gap-8 mb-8">
                    <div className="space-y-4">
                        <div className="border-l-4 border-blue-500 pl-4">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Cliente / Contratante</h3>
                            <p className="font-bold text-slate-800">{client?.name}</p>
                            <p className="text-sm text-slate-600">{client?.document}</p>
                            <p className="text-sm text-slate-600 mt-1">{client?.address}</p>
                            <p className="text-sm text-slate-600">{client?.phone} • {client?.email}</p>
                        </div>
                        <div className="border-l-4 border-emerald-500 pl-4">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Equipamento</h3>
                            <p className="font-bold text-slate-800">{equipment?.name || 'Equipamento não encontrado'}</p>
                            <p className="text-sm text-slate-600">{equipment?.brand || ''} {equipment?.model || ''} {equipment?.serialNumber ? ` - ${equipment.serialNumber}` : ''}</p>
                            <p className="text-sm text-slate-600">{equipment?.btu || '---'} BTUs</p>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div className="border-l-4 border-amber-500 pl-4">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Serviço</h3>
                            <p className="font-bold text-slate-800">{os.type}</p>
                            <p className="text-sm text-slate-600 font-medium">Status: {os.status}</p>
                            {os.scheduledDate && (
                                <p className="text-sm text-slate-600">Agendado: {new Date(os.scheduledDate).toLocaleDateString()} {new Date(os.scheduledDate).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</p>
                            )}
                        </div>
                        <div className="border-l-4 border-slate-500 pl-4">
                             <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Técnico</h3>
                             <p className="font-bold text-slate-800">{technician?.name || 'Não atribuído'}</p>
                             <p className="text-sm text-slate-600">{technician?.specialty}</p>
                        </div>
                    </div>
                </div>

                {/* Description & Report */}
                <div className="space-y-6 mb-8">
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                        <h3 className="text-xs font-bold text-slate-800 uppercase mb-2">Solicitação / Defeito</h3>
                        <p className="text-sm text-slate-700 leading-relaxed italic">"{os.description}"</p>
                    </div>

                    {os.technicalReport && (
                        <div>
                             <h3 className="text-xs font-bold text-slate-800 uppercase mb-2 border-b pb-1">Laudo Técnico de Execução</h3>
                             <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{os.technicalReport}</p>
                        </div>
                    )}
                </div>

                {/* Checklist Execution */}
                {os.checklist && os.checklist.length > 0 && (
                    <div className="mb-8" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="text-xs font-bold text-slate-800 uppercase mb-4 py-2 border-y border-slate-200 flex justify-between items-center">
                            <span>Checklist de Verificação / Procedimentos realizados</span>
                            <span className="text-[10px] text-slate-400 font-medium">{os.checklist.filter(i => i.isChecked).length} de {os.checklist.length} concluídos</span>
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
                            {os.checklist.map((item, idx) => (
                                <div key={idx} className="flex items-start gap-4 py-1 border-b border-slate-50">
                                    <div className={`mt-0.5 w-4 h-4 border-2 rounded flex items-center justify-center shrink-0 ${item.isChecked ? 'bg-slate-800 border-slate-800' : 'border-slate-300'}`}>
                                        {item.isChecked && <Check className="w-3 h-3 text-white" />}
                                    </div>
                                    <div className="flex flex-col">
                                        <span className={`text-[12px] ${item.isChecked ? 'text-slate-800 font-medium' : 'text-slate-400'}`}>
                                            {item.task}
                                        </span>
                                        {item.frequency && (
                                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">{item.frequency}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Used Items */}
                {((os.usedProducts || []).length > 0 || (os.usedServices || []).length > 0) && (
                    <div className="mb-8" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="text-xs font-bold text-slate-800 uppercase mb-4 border-b pb-2">Resumo de Materiais e Serviços</h3>
                        <table className="w-full text-xs">
                             <thead>
                                 <tr className="bg-slate-50 text-slate-500">
                                     <th className="text-left py-2 px-3">Item / Descrição</th>
                                     <th className="text-center py-2 px-3 w-20">Qtd</th>
                                     <th className="text-right py-2 px-3 w-24">Unitário</th>
                                     <th className="text-right py-2 px-3 w-24">Subtotal</th>
                                 </tr>
                             </thead>
                             <tbody className="divide-y divide-slate-100">
                                 {(os.usedProducts || []).map((p, idx) => (
                                     <tr key={`p-${idx}`}>
                                         <td className="py-2 px-3">{p.name} (Produto)</td>
                                         <td className="py-2 px-3 text-center">{p.quantity}</td>
                                         <td className="py-2 px-3 text-right">R$ {p.unitPrice.toFixed(2)}</td>
                                         <td className="py-2 px-3 text-right font-medium">R$ {(p.quantity * p.unitPrice).toFixed(2)}</td>
                                     </tr>
                                 ))}
                                 {(os.usedServices || []).map((s, idx) => (
                                     <tr key={`s-${idx}`}>
                                         <td className="py-2 px-3">{s.name} (Serviço)</td>
                                         <td className="py-2 px-3 text-center">{s.quantity}</td>
                                         <td className="py-2 px-3 text-right">R$ {s.unitPrice.toFixed(2)}</td>
                                         <td className="py-2 px-3 text-right font-medium">R$ {(s.quantity * s.unitPrice).toFixed(2)}</td>
                                     </tr>
                                 ))}
                             </tbody>
                             <tfoot className="border-t-2 border-slate-800 font-bold">
                                 <tr>
                                     <td colSpan={3} className="text-right py-3 px-3 uppercase tracking-widest text-[10px]">Total Geral</td>
                                     <td className="text-right py-3 px-3 text-sm">R$ {currentTotal.toFixed(2)}</td>
                                 </tr>
                             </tfoot>
                        </table>
                    </div>
                )}

                {/* Signatures */}
                <div className="grid grid-cols-2 gap-12 pt-12" style={{ pageBreakInside: 'avoid' }}>
                    <div className="flex flex-col items-center">
                        <div className="w-full border-t border-slate-400 pt-2 text-center h-24 flex flex-col items-center justify-end relative">
                            {os.clientSignature && (
                                <img src={os.clientSignature} className="h-20 object-contain absolute bottom-10" alt="Assinatura Cliente" />
                            )}
                            <p className="font-bold text-[12px] uppercase">{os.clientSignatureName || client?.name}</p>
                            <p className="text-[10px] text-slate-400">Assinatura do Cliente / Contratante</p>
                        </div>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="w-full border-t border-slate-400 pt-2 text-center h-24 flex flex-col items-center justify-end relative">
                            {os.technicianSignature && (
                                <img src={os.technicianSignature} className="h-20 object-contain absolute bottom-10" alt="Assinatura Técnico" />
                            )}
                            <p className="font-bold text-[12px] uppercase">{technician?.name || 'Técnico Responsável'}</p>
                            <p className="text-[10px] text-slate-400">Assinatura do Técnico</p>
                        </div>
                    </div>
                </div>

                <div className="mt-20 text-[8px] text-slate-300 text-center uppercase tracking-widest">
                    Gerado automaticamente pelo sistema de gestão de ar condicionado em {new Date().toLocaleDateString()}
                </div>
            </div>
        </div>
    );
  }

  return (
    <div className="space-y-6">
        <div className="flex justify-between items-center">
            <div>
                <h2 className="text-xl font-bold text-slate-800">Ordens de Serviço</h2>
                <p className="text-slate-500 text-sm">Gerenciamento de chamados e manutenções</p>
            </div>
            <button 
                onClick={handleNew}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700"
            >
                <Plus className="w-4 h-4" /> Nova OS
            </button>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
                 <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input 
                        className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none"
                        placeholder="Buscar por ID, cliente ou descrição..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                 </div>
                 <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-slate-400" />
                    <select 
                        className="border border-slate-200 rounded-lg p-2 text-sm outline-none"
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value as OSStatus | 'ALL')}
                    >
                        <option value="ALL">Todos os Status</option>
                        {(Object.values(OSStatus) as string[]).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                 </div>
            </div>
        </div>

        <div className="space-y-4">
            {filteredOrders.map(os => {
                const client = data.clients.find(c => c.id === os.clientId);
                const equipment = data.equipments.find(e => e.id === os.equipmentId);
                
                return (
                    <div key={os.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 hover:border-blue-300 transition-all group">
                        <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-50 rounded-lg text-blue-600 font-bold font-mono text-sm">
                                    #{os.id.slice(0, 8)}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">{client?.name || 'Cliente não encontrado'}</h3>
                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                        <MapPin className="w-3 h-3" /> {client?.address || 'Endereço não cadastrado'}
                                    </div>
                                </div>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                                os.status === OSStatus.ABERTA ? 'bg-blue-100 text-blue-700' :
                                os.status === OSStatus.FINALIZADA ? 'bg-emerald-100 text-emerald-700' :
                                'bg-slate-100 text-slate-600'
                            }`}>
                                {os.status}
                            </span>
                        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 pl-14">
            <div>
                <p className="text-xs text-slate-400 uppercase font-bold">Equipamento</p>
                <p className="text-sm text-slate-700">{equipment ? `${equipment.name} (${equipment.model || 'S/M'})` : (os.equipmentId ? `ID: ${os.equipmentId.slice(0,8)}` : 'N/A')}</p>
            </div>
            <div>
                <p className="text-xs text-slate-400 uppercase font-bold">Tipo / Data</p>
                                <div className="flex items-center gap-1 text-sm text-slate-700">
                                    <span>{os.type}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(os.openDate).toLocaleDateString()}</span>
                                </div>
                            </div>
                            <div>
                                <p className="text-xs text-slate-400 uppercase font-bold">Valor Total</p>
                                <p className="text-sm font-bold text-emerald-600">R$ {os.totalValue.toFixed(2)}</p>
                            </div>
                        </div>
                        
                        <div className="pl-14 border-t border-slate-100 pt-3 flex justify-between items-center">
                            <p className="text-sm text-slate-600 italic">"{os.description}"</p>
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => {
                                        setEditingId(os.id);
                                        setViewMode('details');
                                    }} 
                                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                                    title="Visualizar Detalhes / Imprimir"
                                >
                                    <FileText className="w-4 h-4" />
                                </button>
                                <button 
                                    onClick={() => handleEdit(os)}
                                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                    title="Editar"
                                >
                                    <PenTool className="w-4 h-4" />
                                </button>
                                <button 
                                    onClick={() => handleDelete(os.id)} 
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                    title="Excluir"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })}
            {filteredOrders.length === 0 && (
                <div className="text-center py-12 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <Wrench className="w-12 h-12 mx-auto mb-2 opacity-20" />
                    <p>Nenhuma Ordem de Serviço encontrada.</p>
                </div>
            )}
        </div>
    </div>
  );
};
