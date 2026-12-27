
import React, { useState } from 'react';
import { AppData, MaintenancePlan, MaintenanceEvent, ChecklistFrequency, ServiceOrder, OSStatus, OSType } from '../types';
import { Plus, CalendarClock, ArrowRight, CheckCircle2, AlertCircle, FileText, PlayCircle, Archive, Trash2, Pencil } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const PMOCScheduler: React.FC<Props> = ({ data, onUpdate }) => {
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  
  // Form State for New/Edit Plan
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);

  const handleEditPlan = (plan: MaintenancePlan) => {
    setEditingPlanId(plan.id);
    setSelectedClientId(plan.clientId);
    setSelectedEquipmentId(plan.equipmentId);
    setSelectedTemplateId(plan.checklistTemplateId);
    setStartDate(plan.startDate);
    setShowPlanModal(true);
  };

  const handleNewPlan = () => {
    setEditingPlanId(null);
    setSelectedClientId('');
    setSelectedEquipmentId('');
    setSelectedTemplateId('');
    setStartDate(new Date().toISOString().split('T')[0]);
    setShowPlanModal(true);
  };

  // Helper to add months to date
  const addMonths = (date: Date, months: number) => {
    const d = new Date(date);
    d.setMonth(d.getMonth() + months);
    return d;
  };

  const getIntervalMonths = (freq: ChecklistFrequency) => {
    switch (freq) {
      case ChecklistFrequency.MENSAL: return 1;
      case ChecklistFrequency.TRIMESTRAL: return 3;
      case ChecklistFrequency.SEMESTRAL: return 6;
      case ChecklistFrequency.ANUAL: return 12;
      default: return 1;
    }
  };

  const handleSavePlan = () => {
    if (!selectedClientId || !selectedEquipmentId || !selectedTemplateId) {
      alert("Selecione Cliente, Equipamento e Modelo de Checklist.");
      return;
    }

    const template = data.checklistTemplates.find(t => t.id === selectedTemplateId);
    if (!template) return;

    const planId = editingPlanId || Math.random().toString(36).substr(2, 9);
    
    const newPlan: MaintenancePlan = {
      id: planId,
      clientId: selectedClientId,
      equipmentId: selectedEquipmentId,
      checklistTemplateId: selectedTemplateId,
      startDate,
      active: true
    };

    // Generate Events for the next 12 months based on frequency
    const newEvents: MaintenanceEvent[] = [];
    const interval = getIntervalMonths(template.frequency);
    let currentDate = new Date(startDate);
    const endDate = addMonths(new Date(startDate), 12); // Generate for 1 year

    while (currentDate < endDate) {
      newEvents.push({
        id: Math.random().toString(36).substr(2, 9),
        planId: planId,
        dueDate: currentDate.toISOString(),
        status: 'Pending'
      });
      currentDate = addMonths(currentDate, interval);
    }

    let updatedPlans = [...data.maintenancePlans];
    let updatedEvents = [...data.maintenanceEvents];

    if (editingPlanId) {
      updatedPlans = data.maintenancePlans.map(p => p.id === editingPlanId ? newPlan : p);
      // Remove old pending/late events for this plan and replace with new ones
      updatedEvents = data.maintenanceEvents.filter(e => e.planId !== editingPlanId || e.status === 'Generated' || e.status === 'Completed');
      updatedEvents = [...updatedEvents, ...newEvents];
    } else {
      updatedPlans = [...data.maintenancePlans, newPlan];
      updatedEvents = [...data.maintenanceEvents, ...newEvents];
    }

    onUpdate({
      ...data,
      maintenancePlans: updatedPlans,
      maintenanceEvents: updatedEvents
    });

    setShowPlanModal(false);
    setEditingPlanId(null);
  };

  const handleDeletePlan = (planId: string) => {
    if (confirm('Tem certeza que deseja excluir este plano de manutenção? Todas as execuções pendentes vinculadas a este plano também serão removidas.')) {
      onUpdate({
        ...data,
        maintenancePlans: data.maintenancePlans.filter(p => p.id !== planId),
        maintenanceEvents: data.maintenanceEvents.filter(e => e.planId !== planId || e.status === 'Generated')
      });
    }
  };

  const handleGenerateOS = (event: MaintenanceEvent) => {
    const plan = data.maintenancePlans.find(p => p.id === event.planId);
    if (!plan) return;

    const template = data.checklistTemplates.find(t => t.id === plan.checklistTemplateId);
    const equip = data.equipments.find(e => e.id === plan.equipmentId);
    
    if (!template || !equip) return;

    // Create Checkbox snapshots
    const checklistSnapshot = template.items.map(item => ({...item, isChecked: false}));

    const newOS: ServiceOrder = {
      id: Math.random().toString(36).substr(2, 9),
      clientId: plan.clientId,
      equipmentId: plan.equipmentId,
      type: OSType.PREVENTIVA,
      status: OSStatus.ABERTA,
      description: `Manutenção Preventiva (${template.frequency}) - ${template.name}`,
      technicalReport: '',
      defectObs: '',
      generalObs: 'Gerado automaticamente pelo Cronograma PMOC.',
      openDate: new Date().toISOString(),
      scheduledDate: event.dueDate,
      partsCost: 0,
      laborCost: 0,
      totalValue: 0,
      usedProducts: [],
      usedServices: [],
      checklist: checklistSnapshot
    };

    const updatedEvents = data.maintenanceEvents.map(e => 
      e.id === event.id ? { ...e, status: 'Generated' as const, serviceOrderId: newOS.id } : e
    );

    onUpdate({
      ...data,
      serviceOrders: [...data.serviceOrders, newOS],
      maintenanceEvents: updatedEvents
    });
  };

  // Filtered lists
  const activePlans = data.maintenancePlans.filter(p => p.active);
  const pendingEvents = data.maintenanceEvents
    .filter(e => e.status === 'Pending' || e.status === 'Late')
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
         <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <CalendarClock className="w-6 h-6 text-blue-600" /> Cronograma PMOC
            </h2>
            <p className="text-slate-500 text-sm">Gestão de Planos de Manutenção Operação e Controle</p>
         </div>
         <button 
           onClick={handleNewPlan}
           className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700"
         >
            <Plus className="w-4 h-4" /> Criar Novo Plano
         </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
         {/* Left: Active Plans List */}
         <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
               <Archive className="w-5 h-5 text-slate-500" /> Planos Ativos ({activePlans.length})
            </h3>
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
               {activePlans.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-6">Nenhum plano configurado.</p>
               )}
               {activePlans.map(plan => {
                  const equip = data.equipments.find(e => e.id === plan.equipmentId);
                  const client = data.clients.find(c => c.id === plan.clientId);
                  const template = data.checklistTemplates.find(t => t.id === plan.checklistTemplateId);

                  return (
                    <div key={plan.id} className="p-3 border border-slate-100 rounded-lg bg-slate-50 text-sm group relative">
                       <div className="font-bold text-slate-800 pr-8">{equip?.name}</div>
                       <div className="text-xs text-slate-500 mb-1">{client?.name}</div>
                       <div className="flex items-center gap-2 mt-2 pr-12">
                          <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap">
                             {template?.frequency}
                          </span>
                          <span className="text-[10px] text-slate-400">Início: {new Date(plan.startDate).toLocaleDateString()}</span>
                       </div>
                       <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => handleEditPlan(plan)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title="Editar Plano"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={() => handleDeletePlan(plan.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Excluir Plano"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                       </div>
                    </div>
                  );
               })}
            </div>
         </div>

         {/* Right: Timeline / Execution */}
         <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
               <PlayCircle className="w-5 h-5 text-emerald-600" /> Próximas Execuções
            </h3>

            <div className="space-y-4">
               {pendingEvents.length === 0 && (
                  <div className="text-center py-12 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                     <CheckCircle2 className="w-12 h-12 mx-auto mb-3 opacity-20" />
                     <p>Tudo em dia! Nenhuma manutenção pendente.</p>
                  </div>
               )}

               {pendingEvents.map(event => {
                  const plan = data.maintenancePlans.find(p => p.id === event.planId);
                  if (!plan) return null;
                  
                  const equip = data.equipments.find(e => e.id === plan.equipmentId);
                  const client = data.clients.find(c => c.id === plan.clientId);
                  const template = data.checklistTemplates.find(t => t.id === plan.checklistTemplateId);
                  
                  const isLate = new Date(event.dueDate) < new Date();

                  return (
                     <div key={event.id} className="flex flex-col md:flex-row items-center justify-between p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all bg-white group">
                        <div className="flex items-start gap-4 w-full md:w-auto mb-4 md:mb-0">
                           <div className={`flex flex-col items-center justify-center w-14 h-14 rounded-lg font-bold ${isLate ? 'bg-red-100 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
                              <span className="text-lg leading-none">{new Date(event.dueDate).getDate()}</span>
                              <span className="text-[10px] uppercase">{new Date(event.dueDate).toLocaleString('default', { month: 'short' })}</span>
                           </div>
                           <div>
                              <h4 className="font-bold text-slate-800">{equip?.name}</h4>
                              <p className="text-sm text-slate-600">{client?.name}</p>
                              <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                                 <FileText className="w-3 h-3" /> {template?.name}
                                 {isLate && <span className="flex items-center gap-1 text-red-500 font-bold"><AlertCircle className="w-3 h-3" /> Atrasado</span>}
                              </div>
                           </div>
                        </div>

                        <button 
                           onClick={() => handleGenerateOS(event)}
                           className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-lg text-sm font-medium shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                        >
                           Gerar OS <ArrowRight className="w-4 h-4" />
                        </button>
                     </div>
                  );
               })}
            </div>
         </div>
      </div>

      {/* Modal Create Plan */}
      {showPlanModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl">
             <h3 className="text-lg font-bold mb-4">
                {editingPlanId ? 'Editar Plano de Manutenção' : 'Novo Plano de Manutenção'}
             </h3>
             
             <div className="space-y-4">
                <div>
                   <label className="block text-sm font-medium text-slate-700 mb-1">Cliente</label>
                   <select 
                      className="w-full border rounded-lg p-2 text-sm"
                      value={selectedClientId}
                      onChange={e => {
                        setSelectedClientId(e.target.value);
                        setSelectedEquipmentId('');
                      }}
                   >
                      <option value="">Selecione...</option>
                      {data.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                   </select>
                </div>

                <div>
                   <label className="block text-sm font-medium text-slate-700 mb-1">Equipamento</label>
                   <select 
                      className="w-full border rounded-lg p-2 text-sm"
                      value={selectedEquipmentId}
                      onChange={e => setSelectedEquipmentId(e.target.value)}
                      disabled={!selectedClientId}
                   >
                      <option value="">Selecione...</option>
                      {data.equipments
                        .filter(e => e.clientId === selectedClientId)
                        .map(e => <option key={e.id} value={e.id}>{e.name} - {e.model}</option>)}
                   </select>
                </div>

                <div>
                   <label className="block text-sm font-medium text-slate-700 mb-1">Modelo de Checklist (Frequência)</label>
                   <select 
                      className="w-full border rounded-lg p-2 text-sm"
                      value={selectedTemplateId}
                      onChange={e => setSelectedTemplateId(e.target.value)}
                   >
                      <option value="">Selecione...</option>
                      {data.checklistTemplates.map(t => (
                         <option key={t.id} value={t.id}>{t.name} ({t.frequency})</option>
                      ))}
                   </select>
                </div>

                <div>
                   <label className="block text-sm font-medium text-slate-700 mb-1">Data de Início</label>
                   <input 
                      type="date"
                      className="w-full border rounded-lg p-2 text-sm"
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                   />
                </div>
                
                <div className="p-3 bg-blue-50 rounded-lg text-xs text-blue-700 border border-blue-100">
                   Ao salvar, o sistema irá gerar automaticamente as recorrências para os próximos 12 meses baseadas na frequência do modelo escolhido.
                </div>
             </div>

             <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => { setShowPlanModal(false); setEditingPlanId(null); }} className="text-slate-500 hover:text-slate-800 text-sm font-medium">Cancelar</button>
                <button onClick={handleSavePlan} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                    {editingPlanId ? 'Salvar Alterações' : 'Criar Plano'}
                </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};
