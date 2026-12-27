import React, { useState, useMemo, useEffect } from 'react';
import { AppData, Sale, SaleItem, Product, ServiceItem } from '../types';
import { ShoppingCart, Plus, Search, User, Package, Briefcase, ArrowLeft, DollarSign, Receipt, QrCode, CreditCard, Barcode, Banknote, Wallet, Loader2, CheckCircle2, Copy, ExternalLink, X, Printer, Eye, Trash2 } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

// CRC16 Helper for Pix EMV
const getCRC16 = (str: string) => {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
        crc ^= str.charCodeAt(i) << 8;
        for (let j = 0; j < 8; j++) {
            if ((crc & 0x8000) !== 0) {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc = crc << 1;
            }
        }
    }
    return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
};

// Normalize inputs and remove accents/special chars for Pix
const cleanPixString = (str: string) => {
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9 ]/g, '')
        .trim();
};

// Basic Pix Payload Generator
const generatePixPayload = (key: string, name: string, city: string, amount: string) => {
    // Normalize inputs
    const cleanKey = key.trim();
    const cleanName = cleanPixString(name || 'RECEBEDOR').substring(0, 25);
    const cleanCity = cleanPixString(city || 'CIDADE').substring(0, 15);
    const cleanAmount = amount.replace(',', '.'); // Ensure dot as decimal separator
    
    // Helper to build TLV
    const tlv = (id: string, value: string) => {
        const len = value.length.toString().padStart(2, '0');
        return `${id}${len}${value}`;
    };

    const merchantAccountInfo = 
        tlv('00', 'br.gov.bcb.pix') + 
        tlv('01', cleanKey);

    let payload = 
        '000201' + // Payload Format Indicator
        tlv('26', merchantAccountInfo) + 
        tlv('52', '0000') + // Merchant Category Code
        tlv('53', '986') + // Transaction Currency (BRL)
        tlv('54', cleanAmount) + // Transaction Amount
        tlv('58', 'BR') + // Country Code
        tlv('59', cleanName) + // Merchant Name
        tlv('60', cleanCity) + // Merchant City
        tlv('62', tlv('05', 'PDV')); // Additional Data Field (Reference Label - PDV instead of ***)

    // Calculate CRC
    payload += '6304';
    const crcValue = getCRC16(payload);
    return payload + crcValue;
};

