
import React, { useState } from 'react';
import { AppData, Equipment } from '../types';
import { Plus, QrCode, ListChecks, Loader2, Printer, X, Building2, ArrowLeft, Save, Trash2, Pencil } from 'lucide-react';
import { generatePMOCSchedule } from '../services/geminiService';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const EquipmentManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [pmocContent, setPmocContent] = useState<string>('');
  const [isEditingPmoc, setIsEditingPmoc] = useState(false);
  const [loadingPmoc, setLoadingPmoc] = useState(false);

  // Print State
  const [printingEquipment, setPrintingEquipment] = useState<Equipment | null>(null);

  // Form State
  const [newEquip, setNewEquip] = useState<Partial<Equipment>>({});

  const handleNew = () => {
      setNewEquip({});
      setViewMode('form');
  };

  const handleEdit = (equip: Equipment) => {
      setNewEquip(equip);
      setViewMode('form');
  };

  const handleSave = () => {
    if (!newEquip.name || !newEquip.clientId) {
        alert('Nome e Cliente são obrigatórios.');
        return;
    }
    
    if (newEquip.id) {
        // Update existing
        onUpdate({
            ...data,
            equipments: data.equipments.map(e => e.id === newEquip.id ? newEquip as Equipment : e)
        });
    } else {
        // Create new
        const id = Math.random().toString(36).substr(2, 9);
        
        // Use configured domain if available, otherwise fallback to current window location
        const baseUrl = data.settings.qrCodeDomain 
          ? (data.settings.qrCodeDomain.endsWith('/') ? data.settings.qrCodeDomain : data.settings.qrCodeDomain + '/')
          : window.location.href.split('?')[0];
          
        const actionUrl = `${baseUrl}?portal=true&id=${id}`;
        const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(actionUrl)}&ecc=H`;

        const equip: Equipment = {
          id,
          clientId: newEquip.clientId!,
          name: newEquip.name!,
          brand: newEquip.brand || '',
          model: newEquip.model || '',
          btu: Number(newEquip.btu) || 9000,
          serialNumber: newEquip.serialNumber || '',
          installDate: new Date().toISOString(),
          qrCodeUrl,
        };

        onUpdate({
          ...data,
          equipments: [...data.equipments, equip]
        });
    }
    
    setViewMode('list');
    setNewEquip({});
  };

  const handleGeneratePMOC = async (equip: Equipment) => {
    setSelectedEquipment(equip);
    setIsEditingPmoc(false);
    if (equip.pmocPlan) {
      setPmocContent(equip.pmocPlan);
    } else {
      setLoadingPmoc(true);
      const plan = await generatePMOCSchedule(equip.model || 'Ar Condicionado Split', equip.btu, data.settings.geminiApiKey);
      setPmocContent(plan);
      setLoadingPmoc(false);
    }
  };

  const handleSavePmoc = () => {
    if (!selectedEquipment) return;
    
    const updatedEquipments = data.equipments.map(e => 
      e.id === selectedEquipment.id ? { ...e, pmocPlan: pmocContent } : e
    );
    
    onUpdate({
      ...data,
      equipments: updatedEquipments
    });
    
    setIsEditingPmoc(false);
    alert('Plano PMOC salvo com sucesso!');
  };

  const handlePrintQR = (equip: Equipment) => {
    setPrintingEquipment(equip);
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja excluir este equipamento? Esta ação não pode ser desfeita.')) {
      onUpdate({
        ...data,
        equipments: data.equipments.filter(e => e.id !== id)
      });
    }
  };

  const triggerSystemPrint = () => {
    setTimeout(() => {
      window.print();
    }, 100);
  };

  if (viewMode === 'form') {
      return (
        <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-6">
                <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                    <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                </button>
                <h2 className="text-xl font-bold text-slate-800">
                    {newEquip.id ? 'Editar Equipamento' : 'Novo Equipamento'}
                </h2>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Cliente *</label>
                    <select 
                        className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                        onChange={e => setNewEquip({...newEquip, clientId: e.target.value})}
                        value={newEquip.clientId || ''}
                    >
                        <option value="">Selecione o Cliente</option>
                        {data.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Equipamento / Local *</label>
                    <input 
                        placeholder="Ex: Split Sala de Reunião" 
                        className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                        onChange={e => setNewEquip({...newEquip, name: e.target.value})}
                        value={newEquip.name || ''}
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Marca</label>
                        <input 
                            placeholder="Ex: Samsung" 
                            className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                            onChange={e => setNewEquip({...newEquip, brand: e.target.value})}
                            value={newEquip.brand || ''}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Modelo</label>
                        <input 
                            placeholder="Ex: AR12" 
                            className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                            onChange={e => setNewEquip({...newEquip, model: e.target.value})}
                            value={newEquip.model || ''}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Capacidade (BTUs)</label>
                        <input 
                            type="number" 
                            placeholder="Ex: 12000" 
                            className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                            onChange={e => setNewEquip({...newEquip, btu: parseInt(e.target.value)})}
                            value={newEquip.btu || ''}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Nº de Série</label>
                        <input 
                            placeholder="Opcional" 
                            className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                            onChange={e => setNewEquip({...newEquip, serialNumber: e.target.value})}
                            value={newEquip.serialNumber || ''}
                        />
                    </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                    <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancelar</button>
                    <button onClick={handleSave} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg shadow-lg hover:bg-blue-700 flex items-center gap-2">
                        <Save className="w-4 h-4" /> Salvar Equipamento
                    </button>
                </div>
            </div>
        </div>
      );
  }

  return (
    <div className="space-y-6">
      {/* Styles for hiding everything else when printing the QR Label */}
      <style>{`
        @media print {
          @page {
            size: auto;
            margin: 0mm;
          }
          body, html {
            visibility: hidden;
            height: 100% !important;
            width: 100% !important;
            overflow: hidden !important;
          }
          #root, main, .overflow-hidden {
            overflow: visible !important;
            height: 100% !important;
          }
          body * {
            visibility: hidden;
          }
          #qr-print-area, #qr-print-area * {
            visibility: visible !important;
          }
          #qr-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 2mm !important;
            background: white !important;
            z-index: 99999 !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            box-shadow: none !important;
          }
          .qr-print-container {
             width: 100% !important;
             max-width: 60mm !important;
             height: auto !important;
             aspect-ratio: 1/1 !important;
             padding: 0 !important;
             box-shadow: none !important;
             border: none !important;
             background: transparent !important;
          }
          .qr-print-text h2 {
             font-size: 12pt !important;
             margin-top: 2mm !important;
             line-height: 1.1 !important;
          }
          .qr-print-text p {
             font-size: 8pt !important;
          }
          img {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="flex justify-between items-center">
         <div>
            <h2 className="text-xl font-bold text-slate-800">Equipamentos & PMOC</h2>
            <p className="text-slate-500 text-sm">Gestão de ativos e planos de manutenção</p>
         </div>
         <button 
           onClick={handleNew}
           className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-blue-700 shadow-sm"
         >
            <Plus className="w-4 h-4" /> Novo Equipamento
         </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {data.equipments.map(equip => {
          const client = data.clients.find(c => c.id === equip.clientId);
          return (
            <div key={equip.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col">
               <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-slate-800">{equip.name}</h3>
                    <p className="text-xs text-slate-500">{equip.brand} - {equip.model} ({equip.btu} BTUs)</p>
                  </div>
                  <div className="relative w-12 h-12 bg-white rounded-lg border border-slate-100 p-0.5">
                      <img src={equip.qrCodeUrl} alt="QR" className="w-full h-full object-contain" />
                  </div>
               </div>
               
               <div className="flex-1 space-y-2 text-sm text-slate-600 mb-4">
                  <p><span className="font-medium text-slate-900">Cliente:</span> {client?.name}</p>
                  <p><span className="font-medium text-slate-900">Serial:</span> {equip.serialNumber}</p>
                  <p><span className="font-medium text-slate-900">Instalado:</span> {new Date(equip.installDate).toLocaleDateString()}</p>
               </div>

               <div className="pt-4 border-t border-slate-100 flex gap-2">
                  <button 
                    onClick={() => handlePrintQR(equip)}
                    className="flex-1 bg-slate-50 hover:bg-slate-100 text-slate-700 py-2 rounded-lg text-xs font-medium border border-slate-200 flex items-center justify-center gap-2"
                  >
                    <QrCode className="w-3 h-3" /> Imprimir QR
                  </button>
                  <button 
                    onClick={() => handleGeneratePMOC(equip)}
                    className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 py-2 rounded-lg text-xs font-medium border border-blue-200 flex items-center justify-center gap-2"
                  >
                    <ListChecks className="w-3 h-3" /> Ver PMOC
                  </button>
                  <button 
                    onClick={() => handleEdit(equip)}
                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg border border-slate-200 transition-colors"
                    title="Editar"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleDelete(equip.id)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors"
                    title="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
               </div>
            </div>
          );
        })}
        {data.equipments.length === 0 && (
            <div className="col-span-full text-center py-12 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                <p>Nenhum equipamento cadastrado.</p>
            </div>
        )}
      </div>

      {/* PMOC Modal (Kept as modal for quick view) */}
      {selectedEquipment && (
         <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-2xl w-full p-0 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
               <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                  <div>
                      <h3 className="text-lg font-bold text-slate-800">Plano de Manutenção (PMOC)</h3>
                      <p className="text-sm text-slate-500">{selectedEquipment.name} - {selectedEquipment.model}</p>
                  </div>
                  <button onClick={() => { setSelectedEquipment(null); setPmocContent(''); setIsEditingPmoc(false); }} className="text-slate-400 hover:text-slate-600">
                      <X className="w-6 h-6" />
                  </button>
               </div>
               <div className="p-6 overflow-y-auto">
                  {loadingPmoc ? (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                      <Loader2 className="w-8 h-8 animate-spin mb-2 text-blue-500" />
                      <p>Gerando plano com IA...</p>
                    </div>
                  ) : (
                    <div className="prose prose-sm max-w-none text-slate-600">
                      {isEditingPmoc ? (
                        <textarea 
                          className="w-full h-[400px] p-4 border border-slate-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                          value={pmocContent}
                          onChange={(e) => setPmocContent(e.target.value)}
                        />
                      ) : (
                        <div className="whitespace-pre-wrap font-sans">{pmocContent || 'Nenhum plano gerado ainda.'}</div>
                      )}
                    </div>
                  )}
               </div>
               <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 font-medium">
                  {!loadingPmoc && pmocContent && (
                    <>
                      {isEditingPmoc ? (
                        <button 
                          onClick={handleSavePmoc}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm flex items-center gap-2 hover:bg-blue-700 shadow-sm"
                        >
                          <Save className="w-4 h-4" /> Salvar Alterações
                        </button>
                      ) : (
                        <button 
                          onClick={() => setIsEditingPmoc(true)}
                          className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 text-sm flex items-center gap-2 hover:bg-slate-50 shadow-sm"
                        >
                          <Pencil className="w-4 h-4" /> Editar Plano
                        </button>
                      )}
                    </>
                  )}
                  <button onClick={() => { setSelectedEquipment(null); setPmocContent(''); setIsEditingPmoc(false); }} className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 text-sm hover:bg-slate-50">
                    Fechar
                  </button>
               </div>
            </div>
         </div>
      )}

      {/* PRINT QR LABEL MODAL */}
      {printingEquipment && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4 backdrop-blur-sm">
           <div className="bg-white rounded-xl max-w-sm w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
               <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 no-print">
                  <h3 className="font-bold text-slate-700 flex items-center gap-2">
                    <Printer className="w-4 h-4" /> Imprimir Etiqueta
                  </h3>
                  <button onClick={() => setPrintingEquipment(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
               </div>

               <div className="p-8 flex flex-col items-center justify-center bg-slate-100" id="qr-print-area">
                  <div className="relative w-64 h-64 bg-white p-2 shadow-sm rounded-xl qr-print-container">
                      <img 
                        src={printingEquipment.qrCodeUrl} 
                        alt="QR Code" 
                        className="w-full h-full object-contain" 
                      />
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[25%] h-[25%] bg-white rounded-lg flex items-center justify-center border-4 border-white shadow-sm overflow-hidden z-10">
                          {data.settings.companyLogo ? (
                            <img src={data.settings.companyLogo} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                                <Building2 className="w-2/3 h-2/3 text-white" />
                            </div>
                          )}
                      </div>
                  </div>
                  <div className="mt-4 text-center qr-print-text">
                      <h2 className="text-lg font-bold text-slate-900 uppercase leading-tight">{printingEquipment.name}</h2>
                      <p className="text-xs text-slate-500 font-mono mt-1">{printingEquipment.id}</p>
                  </div>
               </div>

               <div className="p-4 border-t border-slate-100 flex gap-3 no-print">
                  <button 
                    onClick={() => setPrintingEquipment(null)} 
                    className="flex-1 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium text-sm"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button"
                    onClick={triggerSystemPrint} 
                    className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 flex items-center justify-center gap-2"
                  >
                    <Printer className="w-4 h-4" /> Imprimir
                  </button>
               </div>
           </div>
        </div>
      )}
    </div>
  );
};
