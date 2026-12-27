import React, { useState } from 'react';
import { AppData, ChecklistTemplate, ChecklistFrequency, ChecklistItem } from '../types';
import { Plus, Trash2, CheckSquare, Save, ArrowLeft, ListChecks, Clock, LayoutGrid, List, Edit } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const ChecklistManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [displayMode, setDisplayMode] = useState<'grid' | 'table'>('grid');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [templateName, setTemplateName] = useState('');
  const [equipmentType, setEquipmentType] = useState('');
  const [frequency, setFrequency] = useState<ChecklistFrequency>(ChecklistFrequency.MENSAL);
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [newItemText, setNewItemText] = useState('');

  const handleEdit = (template: ChecklistTemplate) => {
    setEditingId(template.id);
    setTemplateName(template.name);
    setEquipmentType(template.equipmentType);
    setFrequency(template.frequency);
    setItems([...template.items]);
    setViewMode('form');
  };

  const handleNew = () => {
    setEditingId(null);
    setTemplateName('');
    setEquipmentType('');
    setFrequency(ChecklistFrequency.MENSAL);
    setItems([]);
    setViewMode('form');
  };

  const addItem = () => {
    if (!newItemText.trim()) return;
    setItems([...items, { id: Math.random().toString(36).substr(2, 9), task: newItemText }]);
    setNewItemText('');
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
  };

  const handleSave = () => {
    if (!templateName || !equipmentType || items.length === 0) {
      alert("Preencha o nome, tipo de equipamento e adicione pelo menos um item.");
      return;
    }

    const newTemplate: ChecklistTemplate = {
      id: editingId || Math.random().toString(36).substr(2, 9),
      name: templateName,
      equipmentType,
      frequency,
      items
    };

    let newTemplates = [...data.checklistTemplates];
    if (editingId) {
      newTemplates = newTemplates.map(t => t.id === editingId ? newTemplate : t);
    } else {
      newTemplates.push(newTemplate);
    }

    onUpdate({ ...data, checklistTemplates: newTemplates });
    setViewMode('list');
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja excluir este checklist?')) {
      const newTemplates = data.checklistTemplates.filter(t => t.id !== id);
      onUpdate({ ...data, checklistTemplates: newTemplates });
    }
  };

  if (viewMode === 'form') {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
            <ArrowLeft className="w-5 h-5 mr-2" /> Voltar para Lista
          </button>
          <h2 className="text-xl font-bold text-slate-800">{editingId ? 'Editar Modelo' : 'Novo Modelo de Checklist'}</h2>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
           <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                 <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Modelo</label>
                    <input 
                       className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                       placeholder="Ex: Manutenção Preventiva Split"
                       value={templateName}
                       onChange={e => setTemplateName(e.target.value)}
                    />
                 </div>
                 <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Equipamento</label>
                    <input 
                       className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                       placeholder="Ex: Split, VRF, Chiller"
                       value={equipmentType}
                       onChange={e => setEquipmentType(e.target.value)}
                    />
                 </div>
              </div>
              <div>
                 <label className="block text-sm font-medium text-slate-700 mb-1">Periodicidade</label>
                 <div className="flex gap-2">
                    {Object.values(ChecklistFrequency).map(freq => (
                      <button 
                        key={freq}
                        onClick={() => setFrequency(freq)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          frequency === freq 
                            ? 'bg-blue-600 text-white border-blue-600 shadow-md' 
                            : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                 </div>
              </div>
           </div>

           <div className="p-6">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                 <ListChecks className="w-5 h-5 text-slate-500" /> Itens de Verificação
              </h3>
              
              <div className="flex gap-2 mb-4">
                 <input 
                    className="flex-1 border border-slate-300 rounded-lg p-2 text-sm"
                    placeholder="Adicionar nova tarefa (Ex: Verificar pressão do gás)"
                    value={newItemText}
                    onChange={e => setNewItemText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addItem()}
                 />
                 <button 
                   onClick={addItem}
                   className="bg-slate-800 text-white px-4 rounded-lg hover:bg-slate-900"
                 >
                    <Plus className="w-5 h-5" />
                 </button>
              </div>

              <div className="space-y-2 bg-slate-50 rounded-xl p-2 min-h-[200px]">
                 {items.length === 0 && (
                    <div className="h-full flex items-center justify-center text-slate-400 text-sm py-12">
                       Nenhum item adicionado ainda.
                    </div>
                 )}
                 {items.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm animate-in slide-in-from-bottom-1">
                       <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">
                          {idx + 1}
                       </div>
                       <span className="flex-1 text-sm text-slate-700 font-medium">{item.task}</span>
                       <button 
                         onClick={() => removeItem(item.id)}
                         className="text-slate-400 hover:text-red-500 p-1"
                       >
                          <Trash2 className="w-4 h-4" />
                       </button>
                    </div>
                 ))}
              </div>
           </div>

           <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg">Cancelar</button>
              <button onClick={handleSave} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg shadow-lg shadow-blue-200 hover:bg-blue-700 flex items-center gap-2">
                 <Save className="w-4 h-4" /> Salvar Modelo
              </button>
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
         <div>
            <h2 className="text-xl font-bold text-slate-800">Modelos de Checklist & PMOC</h2>
            <p className="text-slate-500 text-sm">Defina os padrões de verificação por equipamento</p>
         </div>
         <div className="flex items-center gap-3">
             <div className="flex bg-slate-100 p-1 rounded-lg shrink-0">
                 <button 
                    onClick={() => setDisplayMode('grid')}
                    className={`p-2 rounded-md transition-colors ${displayMode === 'grid' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    title="Visualização em Grade"
                 >
                     <LayoutGrid className="w-4 h-4" />
                 </button>
                 <button 
                    onClick={() => setDisplayMode('table')}
                    className={`p-2 rounded-md transition-colors ${displayMode === 'table' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    title="Visualização em Lista"
                 >
                     <List className="w-4 h-4" />
                 </button>
             </div>
             <button 
               onClick={handleNew}
               className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700"
             >
                <Plus className="w-4 h-4" /> Novo Modelo
             </button>
         </div>
      </div>

      {displayMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             {data.checklistTemplates.map(template => (
                <div key={template.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col group hover:border-blue-300 transition-all">
                   <div className="flex justify-between items-start mb-4">
                      <div className="p-3 rounded-lg bg-blue-50 text-blue-600">
                         <CheckSquare className="w-6 h-6" />
                      </div>
                      <div className="flex gap-1">
                          <button onClick={() => handleEdit(template)} className="p-2 hover:bg-slate-100 rounded text-slate-400 hover:text-blue-600 transition-colors">
                             <Edit className="w-4 h-4" />
                          </button>
                      </div>
                   </div>
                   
                   <h3 className="font-bold text-lg text-slate-800 mb-1">{template.name}</h3>
                   <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-medium">{template.equipmentType}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {template.frequency}</span>
                   </div>

                   <div className="flex-1 space-y-2 mb-4 bg-slate-50 p-3 rounded-lg">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-2">Amostra de Itens:</p>
                      {template.items.slice(0, 3).map(item => (
                         <div key={item.id} className="flex items-start gap-2 text-sm text-slate-600">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                            <span className="truncate">{item.task}</span>
                         </div>
                      ))}
                      {template.items.length > 3 && (
                         <p className="text-xs text-slate-400 italic pl-4">+ {template.items.length - 3} itens...</p>
                      )}
                   </div>
                   
                   <div className="border-t border-slate-100 pt-4 mt-auto flex justify-between items-center">
                       <span className="text-xs text-slate-400">{template.items.length} itens totais</span>
                       <button onClick={() => handleDelete(template.id)} className="text-xs text-red-400 hover:text-red-600 font-medium flex items-center gap-1">
                          <Trash2 className="w-3 h-3" /> Excluir
                       </button>
                   </div>
                </div>
             ))}

             {/* Empty State */}
             {data.checklistTemplates.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                   <ListChecks className="w-12 h-12 mx-auto mb-2 opacity-20" />
                   <p>Nenhum modelo de checklist criado.</p>
                   <button onClick={handleNew} className="mt-4 text-blue-600 font-bold text-sm">Criar o primeiro agora</button>
                </div>
             )}
          </div>
      ) : (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-700 font-medium border-b border-slate-200">
                      <tr>
                          <th className="px-6 py-4">Modelo de Checklist</th>
                          <th className="px-6 py-4">Tipo Equipamento</th>
                          <th className="px-6 py-4">Frequência</th>
                          <th className="px-6 py-4 text-center">Qtd Itens</th>
                          <th className="px-6 py-4 text-right">Ações</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {data.checklistTemplates.map(template => (
                          <tr key={template.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4">
                                  <div className="font-medium text-slate-800">{template.name}</div>
                              </td>
                              <td className="px-6 py-4 text-slate-600">
                                  <span className="bg-slate-100 px-2 py-1 rounded text-xs font-medium">{template.equipmentType}</span>
                              </td>
                              <td className="px-6 py-4">
                                  <div className="flex items-center gap-1.5 text-slate-700">
                                      <Clock className="w-3 h-3 text-blue-500" /> {template.frequency}
                                  </div>
                              </td>
                              <td className="px-6 py-4 text-center text-slate-500">
                                  {template.items.length}
                              </td>
                              <td className="px-6 py-4 text-right flex justify-end gap-2">
                                  <button onClick={() => handleEdit(template)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Editar">
                                      <Edit className="w-4 h-4" />
                                  </button>
                                  <button onClick={() => handleDelete(template.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors" title="Excluir">
                                      <Trash2 className="w-4 h-4" />
                                  </button>
                              </td>
                          </tr>
                      ))}
                      {data.checklistTemplates.length === 0 && (
                          <tr>
                              <td colSpan={5} className="px-6 py-12 text-center text-slate-400">Nenhum modelo cadastrado.</td>
                          </tr>
                      )}
                  </tbody>
              </table>
          </div>
      )}
    </div>
  );
};