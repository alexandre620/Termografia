import React, { useState, useRef, useEffect } from 'react';
import { AppData, Client, Technician, SystemUser } from '../types';
import { User, Phone, MapPin, Plus, Briefcase, Power, Mail, FileBadge, Check, X, Search, Loader2, PenTool, Eraser, ArrowLeft, Save, Trash2, Shield, Key } from 'lucide-react';

interface Props {
  data: AppData;
  type: 'clients' | 'technicians';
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
            <div className={`relative border-2 rounded-xl overflow-hidden w-full h-32 ${(!isEditing && signature) ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white shadow-inner'}`}>
                {signature && !isEditing ? (
                    <div className="relative h-full w-full flex items-center justify-center group p-4">
                        <img src={signature} alt="Assinatura" className="max-h-full max-w-full object-contain" />
                    </div>
                ) : (
                    <>
                        <canvas 
                            ref={canvasRef}
                            width={500}
                            height={128}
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

export const ResourceManager: React.FC<Props> = ({ data, type, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [tempName, setTempName] = useState('');
  const [tempPhone, setTempPhone] = useState('');
  const [tempSpecialty, setTempSpecialty] = useState(''); // Formerly tempExtra for Technicians
  const [tempHasTR, setTempHasTR] = useState(false);
  const [tempSignature, setTempSignature] = useState('');
  
  // Client specific fields
  const [tempEmail, setTempEmail] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [tempDocument, setTempDocument] = useState('');
  const [docError, setDocError] = useState('');

  // Structured Address
  const [tempZip, setTempZip] = useState('');
  const [tempStreet, setTempStreet] = useState('');
  const [tempNumber, setTempNumber] = useState('');
  const [tempComplement, setTempComplement] = useState('');
  const [tempNeighborhood, setTempNeighborhood] = useState('');
  const [tempCity, setTempCity] = useState('');
  const [tempState, setTempState] = useState('');
  
  const [loadingCep, setLoadingCep] = useState(false);

  // --- Validation Helpers ---
  const isValidCPF = (cpf: string) => {
    cpf = cpf.replace(/[^\d]+/g, '');
    if (cpf.length !== 11 || !!cpf.match(/(\d)\1{10}/)) return false;
    let sum = 0;
    let remainder;
    for (let i = 1; i <= 9; i++) sum = sum + parseInt(cpf.substring(i - 1, i)) * (11 - i);
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cpf.substring(9, 10))) return false;
    sum = 0;
    for (let i = 1; i <= 10; i++) sum = sum + parseInt(cpf.substring(i - 1, i)) * (12 - i);
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cpf.substring(10, 11))) return false;
    return true;
  };

  const isValidCNPJ = (cnpj: string) => {
    cnpj = cnpj.replace(/[^\d]+/g, '');
    if (cnpj.length !== 14) return false;
    if (/^(\d)\1+$/.test(cnpj)) return false;
    let t = cnpj.length - 2,
        d = cnpj.substring(t),
        d1 = parseInt(d.charAt(0)),
        d2 = parseInt(d.charAt(1)),
        calc = (x: number) => {
          let n = cnpj.substring(0, x),
              y = x - 7,
              s = 0,
              r = 0;
          for (let i = x; i >= 1; i--) {
            s += parseInt(n.charAt(x - i)) * y--;
            if (y < 2) y = 9;
          }
          r = 11 - (s % 11);
          return r > 9 ? 0 : r;
        };
    return calc(t) === d1 && calc(t + 1) === d2;
  };

  const validateDocument = (doc: string) => {
    const cleanDoc = doc.replace(/[^\d]+/g, '');
    if (cleanDoc.length === 11) return isValidCPF(cleanDoc);
    if (cleanDoc.length === 14) return isValidCNPJ(cleanDoc);
    return false;
  };

