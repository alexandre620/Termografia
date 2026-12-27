
import React, { useState } from 'react';
import { AppData, Product } from '../types';
import { Plus, Search, Edit, Trash2, Package, AlertCircle, Save, ArrowLeft, Calculator, LayoutGrid, List } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

export const ProductManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [displayMode, setDisplayMode] = useState<'grid' | 'table'>('grid'); // New state for display toggle
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Product>>({});

  const filteredProducts = data.products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleNew = () => {
    setEditingId(null);
    setFormData({
      stock: 0,
      minStock: 5,
      price: 0,
      purchasePrice: 0,
      margin: 0
    });
    setViewMode('form');
  };

  const handleEdit = (product: Product) => {
    setEditingId(product.id);
    setFormData({ ...product });
    setViewMode('form');
  };

  // --- Calculation Logic ---
  const handlePurchasePriceChange = (val: number) => {
    const margin = formData.margin || 0;
    const newSalePrice = val * (1 + margin / 100);
    setFormData({ 
      ...formData, 
      purchasePrice: val, 
      price: parseFloat(newSalePrice.toFixed(2)) 
    });
  };

  const handleMarginChange = (val: number) => {
    const cost = formData.purchasePrice || 0;
    const newSalePrice = cost * (1 + val / 100);
    setFormData({ 
      ...formData, 
      margin: val, 
      price: parseFloat(newSalePrice.toFixed(2)) 
    });
  };

  const handleSalePriceChange = (val: number) => {
    const cost = formData.purchasePrice || 0;
    if (cost > 0) {
      const newMargin = ((val / cost) - 1) * 100;
      setFormData({ 
        ...formData, 
        price: val, 
        margin: parseFloat(newMargin.toFixed(2)) 
      });
    } else {
      setFormData({ ...formData, price: val });
    }
  };

  const handleSave = () => {
    if (!formData.name || !formData.price || !formData.sku) {
      alert("Nome, SKU e Preço de Venda são obrigatórios.");
      return;
    }

    const newProduct: Product = {
      id: editingId || Math.random().toString(36).substr(2, 9),
      name: formData.name!,
      sku: formData.sku!,
      description: formData.description || '',
      price: Number(formData.price),
      purchasePrice: Number(formData.purchasePrice) || 0,
      margin: Number(formData.margin) || 0,
      stock: Number(formData.stock) || 0,
      minStock: Number(formData.minStock) || 0
    };

    let newProducts = [...data.products];
    if (editingId) {
      newProducts = newProducts.map(p => p.id === editingId ? newProduct : p);
    } else {
      newProducts.push(newProduct);
    }

    onUpdate({ ...data, products: newProducts });
    setViewMode('list');
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja remover este produto?')) {
      onUpdate({ ...data, products: data.products.filter(p => p.id !== id) });
    }
  };

  if (viewMode === 'form') {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
            <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
          </button>
          <h2 className="text-xl font-bold text-slate-800">{editingId ? 'Editar Produto' : 'Novo Produto'}</h2>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div className="grid grid-cols-2 gap-6">
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Produto *</label>
               <input 
                 className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                 value={formData.name || ''}
                 onChange={e => setFormData({...formData, name: e.target.value})}
                 placeholder="Ex: Gás Refrigerante R410A"
               />
             </div>
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Código / SKU *</label>
               <input 
                 className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                 value={formData.sku || ''}
                 onChange={e => setFormData({...formData, sku: e.target.value})}
                 placeholder="Ex: GAS-410"
               />
             </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
            <textarea 
              className="w-full border border-slate-300 rounded-lg p-2 text-sm h-24"
              value={formData.description || ''}
              onChange={e => setFormData({...formData, description: e.target.value})}
            />
          </div>

          {/* Pricing Calculation Section */}
          <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
             <h4 className="text-sm font-bold text-blue-800 mb-3 flex items-center gap-2">
                <Calculator className="w-4 h-4" /> Formação de Preço
             </h4>
             <div className="grid grid-cols-3 gap-4">
                <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Preço Compra (R$)</label>
                   <input 
                     type="number"
                     className="w-full border border-blue-200 rounded-lg p-2 text-sm focus:border-blue-500 outline-none"
                     value={formData.purchasePrice ?? 0}
                     onChange={e => handlePurchasePriceChange(Number(e.target.value))}
                     placeholder="0.00"
                   />
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Margem (%)</label>
                   <input 
                     type="number"
                     className="w-full border border-blue-200 rounded-lg p-2 text-sm focus:border-blue-500 outline-none"
                     value={formData.margin ?? 0}
                     onChange={e => handleMarginChange(Number(e.target.value))}
                     placeholder="0%"
                   />
                </div>
                <div>
                   <label className="block text-xs font-bold text-blue-700 uppercase mb-1">Preço Venda (R$) *</label>
                   <input 
                     type="number"
                     className="w-full border-2 border-blue-500 rounded-lg p-2 text-sm font-bold text-slate-800"
                     value={formData.price ?? 0}
                     onChange={e => handleSalePriceChange(Number(e.target.value))}
                     placeholder="0.00"
                   />
                </div>
             </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Estoque Atual</label>
               <input 
                 type="number"
                 className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                 value={formData.stock ?? 0}
                 onChange={e => setFormData({...formData, stock: Number(e.target.value)})}
               />
             </div>
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Estoque Mínimo</label>
               <input 
                 type="number"
                 className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                 value={formData.minStock ?? 0}
                 onChange={e => setFormData({...formData, minStock: Number(e.target.value)})}
               />
             </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
             <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancelar</button>
             <button onClick={handleSave} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 flex items-center gap-2">
                <Save className="w-4 h-4" /> Salvar Produto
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
            <h2 className="text-xl font-bold text-slate-800">Produtos & Estoque</h2>
            <p className="text-slate-500 text-sm">Gestão de peças e materiais para OS</p>
         </div>
         <button 
           onClick={handleNew}
           className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700"
         >
            <Plus className="w-4 h-4" /> Novo Produto
         </button>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center justify-between">
         <div className="flex gap-4 items-center flex-1 w-full">
             <Search className="w-4 h-4 text-slate-400" />
             <input 
               placeholder="Buscar por nome ou SKU..." 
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
            {filteredProducts.map(product => (
              <div key={product.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 hover:border-blue-300 transition-all group relative">
                 <div className="flex justify-between items-start mb-3">
                    <div className="p-2 bg-slate-100 rounded-lg text-slate-600">
                       <Package className="w-6 h-6" />
                    </div>
                    <div className="text-right">
                       <span className="block text-xs font-mono text-slate-400">{product.sku}</span>
                       <span className="font-bold text-lg text-slate-800">R$ {product.price.toFixed(2)}</span>
                    </div>
                 </div>

                 <h3 className="font-bold text-slate-800 mb-1">{product.name}</h3>
                 <p className="text-xs text-slate-500 mb-4 h-8 line-clamp-2">{product.description}</p>
                 
                 <div className="mb-4 text-xs bg-slate-50 p-2 rounded flex justify-between text-slate-500">
                     <span>Custo: R$ {product.purchasePrice?.toFixed(2) || '0.00'}</span>
                     <span>Margem: {product.margin?.toFixed(1) || '0'}%</span>
                 </div>

                 <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                    <div className={`flex items-center gap-1.5 text-sm font-bold ${product.stock <= product.minStock ? 'text-red-500' : 'text-emerald-600'}`}>
                       {product.stock <= product.minStock && <AlertCircle className="w-4 h-4" />}
                       {product.stock} un. em estoque
                    </div>
                    <div className="flex gap-2">
                       <button onClick={() => handleEdit(product)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                          <Edit className="w-4 h-4" />
                       </button>
                       <button onClick={() => handleDelete(product.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 className="w-4 h-4" />
                       </button>
                    </div>
                 </div>
              </div>
            ))}
            {filteredProducts.length === 0 && (
               <div className="col-span-full text-center py-12 text-slate-400">
                  Nenhum produto encontrado.
               </div>
            )}
          </div>
      ) : (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto no-scrollbar">
              <table className="w-full text-sm text-left min-w-[700px]">
                  <thead className="bg-slate-50 text-slate-700 font-medium border-b border-slate-200">
                      <tr>
                          <th className="px-6 py-4">Produto</th>
                          <th className="px-6 py-4">SKU</th>
                          <th className="px-6 py-4">Estoque</th>
                          <th className="px-6 py-4">Preço Custo</th>
                          <th className="px-6 py-4">Preço Venda</th>
                          <th className="px-6 py-4 text-right">Ações</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {filteredProducts.map(product => (
                          <tr key={product.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4">
                                  <div className="font-medium text-slate-800">{product.name}</div>
                                  <div className="text-xs text-slate-500 truncate max-w-[200px]">{product.description}</div>
                              </td>
                              <td className="px-6 py-4 font-mono text-xs text-slate-500">{product.sku}</td>
                              <td className="px-6 py-4">
                                  <span className={`font-bold ${product.stock <= product.minStock ? 'text-red-500' : 'text-emerald-600'}`}>
                                      {product.stock} un
                                  </span>
                              </td>
                              <td className="px-6 py-4 text-slate-500">R$ {product.purchasePrice?.toFixed(2)}</td>
                              <td className="px-6 py-4 font-bold text-slate-800">R$ {product.price.toFixed(2)}</td>
                              <td className="px-6 py-4 text-right flex justify-end gap-2">
                                  <button onClick={() => handleEdit(product)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                                      <Edit className="w-4 h-4" />
                                  </button>
                                  <button onClick={() => handleDelete(product.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                                      <Trash2 className="w-4 h-4" />
                                  </button>
                              </td>
                          </tr>
                      ))}
                      {filteredProducts.length === 0 && (
                          <tr>
                              <td colSpan={6} className="px-6 py-12 text-center text-slate-400">Nenhum produto encontrado.</td>
                          </tr>
                      )}
                  </tbody>
              </table>
          </div>
      )}
    </div>
  );
};
