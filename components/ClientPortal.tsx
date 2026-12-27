
import React, { useState, useEffect } from 'react';
import { AppData } from '../types';
import { QrCode, Search, ArrowRight, CheckCircle2, AlertCircle, ThermometerSnowflake, Loader2 } from 'lucide-react';
import { notificationService } from '../services/notificationService';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const ClientPortal: React.FC<Props> = ({ data, onUpdate }) => {
  const [searchId, setSearchId] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestDescription, setRequestDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [hasStartedAutoSearch, setHasStartedAutoSearch] = useState(false);

  // Auto-search if ID is in URL or when data arrives
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    const targetId = urlId || searchId;
    
    if (targetId && data.equipments.length > 0 && !result) {
        if (!urlId) setSearchId(targetId);
        executeSearch(targetId);
    }
    
    if (!hasStartedAutoSearch) {
        setHasStartedAutoSearch(true);
    }
  }, [data.equipments, hasStartedAutoSearch]);

  const handleSearch = () => {
    executeSearch(searchId);
  };

  const executeSearch = (id: string) => {
    setError('');
    setResult(null);
    setShowRequestForm(false);
    setSuccessMessage('');

    if (!id) return;

    // Try finding equipment
    const equip = data.equipments.find(e => e.id.toLowerCase() === id.toLowerCase());
    if (equip) {
        // Find active OS for this equipment
        const activeOS = data.serviceOrders.find(os => os.equipmentId === equip.id && os.status !== 'Finalizada' && os.status !== 'Cancelada');
        setResult({ type: 'equipment', data: equip, activeOS });
        
        // AUTO-OPEN REQUEST FORM if no active OS
        if (!activeOS) {
            setShowRequestForm(true);
        }
        return;
    }

    // Try finding OS
    const os = data.serviceOrders.find(o => o.id.toLowerCase() === id.toLowerCase());
    if (os) {
        const equip = data.equipments.find(e => e.id === os.equipmentId);
        setResult({ type: 'os', data: os, equipment: equip });
        return;
    }

    setError('Nenhum registro encontrado com este ID.');
  };

  const getNextOSId = () => {
    if (data.settings.osNumberingType === 'sequential') {
        const year = new Date().getFullYear();
        const sequence = data.settings.nextOSSequence || 1;
        return `${year}${sequence.toString().padStart(8, '0')}`;
    } else {
        return Math.random().toString(36).substr(2, 9);
    }
  };

  const handleSubmitRequest = async () => {
    if (!requestDescription.trim()) {
        alert("Por favor, descreva o problema.");
        return;
    }

    setIsSubmitting(true);
    
    try {
        const newId = getNextOSId();
        const newOS: any = {
            id: newId,
            clientId: result.data.clientId,
            equipmentId: result.data.id,
            type: 'Corretiva',
            status: 'Aberta',
            description: requestDescription,
            technicalReport: '',
            defectObs: '',
            generalObs: 'Solicitado via Portal do Cliente',
            openDate: new Date().toISOString(),
            usedProducts: [],
            usedServices: [],
            partsCost: 0,
            laborCost: 0,
            totalValue: 0,
            photos: [],
            checklist: []
        };

        let newSettings = data.settings;
        if (data.settings.osNumberingType === 'sequential') {
            newSettings = {
                ...data.settings,
                nextOSSequence: (data.settings.nextOSSequence || 1) + 1
            };
        }

        const newNotification = {
            id: Math.random().toString(36).substr(2, 9),
            title: `Solicitação de Manutenção #${newId}`,
            message: `Cliente solicitou reparo para ${result.data.name}`,
            type: 'warning' as const,
            read: false,
            date: new Date().toISOString()
        };

        onUpdate({
            ...data,
            serviceOrders: [...data.serviceOrders, newOS],
            settings: newSettings,
            notifications: [...data.notifications, newNotification]
        });

        // SEND REAL NOTIFICATION
        notificationService.dispatch(
            data.settings, 
            { 
              ...newNotification, 
              type: 'info' // Notification type in dispatch expects info/success/warning
            }, 
            { email: data.settings.companyEmail, phone: data.settings.companyPhone }
        );

        setSuccessMessage(`Solicitação enviada com sucesso! Protocolo: #${newId}`);
        setShowRequestForm(false);
        setRequestDescription('');
        
        // Refresh view
        setResult({ ...result, activeOS: newOS });
    } catch (err) {
        alert("Erro ao enviar solicitação.");
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto pt-8 pb-24 px-4">
       <div className="text-center mb-8">
          <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
             <QrCode className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Portal do Cliente</h1>
          <p className="text-slate-500 mt-2 text-sm">Simule a leitura de um QR Code de equipamento ou consulte o status de uma OS.</p>
       </div>

       <div className="bg-white p-6 rounded-2xl shadow-xl border border-slate-100">
          <label className="block text-sm font-bold text-slate-700 mb-2">Digite o ID do Equipamento ou da OS</label>
          <div className="flex gap-2 mb-6">
             <input 
                className="flex-1 border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder="Ex: 202400000001 ou ID curto..."
                value={searchId}
                onChange={e => setSearchId(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
             />
             <button 
                onClick={handleSearch}
                className="bg-blue-600 text-white px-6 rounded-lg font-bold hover:bg-blue-700 transition-colors"
             >
                <Search className="w-5 h-5" />
             </button>
          </div>

          {error && (
              <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-3 animate-in slide-in-from-top-2 text-sm">
                  <AlertCircle className="w-5 h-5" />
                  {error}
              </div>
          )}

          {successMessage && (
              <div className="p-4 bg-emerald-50 text-emerald-600 rounded-xl flex items-center gap-3 animate-in slide-in-from-top-2 mb-4 text-sm font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  {successMessage}
              </div>
          )}

          {result && result.type === 'equipment' && (
              <div className="animate-in fade-in slide-in-from-bottom-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4">
                      <div className="flex items-center gap-3 mb-2">
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                              <ThermometerSnowflake className="w-6 h-6 text-blue-500" />
                          </div>
                          <div>
                              <h3 className="font-bold text-slate-800">{result.data.name}</h3>
                              <p className="text-xs text-slate-500">{result.data.brand} - {result.data.model}</p>
                          </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm mt-3">
                          <div className="bg-white p-2 rounded border border-slate-100">
                              <span className="text-xs text-slate-400 block">Serial</span>
                              <span className="font-mono text-xs">{result.data.serialNumber || 'N/A'}</span>
                          </div>
                          <div className="bg-white p-2 rounded border border-slate-100">
                              <span className="text-xs text-slate-400 block">Instalação</span>
                              <span className="text-xs">{new Date(result.data.installDate).toLocaleDateString()}</span>
                          </div>
                      </div>
                  </div>

                  {result.activeOS ? (
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                          <h4 className="font-bold text-amber-800 text-sm mb-1 flex items-center gap-2">
                              <AlertCircle className="w-4 h-4" /> Manutenção em Andamento
                          </h4>
                          <p className="text-xs text-amber-700 mb-2">Existe uma ordem de serviço aberta para este equipamento.</p>
                          <div className="bg-white/50 p-2 rounded text-sm">
                              <p className="font-bold">OS #{result.activeOS.id}</p>
                              <p className="text-slate-600 font-medium">{result.activeOS.status}</p>
                          </div>
                      </div>
                  ) : (
                      <>
                        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl mb-4">
                            <h4 className="font-bold text-emerald-800 text-sm mb-1 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4" /> Equipamento Operante
                            </h4>
                            <p className="text-xs text-emerald-700">Nenhuma manutenção pendente registrada no momento.</p>
                        </div>

                        {!showRequestForm ? (
                            <button 
                                onClick={() => setShowRequestForm(true)}
                                className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-900 transition-colors"
                            >
                                Solicitar Manutenção <ArrowRight className="w-4 h-4" />
                            </button>
                        ) : (
                            <div className="p-4 border-2 border-blue-100 rounded-xl bg-blue-50 mt-4">
                                <h4 className="font-bold text-blue-800 text-sm mb-3">O que está acontecendo?</h4>
                                <textarea 
                                    className="w-full border border-blue-200 rounded-lg p-3 text-sm h-32 mb-4 outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                                    placeholder="Descreva brevemente o problema. Onde o equipamento está? O que ele está apresentando?"
                                    value={requestDescription}
                                    onChange={e => setRequestDescription(e.target.value)}
                                />
                                <div className="flex flex-col gap-3">
                                    <button 
                                        disabled={isSubmitting}
                                        onClick={handleSubmitRequest}
                                        className="w-full bg-blue-600 text-white px-4 py-4 rounded-xl font-bold text-base hover:bg-blue-700 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                                    >
                                        {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
                                        {isSubmitting ? 'Enviando...' : 'Enviar Solicitação'}
                                    </button>
                                    <button 
                                        disabled={isSubmitting}
                                        onClick={() => setShowRequestForm(false)}
                                        className="w-full px-4 py-3 text-sm font-bold text-slate-500 hover:text-slate-700 active:bg-slate-100 rounded-xl"
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            </div>
                        )}
                      </>
                  )}
              </div>
          )}

          {result && result.type === 'os' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 space-y-4">
                  <div className="bg-white border-l-4 border-blue-500 shadow-sm p-4 rounded-r-xl">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-xs text-slate-400 uppercase font-bold">Ordem de Serviço</p>
                              <h3 className="text-xl font-bold text-slate-800">#{result.data.id}</h3>
                          </div>
                          <span className="bg-slate-100 px-3 py-1 rounded-full text-xs font-bold text-slate-600">{result.data.status}</span>
                      </div>
                      <p className="text-sm text-slate-600 mt-2">"{result.data.description}"</p>
                  </div>

                  {result.equipment && (
                      <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <ThermometerSnowflake className="w-5 h-5 text-slate-400" />
                          <div className="text-sm">
                              <p className="font-bold text-slate-700">{result.equipment.name}</p>
                              <p className="text-slate-500">{result.equipment.model}</p>
                          </div>
                      </div>
                  )}

                  <div className="text-xs text-center text-slate-400 mt-4">
                      <p>Última atualização: {new Date().toLocaleString()}</p>
                  </div>
              </div>
          )}
       </div>
    </div>
  );
};