  const handleCepSearch = async () => {
    const cleanCep = tempZip.replace(/\D/g, '');
    if (cleanCep.length !== 8) {
        alert("CEP inválido. Digite 8 números.");
        return;
    }

    setLoadingCep(true);
    try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await response.json();
        
        if (data.erro) {
            alert("CEP não encontrado.");
        } else {
            setTempStreet(data.logradouro);
            setTempNeighborhood(data.bairro);
            setTempCity(data.localidade);
            setTempState(data.uf);
        }
    } catch (error) {
        console.error("Erro ao buscar CEP", error);
        alert("Erro de conexão ao buscar CEP.");
    } finally {
        setLoadingCep(false);
    }
  };

  const handleAddNew = () => {
    setEditingId(null);
    setTempName(''); 
    setTempPhone(''); 
    setTempSpecialty('');
    setTempHasTR(false);
    setTempSignature('');
    setTempEmail(''); 
    setTempPassword('');
    setTempDocument(''); 
    setDocError('');
    
    // Address
    setTempZip('');
    setTempStreet('');
    setTempNumber('');
    setTempComplement('');
    setTempNeighborhood('');
    setTempCity('');
    setTempState('');
    
    setViewMode('form');
  };

  const handleEdit = (item: any) => {
    setEditingId(item.id);
    setTempName(item.name || '');
    setTempPhone(item.phone || '');
    
    if (type === 'clients') {
        const client = item as Client;
        setTempEmail(client.email || '');
        setTempDocument(client.document || '');
        // ... (existing address logic)
        setTempSignature(client.signatureUrl || '');
    } else {
        const tech = item as SystemUser;
        setTempEmail(tech.email || '');
        setTempPassword(''); // Don't show password
        setTempPhone(tech.phone || '');
        setTempSpecialty(tech.specialty || '');
        setTempHasTR(!!tech.hasTR);
        setTempSignature(tech.signatureUrl || '');
    }
    setViewMode('form');
  };

  const handleDelete = (id: string) => {
    const itemName = type === 'clients' ? 'cliente' : 'técnico';
    if (confirm(`Tem certeza que deseja excluir este ${itemName}? Esta ação não pode ser desfeita.`)) {
      if (type === 'clients') {
        onUpdate({
          ...data,
          clients: data.clients.filter(c => c.id !== id)
        });
      } else {
        onUpdate({
          ...data,
          systemUsers: data.systemUsers.filter(t => t.id !== id)
        });
      }
    }
  };

  const hashPassword = async (pwd: string) => {
    const msgUint8 = new TextEncoder().encode(pwd);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const handleSave = async () => {
    if (!tempName) {
        alert('O nome é obrigatório.');
        return;
    }

    const id = editingId || Math.random().toString(36).substr(2, 9);
    
    if (type === 'clients') {
        if (tempDocument && !validateDocument(tempDocument)) {
            setDocError('CPF ou CNPJ inválido.');
            return;
        }

        // ... (address formatting)
        let formattedAddress = tempStreet;
        if (tempNumber) formattedAddress += `, ${tempNumber}`;
        if (tempComplement) formattedAddress += ` (${tempComplement})`;
        if (tempNeighborhood) formattedAddress += ` - ${tempNeighborhood}`;
        if (tempCity && tempState) formattedAddress += ` - ${tempCity}/${tempState}`;
        if (!formattedAddress) formattedAddress = 'Endereço não informado';

        const newClient: Client = {
            id,
            name: tempName,
            phone: tempPhone,
            email: tempEmail,
            document: tempDocument,
            address: formattedAddress,
            zipCode: tempZip,
            street: tempStreet,
            number: tempNumber,
            complement: tempComplement,
            neighborhood: tempNeighborhood,
            city: tempCity,
            state: tempState,
            signatureUrl: tempSignature
        };

        if (editingId) {
            onUpdate({ 
                ...data, 
                clients: data.clients.map(c => c.id === id ? newClient : c) 
            });
        } else {
            onUpdate({ ...data, clients: [...data.clients, newClient] });
        }
    } else {
        const email = tempEmail.toLowerCase().trim();
        if (!email) {
            alert('O e-mail é obrigatório para técnicos (usado para login).');
            return;
        }

        let passwordHash = '';
        if (tempPassword) {
            passwordHash = await hashPassword(tempPassword);
        } else if (!editingId) {
            alert('Uma senha inicial é obrigatória para novos técnicos.');
            return;
        }

        const existingUser = data.systemUsers.find(u => u.id === id);
        const newUser: SystemUser = {
            id,
            name: tempName,
            email: email,
            role: 'technician',
            active: existingUser ? existingUser.active : true,
            phone: tempPhone,
            specialty: tempSpecialty || 'Geral',
            hasTR: tempHasTR,
            signatureUrl: tempSignature,
            passwordHash: passwordHash || existingUser?.passwordHash || ''
        };

        // Sync both for immediate local UI consistency
        const newTech: Technician = {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            active: newUser.active,
            phone: newUser.phone,
            specialty: newUser.specialty,
            signatureUrl: newUser.signatureUrl,
            hasTR: newUser.hasTR,
            passwordHash: newUser.passwordHash
        };

        if (editingId) {
            onUpdate({
                ...data,
                systemUsers: data.systemUsers.map(u => u.id === id ? newUser : u),
                technicians: data.technicians.map(t => t.id === id ? newTech : t)
            });
        } else {
            onUpdate({
                ...data,
                systemUsers: [...data.systemUsers, newUser],
                technicians: [...data.technicians, newTech]
            });
        }
    }
    setViewMode('list');
  };

  const items = type === 'clients' 
    ? data.clients 
    : data.systemUsers.filter(u => u.role === 'technician');

  if (viewMode === 'form') {
      return (
        <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between mb-6">
                <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                    <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                </button>
                <h2 className="text-xl font-bold text-slate-800">
                    {editingId ? 'Editar Cadastro' : 'Novo Cadastro'}
                </h2>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
               {/* Basic Info */}
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Nome *</label>
                        <input 
                            className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                            value={tempName} 
                            onChange={e => setTempName(e.target.value)} 
                            placeholder="Nome completo" 
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                        <input 
                            className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                            value={tempPhone} 
                            onChange={e => setTempPhone(e.target.value)} 
                            placeholder="(00) 00000-0000" 
                        />
                    </div>

                    {type === 'technicians' && (
                      <>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">E-mail (Login) *</label>
                            <input 
                                className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                value={tempEmail} 
                                onChange={e => setTempEmail(e.target.value)} 
                                placeholder="tecnico@empresa.com" 
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Senha de Acesso</label>
                            <div className="relative">
                                <input 
                                    type="password"
                                    className="w-full border border-slate-300 rounded-lg p-2 pr-10 text-sm" 
                                    value={tempPassword} 
                                    onChange={e => setTempPassword(e.target.value)} 
                                    placeholder={editingId ? "Deixe em branco para manter" : "Senha inicial"} 
                                />
                                <Key className="absolute right-3 top-2.5 w-4 h-4 text-slate-400" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Especialidade</label>
                            <input 
                                className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                value={tempSpecialty} 
                                onChange={e => setTempSpecialty(e.target.value)} 
                                placeholder="Ex: Split, VRF" 
                            />
                        </div>
                        <div className="flex items-center gap-2 mt-6">
                            <label className="flex items-center gap-2 cursor-pointer group">
                                <div className="relative">
                                    <input 
                                        type="checkbox"
                                        className="sr-only"
                                        checked={tempHasTR}
                                        onChange={e => setTempHasTR(e.target.checked)}
                                    />
                                    <div className={`w-10 h-6 rounded-full transition-colors ${tempHasTR ? 'bg-blue-600' : 'bg-slate-200'}`}></div>
                                    <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${tempHasTR ? 'translate-x-4' : ''}`}></div>
                                </div>
                                <span className="text-sm font-bold text-slate-700 uppercase">Responsável Técnico (TR)</span>
                            </label>
                        </div>
                      </>
                    )}

                    {type === 'clients' && (
                        <>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempEmail} 
                                    onChange={e => setTempEmail(e.target.value)} 
                                    placeholder="cliente@email.com" 
                                />
                            </div>
                            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                               <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">CPF ou CNPJ</label>
                                    <input 
                                        className={`w-full border rounded-lg p-2 text-sm ${docError ? 'border-red-300 focus:ring-red-200' : 'border-slate-300'}`} 
                                        value={tempDocument} 
                                        onChange={e => {
                                            setTempDocument(e.target.value);
                                            setDocError('');
                                        }} 
                                        placeholder="Apenas números ou formatado" 
                                    />
                                    {docError && <span className="text-[10px] text-red-500 font-bold mt-1">{docError}</span>}
                               </div>
                            </div>
                        </>
                    )}
               </div>

               {/* Address Section (Clients Only) */}
               {type === 'clients' && (
                   <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                        <h5 className="font-bold text-slate-700 text-sm mb-3 flex items-center gap-2">
                            <MapPin className="w-4 h-4" /> Endereço Completo
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                            <div className="md:col-span-1">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">CEP</label>
                                <div className="flex gap-1">
                                    <input 
                                        className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                        value={tempZip} 
                                        onChange={e => setTempZip(e.target.value)} 
                                        placeholder="00000-000" 
                                    />
                                    <button 
                                        onClick={handleCepSearch} 
                                        disabled={loadingCep}
                                        className="bg-white border border-slate-300 text-slate-600 p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50"
                                        title="Buscar CEP"
                                    >
                                        {loadingCep ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                            <div className="md:col-span-3">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Logradouro (Rua/Av)</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempStreet} 
                                    onChange={e => setTempStreet(e.target.value)} 
                                    placeholder="Rua das Flores" 
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Número</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempNumber} 
                                    onChange={e => setTempNumber(e.target.value)} 
                                    placeholder="123" 
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Complemento</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempComplement} 
                                    onChange={e => setTempComplement(e.target.value)} 
                                    placeholder="Apto 101" 
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bairro</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempNeighborhood} 
                                    onChange={e => setTempNeighborhood(e.target.value)} 
                                    placeholder="Centro" 
                                />
                            </div>
                            <div className="md:col-span-3">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Cidade</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempCity} 
                                    onChange={e => setTempCity(e.target.value)} 
                                    placeholder="São Paulo" 
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">UF</label>
                                <input 
                                    className="w-full border border-slate-300 rounded-lg p-2 text-sm" 
                                    value={tempState} 
                                    onChange={e => setTempState(e.target.value)} 
                                    placeholder="SP" 
                                    maxLength={2}
                                />
                            </div>
                        </div>
                   </div>
               )}

               {/* Signature Section */}
               <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <SignaturePad 
                       label={type === 'technicians' ? "Assinatura Padrão do Técnico" : "Assinatura do Cliente / Responsável"}
                       initialSignature={tempSignature}
                       onSave={setTempSignature}
                    />
                    <p className="text-[10px] text-slate-500 mt-2">
                        {type === 'technicians' 
                           ? "* Esta assinatura poderá ser usada automaticamente nas Ordens de Serviço." 
                           : "* Esta assinatura poderá ser exibida nos contratos e documentos de PMOC."}
                    </p>
               </div>
               
               <div className="flex gap-3 justify-end border-t border-slate-100 pt-4 mt-4">
                 <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancelar</button>
                 <button onClick={handleSave} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg shadow-lg shadow-blue-200 hover:bg-blue-700 flex items-center gap-2">
                   <Save className="w-4 h-4" /> {editingId ? 'Atualizar' : 'Salvar Cadastro'}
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
            <h2 className="text-xl font-bold text-slate-800 capitalize">{type === 'clients' ? 'Gestão de Clientes' : 'Técnicos e Colaboradores'}</h2>
            <p className="text-slate-500 text-sm">Base de cadastros ativa</p>
         </div>
         <button 
           onClick={handleAddNew}
           className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-blue-700 shadow-sm"
         >
            <Plus className="w-4 h-4" /> Adicionar
         </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto no-scrollbar">
         <table className="w-full text-left text-sm min-w-[800px]">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-medium">Nome</th>
                <th className="px-6 py-4 font-medium">Contato</th>
                <th className="px-6 py-4 font-medium">{type === 'clients' ? 'Localização' : 'Especialidade'}</th>
                {type === 'clients' && <th className="px-6 py-4 font-medium">Documento</th>}
                {type === 'technicians' && <th className="px-6 py-4 font-medium">Status</th>}
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item: any) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 font-medium text-slate-800">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                           {type === 'clients' ? <User className="w-4 h-4" /> : <Briefcase className="w-4 h-4" />}
                        </div>
                        <div>
                            <div>{item.name}</div>
                            {type === 'clients' && item.email && (
                                <div className="text-xs text-slate-400 flex items-center gap-1">
                                    <Mail className="w-3 h-3" /> {item.email}
                                </div>
                            )}
                            {type === 'technicians' && item.hasTR && (
                                <div className="text-[10px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 mt-0.5 rounded-full flex items-center gap-1 w-fit">
                                    <FileBadge className="w-3 h-3" /> TR
                                </div>
                            )}
                        </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                     <div className="flex items-center gap-2"><Phone className="w-3 h-3" /> {item.phone}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                     {type === 'clients' ? (
                       <div className="flex items-start gap-2 max-w-xs">
                          <MapPin className="w-3 h-3 mt-0.5 shrink-0" /> 
                          <span className="text-xs leading-relaxed">{item.address}</span>
                       </div>
                     ) : (
                       <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">{item.specialty}</span>
                     )}
                  </td>
                  {type === 'clients' && (
                      <td className="px-6 py-4 text-slate-600 text-xs">
                          {item.document ? (
                             <div className="flex items-center gap-1">
                                <FileBadge className="w-3 h-3 text-slate-400" />
                                {item.document}
                             </div>
                          ) : <span className="text-slate-300">-</span>}
                      </td>
                  )}
                  {type === 'technicians' && (
                    <td className="px-6 py-4">
                       <span className={`flex items-center gap-1.5 text-xs font-bold ${item.active ? 'text-emerald-600' : 'text-slate-400'}`}>
                          <Power className="w-3 h-3" /> {item.active ? 'Ativo' : 'Inativo'}
                       </span>
                    </td>
                  )}
                  <td className="px-6 py-4 text-right">
                     <div className="flex justify-end gap-2">
                        <button 
                           onClick={() => handleEdit(item)}
                           className="text-slate-400 hover:text-blue-600 p-1.5 hover:bg-blue-50 rounded transition-colors"
                           title="Editar"
                        >
                           <PenTool className="w-4 h-4" />
                        </button>
                        <button 
                           onClick={() => handleDelete(item.id)}
                           className="text-slate-400 hover:text-red-600 p-1.5 hover:bg-red-50 rounded transition-colors"
                           title="Excluir"
                        >
                           <Trash2 className="w-4 h-4" />
                        </button>
                     </div>
                  </td>
                </tr>
              ))}
            </tbody>
         </table>
      </div>
    </div>
  );
};