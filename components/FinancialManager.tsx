
import React, { useState, useMemo } from 'react';
import { AppData, FinancialTransaction } from '../types';
import { Plus, Search, ArrowDownCircle, ArrowUpCircle, Filter, CheckCircle2, Clock, DollarSign, Trash2, Edit, Save, X, AlertCircle, User, ClipboardList, Calculator, CalendarClock, Eye, Printer, Building2, FileText, CreditCard, ArrowLeft, Calendar, ChevronLeft, ChevronRight, List } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const FinancialManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form' | 'details'>('list');
  const [displayType, setDisplayType] = useState<'table' | 'calendar'>('table'); // New toggle
  const [transactionType, setTransactionType] = useState<'all' | 'income' | 'expense'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Calendar State
  const [currentDate, setCurrentDate] = useState(new Date());

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<FinancialTransaction>>({
      type: 'expense',
      status: 'pending',
      date: new Date().toISOString().split('T')[0]
  });

  // View Details State
  const [selectedTransaction, setSelectedTransaction] = useState<FinancialTransaction | null>(null);

  // Installment State
  const [isInstallment, setIsInstallment] = useState(false);
  const [installmentsCount, setInstallmentsCount] = useState(2);

  // Calculate Totals
  const totals = useMemo(() => {
      const currentMonth = currentDate.getMonth();
      const currentYear = currentDate.getFullYear();

      // Only calculate totals for current selected month if in calendar mode, else total global?
      // Let's stick to global or filtered. Standard is usually global or current month context.
      // Let's make these totals reflect the "visible" period if in calendar mode, otherwise global.
      
      let relevantTransactions = data.financialTransactions;
      if (displayType === 'calendar') {
          relevantTransactions = data.financialTransactions.filter(t => {
              const d = new Date(t.date);
              return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
          });
      }

      const income = relevantTransactions
          .filter(t => t.type === 'income')
          .reduce((acc, t) => acc + t.amount, 0);
          
      const expense = relevantTransactions
          .filter(t => t.type === 'expense')
          .reduce((acc, t) => acc + t.amount, 0);

      const pendingIncome = relevantTransactions
          .filter(t => t.type === 'income' && t.status === 'pending')
          .reduce((acc, t) => acc + t.amount, 0);

      const pendingExpense = relevantTransactions
          .filter(t => t.type === 'expense' && t.status === 'pending')
          .reduce((acc, t) => acc + t.amount, 0);

      return { income, expense, pendingIncome, pendingExpense, balance: income - expense };
  }, [data.financialTransactions, displayType, currentDate]);

  const filteredTransactions = data.financialTransactions
      .filter(t => {
          const matchesType = transactionType === 'all' || t.type === transactionType;
          const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
          
          // Search logic: includes description, category, or client name if linked
          const clientName = t.relatedClientId ? data.clients.find(c => c.id === t.relatedClientId)?.name || '' : '';
          
          const matchesSearch = t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                t.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                clientName.toLowerCase().includes(searchTerm.toLowerCase());
                                
          return matchesType && matchesStatus && matchesSearch;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handleNew = (type: 'income' | 'expense') => {
      setEditingId(null);
      setIsInstallment(false);
      setInstallmentsCount(2);
      setFormData({
          id: Math.random().toString(36).substr(2, 9),
          type: type,
          status: 'pending',
          date: new Date().toISOString().split('T')[0],
          amount: 0,
          description: '',
          category: type === 'income' ? 'Venda' : 'Despesa Operacional',
          paymentMethod: '',
          relatedClientId: '',
          relatedOSId: ''
      });
      setViewMode('form');
  };

  const handleEdit = (t: FinancialTransaction) => {
      setEditingId(t.id);
      setFormData({ ...t });
      setIsInstallment(false); // Cannot convert existing to installment batch easily
      setViewMode('form');
  };

  const handleViewDetails = (t: FinancialTransaction) => {
      setSelectedTransaction(t);
      setViewMode('details');
  };

  const handleDelete = (id: string) => {
      if (confirm('Tem certeza que deseja excluir este lançamento?')) {
          const newTransactions = data.financialTransactions.filter(t => t.id !== id);
          onUpdate({ ...data, financialTransactions: newTransactions });
      }
  };

  const handleSave = () => {
      if (!formData.description || !formData.amount || !formData.date) {
          alert('Preencha a descrição, valor e data de vencimento.');
          return;
      }

      let newTransactionsList: FinancialTransaction[] = [];

      // Lógica de Parcelamento (Apenas se for novo registro e estiver ativado)
      if (!editingId && isInstallment && installmentsCount > 1) {
          const totalAmount = Number(formData.amount);
          
          // Cálculo para evitar dízimas (centavos ficam na primeira parcela)
          const baseAmount = Math.floor((totalAmount * 100) / installmentsCount) / 100;
          const firstAmount = Number((totalAmount - (baseAmount * (installmentsCount - 1))).toFixed(2));
          
          let currentDate = new Date(formData.date);

          for (let i = 1; i <= installmentsCount; i++) {
              const installmentAmount = i === 1 ? firstAmount : baseAmount;
              
              // Clonar data para não alterar a referência
              const dueDate = new Date(currentDate);
              
              newTransactionsList.push({
                  id: Math.random().toString(36).substr(2, 9),
                  date: dueDate.toISOString().split('T')[0],
                  paidDate: undefined, // Parcelas nascem pendentes por padrão ou segue lógica complexa (simplificado aqui para pendente)
                  description: `${formData.description} (${i}/${installmentsCount})`,
                  amount: installmentAmount,
                  type: formData.type as 'income' | 'expense',
                  category: formData.category || 'Geral',
                  status: 'pending', // Força pendente para parcelas futuras
                  paymentMethod: formData.paymentMethod,
                  relatedContractId: formData.relatedContractId,
                  relatedOSId: formData.relatedOSId,
                  relatedSaleId: formData.relatedSaleId,
                  relatedClientId: formData.relatedClientId
              });

              // Avançar 1 mês
              currentDate.setMonth(currentDate.getMonth() + 1);
          }
      } else {
          // Lógica Padrão (Registro Único)
          newTransactionsList.push({
              id: editingId || Math.random().toString(36).substr(2, 9),
              date: formData.date!,
              paidDate: formData.status === 'paid' ? (formData.paidDate || new Date().toISOString().split('T')[0]) : undefined,
              description: formData.description!,
              amount: Number(formData.amount),
              type: formData.type as 'income' | 'expense',
              category: formData.category || 'Geral',
              status: formData.status as 'paid' | 'pending',
              paymentMethod: formData.paymentMethod,
              relatedContractId: formData.relatedContractId,
              relatedOSId: formData.relatedOSId,
              relatedSaleId: formData.relatedSaleId,
              relatedClientId: formData.relatedClientId
          });
      }

      let finalTransactions = [...data.financialTransactions];
      
      if (editingId) {
          // Edição: Substitui o existente
          finalTransactions = finalTransactions.map(t => t.id === editingId ? newTransactionsList[0] : t);
      } else {
          // Criação: Adiciona todos (pode ser 1 ou várias parcelas)
          finalTransactions = [...finalTransactions, ...newTransactionsList];
      }

      onUpdate({ ...data, financialTransactions: finalTransactions });
      setViewMode('list');
  };

  const toggleStatus = (t: FinancialTransaction) => {
      const newStatus: 'paid' | 'pending' = t.status === 'pending' ? 'paid' : 'pending';
      const updatedT: FinancialTransaction = {
          ...t,
          status: newStatus,
          paidDate: newStatus === 'paid' ? new Date().toISOString().split('T')[0] : undefined
      };
      
      const newTransactions = data.financialTransactions.map(tr => tr.id === t.id ? updatedT : tr);
      onUpdate({ ...data, financialTransactions: newTransactions });
  };

  // Smart Link Logic
  const handleOSChange = (osId: string) => {
      const os = data.serviceOrders.find(o => o.id === osId);
      setFormData(prev => ({
          ...prev,
          relatedOSId: osId,
          // Auto-select client if OS is selected
          relatedClientId: os ? os.clientId : prev.relatedClientId
      }));
  };

  const handleClientChange = (clientId: string) => {
      setFormData(prev => ({
          ...prev,
          relatedClientId: clientId,
          // Clear OS if it doesn't belong to the new client
          relatedOSId: prev.relatedOSId && data.serviceOrders.find(o => o.id === prev.relatedOSId)?.clientId !== clientId ? '' : prev.relatedOSId
      }));
  };

  // --- Calendar Logic ---
  const renderCalendarView = () => {
      const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
      const startingDay = monthStart.getDay(); // 0 = Sun, 1 = Mon...
      const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
      const blanks = Array.from({ length: startingDay }, (_, i) => i);

      const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

      return (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden animate-in fade-in">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                  <div className="flex items-center gap-4">
                      <h3 className="font-bold text-lg text-slate-800 capitalize">
                          {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                      </h3>
                      <div className="flex bg-white border border-slate-200 rounded-lg">
                          <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() - 1)))} className="p-1.5 hover:bg-slate-100 rounded-l-lg"><ChevronLeft className="w-4 h-4" /></button>
                          <button onClick={() => setCurrentDate(new Date())} className="px-3 text-xs font-bold hover:bg-slate-100 border-l border-r border-slate-200">Hoje</button>
                          <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() + 1)))} className="p-1.5 hover:bg-slate-100 rounded-r-lg"><ChevronRight className="w-4 h-4" /></button>
                      </div>
                  </div>
                  <div className="flex gap-4 text-xs font-medium">
                      <div className="flex items-center gap-1"><div className="w-2 h-2 bg-emerald-500 rounded-full"></div> Receitas</div>
                      <div className="flex items-center gap-1"><div className="w-2 h-2 bg-red-500 rounded-full"></div> Despesas</div>
                  </div>
              </div>

              <div className="grid grid-cols-7 text-center border-b border-slate-100 bg-slate-50/50">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                      <div key={d} className="py-2 text-xs font-bold text-slate-400 uppercase">{d}</div>
                  ))}
              </div>

              <div className="grid grid-cols-7 auto-rows-[100px]">
                  {blanks.map(b => <div key={`blank-${b}`} className="border-b border-r border-slate-100 bg-slate-50/30" />)}
                  
                  {days.map(day => {
                      const dateStr = new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toISOString().split('T')[0];
                      const dayTrans = data.financialTransactions.filter(t => t.date === dateStr);
                      const dayIncome = dayTrans.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
                      const dayExpense = dayTrans.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
                      const isToday = new Date().toISOString().split('T')[0] === dateStr;

                      return (
                          <div key={day} className={`border-b border-r border-slate-100 p-2 relative hover:bg-slate-50 transition-colors group ${isToday ? 'bg-blue-50/30' : ''}`}>
                              <span className={`text-xs font-bold ${isToday ? 'bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center' : 'text-slate-700'}`}>
                                  {day}
                              </span>
                              
                              <div className="mt-2 space-y-1">
                                  {dayIncome > 0 && (
                                      <div className="text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-100 font-medium truncate">
                                          + {dayIncome.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                      </div>
                                  )}
                                  {dayExpense > 0 && (
                                      <div className="text-[10px] bg-red-50 text-red-700 px-1.5 py-0.5 rounded border border-red-100 font-medium truncate">
                                          - {dayExpense.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                      </div>
                                  )}
                              </div>

                              {/* Hover Popup List */}
                              {dayTrans.length > 0 && (
                                  <div className="absolute left-0 top-full z-10 hidden group-hover:block w-48 bg-white shadow-xl border border-slate-200 rounded-lg p-2 text-xs">
                                      <p className="font-bold text-slate-700 border-b border-slate-100 pb-1 mb-1">Lançamentos do dia {day}</p>
                                      {dayTrans.map(t => (
                                          <div key={t.id} className="flex justify-between py-0.5 cursor-pointer hover:bg-slate-50" onClick={() => handleEdit(t)}>
                                              <span className="truncate max-w-[100px]">{t.description}</span>
                                              <span className={t.type === 'income' ? 'text-emerald-600' : 'text-red-600'}>{t.amount.toFixed(0)}</span>
                                          </div>
                                      ))}
                                  </div>
                              )}
                          </div>
                      );
                  })}
              </div>
          </div>
      );
  };

  const renderDetailsView = () => {
      if (!selectedTransaction) return null;
      
      const client = data.clients.find(c => c.id === selectedTransaction.relatedClientId);
      const os = data.serviceOrders.find(o => o.id === selectedTransaction.relatedOSId);
      const contract = data.contracts.find(c => c.id === selectedTransaction.relatedContractId);

      return (
          <div className="max-w-3xl mx-auto">
              <div className="flex justify-between items-center mb-6 print:hidden">
                  <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                      <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                  </button>
                  <div className="flex gap-3">
                      <button onClick={() => handleEdit(selectedTransaction)} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">
                          <Edit className="w-4 h-4" /> Editar
                      </button>
                      <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900">
                          <Printer className="w-4 h-4" /> Imprimir
                      </button>
                  </div>
              </div>

              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 print:border-0 print:shadow-none" id="printable-receipt">
                  {/* Header */}
                  <div className="border-b-2 border-slate-100 pb-6 mb-6 flex justify-between items-start">
                      <div className="flex items-center gap-4">
                          {data.settings.companyLogo ? (
                              <img src={data.settings.companyLogo} alt="Logo" className="h-16 object-contain" />
                          ) : (
                              <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center">
                                  <Building2 className="w-8 h-8 text-slate-400" />
                              </div>
                          )}
                          <div>
                              <h1 className="text-xl font-bold text-slate-900">{data.settings.companyTradeName || data.settings.companyName}</h1>
                              <p className="text-sm text-slate-500">{data.settings.companyAddress}</p>
                              <p className="text-sm text-slate-500">{data.settings.companyDocument}</p>
                          </div>
                      </div>
                      <div className="text-right">
                          <h2 className="text-2xl font-bold text-slate-800 uppercase">Comprovante</h2>
                          <p className="text-sm text-slate-500 font-mono">#{selectedTransaction.id.toUpperCase()}</p>
                      </div>
                  </div>

                  {/* Main Value & Status */}
                  <div className="flex justify-between items-center bg-slate-50 p-6 rounded-xl mb-8 border border-slate-100">
                      <div>
                          <p className="text-sm text-slate-500 uppercase font-bold mb-1">Valor Total</p>
                          <div className={`text-3xl font-bold ${selectedTransaction.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                              R$ {selectedTransaction.amount.toFixed(2)}
                          </div>
                          <p className="text-xs text-slate-400 mt-1 uppercase">{selectedTransaction.type === 'income' ? 'Receita / Crédito' : 'Despesa / Débito'}</p>
                      </div>
                      <div className="text-right">
                          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${
                              selectedTransaction.status === 'paid' 
                                  ? 'bg-emerald-100 text-emerald-700' 
                                  : 'bg-amber-100 text-amber-700'
                          }`}>
                              {selectedTransaction.status === 'paid' ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                              {selectedTransaction.status === 'paid' ? 'LIQUIDADO' : 'PENDENTE'}
                          </div>
                          {selectedTransaction.paidDate && (
                              <p className="text-xs text-emerald-600 mt-2 font-medium">
                                  Pago em: {new Date(selectedTransaction.paidDate).toLocaleDateString()}
                              </p>
                          )}
                      </div>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-8 mb-8">
                      <div className="space-y-6">
                          <div>
                              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Descrição</label>
                              <p className="text-base font-medium text-slate-800">{selectedTransaction.description}</p>
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Categoria</label>
                              <div className="flex items-center gap-2">
                                  <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-sm font-medium">{selectedTransaction.category}</span>
                              </div>
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Forma de Pagamento</label>
                              <p className="text-sm text-slate-700 font-medium flex items-center gap-2">
                                  {selectedTransaction.paymentMethod ? (
                                      <><CreditCard className="w-4 h-4 text-blue-500" /> {selectedTransaction.paymentMethod}</>
                                  ) : (
                                      <span className="text-slate-400 italic">Não especificado</span>
                                  )}
                              </p>
                          </div>
                      </div>

                      <div className="space-y-6">
                          <div>
                              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Data de Vencimento</label>
                              <p className="text-base font-medium text-slate-800 flex items-center gap-2">
                                  <CalendarClock className="w-4 h-4 text-slate-500" />
                                  {new Date(selectedTransaction.date).toLocaleDateString()}
                              </p>
                          </div>
                          
                          {/* Linked Data Section */}
                          {(client || os || contract) && (
                              <div className="pt-4 border-t border-slate-100">
                                  <label className="block text-xs font-bold text-blue-600 uppercase mb-2">Vínculos do Sistema</label>
                                  
                                  {client && (
                                      <div className="flex items-center gap-2 text-sm text-slate-700 mb-2">
                                          <User className="w-4 h-4 text-slate-400" />
                                          <span>Cliente: <strong>{client.name}</strong></span>
                                      </div>
                                  )}
                                  {os && (
                                      <div className="flex items-center gap-2 text-sm text-slate-700 mb-2">
                                          <ClipboardList className="w-4 h-4 text-purple-500" />
                                          <span>Ref. OS: <strong>#{os.id.slice(0,6)}</strong></span>
                                      </div>
                                  )}
                                  {contract && (
                                      <div className="flex items-center gap-2 text-sm text-slate-700">
                                          <FileText className="w-4 h-4 text-emerald-500" />
                                          <span>Ref. Contrato: <strong>{contract.contractNumber}</strong></span>
                                      </div>
                                  )}
                              </div>
                          )}
                      </div>
                  </div>

                  {/* Footer */}
                  <div className="border-t border-slate-100 pt-6 mt-8 text-center text-xs text-slate-400">
                      <p>Documento gerado digitalmente em {new Date().toLocaleString()} pelo sistema {data.settings.companyName}.</p>
                  </div>
              </div>
          </div>
      );
  };

  if (viewMode === 'form') {
      const availableOS = formData.relatedClientId 
          ? data.serviceOrders.filter(os => os.clientId === formData.relatedClientId)
          : data.serviceOrders;

      // Simulação do valor da parcela
      const simParcela = isInstallment && installmentsCount > 0 ? (Number(formData.amount) / installmentsCount) : 0;

      return (
          <div className="max-w-2xl mx-auto">
              <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-3">
                      <button onClick={() => setViewMode('list')} className="text-slate-500 hover:text-slate-800">
                          <ArrowLeft className="w-6 h-6" />
                      </button>
                      <h2 className="text-xl font-bold text-slate-800">
                          {editingId ? 'Editar Lançamento' : `Novo Lançamento (${formData.type === 'income' ? 'Receita' : 'Despesa'})`}
                      </h2>
                  </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                          <div className="flex gap-2">
                              <button 
                                  type="button"
                                  onClick={() => setFormData({...formData, type: 'income'})}
                                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${formData.type === 'income' ? 'bg-emerald-100 border-emerald-500 text-emerald-700' : 'bg-white border-slate-300 text-slate-600'}`}
                              >
                                  Receita
                              </button>
                              <button 
                                  type="button"
                                  onClick={() => setFormData({...formData, type: 'expense'})}
                                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${formData.type === 'expense' ? 'bg-red-100 border-red-500 text-red-700' : 'bg-white border-slate-300 text-slate-600'}`}
                              >
                                  Despesa
                              </button>
                          </div>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Valor Total (R$)</label>
                          <input 
                              type="number" 
                              className="w-full border border-slate-300 rounded-lg p-2 font-bold"
                              value={formData.amount ?? 0}
                              onChange={e => setFormData({...formData, amount: Number(e.target.value)})}
                          />
                      </div>
                  </div>

                  {/* Installment Options - Only for new items */}
                  {!editingId && (
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <div className="flex items-center justify-between">
                              <label className="flex items-center gap-2 cursor-pointer">
                                  <input 
                                      type="checkbox" 
                                      className="rounded text-blue-600 w-4 h-4"
                                      checked={isInstallment}
                                      onChange={e => setIsInstallment(e.target.checked)}
                                  />
                                  <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                      <Calculator className="w-4 h-4" /> Parcelar este lançamento?
                                  </span>
                              </label>
                          </div>
                          
                          {isInstallment && (
                              <div className="mt-3 flex items-center gap-4 animate-in slide-in-from-top-2">
                                  <div className="w-32">
                                      <label className="block text-xs text-slate-500 mb-1">Nº Parcelas</label>
                                      <input 
                                          type="number" 
                                          min="2" 
                                          max="60"
                                          className="w-full border border-slate-300 rounded p-1.5 text-sm"
                                          value={installmentsCount ?? 1}
                                          onChange={e => setInstallmentsCount(parseInt(e.target.value) || 2)}
                                      />
                                  </div>
                                  <div className="flex-1 text-xs text-slate-600 bg-white p-2 rounded border border-slate-200">
                                      Serão geradas <span className="font-bold">{installmentsCount} parcelas</span> de aproximadamente <span className="font-bold text-blue-600">R$ {simParcela.toFixed(2)}</span> mensais.
                                  </div>
                              </div>
                          )}
                      </div>
                  )}

                  <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
                      <input 
                          type="text" 
                          className="w-full border border-slate-300 rounded-lg p-2"
                          placeholder="Ex: Mensalidade Contrato, Conta de Luz..."
                          value={formData.description || ''}
                          onChange={e => setFormData({...formData, description: e.target.value})}
                      />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
                          <input 
                              type="text" 
                              list="categories"
                              className="w-full border border-slate-300 rounded-lg p-2"
                              value={formData.category || ''}
                              onChange={e => setFormData({...formData, category: e.target.value})}
                          />
                          <datalist id="categories">
                              <option value="Contrato PMOC" />
                              <option value="Venda Avulsa" />
                              <option value="Serviço" />
                              <option value="Aluguel" />
                              <option value="Salários" />
                              <option value="Impostos" />
                              <option value="Peças/Material" />
                          </datalist>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Forma de Pagamento</label>
                          <select
                              className="w-full border border-slate-300 rounded-lg p-2"
                              value={formData.paymentMethod || ''}
                              onChange={e => setFormData({...formData, paymentMethod: e.target.value})}
                          >
                              <option value="">Selecione...</option>
                              <option value="Boleto">Boleto</option>
                              <option value="Pix Parcelado">Pix Parcelado</option>
                              <option value="Cartão de Crédito">Cartão de Crédito</option>
                              <option value="Pix">Pix</option>
                              <option value="Dinheiro">Dinheiro</option>
                              <option value="Transferência">Transferência</option>
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">
                              {isInstallment ? 'Vencimento 1ª Parcela' : 'Data de Vencimento'}
                          </label>
                          <input 
                              type="date" 
                              className="w-full border border-slate-300 rounded-lg p-2"
                              value={formData.date}
                              onChange={e => setFormData({...formData, date: e.target.value})}
                          />
                      </div>
                  </div>

                  {/* Linking Section */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-4">
                      <h4 className="font-bold text-sm text-slate-600 flex items-center gap-2">
                          Vincular Lançamento (Opcional)
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                              <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Cliente</label>
                              <div className="relative">
                                  <User className="absolute left-2 top-2 w-4 h-4 text-slate-400" />
                                  <select 
                                      className="w-full pl-8 border border-slate-300 rounded-lg p-2 text-sm"
                                      value={formData.relatedClientId || ''}
                                      onChange={e => handleClientChange(e.target.value)}
                                  >
                                      <option value="">Sem cliente vinculado</option>
                                      {data.clients.map(c => (
                                          <option key={c.id} value={c.id}>{c.name}</option>
                                      ))}
                                  </select>
                              </div>
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Ordem de Serviço</label>
                              <div className="relative">
                                  <ClipboardList className="absolute left-2 top-2 w-4 h-4 text-slate-400" />
                                  <select 
                                      className="w-full pl-8 border border-slate-300 rounded-lg p-2 text-sm"
                                      value={formData.relatedOSId || ''}
                                      onChange={e => handleOSChange(e.target.value)}
                                  >
                                      <option value="">Sem OS vinculada</option>
                                      {availableOS.map(os => (
                                          <option key={os.id} value={os.id}>#{os.id.slice(0,6)} - {os.description.slice(0, 20)}...</option>
                                      ))}
                                  </select>
                              </div>
                          </div>
                      </div>
                  </div>

                  {(!isInstallment) && (
                      <div className="border-t border-slate-100 pt-4">
                          <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-slate-50">
                              <input 
                                  type="checkbox"
                                  className="w-5 h-5 text-blue-600 rounded"
                                  checked={formData.status === 'paid'}
                                  onChange={e => setFormData({...formData, status: e.target.checked ? 'paid' : 'pending'})}
                              />
                              <div>
                                  <span className="font-bold text-slate-700 block">Já foi pago/recebido?</span>
                                  <span className="text-xs text-slate-500">Marque para registrar como liquidado.</span>
                              </div>
                          </label>
                      </div>
                  )}

                  <div className="flex justify-end gap-3">
                      <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancelar</button>
                      <button onClick={handleSave} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 flex items-center gap-2">
                          <Save className="w-4 h-4" /> {isInstallment ? 'Gerar Parcelas' : 'Salvar'}
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  if (viewMode === 'details') {
      return renderDetailsView();
  }

  return (
    <div className="space-y-6">
        <div className="flex justify-between items-center">
            <div>
                <h2 className="text-xl font-bold text-slate-800">Gestão Financeira</h2>
                <p className="text-slate-500 text-sm">Controle de Contas a Pagar e Receber</p>
            </div>
            <div className="flex gap-2">
                <button 
                    onClick={() => handleNew('income')}
                    className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-emerald-700 shadow-sm"
                >
                    <ArrowUpCircle className="w-4 h-4" /> Nova Receita
                </button>
                <button 
                    onClick={() => handleNew('expense')}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-red-700 shadow-sm"
                >
                    <ArrowDownCircle className="w-4 h-4" /> Nova Despesa
                </button>
            </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
             <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
                 <p className="text-xs font-bold text-slate-500 uppercase mb-1">Saldo Geral {displayType === 'calendar' ? '(Mês)' : ''}</p>
                 <h3 className={`text-2xl font-bold ${totals.balance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                     R$ {totals.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                 </h3>
             </div>
             <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
                 <p className="text-xs font-bold text-slate-500 uppercase mb-1">Receitas Totais</p>
                 <h3 className="text-2xl font-bold text-blue-600">
                     R$ {totals.income.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                 </h3>
                 <p className="text-xs text-slate-400 mt-1">A receber: R$ {totals.pendingIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
             </div>
             <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
                 <p className="text-xs font-bold text-slate-500 uppercase mb-1">Despesas Totais</p>
                 <h3 className="text-2xl font-bold text-red-600">
                     R$ {totals.expense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                 </h3>
                 <p className="text-xs text-slate-400 mt-1">A pagar: R$ {totals.pendingExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
             </div>
        </div>

        {/* Toolbar */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-center justify-between">
             <div className="flex items-center gap-4 flex-1">
                 <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input 
                        className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none"
                        placeholder="Buscar lançamentos ou clientes..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                 </div>
                 <select 
                    className="border border-slate-200 rounded-lg p-2 text-sm"
                    value={transactionType}
                    onChange={e => setTransactionType(e.target.value as any)}
                 >
                    <option value="all">Todas Operações</option>
                    <option value="income">Receitas</option>
                    <option value="expense">Despesas</option>
                 </select>
                 <select 
                    className="border border-slate-200 rounded-lg p-2 text-sm"
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value as any)}
                 >
                    <option value="all">Todos Status</option>
                    <option value="pending">Pendentes</option>
                    <option value="paid">Pagos/Recebidos</option>
                 </select>
             </div>

             {/* View Toggle */}
             <div className="flex bg-slate-100 p-1 rounded-lg shrink-0">
                 <button 
                    onClick={() => setDisplayType('table')}
                    className={`p-2 rounded-md transition-colors ${displayType === 'table' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    title="Visualização em Lista"
                 >
                     <List className="w-4 h-4" />
                 </button>
                 <button 
                    onClick={() => setDisplayType('calendar')}
                    className={`p-2 rounded-md transition-colors ${displayType === 'calendar' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    title="Visualização em Calendário"
                 >
                     <Calendar className="w-4 h-4" />
                 </button>
             </div>
        </div>

        {/* Content Area */}
        {displayType === 'calendar' ? (
            renderCalendarView()
        ) : (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto no-scrollbar">
                 <table className="w-full text-sm text-left min-w-[900px]">
                     <thead className="bg-slate-50 text-slate-700 font-medium border-b border-slate-200">
                         <tr>
                             <th className="px-6 py-4">Data Vencimento</th>
                             <th className="px-6 py-4">Descrição / Vínculo</th>
                             <th className="px-6 py-4">Categoria</th>
                             <th className="px-6 py-4">Valor</th>
                             <th className="px-6 py-4 text-center">Status</th>
                             <th className="px-6 py-4 text-right">Ações</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                         {filteredTransactions.map(t => (
                             <tr key={t.id} className="hover:bg-slate-50">
                                 <td className="px-6 py-4">
                                     <div className="flex items-center gap-2">
                                         <Clock className="w-4 h-4 text-slate-400" />
                                         {new Date(t.date).toLocaleDateString('pt-BR')}
                                     </div>
                                     {t.status === 'pending' && new Date(t.date) < new Date() && (
                                         <span className="text-[10px] text-red-600 font-bold bg-red-50 px-1 rounded">Atrasado</span>
                                     )}
                                 </td>
                                 <td className="px-6 py-4">
                                     <div className="font-medium text-slate-800">{t.description}</div>
                                     <div className="flex items-center gap-2 mt-1">
                                         {t.relatedContractId && <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100">Contrato PMOC</span>}
                                         {t.relatedOSId && <span className="text-[10px] bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded border border-purple-100">OS #{t.relatedOSId.slice(0,4)}</span>}
                                         {t.relatedClientId && (
                                             <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded flex items-center gap-1">
                                                 <User className="w-3 h-3" /> {data.clients.find(c => c.id === t.relatedClientId)?.name || 'Cliente'}
                                             </span>
                                         )}
                                     </div>
                                 </td>
                                 <td className="px-6 py-4 text-slate-500">
                                     <span className="bg-slate-100 px-2 py-1 rounded text-xs">{t.category}</span>
                                     {t.paymentMethod && (
                                         <span className="ml-2 text-[10px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-500">{t.paymentMethod}</span>
                                     )}
                                 </td>
                                 <td className="px-6 py-4 font-bold">
                                     <span className={t.type === 'income' ? 'text-emerald-600' : 'text-red-600'}>
                                         {t.type === 'income' ? '+' : '-'} R$ {t.amount.toFixed(2)}
                                     </span>
                                 </td>
                                 <td className="px-6 py-4 text-center">
                                     <button 
                                        onClick={() => toggleStatus(t)}
                                        className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 mx-auto transition-colors ${
                                            t.status === 'paid' 
                                                ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' 
                                                : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                                        }`}
                                     >
                                         {t.status === 'paid' ? (
                                             <><CheckCircle2 className="w-3 h-3" /> {t.type === 'income' ? 'Recebido' : 'Pago'}</>
                                         ) : (
                                             <><Clock className="w-3 h-3" /> Pendente</>
                                         )}
                                     </button>
                                 </td>
                                 <td className="px-6 py-4 text-right flex justify-end gap-2">
                                     <button onClick={() => handleViewDetails(t)} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded" title="Detalhes do Lançamento">
                                         <Eye className="w-4 h-4" />
                                     </button>
                                     <button onClick={() => handleEdit(t)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                                         <Edit className="w-4 h-4" />
                                     </button>
                                     <button onClick={() => handleDelete(t.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                                         <Trash2 className="w-4 h-4" />
                                     </button>
                                 </td>
                             </tr>
                         ))}
                         {filteredTransactions.length === 0 && (
                             <tr>
                                 <td colSpan={6} className="px-6 py-12 text-center text-slate-400">Nenhum lançamento encontrado.</td>
                             </tr>
                         )}
                     </tbody>
                 </table>
            </div>
        )}
    </div>
  );
};