export const SalesManager: React.FC<Props> = ({ data, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'pos' | 'details'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  
  // POS State
  const [selectedClientId, setSelectedClientId] = useState('');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'products' | 'services'>('products');
  const [paymentMethod, setPaymentMethod] = useState('Pix');

  // Details View State
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  // Mercado Pago Payment State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentStep, setPaymentStep] = useState<'loading' | 'ready' | 'success'>('loading');
  const [mpPaymentType, setMpPaymentType] = useState<'pix' | 'boleto' | 'card'>('pix');
  const [mpQrCode, setMpQrCode] = useState('');
  const [pixPayload, setPixPayload] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCVC, setCardCVC] = useState('');

  // Derived Lists
  const salesHistory = useMemo(() => {
    return [...data.sales].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data.sales]);

  const filteredProducts = data.products.filter(p => 
    p.name.toLowerCase().includes(itemSearch.toLowerCase()) || 
    p.sku.toLowerCase().includes(itemSearch.toLowerCase())
  );

  const filteredServices = data.services.filter(s => 
    s.name.toLowerCase().includes(itemSearch.toLowerCase())
  );

  // POS Logic
  const addToCart = (item: Product | ServiceItem, type: 'product' | 'service') => {
    const existing = cart.find(c => c.itemId === item.id && c.type === type);
    
    if (existing) {
      // Check stock for products
      if (type === 'product') {
        const product = item as Product;
        if (existing.quantity + 1 > product.stock) {
          alert("Estoque insuficiente!");
          return;
        }
      }

      setCart(cart.map(c => 
        c.itemId === item.id && c.type === type
          ? { ...c, quantity: c.quantity + 1, total: (c.quantity + 1) * c.unitPrice }
          : c
      ));
    } else {
       // Check stock for products
       if (type === 'product') {
        const product = item as Product;
        if (product.stock < 1) {
          alert("Produto sem estoque!");
          return;
        }
      }

      const newItem: SaleItem = {
        itemId: item.id,
        type,
        name: item.name,
        quantity: 1,
        unitPrice: item.price,
        total: item.price
      };
      setCart([...cart, newItem]);
    }
  };

  const removeFromCart = (index: number) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    setCart(newCart);
  };

  const updateQuantity = (index: number, delta: number) => {
    const item = cart[index];
    const newQty = item.quantity + delta;
    
    if (newQty < 1) return;

    // Check stock limits for products
    if (item.type === 'product') {
      const product = data.products.find(p => p.id === item.itemId);
      if (product && newQty > product.stock) {
        alert("Limite de estoque atingido.");
        return;
      }
    }

    const newCart = [...cart];
    newCart[index] = {
      ...item,
      quantity: newQty,
      total: newQty * item.unitPrice
    };
    setCart(newCart);
  };

  const cartTotal = cart.reduce((acc, item) => acc + item.total, 0);

  const handleInitiateSale = () => {
      if (cart.length === 0) return;

      // If Mercado Pago is selected, open the modal workflow
      if (paymentMethod === 'Mercado Pago') {
          if (!data.settings.enableMercadoPago) {
              alert("Integração com Mercado Pago não está ativa nas configurações.");
              return;
          }
          
          setShowPaymentModal(true);
          setPaymentStep('loading');
          setMpPaymentType('pix'); 
          
          setTimeout(() => {
              // Simulate QR Code generation using valid-looking Pix Payload but with simulation ID
              const simPayload = generatePixPayload(
                '000.000.000-00', // Simulator Key
                data.settings.companyTradeName || data.settings.companyName || 'ARL CLIMA',
                data.settings.companyCity || 'SAO PAULO',
                cartTotal.toFixed(2)
              );
              setMpQrCode(simPayload);
              setPaymentStep('ready');
          }, 1500);
      } 
      // If standard Pix is selected
      else if (paymentMethod === 'Pix') {
          if (!data.settings.pixKey) {
              alert("Chave Pix não configurada! Vá em Configurações > Pagamentos e insira sua chave Pix para gerar QR Codes.");
              return;
          }
          
          setShowPaymentModal(true);
          setPaymentStep('ready');
          const payload = generatePixPayload(
              data.settings.pixKey, 
              data.settings.pixBeneficiaryName || data.settings.companyName || '', 
              data.settings.pixBeneficiaryCity || data.settings.companyCity || '',
              cartTotal.toFixed(2)
          );
          setPixPayload(payload);
      }
      else {
          // Standard methods finish immediately
          completeSale();
      }
  };

  const completeSale = () => {
    const newSale: Sale = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString(),
      clientId: selectedClientId || undefined,
      clientName: data.clients.find(c => c.id === selectedClientId)?.name || 'Consumidor Final',
      items: cart,
      totalValue: cartTotal,
      status: 'Finalizada',
      paymentMethod: paymentMethod
    };

    // Update Stock Levels
    const updatedProducts = data.products.map(prod => {
      const cartItem = cart.find(c => c.type === 'product' && c.itemId === prod.id);
      if (cartItem) {
        return { ...prod, stock: prod.stock - cartItem.quantity };
      }
      return prod;
    });

    onUpdate({
      ...data,
      sales: [newSale, ...data.sales],
      products: updatedProducts
    });

    // Reset
    setCart([]);
    setSelectedClientId('');
    setPaymentMethod('Pix');
    setShowPaymentModal(false);
    setPaymentStep('loading');
    setPixPayload('');
    setViewMode('list');
  };

  const handleViewDetails = (sale: Sale) => {
      setSelectedSale(sale);
      setViewMode('details');
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja excluir esta venda? Isso não irá restaurar automaticamente o estoque dos produtos.')) {
      onUpdate({
        ...data,
        sales: data.sales.filter(s => s.id !== id)
      });
    }
  };

  const paymentMethods = [
      { id: 'Pix', icon: QrCode, label: 'Pix' },
      { id: 'Cartão Crédito', icon: CreditCard, label: 'Crédito' },
      { id: 'Dinheiro', icon: Banknote, label: 'Dinheiro' },
      { id: 'Boleto', icon: Barcode, label: 'Boleto' },
  ];

  // Add Mercado Pago if enabled in settings
  const mpEnabled = data.settings.enableMercadoPago;

  // Calculate Boleto Expiration Date
  const boletoExpirationDate = new Date();
  boletoExpirationDate.setDate(boletoExpirationDate.getDate() + (data.settings.mercadoPagoBoletoExpirationDays || 3));

  const renderDetails = () => {
    if (!selectedSale) return null;
    return (
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6 print:hidden">
           <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
              <ArrowLeft className="w-5 h-5 mr-2" /> Voltar para Lista
           </button>
           <button onClick={() => window.print()} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
              <Printer className="w-4 h-4" /> Imprimir
           </button>
        </div>

        <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 print:border-0 print:shadow-none" id="printable-sale">
           {/* Receipt Header */}
           <div className="text-center border-b border-slate-200 pb-6 mb-6">
              {data.settings.companyLogo ? (
                  <img src={data.settings.companyLogo} className="h-12 mx-auto mb-3 object-contain" alt="Logo" />
              ) : (
                  <h2 className="text-2xl font-bold text-slate-800 uppercase">{data.settings.companyTradeName || data.settings.companyName}</h2>
              )}
              <p className="text-sm text-slate-500 font-mono mb-1">Comprovante de Venda #{selectedSale.id.slice(0,8).toUpperCase()}</p>
              <p className="text-sm text-slate-500">{new Date(selectedSale.date).toLocaleString('pt-BR')}</p>
           </div>

           {/* Client Info */}
           <div className="mb-6 flex justify-between items-end">
              <div>
                  <p className="text-xs text-slate-500 uppercase font-bold">Cliente</p>
                  <p className="font-bold text-slate-800 text-lg">{selectedSale.clientName}</p>
              </div>
              <div className="text-right">
                  <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold border border-emerald-200">
                      {selectedSale.status}
                  </span>
              </div>
           </div>

           {/* Items Table */}
           <div className="border border-slate-100 rounded-lg overflow-hidden mb-6">
               <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                     <tr className="text-slate-500 text-left">
                        <th className="py-3 px-4 font-medium">Item / Serviço</th>
                        <th className="py-3 px-4 text-center">Qtd</th>
                        <th className="py-3 px-4 text-right">Unit.</th>
                        <th className="py-3 px-4 text-right">Total</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {selectedSale.items.map((item, idx) => (
                        <tr key={idx}>
                           <td className="py-3 px-4 font-medium text-slate-700">
                               {item.name} 
                               <span className="text-xs text-slate-400 block font-normal">{item.type === 'product' ? 'Produto' : 'Serviço'}</span>
                           </td>
                           <td className="py-3 px-4 text-center">{item.quantity}</td>
                           <td className="py-3 px-4 text-right">R$ {item.unitPrice.toFixed(2)}</td>
                           <td className="py-3 px-4 text-right font-bold">R$ {item.total.toFixed(2)}</td>
                        </tr>
                     ))}
                  </tbody>
               </table>
           </div>

           {/* Totals */}
           <div className="flex justify-end">
               <div className="w-full md:w-1/2 bg-slate-50 p-4 rounded-lg border border-slate-100">
                  <div className="flex justify-between items-center mb-2">
                     <span className="text-sm text-slate-500">Forma de Pagamento</span>
                     <span className="font-medium text-slate-800">{selectedSale.paymentMethod || 'Não informado'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xl font-bold text-slate-900 pt-2 border-t border-slate-200 mt-2">
                     <span>Total Pago</span>
                     <span>R$ {selectedSale.totalValue.toFixed(2)}</span>
                  </div>
               </div>
           </div>
           
           {/* Footer */}
           <div className="mt-12 text-center text-xs text-slate-400 pt-4 border-t border-slate-100">
              <p>Documento não fiscal. Agradecemos a preferência!</p>
              <p className="mt-1">{data.settings.companyAddress} - {data.settings.companyPhone}</p>
           </div>
        </div>
      </div>
    );
  };

  // Render Components
  if (viewMode === 'pos') {
    return (
      <div className="h-[calc(100vh-8rem)] flex flex-col relative">
        
        {/* Payment Modal (Mercado Pago or Configured Pix) */}
        {showPaymentModal && (
            <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                    <div className={`${paymentMethod === 'Mercado Pago' ? 'bg-[#009EE3]' : 'bg-emerald-600'} p-4 flex justify-between items-center text-white`}>
                        <div className="flex items-center gap-2 font-bold">
                            <Wallet className="w-6 h-6" /> {paymentMethod === 'Mercado Pago' ? 'Mercado Livre / Pago' : 'Pagamento via Pix'}
                        </div>
                        <button onClick={() => setShowPaymentModal(false)} className="hover:bg-white/20 p-1 rounded">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    
                    <div className="p-6">
                        {paymentStep === 'loading' && (
                            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-3">
                                <Loader2 className="w-10 h-10 animate-spin text-[#009EE3]" />
                                <p className="text-sm font-medium">Gerando cobrança segura...</p>
                            </div>
                        )}

                        {paymentStep === 'ready' && (
                            <div className="space-y-6">
                                <div className="text-center">
                                    <p className="text-slate-500 text-sm">Total a Pagar</p>
                                    <h3 className="text-3xl font-bold text-slate-800">R$ {cartTotal.toFixed(2)}</h3>
                                </div>
                                
                                {paymentMethod === 'Mercado Pago' && (
                                    <div className="flex rounded-lg bg-slate-100 p-1">
                                        <button 
                                            onClick={() => setMpPaymentType('pix')}
                                            className={`flex-1 py-2 text-[10px] sm:text-xs font-bold rounded-md transition-all ${mpPaymentType === 'pix' ? 'bg-white text-[#009EE3] shadow-sm' : 'text-slate-500'}`}
                                        >
                                            Pix
                                        </button>
                                        <button 
                                            onClick={() => setMpPaymentType('card')}
                                            className={`flex-1 py-2 text-[10px] sm:text-xs font-bold rounded-md transition-all ${mpPaymentType === 'card' ? 'bg-white text-[#009EE3] shadow-sm' : 'text-slate-500'}`}
                                        >
                                            Cartão
                                        </button>
                                        <button 
                                            onClick={() => setMpPaymentType('boleto')}
                                            className={`flex-1 py-2 text-[10px] sm:text-xs font-bold rounded-md transition-all ${mpPaymentType === 'boleto' ? 'bg-white text-[#009EE3] shadow-sm' : 'text-slate-500'}`}
                                        >
                                            Boleto
                                        </button>
                                    </div>
                                )}

                                {/* CONTENT AREA BASED ON SELECTION */}
                                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col items-center gap-3">
                                    
                                    {/* CARD VIEW */}
                                    {paymentMethod === 'Mercado Pago' && mpPaymentType === 'card' && (
                                        <div className="w-full space-y-3">
                                            <div>
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Número do Cartão</label>
                                                <input 
                                                    className="w-full p-2 border border-slate-300 rounded text-sm font-mono"
                                                    placeholder="0000 0000 0000 0000"
                                                    value={cardNumber || ''}
                                                    onChange={e => setCardNumber(e.target.value)}
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Validade</label>
                                                    <input 
                                                        className="w-full p-2 border border-slate-300 rounded text-sm"
                                                        placeholder="MM/AA"
                                                        value={cardExpiry || ''}
                                                        onChange={e => setCardExpiry(e.target.value)}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">CVC</label>
                                                    <input 
                                                        className="w-full p-2 border border-slate-300 rounded text-sm"
                                                        placeholder="123"
                                                        value={cardCVC || ''}
                                                        onChange={e => setCardCVC(e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Titular</label>
                                                <input 
                                                    className="w-full p-2 border border-slate-300 rounded text-sm uppercase"
                                                    placeholder="NOME IGUAL NO CARTÃO"
                                                    value={cardName || ''}
                                                    onChange={e => setCardName(e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* PIX / QR CODE VIEW */}
                                    {(paymentMethod !== 'Mercado Pago' || mpPaymentType === 'pix') && (
                                        <>
                                            <div className="bg-white p-2 rounded-lg shadow-sm border border-slate-100">
                                                <img 
                                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(paymentMethod === 'Mercado Pago' ? mpQrCode : pixPayload)}`}
                                                    alt="QR Code Pix"
                                                    className="w-40 h-40"
                                                />
                                            </div>
                                            <p className="text-xs text-slate-500 text-center px-4">
                                                Escaneie o QR Code com seu app de banco.
                                            </p>
                                            <button 
                                                onClick={() => {
                                                    navigator.clipboard.writeText(paymentMethod === 'Mercado Pago' ? mpQrCode : pixPayload);
                                                    alert("Código copiado!");
                                                }}
                                                className="w-full flex items-center justify-center gap-2 p-3 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
                                            >
                                                <Copy className="w-4 h-4" /> Copiar código Pix
                                            </button>
                                        </>
                                    )}

                                    {/* BOLETO VIEW */}
                                    {paymentMethod === 'Mercado Pago' && mpPaymentType === 'boleto' && (
                                        <div className="w-full text-center space-y-4">
                                            <div className="bg-white p-4 rounded-lg border border-slate-200">
                                                <Barcode className="w-full h-16 text-slate-800" />
                                                <p className="text-[10px] font-mono mt-2 text-slate-500 break-all">
                                                    34191.79001 01043.510047 91020.150008 8 89990026000
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500 font-medium">Vencimento</p>
                                                <p className="text-sm font-bold text-slate-800">{boletoExpirationDate.toLocaleDateString()}</p>
                                            </div>
                                            <button 
                                                onClick={() => alert('Simulação: Boleto enviado para impressão')}
                                                className="w-full flex items-center justify-center gap-2 p-3 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
                                            >
                                                <Printer className="w-4 h-4" /> Imprimir Boleto
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {paymentMethod === 'Pix' && (
                                    <div className="text-center text-sm text-slate-600">
                                        <p>Beneficiário: <span className="font-bold">{data.settings.pixBeneficiaryName || 'Empresa'}</span></p>
                                    </div>
                                )}

                                <div className="pt-4 border-t border-slate-100">
                                    <button 
                                        onClick={() => paymentMethod === 'Mercado Pago' ? setPaymentStep('success') : completeSale()}
                                        className={`w-full font-bold py-3 rounded-xl transition-colors shadow-lg ${paymentMethod === 'Mercado Pago' ? 'bg-[#009EE3] hover:bg-[#0081b9] shadow-blue-200' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'} text-white`}
                                    >
                                        {paymentMethod === 'Mercado Pago' ? 'Simular Pagamento Aprovado' : 'Confirmar Recebimento'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {paymentStep === 'success' && (
                            <div className="py-8 flex flex-col items-center justify-center text-center gap-4 animate-in zoom-in duration-300">
                                <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center">
                                    <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-emerald-700">Pagamento Confirmado!</h3>
                                    <p className="text-slate-500 text-sm">A transação foi processada com sucesso.</p>
                                </div>
                                <button 
                                    onClick={completeSale}
                                    className="mt-4 bg-slate-800 text-white px-8 py-2 rounded-lg font-medium hover:bg-slate-900"
                                >
                                    Concluir Venda
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )}

        <div className="flex items-center justify-between mb-4">
           <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
              <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
           </button>
           <h2 className="text-xl font-bold text-emerald-800">Nova Venda (PDV)</h2>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 h-full overflow-hidden">
           {/* LEFT: Catalog */}
           <div className="flex-1 flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 space-y-4">
                 {/* Search Bar */}
                 <div className="relative">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input 
                      className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="Buscar produto ou serviço..."
                      value={itemSearch || ''}
                      onChange={e => setItemSearch(e.target.value)}
                    />
                 </div>
                 
                 {/* Tabs */}
                 <div className="flex bg-slate-100 p-1 rounded-lg">
                    <button 
                      onClick={() => setActiveTab('products')}
                      className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'products' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      Produtos
                    </button>
                    <button 
                      onClick={() => setActiveTab('services')}
                      className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'services' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      Serviços
                    </button>
                 </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
                 <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {activeTab === 'products' ? (
                       filteredProducts.map(prod => (
                          <button 
                            key={prod.id} 
                            onClick={() => addToCart(prod, 'product')}
                            disabled={prod.stock <= 0}
                            className={`p-3 bg-white border rounded-lg text-left transition-all hover:shadow-md ${prod.stock <= 0 ? 'opacity-50 border-slate-100' : 'border-slate-200 hover:border-emerald-300'}`}
                          >
                             <div className="flex justify-between items-start mb-2">
                                <Package className="w-5 h-5 text-slate-400" />
                                <span className="text-xs font-bold bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                   {prod.stock} un
                                </span>
                             </div>
                             <p className="font-medium text-slate-800 text-sm line-clamp-2 h-10">{prod.name}</p>
                             <p className="font-bold text-emerald-600 mt-1">R$ {prod.price.toFixed(2)}</p>
                          </button>
                       ))
                    ) : (
                       filteredServices.map(serv => (
                          <button 
                            key={serv.id} 
                            onClick={() => addToCart(serv, 'service')}
                            className="p-3 bg-white border border-slate-200 rounded-lg text-left transition-all hover:shadow-md hover:border-emerald-300"
                          >
                             <div className="mb-2">
                                <Briefcase className="w-5 h-5 text-blue-400" />
                             </div>
                             <p className="font-medium text-slate-800 text-sm line-clamp-2 h-10">{serv.name}</p>
                             <p className="font-bold text-emerald-600 mt-1">R$ {serv.price.toFixed(2)}</p>
                          </button>
                       ))
                    )}
                 </div>
              </div>
           </div>

           {/* RIGHT: Cart */}
           <div className="w-full lg:w-96 flex flex-col bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-emerald-50/50">
                 <label className="text-xs font-bold text-emerald-800 uppercase mb-1 block">Cliente</label>
                 <select 
                   className="w-full border border-emerald-200 rounded-lg p-2 text-sm bg-white"
                   value={selectedClientId}
                   onChange={e => setSelectedClientId(e.target.value)}
                 >
                    <option value="">Consumidor Final (Não identificado)</option>
                    {data.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                 </select>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                 {cart.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300">
                       <ShoppingCart className="w-12 h-12 mb-2" />
                       <p>Carrinho vazio</p>
                    </div>
                 ) : (
                    cart.map((item, idx) => (
                       <div key={`${item.itemId}-${idx}`} className="flex justify-between items-center p-2 border-b border-slate-100 last:border-0">
                          <div className="flex-1">
                             <p className="text-sm font-medium text-slate-800 line-clamp-1">{item.name}</p>
                             <p className="text-xs text-slate-500">Unit: R$ {item.unitPrice.toFixed(2)}</p>
                          </div>
                          <div className="flex items-center gap-3">
                             <div className="flex items-center border rounded-lg bg-slate-50">
                                <button onClick={() => updateQuantity(idx, -1)} className="px-2 py-1 text-slate-500 hover:bg-slate-200 rounded-l-lg">-</button>
                                <span className="text-xs font-bold w-6 text-center">{item.quantity}</span>
                                <button onClick={() => updateQuantity(idx, 1)} className="px-2 py-1 text-slate-500 hover:bg-slate-200 rounded-r-lg">+</button>
                             </div>
                             <div className="text-right w-20">
                                <p className="text-sm font-bold text-slate-700">R$ {item.total.toFixed(2)}</p>
                                <button onClick={() => removeFromCart(idx)} className="text-[10px] text-red-400 hover:underline">Remover</button>
                             </div>
                          </div>
                       </div>
                    ))
                 )}
              </div>
              
              {/* Payment Method Selection */}
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50">
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Forma de Pagamento</label>
                <div className="grid grid-cols-2 gap-2">
                    {mpEnabled && (
                        <button
                            onClick={() => setPaymentMethod('Mercado Pago')}
                            className={`col-span-2 flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-bold transition-all ${
                                paymentMethod === 'Mercado Pago' 
                                ? 'bg-[#009EE3] border-[#009EE3] text-white shadow-md' 
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#009EE3]'
                            }`}
                        >
                            <Wallet className="w-4 h-4" />
                            Mercado Livre / Pago (Pix / Cartão / Boleto)
                        </button>
                    )}
                    {paymentMethods.map(method => (
                        <button
                            key={method.id}
                            onClick={() => setPaymentMethod(method.id)}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs font-medium transition-all ${
                                paymentMethod === method.id 
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-700' 
                                : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-200'
                            }`}
                        >
                            <method.icon className="w-4 h-4" />
                            {method.label}
                        </button>
                    ))}
                </div>
              </div>

              <div className="p-6 bg-slate-50 border-t border-slate-200">
                 <div className="flex justify-between items-end mb-4">
                    <span className="text-sm text-slate-500">Total Geral</span>
                    <span className="text-2xl font-bold text-emerald-600">R$ {cartTotal.toFixed(2)}</span>
                 </div>
                 <button 
                   onClick={handleInitiateSale}
                   disabled={cart.length === 0}
                   className={`w-full py-3 font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed
                      ${paymentMethod === 'Mercado Pago' ? 'bg-[#009EE3] hover:bg-[#0081b9] text-white shadow-blue-200' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200'}
                   `}
                 >
                    {paymentMethod === 'Mercado Pago' ? (
                        <>Pagar via Mercado Livre/Pago <ArrowLeft className="w-4 h-4 rotate-180" /></>
                    ) : (
                        <><DollarSign className="w-5 h-5" /> Finalizar Venda</>
                    )}
                 </button>
              </div>
           </div>
        </div>
      </div>
    );
  }

  if (viewMode === 'details') {
      return renderDetails();
  }

  // LIST MODE
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
         <div>
            <h2 className="text-xl font-bold text-slate-800">Vendas & Balcão</h2>
            <p className="text-slate-500 text-sm">Venda direta de produtos e serviços</p>
         </div>
         <button 
           onClick={() => setViewMode('pos')}
           className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-emerald-200 hover:bg-emerald-700"
         >
            <Plus className="w-4 h-4" /> Nova Venda
         </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-emerald-500 flex justify-between items-center">
            <div>
               <p className="text-sm text-slate-500">Vendas Hoje</p>
               <h3 className="text-2xl font-bold text-slate-800">
                  {salesHistory.filter(s => new Date(s.date).toDateString() === new Date().toDateString()).length}
               </h3>
            </div>
            <Receipt className="w-8 h-8 text-emerald-100" />
         </div>
         <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-blue-500 flex justify-between items-center">
            <div>
               <p className="text-sm text-slate-500">Faturamento (Mês)</p>
               <h3 className="text-2xl font-bold text-slate-800">
                  R$ {salesHistory
                        .filter(s => new Date(s.date).getMonth() === new Date().getMonth())
                        .reduce((acc, s) => acc + s.totalValue, 0)
                        .toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
               </h3>
            </div>
            <DollarSign className="w-8 h-8 text-blue-100" />
         </div>
      </div>

      {/* Sales Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <div className="p-4 border-b border-slate-100 flex items-center gap-4">
             <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input 
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:border-emerald-500"
                  placeholder="Buscar venda por cliente..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
             </div>
         </div>
         
         <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-700 font-medium">
               <tr>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4">Cliente</th>
                  <th className="px-6 py-4">Itens</th>
                  <th className="px-6 py-4">Pagamento</th>
                  <th className="px-6 py-4 text-right">Total</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-right">Ações</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
               {salesHistory
                 .filter(s => s.clientName?.toLowerCase().includes(searchTerm.toLowerCase()) || !searchTerm)
                 .map(sale => (
                  <tr key={sale.id} className="hover:bg-slate-50">
                     <td className="px-6 py-4 text-slate-600">
                        {new Date(sale.date).toLocaleDateString()} <span className="text-xs text-slate-400">{new Date(sale.date).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                     </td>
                     <td className="px-6 py-4 font-medium text-slate-800">
                        {sale.clientName}
                     </td>
                     <td className="px-6 py-4 text-slate-600">
                        <span className="block truncate w-48" title={sale.items.map(i => i.name).join(', ')}>
                           {sale.items.length} itens ({sale.items[0]?.name}{sale.items.length > 1 ? '...' : ''})
                        </span>
                     </td>
                     <td className="px-6 py-4 text-slate-600">
                        <div className="flex items-center gap-1.5">
                            {sale.paymentMethod === 'Mercado Pago' ? <Wallet className="w-3 h-3 text-[#009EE3]" /> : null}
                            {sale.paymentMethod || '-'}
                        </div>
                     </td>
                     <td className="px-6 py-4 text-right font-bold text-emerald-600">
                        R$ {sale.totalValue.toFixed(2)}
                     </td>
                     <td className="px-6 py-4 text-center">
                        <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full text-xs font-bold">
                           {sale.status}
                        </span>
                     </td>
                     <td className="px-6 py-4 text-right flex justify-end gap-1">
                        <button 
                            onClick={() => handleViewDetails(sale)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title="Ver Detalhes e Imprimir"
                        >
                            <Eye className="w-4 h-4" />
                        </button>
                        <button 
                            onClick={() => handleDelete(sale.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Excluir Venda"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                  </tr>
               ))}
               {salesHistory.length === 0 && (
                  <tr>
                     <td colSpan={7} className="text-center py-12 text-slate-400">Nenhuma venda registrada.</td>
                  </tr>
               )}
            </tbody>
         </table>
      </div>
    </div>
  );
};
