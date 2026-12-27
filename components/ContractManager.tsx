


import React, { useState, useMemo } from 'react';
import html2pdf from 'html2pdf.js';
import { AppData, PmocContract, Client, Equipment, FinancialTransaction } from '../types';
import { Plus, Search, FileSignature, FileText, Printer, ArrowLeft, Save, CheckSquare, AlertTriangle, Calendar, DollarSign, Trash2, ArrowRightCircle, CheckCircle2, Download } from 'lucide-react';

interface Props {
  data: AppData;
  onUpdate: (newData: AppData) => void;
}

// --- Helper Component: Signature Pad ---
const SignaturePad = ({ label, initialSignature, onSave }: { label: string, initialSignature?: string, onSave: (sig: string) => void }) => {
    const canvasRef = React.useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = React.useState(false);
    const [signature, setSignature] = React.useState<string | null>(initialSignature || null);
    const [isEditing, setIsEditing] = React.useState(!initialSignature);
    const [hasDrawn, setHasDrawn] = React.useState(false);

    React.useEffect(() => {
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
            clientX = (e as React.TouchEvent).touches[0].clientX;
            clientY = (e as React.TouchEvent).touches[0].clientY;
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
                    <CheckSquare className="w-3 h-3" /> {label}
                </label>
                {!isEditing && signature && (
                     <button 
                        onClick={() => setIsEditing(true)}
                        className="text-[10px] font-bold text-blue-600 uppercase hover:underline"
                    >
                        Trocar
                    </button>
                )}
            </div>
            <div className={`relative border-2 rounded-xl overflow-hidden w-full h-24 ${(!isEditing && signature) ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white shadow-inner'}`}>
                {signature && !isEditing ? (
                    <div className="relative h-full w-full flex items-center justify-center group p-4">
                        <img src={signature} alt="Assinatura" className="max-h-full max-w-full object-contain" />
                    </div>
                ) : (
                    <>
                        <canvas 
                            ref={canvasRef}
                            width={500}
                            height={96}
                            className="w-full h-full touch-none cursor-crosshair"
                            onMouseDown={startDrawing}
                            onMouseMove={draw}
                            onMouseUp={stopDrawing}
                            onMouseLeave={stopDrawing}
                            onTouchStart={startDrawing}
                            onTouchMove={draw}
                            onTouchEnd={stopDrawing}
                        />
                        <div className="absolute bottom-1 right-1 flex gap-1">
                            {hasDrawn && (
                                <>
                                    <button 
                                        onClick={clearSignature}
                                        className="bg-white/90 backdrop-blur border border-slate-200 text-slate-600 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm hover:bg-white"
                                    >
                                        Limpar
                                    </button>
                                    <button 
                                        onClick={handleConfirm}
                                        className="bg-emerald-600 text-white px-3 py-1 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm hover:bg-emerald-700 transition-colors"
                                    >
                                        Confirmar
                                    </button>
                                </>
                            )}
                        </div>
                        {!hasDrawn && (
                            <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-300 text-[10px] italic">
                                Assine aqui
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export const ContractManager: React.FC<Props> = ({ data, type, onUpdate }) => {
  const [viewMode, setViewMode] = useState<'list' | 'form' | 'print'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Form State
  const [contractData, setContractData] = useState<Partial<PmocContract>>({
      status: 'Rascunho',
      equipmentIds: [],
      monthlyValue: 0,
      terms: ''
  });

  // Helper to generate NBR 17.037 compliant terms
  const generateDefaultTerms = (client: Client, equipmentList: Equipment[], monthlyValue: number, startDate: string, endDate: string) => {
      const s = data.settings;
      const start = new Date(startDate);
      const end = new Date(endDate);
      const durationMonths = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
      const totalValue = monthlyValue * durationMonths;

      const companyFullAddress = `${s.companyAddress}, ${s.companyAddressNumber || ''} ${s.companyAddressComplement || ''}, ${s.companyNeighborhood || ''}, ${s.companyCity || ''} - ${s.companyState || ''}, CEP: ${s.companyZipCode || ''}`;
      const clientFullAddress = client.address;

      return `
CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE MANUTENÇÃO PREVENTIVA E CORRETIVA EM SISTEMAS DE CLIMATIZAÇÃO (PMOC)

1. IDENTIFICAÇÃO DAS PARTES:

CONTRATADA (PRESTADORA):
Nome/Razão Social: ${s.companyName}
CNPJ: ${s.companyDocument}
Endereço: ${companyFullAddress}
Telefone: ${s.companyPhone}
E-mail: ${s.companyEmail}

CONTRATANTE:
Nome/Razão Social: ${client.name}
CPF/CNPJ: ${client.document}
Endereço: ${clientFullAddress}
Telefone: ${client.phone}
E-mail: ${client.email}

As partes acima qualificadas celebram entre si o presente Contrato de Prestação de Serviços, mediante as seguintes cláusulas:

CLÁUSULA PRIMEIRA - DO OBJETO
1.1. O presente contrato tem por objeto a prestação de serviços de Manutenção, Operação e Controle (PMOC) nos equipamentos de climatização listados no ANEXO I, em conformidade com a Lei Federal nº 13.589/2018 e a Norma Técnica ABNT NBR 17.037:2023.

CLÁUSULA SEGUNDA - DAS OBRIGAÇÕES DA CONTRATADA
2.1. Executar as rotinas de manutenção preventiva conforme periodicidade estipulada nos checklists, seguindo as recomendações dos fabricantes e as normas técnicas vigentes.
2.2. Disponibilizar Responsável Técnico qualificado para supervisão dos serviços e emissão de ART/TRT conforme exigência legal.
2.3. Manter o Plano de Manutenção, Operação e Controle (PMOC) atualizado e acessível aos órgãos de fiscalização sanitária.

CLÁUSULA TERCEIRA - DOS VALORES E FORMA DE PAGAMENTO
3.1. Pela prestação dos serviços objeto deste contrato, a CONTRATANTE pagará à CONTRATADA o valor mensal de R$ ${monthlyValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.
3.2. O valor total estimado deste contrato para o período de ${durationMonths} meses é de R$ ${totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.
3.3. As faturas/boletos vencerão mensalmente, devendo ser pagos até o dia acordado entre as partes.

CLÁUSULA QUARTA - DA VIGÊNCIA E RESCISÃO
4.1. O contrato terá vigência de ${durationMonths} meses, de ${new Date(startDate).toLocaleDateString('pt-BR')} a ${new Date(endDate).toLocaleDateString('pt-BR')}.
4.2. Qualquer das partes poderá rescindir o presente contrato mediante aviso prévio de 30 (trinta) dias por escrito.

E, por estarem assim justas e contratadas, as partes firmam o presente instrumento em 02 (duas) vias de igual teor.
      `.trim();
  };

  const handleNew = () => {
      setEditingId(null);
      setContractData({
          id: Math.random().toString(36).substr(2, 9),
          contractNumber: `${new Date().getFullYear()}/${(data.contracts.length + 1).toString().padStart(3, '0')}`,
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
          monthlyValue: 0,
          status: 'Rascunho',
          equipmentIds: [],
          terms: ''
      });
      setViewMode('form');
  };

  const handleEdit = (contract: PmocContract) => {
      setEditingId(contract.id);
      setContractData({ ...contract });
      setViewMode('form');
  };

  const handleClientChange = (clientId: string) => {
      const client = data.clients.find(c => c.id === clientId);
      const clientEquipments = data.equipments.filter(e => e.clientId === clientId);
      
      if (!client) return;

      setContractData(prev => ({
          ...prev, 
          clientId,
          equipmentIds: clientEquipments.map(e => e.id), // Default select all
          terms: generateDefaultTerms(
            client, 
            clientEquipments, 
            prev.monthlyValue || 0, 
            prev.startDate || new Date().toISOString().split('T')[0], 
            prev.endDate || new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0]
          )
      }));
  };

  const toggleEquipment = (equipId: string) => {
      const currentIds = contractData.equipmentIds || [];
      const newIds = currentIds.includes(equipId) 
          ? currentIds.filter(id => id !== equipId)
          : [...currentIds, equipId];
      
      // Update terms automatically with new count if strictly using default logic
      // For now, we just update IDs to keep user text edits intact unless they regenerate
      setContractData({ ...contractData, equipmentIds: newIds });
  };

  const handleSave = () => {
      if (!contractData.clientId || !contractData.startDate || !contractData.monthlyValue) {
          alert('Preencha Cliente, Data de Início e Valor Mensal.');
          return;
      }

      const start = new Date(contractData.startDate!);
      const end = new Date(contractData.endDate!);
      const durationMonths = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
      const mValue = Number(contractData.monthlyValue);

      const newContract: PmocContract = {
          id: editingId || Math.random().toString(36).substr(2, 9),
          clientId: contractData.clientId!,
          contractNumber: contractData.contractNumber || 'S/N',
          startDate: contractData.startDate!,
          endDate: contractData.endDate!,
          monthlyValue: mValue,
          totalValue: mValue * durationMonths,
          installmentsCount: durationMonths,
          description: contractData.description || `Contrato PMOC - ${data.clients.find(c => c.id === contractData.clientId)?.name}`,
          status: contractData.status as any,
          equipmentIds: contractData.equipmentIds || [],
          terms: contractData.terms || '',
          technicalManager: contractData.technicalManager,
          clientSignature: contractData.clientSignature,
          techSignature: contractData.techSignature
      };

      let newContracts = [...data.contracts];
      if (editingId) {
          newContracts = newContracts.map(c => c.id === editingId ? newContract : c);
      } else {
          newContracts.push(newContract);
      }

      onUpdate({ ...data, contracts: newContracts });
      setViewMode('list');
  };

  const handleDelete = (id: string) => {
      if (confirm('Tem certeza que deseja excluir este contrato?')) {
          onUpdate({ ...data, contracts: data.contracts.filter(c => c.id !== id) });
      }
  };

  const regenerateTerms = (silent = false) => {
      const client = data.clients.find(c => c.id === contractData.clientId);
      if (!client) {
          if (!silent) alert('Selecione um cliente primeiro.');
          return;
      }
      const coveredEquipments = data.equipments.filter(e => contractData.equipmentIds?.includes(e.id));
      const value = Number(contractData.monthlyValue) || 0;
      
      if (silent || confirm('Isso substituirá o texto atual dos termos. Deseja continuar?')) {
          setContractData(prev => ({
              ...prev,
              terms: generateDefaultTerms(
                client, 
                coveredEquipments, 
                value, 
                prev.startDate || '', 
                prev.endDate || ''
              )
          }));
      }
  };

  const generateFinancialInstallments = () => {
      if (!contractData.monthlyValue || !contractData.startDate || !contractData.endDate) {
          alert("Preencha valor e datas para gerar o financeiro.");
          return;
      }
      
      if (!confirm(`Deseja gerar as parcelas de Contas a Receber para este contrato? Isso criará lançamentos financeiros no valor de R$ ${contractData.monthlyValue}.`)) return;

      let currentDate = new Date(contractData.startDate);
      const end = new Date(contractData.endDate);
      const newTransactions: FinancialTransaction[] = [];
      const contractId = editingId || contractData.id; // Use existing ID or temp ID
      const clientName = data.clients.find(c => c.id === contractData.clientId)?.name || 'Cliente';

      // Check if transactions already exist for this contract
      const existing = data.financialTransactions.filter(t => t.relatedContractId === contractId);
      if (existing.length > 0) {
          if (!confirm(`Já existem ${existing.length} parcelas geradas para este contrato. Deseja gerar NOVAS parcelas? (As antigas não serão apagadas)`)) return;
      }

      let installment = 1;
      while (currentDate <= end) {
          // Set Due Date (Day 10 or same day of month)
          // Logic: Keep day of start date or default to 10th
          // Using start date day for simplicity
          
          newTransactions.push({
              id: Math.random().toString(36).substr(2, 9),
              date: currentDate.toISOString().split('T')[0],
              description: `Mensalidade Contrato PMOC - ${clientName} - Parc. ${installment}`,
              amount: contractData.monthlyValue,
              type: 'income',
              category: 'Contrato PMOC',
              status: 'pending',
              relatedContractId: contractId
          });

          // Next month
          currentDate.setMonth(currentDate.getMonth() + 1);
          installment++;
      }

      // Update parent state
      // Note: If creating new contract, we need to save contract first ideally, but we can push transactions now
      // and they will link by ID when contract is saved.
      onUpdate({
          ...data,
          financialTransactions: [...data.financialTransactions, ...newTransactions]
      });
      
      alert(`${newTransactions.length} parcelas geradas com sucesso! Verifique no módulo Financeiro.`);
  };

  // --- Print View Component ---
  const PrintContract = ({ contract }: { contract: PmocContract }) => {
      const client = data.clients.find(c => c.id === contract.clientId);
      const coveredEquipments = data.equipments.filter(e => contract.equipmentIds.includes(e.id));

      const termsWithFixedValues = useMemo(() => {
          let t = contract.terms;
          // If contract has values but terms text has 0,00, we attempt a safe patch for the print view
          if (contract.monthlyValue > 0 && t.includes('R$ 0,00')) {
              const mVal = contract.monthlyValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
              const start = new Date(contract.startDate);
              const end = new Date(contract.endDate);
              const durationMonths = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
              const tVal = (contract.monthlyValue * durationMonths).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
              
              // Patch monthly value
              t = t.replace(/valor mensal de R\$ [\d,.]+/g, `valor mensal de R$ ${mVal}`);
              
              // Patch total value - handle multiple possible variations of the sentence
              t = t.replace(/estimado deste contrato para o período de (.*) meses é de R\$ [\d,.]+/g, (match, p1) => 
                `estimado deste contrato para o período de ${p1} meses é de R$ ${tVal}`
              );
              
              // Catch any remaining R$ 0,00 and replace with monthly as fallback if it looks like a price field
              t = t.replace(/R\$ 0,00/g, `R$ ${mVal}`);
          }
          return t;
      }, [contract]);

      return (
          <div className="bg-white p-8 max-w-4xl mx-auto print:p-0 print:m-0 print:max-w-none print:w-full printable-contract">
              <div className="text-center border-b-2 border-black pb-4 mb-4">
                  {data.settings.companyLogo && <img src={data.settings.companyLogo} className="h-16 mx-auto mb-2" />}
                  <h1 className="text-xl font-bold uppercase">{data.settings.companyTradeName || data.settings.companyName}</h1>
                  <p className="text-sm">CNPJ: {data.settings.companyDocument}</p>
                  <p className="text-sm">{data.settings.companyAddress} | {data.settings.companyPhone}</p>
              </div>

              <h2 className="text-lg font-bold text-center mb-6 uppercase">Contrato de Prestação de Serviços de Manutenção PMOC nº {contract.contractNumber}</h2>

              <div className="text-justify text-[12px] leading-[1.6] mb-8 font-serif">
                  {termsWithFixedValues.split('\n\n').map((paragraph, idx) => (
                      <div key={idx} className="mb-4 whitespace-pre-wrap" style={{ orphans: 3, widows: 3, pageBreakInside: 'avoid' }}>
                          {paragraph}
                      </div>
                  ))}
              </div>

              <div className="mb-8 page-break-inside-avoid">
                  <h3 className="font-bold text-[12px] uppercase mb-2 border-b border-black">Anexo I - Lista de Equipamentos Cobertos</h3>
                  <table className="w-full text-[10px] border-collapse border border-black">
                      <thead>
                          <tr className="bg-gray-100 print:bg-gray-100" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                              <th className="border border-black p-1 text-left">Equipamento</th>
                              <th className="border border-black p-1 text-left">Marca/Modelo</th>
                              <th className="border border-black p-1 text-center">Capacidade</th>
                              <th className="border border-black p-1 text-left">Localização</th>
                              <th className="border border-black p-1 text-left">Tag/Serial</th>
                          </tr>
                      </thead>
                      <tbody>
                          {coveredEquipments.map(eq => (
                              <tr key={eq.id}>
                                  <td className="border border-black p-1">{eq.name}</td>
                                  <td className="border border-black p-1">{eq.brand} {eq.model}</td>
                                  <td className="border border-black p-1 text-center">{eq.btu} BTU</td>
                                  <td className="border border-black p-1">{client?.name}</td>
                                  <td className="border border-black p-1 font-mono">{eq.serialNumber}</td>
                              </tr>
                          ))}
                      </tbody>
                  </table>
              </div>

              <div className="grid grid-cols-2 gap-16 mt-20 pt-8" style={{ pageBreakInside: 'avoid' }}>
                  <div className="text-center border-t border-black pt-2 relative">
                      {contract.techSignature ? (
                          <img src={contract.techSignature} className="absolute bottom-12 left-1/2 -translate-x-1/2 h-16 object-contain" alt="Assinatura Contratada" />
                      ) : (
                          (() => {
                              const tech = data.technicians.find(t => t.name === contract.technicalManager);
                              return tech?.signatureUrl ? (
                                  <img src={tech.signatureUrl} className="absolute bottom-12 left-1/2 -translate-x-1/2 h-16 object-contain" alt="Assinatura Contratada" />
                              ) : null;
                          })()
                      )}
                      <div className="h-10"></div>
                      <p className="font-bold text-[12px] uppercase">{data.settings.companyTradeName || data.settings.companyName}</p>
                      <p className="text-[10px] text-gray-500">CONTRATADA</p>
                  </div>
                  <div className="text-center border-t border-black pt-2 relative">
                      {(contract.clientSignature || client?.signatureUrl) && (
                          <img 
                              src={contract.clientSignature || client?.signatureUrl} 
                              className="absolute bottom-12 left-1/2 -translate-x-1/2 h-16 object-contain" 
                              alt="Assinatura Contratante" 
                          />
                      )}
                      <div className="h-10"></div>
                      <p className="font-bold text-[12px] uppercase">{client?.name}</p>
                      <p className="text-[10px] text-gray-500">CONTRATANTE</p>
                  </div>
              </div>
              
              {contract.technicalManager && (
                  <div className="mt-16 text-center" style={{ pageBreakInside: 'avoid' }}>
                       <div className="w-80 mx-auto border-t border-black pt-2 relative">
                          {contract.techSignature ? (
                              <img src={contract.techSignature} className="absolute bottom-10 left-1/2 -translate-x-1/2 h-14 object-contain" alt="Assinatura RT" />
                          ) : (
                              (() => {
                                  const tech = data.technicians.find(t => t.name === contract.technicalManager);
                                  return tech?.signatureUrl ? (
                                      <img src={tech.signatureUrl} className="absolute bottom-10 left-1/2 -translate-x-1/2 h-14 object-contain" alt="Assinatura RT" />
                                  ) : null;
                              })()
                          )}
                          <div className="h-8"></div>
                          <p className="font-bold text-[12px] uppercase">{contract.technicalManager}</p>
                          <p className="text-[10px] text-gray-500">Responsável Técnico</p>
                       </div>
                  </div>
              )}
          </div>
      );
  };

  if (viewMode === 'print' && editingId) {
      const contractToPrint = data.contracts.find(c => c.id === editingId);
      if (!contractToPrint) return null;

      const handleDownloadPDF = () => {
          const element = document.querySelector('.printable-contract');
          if (!element) return;
          
          const opt = {
              margin: [15, 15, 15, 15],
              filename: `Contrato_PMOC_${contractToPrint.contractNumber.replace('/', '_')}.pdf`,
              image: { type: 'jpeg', quality: 0.98 },
              html2canvas: { scale: 2, useCORS: true },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
          };
          
          html2pdf().set(opt).from(element).save();
      };

      return (
          <div className="min-h-screen bg-slate-100 p-8 print:bg-white print:p-0 print:m-0">
              <style dangerouslySetInnerHTML={{ __html: `
                @media print {
                  @page { 
                    margin: 15mm; 
                    size: A4 portrait;
                  }
                  /* Global resets */
                  html, body {
                    height: auto !important;
                    overflow: visible !important;
                    background: white !important;
                    margin: 0 !important;
                    padding: 0 !important;
                  }
                  /* Hide everything except the contract container */
                  body > *:not(main), 
                  header, 
                  aside, 
                  nav, 
                  footer, 
                  .fixed, 
                  .absolute, 
                  button, 
                  .print\\:hidden, 
                  #ai-assistant {
                    display: none !important;
                    visibility: hidden !important;
                  }
                  /* Targeted Fix for Layout components */
                  main {
                    display: block !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    width: 100% !important;
                    position: static !important;
                  }
                  div[class*="ml-"], div[class*="md:ml-"] {
                    margin-left: 0 !important;
                  }
                  div[class*="overflow-hidden"], div[class*="overflow-y-auto"] {
                    overflow: visible !important;
                    height: auto !important;
                  }
                  /* Force the printable contract to be the only thing visible */
                  .printable-contract {
                    display: block !important;
                    visibility: visible !important;
                    position: static !important;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    background: white !important;
                    color: black !important;
                  }
                  /* Standard display for the print content */
                  .printable-contract * {
                    visibility: visible !important;
                    color: black !important;
                  }
                  .page-break-avoid { page-break-inside: avoid !important; }
                  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
              `}} />
              <div className="max-w-4xl mx-auto mb-6 flex justify-between items-center print:hidden">
                  <button onClick={() => setViewMode('list')} className="flex items-center text-slate-600 hover:text-slate-800 font-medium bg-white px-4 py-2 rounded-lg border border-slate-200">
                      <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                  </button>
                  <div className="flex gap-3">
                      <button 
                          onClick={handleDownloadPDF} 
                          className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl flex items-center gap-2 font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all"
                      >
                          <Download className="w-4 h-4" /> Baixar PDF
                      </button>
                      <button 
                          onClick={() => window.print()} 
                          className="bg-blue-600 text-white px-6 py-2.5 rounded-xl flex items-center gap-2 font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
                      >
                          <Printer className="w-4 h-4" /> Imprimir
                      </button>
                  </div>
              </div>
              <div className="bg-white shadow-xl print:shadow-none print:border-none">
                <PrintContract contract={contractToPrint} />
              </div>
          </div>
      );
  }

  if (viewMode === 'form') {
      // Find generated transactions for this contract
      const contractTransactions = data.financialTransactions.filter(t => t.relatedContractId === editingId);

      return (
          <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex items-center justify-between">
                  <button onClick={() => setViewMode('list')} className="flex items-center text-slate-500 hover:text-slate-800">
                      <ArrowLeft className="w-5 h-5 mr-2" /> Voltar
                  </button>
                  <h2 className="text-xl font-bold text-slate-800">{editingId ? 'Editar Contrato' : 'Novo Contrato PMOC'}</h2>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Cliente Contratante *</label>
                          <select 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={contractData.clientId || ''}
                              onChange={e => handleClientChange(e.target.value)}
                              disabled={!!editingId}
                          >
                              <option value="">Selecione o Cliente...</option>
                              {data.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Número do Contrato</label>
                          <input 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={contractData.contractNumber || ''}
                              onChange={e => setContractData({...contractData, contractNumber: e.target.value})}
                          />
                      </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Início da Vigência</label>
                          <input 
                              type="date"
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={contractData.startDate || ''}
                              onChange={e => setContractData({...contractData, startDate: e.target.value})}
                          />
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Fim da Vigência</label>
                          <input 
                              type="date"
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={contractData.endDate || ''}
                              onChange={e => setContractData({...contractData, endDate: e.target.value})}
                          />
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Valor Mensal (R$)</label>
                          <input 
                              type="number"
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm font-bold text-slate-800"
                              value={contractData.monthlyValue || 0}
                              onChange={e => {
                                  const val = parseFloat(e.target.value) || 0;
                                  setContractData(prev => {
                                      const newData = { ...prev, monthlyValue: val };
                                      // Only auto-update terms if they are empty or very short (meaning they likely use default)
                                      if (!prev.terms || prev.terms.length < 100) {
                                          const client = data.clients.find(c => c.id === prev.clientId);
                                          if (client) {
                                              const clientEquipments = data.equipments.filter(eq => prev.equipmentIds?.includes(eq.id));
                                              newData.terms = generateDefaultTerms(
                                                  client, 
                                                  clientEquipments, 
                                                  val, 
                                                  prev.startDate || '', 
                                                  prev.endDate || ''
                                              );
                                          }
                                      }
                                      return newData;
                                  });
                              }}
                          />
                          {contractData.startDate && contractData.endDate && (
                              <p className="text-[10px] text-slate-500 mt-1">
                                  Total estimado: <span className="font-bold">R$ {(Number(contractData.monthlyValue) * Math.max(1, (new Date(contractData.endDate).getFullYear() - new Date(contractData.startDate).getFullYear()) * 12 + (new Date(contractData.endDate).getMonth() - new Date(contractData.startDate).getMonth()))).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span> ({Math.max(1, (new Date(contractData.endDate).getFullYear() - new Date(contractData.startDate).getFullYear()) * 12 + (new Date(contractData.endDate).getMonth() - new Date(contractData.startDate).getMonth()))} meses)
                              </p>
                          )}
                      </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                          <select 
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={contractData.status || 'Rascunho'}
                              onChange={e => setContractData({...contractData, status: e.target.value as any})}
                          >
                              <option value="Rascunho">Rascunho</option>
                              <option value="Ativo">Ativo</option>
                              <option value="Vencido">Vencido</option>
                              <option value="Cancelado">Cancelado</option>
                          </select>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Responsável Técnico (TR)</label>
                          <select
                              className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                              value={contractData.technicalManager || ''}
                              onChange={e => setContractData({...contractData, technicalManager: e.target.value})}
                          >
                              <option value="">Sem Responsável Técnico</option>
                              {data.technicians
                                .filter(t => t.hasTR)
                                .map(t => <option key={t.id} value={t.name}>{t.name} ({t.specialty})</option>)}
                          </select>
                          {data.technicians.filter(t => t.hasTR).length === 0 && (
                            <p className="text-[10px] text-red-500 font-bold mt-1 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Nenhum técnico com TR cadastrado.
                            </p>
                          )}
                      </div>
                  </div>

                  {/* Equipment Selection */}
                  {contractData.clientId && (
                      <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                          <h4 className="font-bold text-slate-700 text-sm mb-3 flex items-center gap-2">
                              <CheckSquare className="w-4 h-4" /> Equipamentos Cobertos ({contractData.equipmentIds?.length || 0})
                          </h4>
                          <div className="max-h-40 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2">
                              {data.equipments.filter(e => e.clientId === contractData.clientId).map(equip => (
                                  <label key={equip.id} className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded hover:bg-blue-50 cursor-pointer">
                                      <input 
                                          type="checkbox"
                                          className="rounded text-blue-600"
                                          checked={contractData.equipmentIds?.includes(equip.id)}
                                          onChange={() => toggleEquipment(equip.id)}
                                      />
                                      <span className="text-xs text-slate-700">{equip.name} - {equip.model}</span>
                                  </label>
                              ))}
                              {data.equipments.filter(e => e.clientId === contractData.clientId).length === 0 && (
                                  <p className="text-xs text-slate-400 col-span-2">Nenhum equipamento cadastrado para este cliente.</p>
                              )}
                          </div>
                      </div>
                  )}

                  {/* Signatures Section */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <SignaturePad 
                        label="Assinatura do Responsável (Contratada)"
                        initialSignature={contractData.techSignature || data.technicians.find(t => t.name === contractData.technicalManager)?.signatureUrl}
                        onSave={(sig) => setContractData({...contractData, techSignature: sig})}
                      />
                      <SignaturePad 
                        label="Assinatura do Cliente (Contratante)"
                        initialSignature={contractData.clientSignature || data.clients.find(c => c.id === contractData.clientId)?.signatureUrl}
                        onSave={(sig) => setContractData({...contractData, clientSignature: sig})}
                      />
                  </div>

                  {/* Financial Integration Section */}
                  <div className="border border-slate-200 rounded-lg p-4 bg-emerald-50/50">
                      <div className="flex justify-between items-center mb-3">
                          <h4 className="font-bold text-emerald-800 text-sm flex items-center gap-2">
                              <DollarSign className="w-4 h-4" /> Financeiro / Contas a Receber
                          </h4>
                          <button 
                              onClick={generateFinancialInstallments}
                              className="bg-emerald-600 text-white px-3 py-1.5 rounded text-xs font-bold hover:bg-emerald-700 flex items-center gap-1"
                          >
                              <ArrowRightCircle className="w-3 h-3" /> Gerar Parcelas
                          </button>
                      </div>
                      
                      {contractTransactions.length > 0 ? (
                          <div className="text-xs">
                              <p className="text-slate-600 mb-2">Parcelas geradas no financeiro:</p>
                              <div className="max-h-32 overflow-y-auto bg-white border border-emerald-100 rounded p-2 space-y-1">
                                  {contractTransactions.map(t => (
                                      <div key={t.id} className="flex justify-between items-center border-b border-slate-50 pb-1 last:border-0">
                                          <span>{new Date(t.date).toLocaleDateString()}</span>
                                          <span className="font-medium">R$ {t.amount.toFixed(2)}</span>
                                          <span className={`px-1.5 rounded-full ${t.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                              {t.status === 'paid' ? 'Pago' : 'Pendente'}
                                          </span>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      ) : (
                          <p className="text-xs text-slate-500 italic">Nenhum lançamento financeiro vinculado a este contrato.</p>
                      )}
                  </div>

                  {/* Contract Terms */}
                  <div>
                      <div className="flex justify-between items-end mb-2">
                          <label className="block text-sm font-medium text-slate-700">Termos do Contrato (NBR 17.037:2023)</label>
                          <button 
                              onClick={regenerateTerms}
                              className="text-xs text-blue-600 hover:underline font-medium"
                          >
                              Regerar texto padrão
                          </button>
                      </div>
                      <textarea 
                          className="w-full border border-slate-300 rounded-lg p-4 text-sm font-serif h-64 leading-relaxed"
                          value={contractData.terms || ''}
                          onChange={e => setContractData({...contractData, terms: e.target.value})}
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                          * O texto acima é uma minuta baseada na norma técnica. Edite conforme a necessidade jurídica da sua empresa.
                      </p>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                      <button onClick={() => setViewMode('list')} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancelar</button>
                      <button onClick={handleSave} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 flex items-center gap-2 shadow-lg shadow-blue-200">
                          <Save className="w-4 h-4" /> Salvar Contrato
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
                <h2 className="text-xl font-bold text-slate-800">Contratos de PMOC</h2>
                <p className="text-slate-500 text-sm">Gestão de contratos recorrentes e conformidade NBR 17.037</p>
            </div>
            <button 
                onClick={handleNew}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700"
            >
                <Plus className="w-4 h-4" /> Novo Contrato
            </button>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
            <Search className="w-4 h-4 text-slate-400" />
            <input 
                className="flex-1 outline-none text-sm"
                placeholder="Buscar contrato por cliente ou número..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
            />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.contracts
                .filter(c => {
                    const clientName = data.clients.find(cl => cl.id === c.clientId)?.name || '';
                    return clientName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           c.contractNumber.toLowerCase().includes(searchTerm.toLowerCase());
                })
                .map(contract => {
                    const client = data.clients.find(c => c.id === contract.clientId);
                    const financeCount = data.financialTransactions.filter(t => t.relatedContractId === contract.id).length;
                    
                    return (
                        <div key={contract.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:border-blue-300 transition-all group">
                            <div className="flex justify-between items-start mb-4">
                                <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                                    <FileSignature className="w-6 h-6" />
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-1 rounded-full border ${
                                    contract.status === 'Ativo' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                    contract.status === 'Vencido' ? 'bg-red-50 text-red-700 border-red-200' :
                                    'bg-slate-100 text-slate-600 border-slate-200'
                                }`}>
                                    {contract.status}
                                </span>
                            </div>
                            
                            <h3 className="font-bold text-lg text-slate-800 mb-1">{client?.name || 'Cliente Removido'}</h3>
                            <p className="text-xs text-slate-500 mb-4 font-mono">Contrato: {contract.contractNumber}</p>
                            
                            <div className="space-y-2 text-sm text-slate-600 mb-4">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-slate-400" />
                                    <span>Vigência: {new Date(contract.endDate).toLocaleDateString('pt-BR')}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <DollarSign className="w-4 h-4 text-slate-400" />
                                    <div className="flex flex-col">
                                        <span>Mensal: <span className="font-bold text-slate-800">R$ {contract.monthlyValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></span>
                                        {contract.totalValue && (
                                            <span className="text-[10px] text-slate-400">Total: R$ {contract.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <CheckSquare className="w-4 h-4 text-slate-400" />
                                    <span>Equipamentos: {contract.equipmentIds.length}</span>
                                </div>
                                {financeCount > 0 && (
                                    <div className="flex items-center gap-2 text-emerald-600 text-xs font-medium pt-2">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>{financeCount} parcelas geradas</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-2 pt-4 border-t border-slate-100">
                                <button 
                                    onClick={() => { setEditingId(contract.id); setViewMode('print'); }}
                                    className="flex-1 py-2 bg-slate-50 text-slate-600 text-xs font-bold rounded hover:bg-slate-100 flex items-center justify-center gap-2"
                                >
                                    <Printer className="w-3 h-3" /> Imprimir
                                </button>
                                <button 
                                    onClick={() => handleEdit(contract)}
                                    className="p-2 text-blue-600 bg-blue-50 rounded hover:bg-blue-100"
                                >
                                    <FileText className="w-4 h-4" />
                                </button>
                                <button 
                                    onClick={() => handleDelete(contract.id)}
                                    className="p-2 text-red-600 bg-red-50 rounded hover:bg-red-100"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    );
                })
            }
            {data.contracts.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                   <FileSignature className="w-12 h-12 mx-auto mb-2 opacity-20" />
                   <p>Nenhum contrato cadastrado.</p>
                   <button onClick={handleNew} className="mt-4 text-blue-600 font-bold text-sm hover:underline">Criar o primeiro contrato</button>
                </div>
            )}
        </div>
    </div>
  );
};
