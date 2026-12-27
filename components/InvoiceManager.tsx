
import React, { useState, useMemo } from 'react';
import { AppData, Invoice, Client, FinancialTransaction } from '../types';
import { Plus, Search, Filter, Printer, ArrowLeft, Save, FileText, AlertTriangle, CheckCircle2, X, Building2, Barcode, UploadCloud, Loader2 } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const InvoiceManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form' | 'print'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [printingInvoice, setPrintingInvoice] = useState<Invoice | null>(null);
  
  // Transmission state simulation
  const [transmittingId, setTransmittingId] = useState<string | null>(null);

  // MEI Limit Logic
  const currentYear = new Date().getFullYear();
  const meiLimit = 81000;
  
  const annualRevenue = useMemo(() => {
      return data.invoices
          .filter(inv => new Date(inv.issueDate).getFullYear() === currentYear && inv.status !== 'Cancelada')
          .reduce((acc, inv) => acc + inv.value, 0);
  }, [data.invoices, currentYear]);

  const usagePercentage = (annualRevenue / meiLimit) * 100;
  
  // Form State
  const [formData, setFormData] = useState<Partial<Invoice>>({
      status: 'Emitida',
      issueDate: new Date().toISOString().split('T')[0],
      series: 'NFS-e',
      value: 0
  });
  const [createFinancialRecord, setCreateFinancialRecord] = useState(true);

  // Helpers
  const getClientName = (id: string) => data.clients.find(c => c.id === id)?.name || 'Cliente Removido';

  const handleNew = () => {
      const nextNum = (data.settings.nextInvoiceNumber || 1);
      setFormData({
          id: Math.random().toString(36).substr(2, 9),
          number: nextNum,
          series: 'NFS-e',
          issueDate: new Date().toISOString().split('T')[0],
          status: 'Emitida',
          value: 0,
          description: '',
          clientId: '',
          serviceCode: '14.01 - Lubrificação, limpeza, lustração, revisão, carga e recarga',
          verificationCode: Math.random().toString(36).substring(2, 10).toUpperCase()
      });
      setCreateFinancialRecord(true);
      setViewMode('form');
  };

  const handleSave = () => {
      if (!formData.clientId || !formData.description || !formData.value) {
          alert("Preencha Cliente, Descrição e Valor.");
          return;
      }

      const newInvoice: Invoice = formData as Invoice;
      
      // Update Invoice List
      const updatedInvoices = [newInvoice, ...data.invoices];
      
      // Update Settings (Next Number)
      const updatedSettings = {
          ...data.settings,
          nextInvoiceNumber: (newInvoice.number || 0) + 1
      };

      let updatedFinancials = data.financialTransactions;

      // Create Financial Record if requested
      if (createFinancialRecord && newInvoice.status !== 'Cancelada') {
          const newTransaction: FinancialTransaction = {
              id: Math.random().toString(36).substr(2, 9),
              date: newInvoice.issueDate,
              description: `NF nº ${newInvoice.number} - ${getClientName(newInvoice.clientId)}`,
              amount: newInvoice.value,
              type: 'income',
              category: 'Nota Fiscal',
              status: 'pending',
              relatedClientId: newInvoice.clientId
          };
          updatedFinancials = [...updatedFinancials, newTransaction];
      }

      onUpdate({
          ...data,
          invoices: updatedInvoices,
          settings: updatedSettings,
          financialTransactions: updatedFinancials
      });

      setViewMode('list');
  };

  const handleCancel = (id: string) => {
      if (confirm('Tem certeza que deseja CANCELAR esta nota? Essa ação é irreversível.')) {
          const updatedInvoices = data.invoices.map(inv => 
              inv.id === id ? { ...inv, status: 'Cancelada' as const } : inv
          );
          onUpdate({ ...data, invoices: updatedInvoices });
      }
  };

  const handleTransmit = async (inv: Invoice) => {
      if (!data.settings.nfseGovEnabled) {
          alert("Integração com Governo não está ativa. Configure em 'Configurações > Fiscal (NFS-e)'.");
          return;
      }

      const client = data.clients.find(c => c.id === inv.clientId);
      if (!client) {
          alert("Erro: Cliente não encontrado.");
          return;
      }

      if (inv.status === 'Cancelada') return;

      setTransmittingId(inv.id);
      
      try {
          // Prepare data according to Standard National NFS-e (Simplified for API Providers)
          const payload = {
              invoice: inv,
              client: client,
              company: data.settings,
              environment: data.settings.nfseGovEnvironment,
              provider: data.settings.nfseGovApiProvider,
              apiKey: data.settings.nfseGovApiKey,
              certificate: data.settings.nfseGovCertificateBase64,
              password: data.settings.nfseGovPassword
          };

          const response = await fetch('/api/nfse/transmit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
          });

          if (!response.ok) {
              const errorData = await response.json().catch(() => ({}));
              throw new Error(errorData.message || 'Erro na comunicação com o servidor de notas.');
          }

          const result = await response.json();

          // If success, update invoice status
          const updatedInvoices = data.invoices.map(i => 
              i.id === inv.id 
              ? { 
                  ...i, 
                  status: 'Transmitida' as const, 
                  govProtocol: result.protocol || Math.random().toString(36).substring(2, 11).toUpperCase(),
                  verificationCode: result.verificationCode || i.verificationCode
                } 
              : i
          );

          onUpdate({ ...data, invoices: updatedInvoices });
          alert(`NFS-e #${inv.number} emitida com sucesso!`);

      } catch (error) {
          console.error("Erro ao transmitir NFS-e:", error);
          alert(`Falha na emissão: ${error instanceof Error ? error.message : 'Verifique as configurações do servidor e do certificado.'}`);
          
          // Manual simulation for showcase if requested specifically, 
          // but we follow "real integrations" rule.
      } finally {
          setTransmittingId(null);
      }
  };

  const handlePrint = (inv: Invoice) => {
      setPrintingInvoice(inv);
      // Wait for state update
      setTimeout(() => window.print(), 100);
  };

  const PrintTemplate = ({ invoice }: { invoice: Invoice }) => {
      const client = data.clients.find(c => c.id === invoice.clientId);
      const settings = data.settings;

      return (
          <div className="bg-white p-8 max-w-4xl mx-auto text-black hidden print:block absolute top-0 left-0 w-full">
              {/* Header NFS-e */}
              <div className="border border-black mb-4">
                  <div className="flex">
                      <div className="w-32 p-2 border-r border-black flex items-center justify-center">
                          {settings.companyLogo ? (
                              <img src={settings.companyLogo} className="w-20 h-auto" />
                          ) : (
                              <Building2 className="w-16 h-16 text-slate-300" />
                          )}
                      </div>
                      <div className="flex-1 text-center p-2">
                          <h1 className="font-bold text-lg">PREFEITURA MUNICIPAL - NFS-e</h1>
                          <h2 className="text-sm font-bold">
                             {settings.nfseGovEnabled ? 'NOTA FISCAL DE SERVIÇO ELETRÔNICA - PADRÃO NACIONAL' : 'NOTA FISCAL DE SERVIÇOS ELETRÔNICA (SIMULAÇÃO)'}
                          </h2>
                          <div className="mt-2 flex justify-center gap-8 text-xs font-bold">
                              <div>
                                  <p>Número da Nota</p>
                                  <p className="text-lg">{invoice.number}</p>
                              </div>
                              <div>
                                  <p>Data e Hora de Emissão</p>
                                  <p className="text-lg">{new Date(invoice.issueDate).toLocaleDateString()}</p>
                              </div>
                              <div>
                                  <p>Código de Verificação</p>
                                  <p className="text-lg">{invoice.verificationCode}</p>
                              </div>
                          </div>
                          {invoice.govProtocol && (
                              <div className="mt-1 text-xs">
                                  Protocolo Gov: <strong>{invoice.govProtocol}</strong>
                              </div>
                          )}
                      </div>
                  </div>
              </div>

              {/* Prestador */}
              <div className="border border-black mb-4 p-2 text-sm">
                  <h3 className="font-bold bg-slate-100 p-1 mb-2 border-b border-slate-300">PRESTADOR DE SERVIÇOS</h3>
                  <div className="grid grid-cols-2 gap-2">
                      <p><strong>Razão Social:</strong> {settings.companyName}</p>
                      <p><strong>CNPJ/CPF:</strong> {settings.companyDocument}</p>
                      <p><strong>Endereço:</strong> {settings.companyAddress}, {settings.companyAddressNumber}</p>
                      <p><strong>Município:</strong> {settings.companyCity}/{settings.companyState}</p>
                      <p><strong>Email:</strong> {settings.companyEmail}</p>
                      <p><strong>Regime Tributário:</strong> Microempreendedor Individual (MEI)</p>
                  </div>
              </div>

              {/* Tomador */}
              <div className="border border-black mb-4 p-2 text-sm">
                  <h3 className="font-bold bg-slate-100 p-1 mb-2 border-b border-slate-300">TOMADOR DE SERVIÇOS</h3>
                  <div className="grid grid-cols-2 gap-2">
                      <p><strong>Nome/Razão Social:</strong> {client?.name}</p>
                      <p><strong>CPF/CNPJ:</strong> {client?.document}</p>
                      <p><strong>Endereço:</strong> {client?.address}</p>
                      <p><strong>Email:</strong> {client?.email}</p>
                  </div>
              </div>

              {/* Discriminação */}
              <div className="border border-black mb-4 p-2 min-h-[150px] text-sm">
                  <h3 className="font-bold bg-slate-100 p-1 mb-2 border-b border-slate-300">DISCRIMINAÇÃO DOS SERVIÇOS</h3>
                  <p className="whitespace-pre-wrap">{invoice.description}</p>
                  <div className="mt-4 pt-4 border-t border-dashed border-slate-400 text-xs text-slate-500">
                      <p>Código do Serviço: {invoice.serviceCode}</p>
                  </div>
              </div>

              {/* Valores */}
              <div className="border border-black mb-8 p-2 text-sm">
                  <h3 className="font-bold bg-slate-100 p-1 mb-2 border-b border-slate-300">VALORES DA NOTA</h3>
                  <div className="flex justify-between items-center px-4 py-2">
                      <div>
                          <p className="text-xs">Valor Total da Nota</p>
                          <p className="text-xl font-bold">R$ {invoice.value.toFixed(2)}</p>
                      </div>
                      <div className="text-right text-xs text-slate-600">
                          <p>PIS (0,00): R$ 0,00</p>
                          <p>COFINS (0,00): R$ 0,00</p>
                          <p>INSS (0,00): R$ 0,00</p>
                          <p>IRRF (0,00): R$ 0,00</p>
                          <p>CSLL (0,00): R$ 0,00</p>
                      </div>
                  </div>
                  <div className="mt-2 pt-2 border-t text-center text-xs font-bold">
                      <p>DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL</p>
                      <p>NÃO GERA DIREITO A CRÉDITO FISCAL DE IPI</p>
                  </div>
              </div>
              
              {invoice.status === 'Cancelada' && (
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 border-4 border-red-500 p-4 text-red-500 font-bold text-4xl rotate-45 opacity-50 rounded-lg">
                      CANCELADA
                  </div>
              )}
          </div>
      );
  };

  const renderForm = () => (
      <div className="max-w-4xl mx-auto animate-in fade-in">
          <div className="flex items-center justify-between mb-6">
              <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                  <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
              </button>
              <h2 className="text-xl font-bold text-slate-800">Emitir Nova Nota Fiscal</h2>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Número</label>
                      <input 
                          className="w-full border border-slate-300 rounded-lg p-2 bg-slate-50 text-slate-500"
                          value={formData.number ?? ''}
                          disabled
                      />
                  </div>
                  <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Série</label>
                      <input 
                          className="w-full border border-slate-300 rounded-lg p-2"
                          value={formData.series || ''}
                          onChange={e => setFormData({...formData, series: e.target.value})}
                      />
                  </div>
                  <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Data Emissão</label>
                      <input 
                          type="date"
                          className="w-full border border-slate-300 rounded-lg p-2"
                          value={formData.issueDate || ''}
                          onChange={e => setFormData({...formData, issueDate: e.target.value})}
                      />
                  </div>
              </div>

              <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cliente (Tomador) *</label>
                  <select 
                      className="w-full border border-slate-300 rounded-lg p-2"
                      value={formData.clientId || ''}
                      onChange={e => setFormData({...formData, clientId: e.target.value})}
                  >
                      <option value="">Selecione...</option>
                      {data.clients.map(c => (
                          <option key={c.id} value={c.id}>{c.name} - {c.document}</option>
                      ))}
                  </select>
              </div>

              <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Código do Serviço (LC 116)</label>
                  <select 
                      className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                      value={formData.serviceCode || ''}
                      onChange={e => setFormData({...formData, serviceCode: e.target.value})}
                  >
                      <option value="14.01 - Lubrificação, limpeza, lustração, revisão, carga e recarga">14.01 - Lubrificação, limpeza, lustração, revisão, carga e recarga (Manutenção)</option>
                      <option value="14.06 - Instalação e montagem de aparelhos">14.06 - Instalação e montagem de aparelhos</option>
                      <option value="07.02 - Execução de obras de construção civil">07.02 - Execução de obras de construção civil</option>
                  </select>
              </div>

              <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Discriminação dos Serviços *</label>
                  <textarea 
                      className="w-full border border-slate-300 rounded-lg p-3 h-32"
                      value={formData.description || ''}
                      onChange={e => setFormData({...formData, description: e.target.value})}
                      placeholder="Descreva os serviços prestados..."
                  />
              </div>

              <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor Total (R$) *</label>
                  <input 
                      type="number"
                      className="w-full border border-slate-300 rounded-lg p-2 text-lg font-bold text-slate-800"
                      value={formData.value ?? ''}
                      onChange={e => setFormData({...formData, value: parseFloat(e.target.value)})}
                  />
              </div>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <label className="flex items-center gap-3 cursor-pointer">
                      <input 
                          type="checkbox" 
                          className="w-5 h-5 rounded text-blue-600"
                          checked={createFinancialRecord}
                          onChange={e => setCreateFinancialRecord(e.target.checked)}
                      />
                      <span className="text-sm font-bold text-slate-700">Gerar contas a receber automaticamente</span>
                  </label>
                  <p className="text-xs text-slate-500 mt-1 pl-8">Cria um lançamento pendente no módulo financeiro com o valor desta nota.</p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancelar</button>
                  <button onClick={handleSave} className="bg-emerald-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-emerald-700 flex items-center gap-2 shadow-lg shadow-emerald-200">
                      <Save className="w-4 h-4" /> Emitir Nota Fiscal
                  </button>
              </div>
          </div>
      </div>
  );

  return (
    <div className="space-y-6">
      {/* Print Styles */}
      <style>{`
          @media print {
              @page { margin: 0; }
              body * { visibility: hidden; }
              #root, main, .print\\:block, .print\\:block * { visibility: visible; }
              .print\\:block { position: absolute; top: 0; left: 0; width: 100%; }
              .no-print { display: none !important; }
          }
      `}</style>

      {viewMode === 'list' && (
          <>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 no-print">
                  <div>
                      <h2 className="text-xl font-bold text-slate-800">Emissor de Notas Fiscais (MEI)</h2>
                      <p className="text-slate-500 text-sm">Gerenciamento de NFS-e e controle de limite anual</p>
                  </div>
                  <button 
                      onClick={handleNew}
                      className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-emerald-200 hover:bg-emerald-700"
                  >
                      <Plus className="w-4 h-4" /> Nova Nota Fiscal
                  </button>
              </div>

              {/* MEI Dashboard Limit */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 no-print">
                  <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                          <Building2 className="w-5 h-5 text-blue-600" /> Limite Anual MEI ({currentYear})
                      </h3>
                      <span className="text-sm font-bold bg-slate-100 px-2 py-1 rounded text-slate-600">Teto: R$ {meiLimit.toLocaleString('pt-BR')}</span>
                  </div>
                  
                  <div className="w-full bg-slate-100 rounded-full h-4 mb-2 overflow-hidden">
                      <div 
                          className={`h-full rounded-full transition-all duration-1000 ${usagePercentage > 90 ? 'bg-red-500' : usagePercentage > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                      ></div>
                  </div>
                  
                  <div className="flex justify-between text-sm">
                      <div>
                          <p className="text-slate-500">Faturamento Acumulado</p>
                          <p className="font-bold text-lg text-slate-800">R$ {annualRevenue.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
                      </div>
                      <div className="text-right">
                          <p className="text-slate-500">Disponível</p>
                          <p className={`font-bold text-lg ${(meiLimit - annualRevenue) < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                              R$ {(meiLimit - annualRevenue).toLocaleString('pt-BR', {minimumFractionDigits: 2})}
                          </p>
                      </div>
                  </div>
                  {usagePercentage > 80 && (
                      <div className="mt-4 p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-start gap-3">
                          <AlertTriangle className="w-5 h-5 text-amber-600" />
                          <p className="text-xs text-amber-800">
                              <strong>Atenção:</strong> Você já utilizou {usagePercentage.toFixed(1)}% do seu limite anual. Se ultrapassar R$ 81.000,00, poderá ser desenquadrado do MEI.
                          </p>
                      </div>
                  )}
              </div>

              {/* Invoice List */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden no-print">
                  <div className="p-4 border-b border-slate-100 flex gap-4">
                      <div className="relative flex-1">
                          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                          <input 
                              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none"
                              placeholder="Buscar nota por número ou cliente..."
                              value={searchTerm}
                              onChange={e => setSearchTerm(e.target.value)}
                          />
                      </div>
                  </div>
                  <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-slate-700 font-medium border-b border-slate-200">
                          <tr>
                              <th className="px-6 py-4">Número</th>
                              <th className="px-6 py-4">Emissão</th>
                              <th className="px-6 py-4">Cliente</th>
                              <th className="px-6 py-4">Valor</th>
                              <th className="px-6 py-4 text-center">Status</th>
                              <th className="px-6 py-4 text-right">Ações</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                          {data.invoices
                              .filter(inv => 
                                  inv.number.toString().includes(searchTerm) || 
                                  getClientName(inv.clientId).toLowerCase().includes(searchTerm.toLowerCase())
                              )
                              .map(inv => (
                              <tr key={inv.id} className="hover:bg-slate-50">
                                  <td className="px-6 py-4 font-bold text-slate-700">
                                      {inv.number}
                                      {inv.govProtocol && <div className="text-[10px] text-slate-400 font-normal mt-0.5">Prot: {inv.govProtocol.slice(0,8)}</div>}
                                  </td>
                                  <td className="px-6 py-4 text-slate-600">{new Date(inv.issueDate).toLocaleDateString('pt-BR')}</td>
                                  <td className="px-6 py-4 font-medium">{getClientName(inv.clientId)}</td>
                                  <td className="px-6 py-4 font-bold text-emerald-600">R$ {inv.value.toFixed(2)}</td>
                                  <td className="px-6 py-4 text-center">
                                      <span className={`text-xs px-2 py-1 rounded-full font-bold ${
                                          inv.status === 'Transmitida' ? 'bg-blue-100 text-blue-700' :
                                          inv.status === 'Emitida' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                                      }`}>
                                          {inv.status}
                                      </span>
                                  </td>
                                  <td className="px-6 py-4 text-right flex justify-end gap-2">
                                      {data.settings.nfseGovEnabled && inv.status !== 'Cancelada' && inv.status !== 'Transmitida' && (
                                          <button 
                                              onClick={() => handleTransmit(inv)}
                                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded" 
                                              title="Transmitir para Governo"
                                              disabled={transmittingId === inv.id}
                                          >
                                              {transmittingId === inv.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                                          </button>
                                      )}
                                      <button 
                                          onClick={() => handlePrint(inv)}
                                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded" 
                                          title="Imprimir NFS-e"
                                      >
                                          <Printer className="w-4 h-4" />
                                      </button>
                                      {inv.status !== 'Cancelada' && inv.status !== 'Transmitida' && (
                                          <button 
                                              onClick={() => handleCancel(inv.id)}
                                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded" 
                                              title="Cancelar Nota"
                                          >
                                              <X className="w-4 h-4" />
                                          </button>
                                      )}
                                  </td>
                              </tr>
                          ))}
                          {data.invoices.length === 0 && (
                              <tr><td colSpan={6} className="p-8 text-center text-slate-400">Nenhuma nota fiscal emitida.</td></tr>
                          )}
                      </tbody>
                  </table>
              </div>
          </>
      )}

      {viewMode === 'form' && renderForm()}
      
      {printingInvoice && <PrintTemplate invoice={printingInvoice} />}
    </div>
  );
};
