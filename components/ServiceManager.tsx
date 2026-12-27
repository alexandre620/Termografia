
import React, { useState } from 'react';
import { AppData, ServiceItem } from '../types';
import { Plus, Search, Edit, Trash2, Briefcase, Save, ArrowLeft, LayoutGrid, List } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const ServiceManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [displayMode, setDisplayMode] = useState<'grid' | 'table'>('grid'); // New state for toggle
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<ServiceItem>>({});

  const filteredServices = data.services.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleNew = () => {
    setEditingId(null);
    setFormData({
      price: 0,
      unit: 'Unidade'
    });
    setViewMode('form');
  };

  const handleEdit = (service: ServiceItem) => {
    setEditingId(service.id);
    setFormData({ ...service });
    setViewMode('form');
  };

  const handleSave = () => {
    if (!formData.name || !formData.price) {
      alert("Nome e Preço são obrigatórios.");
      return;
    }

    const newService: ServiceItem = {
      id: editingId || Math.random().toString(36).substr(2, 9),
      name: formData.name!,
      description: formData.description || '',
      price: Number(formData.price),
      unit: formData.unit || 'Unidade'
    };

    let newServices = [...data.services];
    if (editingId) {
      newServices = newServices.map(s => s.id === editingId ? newService : s);
    } else {
      newServices.push(newService);
    }

    onUpdate({ ...data, services: newServices });
    setViewMode('list');
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja remover este serviço do catálogo?')) {
      onUpdate({ ...data, services: data.services.filter(s => s.id !== id) });
    }
  };

  if (viewMode === 'form') {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
            <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
          </button>
          <h2 className="text-xl font-bold text-slate-800">{editingId ? 'Editar Serviço' : 'Novo Serviço'}</h2>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div>
             <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Serviço *</label>
             <input 
               className="w-full border border-slate-300 rounded-lg p-2 text-sm"
               value={formData.name || ''}
               onChange={e => setFormData({...formData, name: e.target.value})}
               placeholder="Ex: Limpeza de Split 9000 BTUs"
             />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
            <textarea 
              className="w-full border border-slate-300 rounded-lg p-2 text-sm h-24"
              value={formData.description || ''}
              onChange={e => setFormData({...formData, description: e.target.value})}
              placeholder="Detalhes do serviço..."
            />
          </div>

          <div className="grid grid-cols-2 gap-6">
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Preço Base (R$) *</label>
               <input 
                 type="number"
                 className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                 value={formData.price ?? ''}
                 onChange={e => setFormData({...formData, price: Number(e.target.value)})}
               />
             </div>
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Unidade de Medida</label>
               <select
                 className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                 value={formData.unit || ''}
                 onChange={e => setFormData({...formData, unit: e.target.value})}
               >
                 <option value="Unidade">Unidade</option>
                 <option value="Hora">Hora</option>
                 <option value="Metro">Metro</option>
                 <option value="Km">Km</option>
                 <option value="Conjunto">Conjunto</option>
                 <option value="Visita">Visita</option>
                 <option value="Serviço">Serviço</option>
                 <option value="Ponto">Ponto</option>
               </select>
             </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
             <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancelar</button>
             <button onClick={handleSave} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 flex items-center gap-2">
                <Save className="w-4 h-4" /> Salvar Serviço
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
            <h2 className="text-xl font-bold text-slate-800">Catálogo de Serviços</h2>
            <p className="text-slate-500 text-sm">Gestão de mão de obra e tipos de serviço</p>
         </div>
         <button 
           onClick={handleNew}
           className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700"
         >
            <Plus className="w-4 h-4" /> Novo Serviço
         </button>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center justify-between">
         <div className="flex gap-4 items-center flex-1 w-full">
             <Search className="w-4 h-4 text-slate-400" />
             <input 
               placeholder="Buscar serviço..." 
               className="flex-1 text-sm outline-none"
               value={searchTerm}
               onChange={e => setSearchTerm(e.target.value)}
             />
         </div>

         {/* View Toggle */}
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
      </div>

      {displayMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredServices.map(service => (
              <div key={service.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 hover:border-blue-300 transition-all group relative">
                 <div className="flex justify-between items-start mb-3">
                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                       <Briefcase className="w-6 h-6" />
                    </div>
                    <div className="text-right">
                       <span className="block text-xs font-mono text-slate-400">/{service.unit}</span>
                       <span className="font-bold text-lg text-slate-800">R$ {service.price.toFixed(2)}</span>
                    </div>
                 </div>

                 <h3 className="font-bold text-slate-800 mb-1">{service.name}</h3>
                 <p className="text-xs text-slate-500 mb-4 h-8 line-clamp-2">{service.description}</p>

                 <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                     <button onClick={() => handleEdit(service)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                        <Edit className="w-4 h-4" />
                     </button>
                     <button onClick={() => handleDelete(service.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                     </button>
                 </div>
              </div>
            ))}

            {filteredServices.length === 0 && (
               <div className="col-span-full text-center py-12 text-slate-400">
                  Nenhum serviço encontrado no catálogo.
               </div>
            )}
          </div>
      ) : (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto no-scrollbar">
              <table className="w-full text-sm text-left min-w-[600px]">
                  <thead className="bg-slate-50 text-slate-700 font-medium border-b border-slate-200">
                      <tr>
                          <th className="px-6 py-4">Serviço</th>
                          <th className="px-6 py-4">Unidade</th>
                          <th className="px-6 py-4">Preço</th>
                          <th className="px-6 py-4 text-right">Ações</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {filteredServices.map(service => (
                          <tr key={service.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4">
                                  <div className="font-medium text-slate-800">{service.name}</div>
                                  <div className="text-xs text-slate-500 truncate max-w-[250px]">{service.description}</div>
                              </td>
                              <td className="px-6 py-4 text-slate-600">{service.unit}</td>
                              <td className="px-6 py-4 font-bold text-slate-800">R$ {service.price.toFixed(2)}</td>
                              <td className="px-6 py-4 text-right flex justify-end gap-2">
                                  <button onClick={() => handleEdit(service)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                                      <Edit className="w-4 h-4" />
                                  </button>
                                  <button onClick={() => handleDelete(service.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                                      <Trash2 className="w-4 h-4" />
                                  </button>
                              </td>
                          </tr>
                      ))}
                      {filteredServices.length === 0 && (
                          <tr>
                              <td colSpan={4} className="px-6 py-12 text-center text-slate-400">Nenhum serviço encontrado.</td>
                          </tr>
                      )}
                  </tbody>
              </table>
          </div>
      )}
    </div>
  );
};
