
import React, { useState, useMemo } from 'react';
import { AppData, OSStatus, OSType, SaleItem, Equipment, Client, Product, ServiceItem, ServiceOrder } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area, ComposedChart
} from 'recharts';
import { 
  Calendar, Filter, Download, DollarSign, Clock, CheckCircle2, 
  AlertTriangle, Users, Package, Briefcase, ShoppingCart, 
  ThermometerSnowflake, Wrench, ClipboardList, ChevronRight, TrendingUp, Printer, ArrowRight, FileText, ScrollText, TrendingDown, Activity, FileSpreadsheet
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

interface Props {
  data: AppData;
  onNavigate: (view: string) => void;
}

type ReportCategory = 'financial' | 'os' | 'clients' | 'products' | 'services' | 'equipments' | 'technicians' | 'checklists' | 'mei';

export const Reports: React.FC<Props> = ({ data, onNavigate }) => {
  const [activeCategory, setActiveCategory] = useState<ReportCategory>('financial');
  
  // Default to "This Month"
  const [startDate, setStartDate] = useState<string>(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [meiYear, setMeiYear] = useState<number>(new Date().getFullYear());

  // --- PRINT HANDLER ---
  const handlePrint = () => {
    window.print();
  };

  // --- EXPORT HANDLERS ---
  const handleExportPDF = (title: string, headers: string[], rows: any[][], filename: string) => {
    const doc = new jsPDF();
    
    // Add Company Info if available
    doc.setFontSize(18);
    doc.setTextColor(30, 41, 59);
    doc.text(data.settings.companyTradeName || data.settings.companyName || "Relatório", 14, 20);
    
    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139);
    doc.text(title, 14, 28);
    
    doc.setFontSize(8);
    doc.text(`Gerado em: ${new Date().toLocaleString()}`, 14, 34);
    doc.text(`Período: ${new Date(startDate).toLocaleDateString()} até ${new Date(endDate).toLocaleDateString()}`, 14, 38);

    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 45,
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 3 },
      alternateRowStyles: { fillColor: [248, 250, 252] }
    });
    
    doc.save(`${filename}_${new Date().getTime()}.pdf`);
  };

  const handleExportExcel = async (dataToExport: any[], filename: string) => {
    if (!dataToExport || dataToExport.length === 0) return;

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Relatório');

    // Get headers from first object keys
    const headers = Object.keys(dataToExport[0]);
    
    // Add columns definition
    worksheet.columns = headers.map(header => ({
      header: header,
      key: header,
      width: 20
    }));

    // Add rows
    worksheet.addRows(dataToExport);

    // Style the header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' }
    };

    // Write to buffer and save
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `${filename}_${new Date().getTime()}.xlsx`);
  };

  const handleExportCSV = (data: any[], filename: string) => {
      if (!data || data.length === 0) {
          alert("Sem dados para exportar.");
          return;
      }
      
      // Generate Headers
      const headers = Object.keys(data[0]).join(",");
      
      // Generate Rows
      const rows = data.map(obj => 
          Object.values(obj).map(val => {
              if (typeof val === 'string') return `"${val}"`; // Quote strings
              if (typeof val === 'number') return val.toString().replace('.', ','); // Brazil format
              return `"${val}"`;
          }).join(",")
      ).join("\n");

      const csvContent = "data:text/csv;charset=utf-8," + headers + "\n" + rows;
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `${filename}_${startDate}_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // --- DATE PRESETS ---
  const setDateRange = (range: 'today' | '7d' | 'month' | 'lastmonth' | 'year') => {
      const end = new Date();
      let start = new Date();

      switch(range) {
          case 'today':
              break; // Start is today
          case '7d':
              start.setDate(end.getDate() - 7);
              break;
          case 'month':
              start = new Date(end.getFullYear(), end.getMonth(), 1);
              break;
          case 'lastmonth':
              start = new Date(end.getFullYear(), end.getMonth() - 1, 1);
              end.setDate(0); // Last day of previous month
              break;
          case 'year':
              start = new Date(end.getFullYear(), 0, 1);
              break;
      }
      setStartDate(start.toISOString().split('T')[0]);
      setEndDate(end.toISOString().split('T')[0]);
  };

  // --- DATA HELPERS ---
  
  // Check if a date string is within the selected range
  const isWithinRange = (dateStr: string) => {
    const d = dateStr.split('T')[0];
    return d >= startDate && d <= endDate;
  };

  // Filtered Data
  const filteredOS = useMemo(() => data.serviceOrders.filter(os => isWithinRange(os.closeDate || os.openDate)), [data.serviceOrders, startDate, endDate]);
  const filteredSales = useMemo(() => data.sales.filter(s => isWithinRange(s.date)), [data.sales, startDate, endDate]);
  const filteredFinancials = useMemo(() => data.financialTransactions.filter(t => isWithinRange(t.date)).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [data.financialTransactions, startDate, endDate]);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1'];

  // --- COMPONENT: KPI CARD ---
  const KpiCard = ({ title, value, subtext, icon: Icon, trend, colorClass = "text-slate-800" }: any) => (
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between h-full relative overflow-hidden">
          <div className="flex justify-between items-start z-10">
              <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{title}</p>
                  <h3 className={`text-2xl font-bold mt-1 ${colorClass}`}>{value}</h3>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg">
                  <Icon className="w-5 h-5 text-slate-400" />
              </div>
          </div>
          <div className="mt-2 z-10">
              {trend !== undefined && (
                  <div className={`flex items-center gap-1 text-xs font-medium ${trend >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      <span>{Math.abs(trend)}%</span>
                  </div>
              )}
              {subtext && <p className="text-xs text-slate-400 mt-1">{subtext}</p>}
          </div>
      </div>
  );

  // --- RENDER FUNCTIONS ---

  const renderMEIReports = () => {
      // (Keep existing MEI Logic unchanged for compliance, just structure update)
      const months = [
          "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
          "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"
      ];

      const monthlyData = months.map((monthName, index) => {
          const transactions = data.financialTransactions.filter(t => {
              const date = new Date(t.date);
              return date.getFullYear() === meiYear && date.getMonth() === index && t.type === 'income';
          });

          let commerceRevenue = 0;
          let serviceRevenue = 0;
          let withInvoice = 0;
          let withoutInvoice = 0;

          transactions.forEach(t => {
              let isCommerce = false;
              if (t.relatedSaleId) {
                  const sale = data.sales.find(s => s.id === t.relatedSaleId);
                  if (sale && sale.items.some(i => i.type === 'product')) isCommerce = true;
              }
              if (t.category.toLowerCase().includes('venda') || t.category.toLowerCase().includes('peça') || t.category.toLowerCase().includes('produto')) {
                  isCommerce = true;
              }

              if (isCommerce) commerceRevenue += t.amount;
              else serviceRevenue += t.amount;

              let hasInvoice = false;
              if (t.relatedOSId) {
                  const os = data.serviceOrders.find(o => o.id === t.relatedOSId);
                  if (os?.invoiceIssued) hasInvoice = true;
              }
              if (t.description.toLowerCase().includes('nf:') || t.description.toLowerCase().includes('nota fiscal')) hasInvoice = true;

              if (hasInvoice) withInvoice += t.amount;
              else withoutInvoice += t.amount;
          });

          return {
              month: monthName,
              commerce: commerceRevenue,
              service: serviceRevenue,
              total: commerceRevenue + serviceRevenue,
              withInvoice,
              withoutInvoice
          };
      });

      const totalAnnual = monthlyData.reduce((acc, curr) => acc + curr.total, 0);

      return (
          <div className="space-y-6 animate-in fade-in print:space-y-0">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
                  <h3 className="text-lg font-bold text-slate-800">Relatório Mensal de Receitas Brutas - MEI</h3>
                  <div className="flex items-center gap-2">
                      <label className="text-sm font-medium text-slate-600">Ano de Referência:</label>
                      <select 
                          value={meiYear} 
                          onChange={(e) => setMeiYear(Number(e.target.value))}
                          className="border border-slate-300 rounded-lg p-1 text-sm"
                      >
                          {Array.from({length: 5}, (_, i) => new Date().getFullYear() - i).map(y => (
                              <option key={y} value={y}>{y}</option>
                          ))}
                      </select>
                  </div>
              </div>

              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 print:border-0 print:shadow-none print:p-0" id="mei-report">
                  <div className="text-center border-b-2 border-black pb-4 mb-4">
                      <h1 className="text-xl font-bold uppercase">Relatório Mensal das Receitas Brutas</h1>
                      <p className="text-sm uppercase font-medium mt-2">Microempreendedor Individual - MEI</p>
                  </div>

                  <div className="flex justify-between items-end mb-4 text-sm border-b border-black pb-2">
                      <div className="w-2/3">
                          <p><span className="font-bold">CNPJ:</span> {data.settings.companyDocument}</p>
                          <p><span className="font-bold">Empreendedor:</span> {data.settings.companyTradeName || data.settings.companyName}</p>
                      </div>
                      <div className="text-right">
                          <p><span className="font-bold">Ano de Referência:</span> {meiYear}</p>
                      </div>
                  </div>

                  <table className="w-full text-xs border-collapse border border-black">
                      <thead>
                          <tr className="bg-gray-100 text-center font-bold">
                              <th className="border border-black p-2 w-1/4">MÊS</th>
                              <th className="border border-black p-2">REVENDA (COMÉRCIO)</th>
                              <th className="border border-black p-2">VENDA (INDÚSTRIA)</th>
                              <th className="border border-black p-2">SERVIÇOS</th>
                              <th className="border border-black p-2">TOTAL BRUTO</th>
                          </tr>
                      </thead>
                      <tbody>
                          {monthlyData.map((data, idx) => (
                              <tr key={idx} className="text-center">
                                  <td className="border border-black p-2 font-bold text-left">{data.month}</td>
                                  <td className="border border-black p-2">R$ {data.commerce.toFixed(2)}</td>
                                  <td className="border border-black p-2">R$ 0,00</td>
                                  <td className="border border-black p-2">R$ {data.service.toFixed(2)}</td>
                                  <td className="border border-black p-2 font-bold">R$ {data.total.toFixed(2)}</td>
                              </tr>
                          ))}
                      </tbody>
                      <tfoot>
                          <tr className="bg-gray-200 font-bold text-center">
                              <td className="border border-black p-2 text-right">TOTAL ANUAL:</td>
                              <td className="border border-black p-2">R$ {monthlyData.reduce((a, c) => a + c.commerce, 0).toFixed(2)}</td>
                              <td className="border border-black p-2">R$ 0,00</td>
                              <td className="border border-black p-2">R$ {monthlyData.reduce((a, c) => a + c.service, 0).toFixed(2)}</td>
                              <td className="border border-black p-2">R$ {totalAnnual.toFixed(2)}</td>
                          </tr>
                      </tfoot>
                  </table>
                  
                  <div className="mt-8 text-xs">
                      <p className="font-bold mb-2">OBSERVAÇÕES:</p>
                      <ul className="list-disc pl-5 space-y-1">
                          <li>Relatório para conferência mensal e arquivo fiscal.</li>
                          <li>Verifique o limite de faturamento anual vigente para MEI.</li>
                      </ul>
                  </div>
                  <div className="mt-12 pt-8 border-t border-black flex justify-between items-end text-sm">
                      <div><p>LOCAL E DATA: ____________________, ___/___/___</p></div>
                      <div className="text-center"><p>_________________________________</p><p className="text-xs font-bold mt-1">ASSINATURA</p></div>
                  </div>
              </div>
          </div>
      );
  };

  const renderFinancialReports = () => {
    const income = filteredFinancials.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const expense = filteredFinancials.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
    const balance = income - expense;
    const profitMargin = income > 0 ? (balance / income) * 100 : 0;
    const pendingIncome = filteredFinancials.filter(t => t.type === 'income' && t.status === 'pending').reduce((acc, t) => acc + t.amount, 0);

    // Chart Data Generation
    const revenueMap: Record<string, number> = {};
    const expenseMap: Record<string, number> = {};
    
    filteredFinancials.forEach(t => {
       const d = t.date;
       const dateKey = new Date(d).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});
       if (t.type === 'income') revenueMap[dateKey] = (revenueMap[dateKey] || 0) + t.amount;
       else expenseMap[dateKey] = (expenseMap[dateKey] || 0) + t.amount;
    });

    const allDates = Array.from(new Set([...Object.keys(revenueMap), ...Object.keys(expenseMap)])).sort((a, b) => {
        const [da, ma] = a.split('/').map(Number);
        const [db, mb] = b.split('/').map(Number);
        return ma - mb || da - db;
    });

    const chartData = allDates.map(date => {
        const inc = revenueMap[date] || 0;
        const exp = expenseMap[date] || 0;
        return {
            name: date,
            Receita: inc,
            Despesa: exp,
            Lucro: inc - exp
        };
    });

    return (
       <div className="space-y-6 animate-in fade-in print:space-y-4">
          <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
              <h3 className="text-lg font-bold text-slate-800">Análise Financeira</h3>
              <div className="flex gap-2">
                    <button 
                        onClick={() => handleExportExcel(filteredFinancials.map(t => ({ Data: t.date, Descrição: t.description, Categoria: t.category, Valor: t.amount, Tipo: t.type, Status: t.status })), "financeiro")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileSpreadsheet className="w-4 h-4" /> Excel
                    </button>
                    <button 
                        onClick={() => handleExportPDF("Relatório Financeiro", ["Data", "Descrição", "Categoria", "Valor", "Tipo", "Status"], filteredFinancials.map(t => [new Date(t.date).toLocaleDateString(), t.description, t.category, `R$ ${t.amount.toFixed(2)}`, t.type === 'income' ? 'Receita' : 'Despesa', t.status]), "financeiro")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileText className="w-4 h-4" /> PDF
                    </button>
              </div>
          </div>
          
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 print:grid-cols-4 page-break-inside-avoid">
             <KpiCard title="Receita Total" value={`R$ ${income.toLocaleString('pt-BR', {compactDisplay: 'short'})}`} icon={DollarSign} colorClass="text-emerald-600" subtext={`${filteredFinancials.filter(t=>t.type==='income').length} lançamentos`} />
             <KpiCard title="Despesas" value={`R$ ${expense.toLocaleString('pt-BR', {compactDisplay: 'short'})}`} icon={TrendingDown} colorClass="text-red-500" subtext="Custos operacionais" />
             <KpiCard title="Saldo Líquido" value={`R$ ${balance.toLocaleString('pt-BR', {compactDisplay: 'short'})}`} icon={Activity} colorClass={balance >= 0 ? 'text-blue-600' : 'text-red-600'} />
             <KpiCard title="Margem de Lucro" value={`${profitMargin.toFixed(1)}%`} icon={TrendingUp} colorClass={profitMargin > 20 ? 'text-emerald-600' : 'text-amber-500'} subtext="Sobre a receita" />
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-96 print:hidden">
             <h4 className="font-bold text-slate-700 mb-4">Fluxo de Caixa & Margem</h4>
             <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                   <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                   <YAxis yAxisId="left" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `R$${v}`} />
                   <YAxis yAxisId="right" orientation="right" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} hide />
                   <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                   <Legend />
                   <Bar yAxisId="left" dataKey="Receita" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                   <Bar yAxisId="left" dataKey="Despesa" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={20} />
                   <Line yAxisId="left" type="monotone" dataKey="Lucro" stroke="#3b82f6" strokeWidth={2} dot={{r: 4}} />
                </ComposedChart>
             </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50 font-bold text-slate-700 flex justify-between items-center">
                <span>Extrato Detalhado</span>
                <span className="text-xs font-normal text-slate-500">A receber pendente: R$ {pendingIncome.toLocaleString('pt-BR')}</span>
            </div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 font-medium">
                    <tr>
                        <th className="p-3">Data</th>
                        <th className="p-3">Descrição</th>
                        <th className="p-3">Categoria</th>
                        <th className="p-3 text-center">Status</th>
                        <th className="p-3 text-right">Valor</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {filteredFinancials.map((item, idx) => (
                        <tr key={`${item.id}-${idx}`} className="hover:bg-slate-50">
                            <td className="p-3 text-slate-600">{new Date(item.date).toLocaleDateString('pt-BR')}</td>
                            <td className="p-3 font-medium text-slate-800">{item.description}</td>
                            <td className="p-3 text-slate-500 text-xs">{item.category}</td>
                            <td className="p-3 text-center">
                                <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${item.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                    {item.status === 'paid' ? 'Pago' : 'Pendente'}
                                </span>
                            </td>
                            <td className={`p-3 text-right font-bold ${item.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                                {item.type === 'income' ? '+' : '-'} R$ {item.amount.toFixed(2)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
          </div>
       </div>
    );
  };

  const renderOSReports = () => {
     const totalOS = filteredOS.length;
     const completedOS = filteredOS.filter(os => os.status === OSStatus.FINALIZADA);
     const revenueOS = completedOS.reduce((acc, os) => acc + os.totalValue, 0);
     const averageTicket = totalOS > 0 ? revenueOS / completedOS.length : 0; // Ticket Médio based on completed
     const conversionRate = totalOS > 0 ? (completedOS.length / totalOS) * 100 : 0;

     // Type Distribution
     const typeStats = filteredOS.reduce((acc, os) => {
         acc[os.type] = (acc[os.type] || 0) + 1;
         return acc;
     }, {} as Record<string, number>);
     const typeData = Object.entries(typeStats).map(([name, value]) => ({ name, value }));

     return (
         <div className="space-y-6 animate-in fade-in">
             <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
                <h3 className="text-lg font-bold text-slate-800">Performance Operacional (OS)</h3>
                <div className="flex gap-2">
                    <button 
                        onClick={() => handleExportExcel(filteredOS.map(o => ({ ID: o.id, Cliente: data.clients.find(c=>c.id===o.clientId)?.name, Tipo: o.type, Status: o.status, Valor: o.totalValue, Abertura: o.openDate, Conclusão: o.closeDate || "" })), "ordens_servico")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileSpreadsheet className="w-4 h-4" /> Excel
                    </button>
                    <button 
                        onClick={() => handleExportPDF("Relatório de Ordens de Serviço", ["ID", "Cliente", "Tipo", "Status", "Valor", "Abertura"], filteredOS.map(o => [o.id.slice(0,8), data.clients.find(c=>c.id===o.clientId)?.name || "N/A", o.type, o.status, `R$ ${o.totalValue.toFixed(2)}`, new Date(o.openDate).toLocaleDateString()]), "ordens_servico")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileText className="w-4 h-4" /> PDF
                    </button>
                </div>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                 <KpiCard title="Total de Chamados" value={totalOS} icon={ClipboardList} colorClass="text-blue-600" />
                 <KpiCard title="Faturamento (OS)" value={`R$ ${revenueOS.toLocaleString('pt-BR', {compactDisplay: 'short'})}`} icon={DollarSign} colorClass="text-emerald-600" />
                 <KpiCard title="Ticket Médio" value={`R$ ${averageTicket.toFixed(0)}`} icon={ShoppingCart} colorClass="text-purple-600" subtext="Por OS Finalizada" />
                 <KpiCard title="Taxa de Conclusão" value={`${conversionRate.toFixed(1)}%`} icon={CheckCircle2} colorClass="text-amber-600" />
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                 <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-80">
                     <h4 className="font-bold text-slate-700 mb-4">Tipos de Serviço Solicitados</h4>
                     <ResponsiveContainer width="100%" height="100%">
                         <BarChart data={typeData} layout="vertical">
                             <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                             <XAxis type="number" hide />
                             <YAxis dataKey="name" type="category" width={120} fontSize={11} tickLine={false} axisLine={false} />
                             <Tooltip cursor={{fill: '#f8fafc'}} />
                             <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20}>
                                {typeData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                             </Bar>
                         </BarChart>
                     </ResponsiveContainer>
                 </div>
                 
                 <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 font-bold text-slate-700">Últimas Ordens de Serviço</div>
                    <div className="overflow-y-auto h-64">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-600 font-medium sticky top-0">
                                <tr>
                                    <th className="p-3">ID/Cliente</th>
                                    <th className="p-3">Tipo</th>
                                    <th className="p-3 text-right">Valor</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredOS.slice(0, 10).map(os => (
                                    <tr key={os.id}>
                                        <td className="p-3">
                                            <div className="font-bold text-slate-700">#{os.id.slice(0,8)}</div>
                                            <div className="text-xs text-slate-500 truncate w-32">{data.clients.find(c => c.id === os.clientId)?.name}</div>
                                        </td>
                                        <td className="p-3 text-xs">{os.type}</td>
                                        <td className="p-3 text-right font-bold text-emerald-600">R$ {os.totalValue.toFixed(0)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                 </div>
             </div>
         </div>
     );
  };

  const renderClientsReports = () => {
    const clients = data.clients;
    
    const clientStats = clients.map(c => {
        const osCount = data.serviceOrders.filter(os => os.clientId === c.id).length;
        const totalSpent = data.serviceOrders.filter(os => os.clientId === c.id && os.status === OSStatus.FINALIZADA).reduce((acc, os) => acc + os.totalValue, 0);
        return { ...c, osCount, totalSpent };
    }).sort((a, b) => b.totalSpent - a.totalSpent);

    return (
        <div className="space-y-6 animate-in fade-in">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
                <h3 className="text-lg font-bold text-slate-800">Análise de Carteira de Clientes</h3>
                <div className="flex gap-2">
                   <button 
                       onClick={() => handleExportExcel(clientStats.map(c => ({ Nome: c.name, Documento: c.document, Email: c.email, Telefone: c.phone, "Qtd OS": c.osCount, "Total Gasto": c.totalSpent })), "clientes")} 
                       className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                   >
                       <FileSpreadsheet className="w-4 h-4" /> Excel
                   </button>
                   <button 
                       onClick={() => handleExportPDF("Relatório de Clientes", ["Nome", "Documento", "Telefone", "Qtd OS", "Total Gasto"], clientStats.map(c => [c.name, c.document, c.phone, c.osCount.toString(), `R$ ${c.totalSpent.toFixed(2)}`]), "clientes")}
                       className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                   >
                       <FileText className="w-4 h-4" /> PDF
                   </button>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <KpiCard title="Total de Clientes" value={clients.length} icon={Users} colorClass="text-blue-600" />
                <KpiCard title="Valor Médio LTV" value={`R$ ${(clientStats.reduce((a,c)=>a+c.totalSpent,0)/clients.length || 0).toFixed(0)}`} icon={ShoppingCart} colorClass="text-purple-600" subtext="Estimativa de Lifetime Value" />
                <KpiCard title="Clientes C/ OS" value={clientStats.filter(c => c.osCount > 0).length} icon={ClipboardList} colorClass="text-emerald-600" />
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
               <table className="w-full text-sm text-left">
                   <thead className="bg-slate-50 text-slate-600 font-medium">
                       <tr>
                           <th className="p-3">Cliente</th>
                           <th className="p-3">Documento</th>
                           <th className="p-3">Contato</th>
                           <th className="p-3 text-center">Qtd OS</th>
                           <th className="p-3 text-right">Faturamento</th>
                       </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                       {clientStats.map(c => (
                           <tr key={c.id} className="hover:bg-slate-50">
                               <td className="p-3 font-bold text-slate-800">{c.name}</td>
                               <td className="p-3 text-slate-500">{c.document}</td>
                               <td className="p-3 text-slate-500 text-xs">
                                   <div>{c.email}</div>
                                   <div>{c.phone}</div>
                               </td>
                               <td className="p-3 text-center text-slate-600">{c.osCount}</td>
                               <td className="p-3 text-right font-bold text-emerald-600">R$ {c.totalSpent.toLocaleString('pt-BR')}</td>
                           </tr>
                       ))}
                   </tbody>
               </table>
            </div>
        </div>
    );
  };

  const renderProductsReports = () => {
    const products = data.products;
    const lowStock = products.filter(p => p.stock <= p.minStock);
    const totalInventoryValue = products.reduce((acc, p) => acc + (p.stock * p.purchasePrice), 0);
    const totalPotentialSales = products.reduce((acc, p) => acc + (p.stock * p.price), 0);

    return (
        <div className="space-y-6 animate-in fade-in">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
                <h3 className="text-lg font-bold text-slate-800">Relatório de Inventário & Produtos</h3>
                <div className="flex gap-2">
                    <button 
                        onClick={() => handleExportExcel(products.map(p => ({ SKU: p.sku, Nome: p.name, Estoque: p.stock, "Min.": p.minStock, Custo: p.purchasePrice, Venda: p.price, Margem: p.margin })), "produtos")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileSpreadsheet className="w-4 h-4" /> Excel
                    </button>
                    <button 
                        onClick={() => handleExportPDF("Relatório de Produtos", ["SKU", "Nome", "Estoque", "Custo", "Venda"], products.map(p => [p.sku, p.name, p.stock.toString(), `R$ ${p.purchasePrice.toFixed(2)}`, `R$ ${p.price.toFixed(2)}`]), "produtos")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileText className="w-4 h-4" /> PDF
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <KpiCard title="Total SKU" value={products.length} icon={Package} colorClass="text-blue-600" />
                <KpiCard title="Estoque Baixo" value={lowStock.length} icon={AlertTriangle} colorClass="text-red-500" subtext="Abaixo do ponto crítico" />
                <KpiCard title="Custo de Estoque" value={`R$ ${totalInventoryValue.toLocaleString('pt-BR', {compactDisplay: 'short'})}`} icon={DollarSign} colorClass="text-slate-700" />
                <KpiCard title="Potencial de Venda" value={`R$ ${totalPotentialSales.toLocaleString('pt-BR', {compactDisplay: 'short'})}`} icon={TrendingUp} colorClass="text-emerald-600" />
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 font-medium">
                        <tr>
                            <th className="p-3">SKU</th>
                            <th className="p-3">Produto</th>
                            <th className="p-3 text-center">Estoque</th>
                            <th className="p-3 text-right">Custo Unit.</th>
                            <th className="p-3 text-right">Preço Venda</th>
                            <th className="p-3 text-center">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {products.map(p => (
                            <tr key={p.id} className="hover:bg-slate-50">
                                <td className="p-3 font-mono text-xs">{p.sku}</td>
                                <td className="p-3 font-bold text-slate-800">{p.name}</td>
                                <td className="p-3 text-center">{p.stock}</td>
                                <td className="p-3 text-right text-slate-500">R$ {p.purchasePrice.toFixed(2)}</td>
                                <td className="p-3 text-right font-bold text-blue-600">R$ {p.price.toFixed(2)}</td>
                                <td className="p-3 text-center">
                                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${p.stock <= p.minStock ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                        {p.stock <= p.minStock ? 'Crítico' : 'OK'}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
  };

  const renderServicesReports = () => {
    const services = data.services;
    
    return (
        <div className="space-y-6 animate-in fade-in">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
                <h3 className="text-lg font-bold text-slate-800">Catálogo de Serviços & Preços</h3>
                <div className="flex gap-2">
                    <button 
                        onClick={() => handleExportExcel(services.map(s => ({ Nome: s.name, Unidade: s.unit, Preço: s.price, Descrição: s.description })), "serviços")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileSpreadsheet className="w-4 h-4" /> Excel
                    </button>
                    <button 
                        onClick={() => handleExportPDF("Relatório de Serviços", ["Nome", "Unidade", "Preço"], services.map(s => [s.name, s.unit, `R$ ${s.price.toFixed(2)}`]), "serviços")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileText className="w-4 h-4" /> PDF
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 font-medium">
                        <tr>
                            <th className="p-3">Serviço</th>
                            <th className="p-3">Descrição</th>
                            <th className="p-3 text-center">Unidade</th>
                            <th className="p-3 text-right">Preço Base</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {services.map(s => (
                            <tr key={s.id} className="hover:bg-slate-50">
                                <td className="p-3 font-bold text-slate-800">{s.name}</td>
                                <td className="p-3 text-slate-500 text-xs">{s.description}</td>
                                <td className="p-3 text-center">{s.unit}</td>
                                <td className="p-3 text-right font-bold text-blue-600">R$ {s.price.toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
  };

  const renderEquipmentsReports = () => {
    const equipments = data.equipments;
    
    return (
        <div className="space-y-6 animate-in fade-in">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2 print:hidden">
                <h3 className="text-lg font-bold text-slate-800">Controle de Ativos e Equipamentos</h3>
                <div className="flex gap-2">
                    <button 
                        onClick={() => handleExportExcel(equipments.map(e => ({ Nome: e.name, Cliente: data.clients.find(c=>c.id===e.clientId)?.name, Marca: e.brand, Modelo: e.model, Serial: e.serialNumber, Instalação: e.installDate })), "equipamentos")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileSpreadsheet className="w-4 h-4" /> Excel
                    </button>
                    <button 
                        onClick={() => handleExportPDF("Relatório de Equipamentos", ["Equipamento", "Cliente", "Marca", "Serial"], equipments.map(e => [e.name, data.clients.find(c=>c.id===e.clientId)?.name || "N/A", e.brand, e.serialNumber]), "equipamentos")} 
                        className="text-slate-500 hover:bg-slate-100 p-2 rounded flex items-center gap-2 text-xs font-medium"
                    >
                        <FileText className="w-4 h-4" /> PDF
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <KpiCard title="Total Ativos" value={equipments.length} icon={ThermometerSnowflake} colorClass="text-blue-600" />
                <KpiCard title="Marcas Diferentes" value={new Set(equipments.map(e => e.brand)).size} icon={Briefcase} colorClass="text-purple-600" />
                <KpiCard title="Média BTU" value={`${Math.round(equipments.reduce((a,e)=>a+e.btu,0)/equipments.length || 0)}`} icon={Activity} colorClass="text-emerald-600" />
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 font-medium">
                        <tr>
                            <th className="p-3">Equipamento</th>
                            <th className="p-3">Cliente</th>
                            <th className="p-3">Marca/Modelo</th>
                            <th className="p-3">Serial</th>
                            <th className="p-3">Instalação</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {equipments.map(e => (
                            <tr key={e.id} className="hover:bg-slate-50">
                                <td className="p-3 font-bold text-slate-800">{e.name}</td>
                                <td className="p-3 text-slate-500 text-xs font-medium">{data.clients.find(c => c.id === e.clientId)?.name}</td>
                                <td className="p-3">
                                    <div className="font-bold text-slate-700">{e.brand}</div>
                                    <div className="text-xs text-slate-400">{e.model} - {e.btu} BTU</div>
                                </td>
                                <td className="p-3 font-mono text-xs text-slate-500">{e.serialNumber}</td>
                                <td className="p-3 text-slate-500">{new Date(e.installDate).toLocaleDateString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
  };

  const renderNav = () => {
      const navItems: { id: ReportCategory; label: string; icon: any }[] = [
          { id: 'financial', label: 'Financeiro', icon: DollarSign },
          { id: 'os', label: 'Operacional (OS)', icon: ClipboardList },
          { id: 'clients', label: 'Clientes', icon: Users },
          { id: 'products', label: 'Produtos', icon: Package },
          { id: 'services', label: 'Serviços', icon: Briefcase },
          { id: 'equipments', label: 'Ativos', icon: ThermometerSnowflake },
          { id: 'technicians', label: 'Técnicos', icon: Wrench },
          { id: 'checklists', label: 'PMOC', icon: CheckCircle2 },
          { id: 'mei', label: 'Fiscal (MEI)', icon: ScrollText },
      ];

      return (
          <aside className="w-64 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden shrink-0 no-print h-fit">
              <div className="p-4 border-b border-slate-100 bg-slate-50">
                 <h3 className="text-xs font-bold text-slate-500 uppercase">Departamentos</h3>
              </div>
              <nav className="flex-1 overflow-y-auto p-2 space-y-1">
                 {navItems.map(item => (
                    <button
                       key={item.id}
                       onClick={() => setActiveCategory(item.id)}
                       className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          activeCategory === item.id 
                            ? 'bg-blue-50 text-blue-700 border border-blue-100 shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-50 border border-transparent'
                       }`}
                    >
                       <div className="flex items-center gap-3">
                          <item.icon className={`w-4 h-4 ${activeCategory === item.id ? 'text-blue-600' : 'text-slate-400'}`} />
                          {item.label}
                       </div>
                       {activeCategory === item.id && <ChevronRight className="w-4 h-4 text-blue-400" />}
                    </button>
                 ))}
              </nav>
          </aside>
      );
  }

  // --- MAIN RENDER ---
  const activeLabel = activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] print:h-auto print:block">
        {/* Print Styles */}
        <style>{`
            @media print {
                @page { margin: 1cm; size: A4; }
                body, #root, main { 
                    height: auto !important; 
                    overflow: visible !important; 
                    background: white !important;
                }
                aside, header, .no-print { display: none !important; }
                .print-only { display: block !important; }
                .page-break-inside-avoid { page-break-inside: avoid; }
            }
        `}</style>

        {/* Header & Filter Bar */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between no-print">
            <div className="flex items-center gap-3">
                <div className="bg-blue-600 p-2.5 rounded-lg text-white shadow-lg shadow-blue-200">
                   <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                   <h2 className="text-lg font-bold text-slate-800">Central de Inteligência</h2>
                   <p className="text-xs text-slate-500">Análise estratégica de dados</p>
                </div>
            </div>
            
            <div className="flex items-center gap-3">
                {activeCategory !== 'mei' && (
                    <div className="flex bg-slate-100 p-1 rounded-lg">
                        <button onClick={() => setDateRange('today')} className="px-3 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:shadow-sm rounded transition-all">Hoje</button>
                        <button onClick={() => setDateRange('7d')} className="px-3 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:shadow-sm rounded transition-all">7D</button>
                        <button onClick={() => setDateRange('month')} className="px-3 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:shadow-sm rounded transition-all bg-white shadow-sm">Mês</button>
                        <button onClick={() => setDateRange('year')} className="px-3 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:shadow-sm rounded transition-all">Ano</button>
                    </div>
                )}
                {activeCategory !== 'mei' && (
                    <div className="flex items-center gap-2 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
                        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-transparent text-xs text-slate-600 outline-none w-24" />
                        <span className="text-slate-300">|</span>
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="bg-transparent text-xs text-slate-600 outline-none w-24" />
                    </div>
                )}
                <button onClick={handlePrint} className="bg-slate-800 hover:bg-slate-900 text-white p-2 rounded-lg transition-colors shadow-sm" title="Imprimir">
                    <Printer className="w-4 h-4" />
                </button>
            </div>
        </div>

        <div className="flex flex-1 gap-6 overflow-hidden print:overflow-visible print:block">
            {renderNav()}

            {/* Main Report Content */}
            <main className="flex-1 overflow-y-auto pr-2 print:overflow-visible print:pr-0">
                {activeCategory === 'financial' && renderFinancialReports()}
                {activeCategory === 'os' && renderOSReports()}
                {activeCategory === 'mei' && renderMEIReports()}
                {activeCategory === 'clients' && renderClientsReports()}
                {activeCategory === 'products' && renderProductsReports()}
                {activeCategory === 'services' && renderServicesReports()}
                {activeCategory === 'equipments' && renderEquipmentsReports()}
                
                {/* Fallback for simpler categories: Display basic list or generic message */}
                {['technicians', 'checklists'].includes(activeCategory) && (
                    <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                        <Briefcase className="w-12 h-12 mb-2 opacity-20" />
                        <p>Relatório detalhado de {activeCategory} em desenvolvimento.</p>
                        <p className="text-xs">Use a exportação CSV ou visualize a lista no módulo correspondente.</p>
                    </div>
                )}
            </main>
        </div>
    </div>
  );
};
