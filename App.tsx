import React, { useState, useEffect } from 'react';
import { AppData, SystemUser, Notification, ChecklistFrequency } from './types';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Login } from './components/Login';
import { ServiceOrderManager } from './components/ServiceOrderManager';
import { ClientPortal } from './components/ClientPortal';
import { TechnicianPortal } from './components/TechnicianPortal';
import { SettingsManager } from './components/SettingsManager';
import { ResourceManager } from './components/ResourceManager';
import { EquipmentManager } from './components/EquipmentManager';
import { ProductManager } from './components/ProductManager';
import { ServiceManager } from './components/ServiceManager';
import { Agenda } from './components/Agenda';
import { ChecklistManager } from './components/ChecklistManager';
import { PMOCScheduler } from './components/PMOCScheduler';
import { SalesManager } from './components/SalesManager';
import { ContractManager } from './components/ContractManager';
import { FinancialManager } from './components/FinancialManager';
import { InvoiceManager } from './components/InvoiceManager';
import { Reports } from './components/Reports';
import { verifyPassword, hashPassword } from './utils/auth';
import { firebaseService } from './services/firebaseService';
import { auth } from './firebase';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

// Initial Mock Data
const initialData: AppData = {
  clients: [
    { 
      id: 'c1', 
      name: 'TechSoft Soluções em TI', 
      email: 'contato@techsoft.com.br', 
      phone: '(11) 3030-4040', 
      document: '12.345.678/0001-90',
      address: 'Av. Paulista, 1000 - Sala 42, Bela Vista - São Paulo/SP',
      zipCode: '01310-100', street: 'Av. Paulista', number: '1000', complement: 'Sala 42', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP'
    },
    { 
      id: 'c2', 
      name: 'Condomínio Residencial Jardins', 
      email: 'adm@resjardins.com.br', 
      phone: '(11) 98888-7777', 
      document: '98.765.432/0001-10',
      address: 'Rua das Acácias, 500, Jardim Europa - São Paulo/SP',
      zipCode: '01450-020', street: 'Rua das Acácias', number: '500', neighborhood: 'Jardim Europa', city: 'São Paulo', state: 'SP'
    },
    { 
      id: 'c3', 
      name: 'Clínica Saúde Total', 
      email: 'financeiro@saudetotal.med.br', 
      phone: '(11) 5555-1234', 
      document: '11.222.333/0001-44',
      address: 'Rua Domingos de Morais, 2000, Vila Mariana - São Paulo/SP',
      zipCode: '04010-200', street: 'Rua Domingos de Morais', number: '2000', neighborhood: 'Vila Mariana', city: 'São Paulo', state: 'SP'
    },
    { 
      id: 'c4', 
      name: 'Escola Saber Mais', 
      email: 'secretaria@sabermais.edu.br', 
      phone: '(11) 4002-8922', 
      document: '55.666.777/0001-88',
      address: 'Av. Brigadeiro Faria Lima, 300, Pinheiros - São Paulo/SP',
      zipCode: '05426-200', street: 'Av. Brigadeiro Faria Lima', number: '300', neighborhood: 'Pinheiros', city: 'São Paulo', state: 'SP'
    },
    { 
      id: 'c5', 
      name: 'Restaurante Sabor & Arte', 
      email: 'compras@saborarte.com', 
      phone: '(11) 3333-9999', 
      document: '99.888.777/0001-22',
      address: 'Rua Augusta, 1500, Consolação - São Paulo/SP',
      zipCode: '01304-001', street: 'Rua Augusta', number: '1500', neighborhood: 'Consolação', city: 'São Paulo', state: 'SP'
    }
  ],
  technicians: [],
  equipments: [
    { id: 'e1', clientId: 'c1', name: 'Split Servidor', brand: 'Samsung', model: 'AR12', btu: 12000, serialNumber: 'SN123456', installDate: '2023-01-15', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e1' },
    { id: 'e2', clientId: 'c1', name: 'Split Reunião', brand: 'LG', model: 'Dual Inverter', btu: 18000, serialNumber: 'LG987654', installDate: '2023-02-20', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e2' },
    { id: 'e3', clientId: 'c2', name: 'Split Guarita', brand: 'Gree', model: 'G-Top', btu: 9000, serialNumber: 'GR112233', installDate: '2022-11-10', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e3' },
    { id: 'e4', clientId: 'c2', name: 'Cassete Salão Festas', brand: 'Carrier', model: '40KV', btu: 36000, serialNumber: 'CA445566', installDate: '2022-12-05', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e4' },
    { id: 'e5', clientId: 'c3', name: 'Split Consultório 1', brand: 'Daikin', model: 'EcoSwing', btu: 12000, serialNumber: 'DK778899', installDate: '2023-06-15', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e5' },
    { id: 'e6', clientId: 'c3', name: 'Split Consultório 2', brand: 'Daikin', model: 'EcoSwing', btu: 12000, serialNumber: 'DK001122', installDate: '2023-06-15', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e6' },
    { id: 'e7', clientId: 'c3', name: 'Piso Teto Recepção', brand: 'Elgin', model: 'Eco Power', btu: 60000, serialNumber: 'EL334455', installDate: '2023-01-10', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e7' },
    { id: 'e8', clientId: 'c4', name: 'Split Biblioteca', brand: 'Midea', model: 'Xtreme Save', btu: 24000, serialNumber: 'MD667788', installDate: '2023-03-01', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e8' },
    { id: 'e9', clientId: 'c4', name: 'Split Laboratório', brand: 'Midea', model: 'Xtreme Save', btu: 24000, serialNumber: 'MD990011', installDate: '2023-03-01', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e9' },
    { id: 'e10', clientId: 'c5', name: 'Cassete Salão Principal', brand: 'LG', model: 'Inverter 4 Vias', btu: 48000, serialNumber: 'LG223344', installDate: '2022-08-20', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=e10' }
  ],
  serviceOrders: [],
  notifications: [],
  checklistTemplates: [
    {
      id: 'chk_mensal',
      name: 'PMOC - Manutenção Mensal (NBR 17.037)',
      equipmentType: 'Split / Cassete / Piso Teto',
      frequency: ChecklistFrequency.MENSAL,
      items: [
        { id: 'm1', task: 'Verificar e eliminar sujeira, danos e corrosão na carenagem' },
        { id: 'm2', task: 'Limpar os filtros de ar (evaporadora)' },
        { id: 'm3', task: 'Verificar o funcionamento da drenagem de água' },
        { id: 'm4', task: 'Verificar ruídos e vibrações anormais' },
        { id: 'm5', task: 'Medir temperaturas de insuflamento e retorno' },
        { id: 'm6', task: 'Limpar bandeja de condensado (aplicar bactericida)' }
      ]
    },
    {
      id: 'chk_trimestral',
      name: 'PMOC - Manutenção Trimestral (NBR 17.037)',
      equipmentType: 'Split / Cassete / Piso Teto',
      frequency: ChecklistFrequency.TRIMESTRAL,
      items: [
        { id: 't1', task: 'Todas as tarefas da manutenção mensal' },
        { id: 't2', task: 'Verificar o aperto dos terminais elétricos (evap/cond)' },
        { id: 't3', task: 'Limpar serpentinas da condensadora (remoção de poeira)' },
        { id: 't4', task: 'Verificar estado do isolamento térmico das tubulações' },
        { id: 't5', task: 'Verificar atuação do controle remoto e display' }
      ]
    },
    {
      id: 'chk_semestral',
      name: 'PMOC - Manutenção Semestral (NBR 17.037)',
      equipmentType: 'Split / Cassete / Piso Teto',
      frequency: ChecklistFrequency.SEMESTRAL,
      items: [
        { id: 's1', task: 'Todas as tarefas da manutenção trimestral' },
        { id: 's2', task: 'Limpeza química das serpentinas (evaporadora e condensadora)' },
        { id: 's3', task: 'Verificar fixação dos motores e hélices/turbinas' },
        { id: 's4', task: 'Medir tensão e corrente dos compressores e motores' },
        { id: 's5', task: 'Verificar estado dos calços de borracha da condensadora' }
      ]
    },
    {
      id: 'chk_anual',
      name: 'PMOC - Manutenção Anual (NBR 17.037)',
      equipmentType: 'Split / Cassete / Piso Teto',
      frequency: ChecklistFrequency.ANUAL,
      items: [
        { id: 'a1', task: 'Todas as tarefas da manutenção semestral' },
        { id: 'a2', task: 'Verificar pontos de ferrugem e retocar pintura dos suportes' },
        { id: 'a3', task: 'Realizar teste de estanqueidade (se houver suspeita de vazamento)' },
        { id: 'a4', task: 'Verificar e limpar quadro elétrico de alimentação' },
        { id: 'a5', task: 'Substituir pilhas do controle remoto (se aplicável)' }
      ]
    }
  ],
  products: [
    { id: 'p1', name: 'Split Inverter 9000 BTUs Samsung', sku: 'SPL-001', description: 'Ar Condicionado Split Inverter WindFree Quente e Frio', price: 2350.00, purchasePrice: 1800.00, margin: 30.55, stock: 10, minStock: 2 },
    { id: 'p2', name: 'Split Inverter 12000 BTUs LG', sku: 'SPL-002', description: 'Dual Inverter Voice Frio 220V', price: 2600.00, purchasePrice: 2000.00, margin: 30.00, stock: 8, minStock: 2 },
    { id: 'p3', name: 'Split Inverter 18000 BTUs Daikin', sku: 'SPL-003', description: 'EcoSwing Smart Gold R-32', price: 3900.00, purchasePrice: 3100.00, margin: 25.80, stock: 5, minStock: 1 },
    { id: 'p4', name: 'Split Inverter 24000 BTUs Gree', sku: 'SPL-004', description: 'G-Top Connection Frio', price: 4500.00, purchasePrice: 3600.00, margin: 25.00, stock: 4, minStock: 1 },
    { id: 'p5', name: 'Split On-Off 9000 BTUs Elgin', sku: 'SPL-005', description: 'Eco Power Frio Convencional', price: 1700.00, purchasePrice: 1300.00, margin: 30.76, stock: 15, minStock: 3 },
    { id: 'p6', name: 'Gás Refrigerante R410A (11.3kg)', sku: 'GAS-410', description: 'Botija DAC/Chemours Original', price: 950.00, purchasePrice: 650.00, margin: 46.15, stock: 20, minStock: 5 },
    { id: 'p7', name: 'Gás Refrigerante R32 (3kg)', sku: 'GAS-32', description: 'Cilindro recarregável para Inverter novos', price: 380.00, purchasePrice: 220.00, margin: 72.72, stock: 12, minStock: 3 },
    { id: 'p8', name: 'Tubo de Cobre 1/4" (Rolo 15m)', sku: 'TUB-14', description: 'Tubo flexível sem costura parede 0.79mm', price: 320.00, purchasePrice: 200.00, margin: 60.00, stock: 30, minStock: 5 },
    { id: 'p9', name: 'Tubo de Cobre 3/8" (Rolo 15m)', sku: 'TUB-38', description: 'Tubo flexível sem costura parede 0.79mm', price: 450.00, purchasePrice: 290.00, margin: 55.17, stock: 30, minStock: 5 },
    { id: 'p10', name: 'Tubo de Cobre 1/2" (Rolo 15m)', sku: 'TUB-12', description: 'Tubo flexível sem costura parede 0.79mm', price: 580.00, purchasePrice: 380.00, margin: 52.63, stock: 25, minStock: 4 },
    { id: 'p11', name: 'Isolamento Térmico Blindado 1/4" (2m)', sku: 'ISO-14', description: 'Isolante de espuma elastomérica preto', price: 12.00, purchasePrice: 5.00, margin: 140.00, stock: 100, minStock: 20 },
    { id: 'p12', name: 'Isolamento Térmico Blindado 3/8" (2m)', sku: 'ISO-38', description: 'Isolante de espuma elastomérica preto', price: 15.00, purchasePrice: 7.00, margin: 114.28, stock: 100, minStock: 20 },
    { id: 'p13', name: 'Suporte Condensadora 400mm (Par)', sku: 'SUP-400', description: 'Suporte de aço galvanizado com pintura epóxi', price: 45.00, purchasePrice: 25.00, margin: 80.00, stock: 50, minStock: 10 },
    { id: 'p14', name: 'Cabo PP 4x1.5mm (Metro)', sku: 'CAB-PP', description: 'Cabo para interligação elétrica', price: 8.50, purchasePrice: 4.00, margin: 112.50, stock: 500, minStock: 50 },
    { id: 'p15', name: 'Bomba de Dreno Mini Orange', sku: 'BOM-DRA', description: 'Bomba de remoção de condensado silenciosa', price: 450.00, purchasePrice: 280.00, margin: 60.71, stock: 5, minStock: 1 },
    { id: 'p16', name: 'Capacitor de Partida 35uF', sku: 'CAP-35', description: 'Capacitor para compressor 12000 BTUs', price: 35.00, purchasePrice: 15.00, margin: 133.33, stock: 20, minStock: 5 },
    { id: 'p17', name: 'Controle Remoto Universal', sku: 'CON-UNI', description: 'Compatível com 99% das marcas', price: 40.00, purchasePrice: 18.00, margin: 122.22, stock: 15, minStock: 3 },
    { id: 'p18', name: 'Fita PVC Branca (Rolo)', sku: 'FIT-PVC', description: 'Fita para acabamento em tubulação', price: 10.00, purchasePrice: 4.00, margin: 150.00, stock: 50, minStock: 10 },
    { id: 'p19', name: 'Fluido de Limpeza Zipp (Lata)', sku: 'LIM-ZIP', description: 'Para limpeza de sistemas de refrigeração', price: 65.00, purchasePrice: 40.00, margin: 62.50, stock: 10, minStock: 2 },
    { id: 'p20', name: 'Válvula de Serviço Schreader', sku: 'VAL-SCH', description: 'Válvula com bico para carga de gás', price: 8.00, purchasePrice: 3.00, margin: 166.66, stock: 40, minStock: 5 }
  ],
  services: [
    { id: 's1', name: 'Instalação Split 9.000 BTUs (Padrão)', description: 'Instalação com até 3m de tubulação e suporte', price: 550.00, unit: 'Serviço' },
    { id: 's2', name: 'Instalação Split 12.000 BTUs (Padrão)', description: 'Instalação com até 3m de tubulação e suporte', price: 600.00, unit: 'Serviço' },
    { id: 's3', name: 'Instalação Split 18.000 BTUs', description: 'Instalação com até 3m de tubulação e suporte', price: 750.00, unit: 'Serviço' },
    { id: 's4', name: 'Instalação Split 24.000 BTUs', description: 'Instalação com até 3m de tubulação e suporte', price: 850.00, unit: 'Serviço' },
    { id: 's5', name: 'Instalação Piso Teto / Cassete', description: 'Instalação de equipamentos de médio porte', price: 1200.00, unit: 'Serviço' },
    { id: 's6', name: 'Manutenção Preventiva (Limpeza Química)', description: 'Desmontagem e lavagem completa evaporadora/condensadora', price: 250.00, unit: 'Unidade' },
    { id: 's7', name: 'Higienização Básica (Filtros)', description: 'Limpeza de filtros e carenagem no local', price: 120.00, unit: 'Unidade' },
    { id: 's8', name: 'Carga de Gás R410A (Completa)', description: 'Vácuo e carga completa por peso', price: 350.00, unit: 'Serviço' },
    { id: 's9', name: 'Complemento de Gás', description: 'Ajuste de pressão e superaquecimento', price: 180.00, unit: 'Serviço' },
    { id: 's10', name: 'Desinstalação de Split', description: 'Recolhimento de gás e remoção do equipamento', price: 200.00, unit: 'Unidade' },
    { id: 's11', name: 'Visita Técnica / Orçamento', description: 'Diagnóstico de defeito (descontado se aprovado)', price: 100.00, unit: 'Visita' },
    { id: 's12', name: 'Troca de Capacitor', description: 'Substituição de capacitor de partida (peça inclusa)', price: 180.00, unit: 'Serviço' },
    { id: 's13', name: 'Troca de Placa Eletrônica', description: 'Mão de obra para substituição (peça à parte)', price: 250.00, unit: 'Serviço' },
    { id: 's14', name: 'Reparo de Vazamento (Solda)', description: 'Localização, solda, nitrogênio e vácuo', price: 450.00, unit: 'Serviço' },
    { id: 's15', name: 'Limpeza de Dreno', description: 'Desobstrução de tubulação de drenagem', price: 150.00, unit: 'Serviço' },
    { id: 's16', name: 'Infraestrutura (Tubulação)', description: 'Passagem de tubulação cobre/PP/dreno', price: 120.00, unit: 'Metro' },
    { id: 's17', name: 'Teste de Estanqueidade', description: 'Pressurização com nitrogênio 24h', price: 200.00, unit: 'Ponto' },
    { id: 's18', name: 'Troca de Isolamento Externo', description: 'Substituição de isolamento degradado', price: 150.00, unit: 'Metro' },
    { id: 's19', name: 'Emissão de PMOC/ART', description: 'Documentação técnica mensal', price: 300.00, unit: 'Mês' },
    { id: 's20', name: 'Adicional de Altura (Andaime)', description: 'Taxa para serviços acima de 3 metros', price: 150.00, unit: 'Diária' }
  ],
  maintenancePlans: [],
  maintenanceEvents: [],
  contracts: [],
  sales: [],
  financialTransactions: [],
  invoices: [],
  systemUsers: [
    {
      id: 'admin',
      name: 'Administrador',
      email: 'admin@arlclima.com.br',
      role: 'admin',
      active: true,
      lastLogin: new Date().toISOString(),
      // SHA-256 Hash of 'admin123456'
      passwordHash: 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3' // Hash of '123'' 
    },
    {
      id: 'tech_demo',
      name: 'Técnico de Campo',
      email: 'tecnico@arlclima.com.br',
      role: 'technician',
      active: true,
      lastLogin: new Date().toISOString(),
      passwordHash: 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3' // '123'
    }
  ],
  settings: {
    companyName: 'ARL CLIMA',
    companyLogo: '/logo_AR.png',
    companyDocument: '00.000.000/0001-00',
    companyPhone: '(11) 99999-9999',
    companyEmail: 'contato@arlclima.com.br',
    companyAddress: 'Rua Exemplo, 123',
    defaultWarrantyDays: 90,
    enableNotifications: true,
    enableEmailNotifications: false,
    enableSMSNotifications: false,
    emailProvider: 'resend',
    smsProvider: 'totalvoice',
    osNumberingType: 'sequential',
    nextOSSequence: 1,
    themeColor: 'blue',
    layoutMode: 'modern',
    layoutStyle: 'sidebar-modern', // New Default
    enableMercadoPago: false,
    geminiApiKey: '',
    recaptchaSiteKey: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
    googleDriveBackupInterval: 'manual',
    googleDriveClientId: '',
    googleDriveClientSecret: '',
    googleDriveApiKey: '',
    googleDriveRefreshToken: '',
    googleDriveLastBackup: '',
    enabledModules: ['dashboard', 'agenda', 'os', 'sales', 'contracts', 'financial', 'invoices', 'pmoc-schedule', 'checklists', 'equipments', 'technicians', 'clients', 'products', 'services', 'reports', 'client-portal', 'settings'],
    moduleSectionsOrder: ['Principal', 'Comercial', 'Operacional', 'Cadastros', 'Sistema'],
    localBackupEnabled: false,
    localBackupInterval: 'daily',
    lastLocalBackup: '',
    qrCodeDomain: ''
  }
};

const App: React.FC = () => {
  const [data, setData] = useState<AppData>(initialData);
  const [currentUser, setCurrentUser] = useState<SystemUser | null>(() => {
    // Try to restore session from localStorage on initial load
    const saved = localStorage.getItem('arl_user_session');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const [currentView, setCurrentView] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [isPortalMode, setIsPortalMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('portal') === 'true' || !!params.get('id');
  });

    // Initialize Firebase Auth and Data Sync
    useEffect(() => {
      // Auto-sign in anonymously if not already signed in
      const checkAnon = async () => {
        if (!auth.currentUser) {
          try {
            await signInAnonymously(auth);
            console.log("Sessão anônima iniciada para navegação segura.");
          } catch (e) {
            console.warn("Erro ao iniciar sessão anônima:", e);
          }
        }
      };
      checkAnon();

      const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
        if (user) {
          try {
            const profile = await firebaseService.getById<SystemUser>('systemUsers', user.uid);
            if (profile) {
              setCurrentUser(profile);
              localStorage.setItem('arl_user_session', JSON.stringify(profile));
            } else {
              // Try to find if this user should be the admin
              try {
                  if (user.email) {
                    const users = await firebaseService.search<SystemUser>('systemUsers', 'email', '==', user.email);
                    const pendingAdmin = users.find(u => (u.id === 'admin_initial' || u.role === 'admin'));
                    if (pendingAdmin || user.email === 'alexandre@arlwebdesign.com.br' || user.email === 'admin@arlclima.com.br' || user.email === 'lizar007@gmail.com') {
                        const newProfile: SystemUser = pendingAdmin ? 
                          { ...pendingAdmin, id: user.uid, lastLogin: new Date().toISOString() } :
                          { id: user.uid, name: user.displayName || 'Admin', email: user.email!, role: 'admin', active: true, lastLogin: new Date().toISOString(), passwordHash: '' };
                        
                        await firebaseService.save('systemUsers', newProfile);
                        if (pendingAdmin && pendingAdmin.id !== user.uid) {
                            try { await firebaseService.delete('systemUsers', pendingAdmin.id); } catch(e) {}
                        }
                        setCurrentUser(newProfile);
                        localStorage.setItem('arl_user_session', JSON.stringify(newProfile));
                    }
                  }
              } catch (e) {
                  // Silently try first run setup
                  if (user.email === 'alexandre@arlwebdesign.com.br' || user.email === 'admin@arlclima.com.br' || user.email === 'lizar007@gmail.com') {
                    const adminProfile: SystemUser = { 
                        id: user.uid, 
                        name: user.displayName || 'Alexandre', 
                        email: user.email!, 
                        role: 'admin', 
                        active: true, 
                        lastLogin: new Date().toISOString(), 
                        passwordHash: '' 
                    };
                    await firebaseService.save('systemUsers', adminProfile);
                    setCurrentUser(adminProfile);
                    localStorage.setItem('arl_user_session', JSON.stringify(adminProfile));
                  }
              }
            }
          } catch (e) {
            console.error("Auth profile sync error:", e);
          }
        } else {
          // Only clear if the current session is an admin/Google session
          // Technicians using manual login persist via localStorage
          setCurrentUser(prev => {
            if (prev && prev.role === 'technician') return prev;
            return null;
          });
        }
        setLoading(false);
      });

      // Seed data attempt
      const seedIfEmpty = async () => {
        // Only attempt to check/seed if someone is signed in who might have permission
        // or if we are sure it won't trigger a scary error box for unauth users.
        if (!auth.currentUser) return;

        try {
            const settings = await firebaseService.getById('settings', 'current');
            if (!settings) {
                console.log("Seeding initial data...");
                await firebaseService.save('systemUsers', { ...initialData.systemUsers[0], id: 'admin_initial' });
                for (const client of initialData.clients) await firebaseService.save('clients', client);
                for (const eq of initialData.equipments) await firebaseService.save('equipments', eq);
                for (const chk of initialData.checklistTemplates) await firebaseService.save('checklistTemplates', chk);
                for (const p of initialData.products) await firebaseService.save('products', p);
                for (const s of initialData.services) await firebaseService.save('services', s);
                await firebaseService.save('settings', { ...initialData.settings, id: 'current' });
            }
        } catch (e: any) {
            // Silently catch permission errors during the optional seeding check
            if (e.message?.includes('Missing or insufficient permissions')) {
                console.log("Seeding skipped: No permissions (expected for non-admin)");
            } else {
                console.warn("Seeding failed:", e);
            }
        }
      };
      
      // Wait a bit for auth to initialize before seeding, 
      // but only if auth.currentUser is actually present after init
      const timer = setTimeout(seedIfEmpty, 3000);
      return () => {
          unsubscribeAuth();
          clearTimeout(timer);
      };
    }, []);

  // Data Subscriptions - only when we have a user or in portal mode
  useEffect(() => {
    // Wait until we have both a profile and we are authenticated in Firebase (if not in portal mode)
    if (!isPortalMode && (!currentUser || !auth.currentUser)) return;

    const unsubClients = firebaseService.subscribeToCollection<any>('clients', (clients) => setData(prev => ({ ...prev, clients })));
        const unsubTechs = firebaseService.subscribeToCollection<any>('technicians', (technicians) => {
        setData(prev => ({ ...prev, technicians }));
    });
    const unsubEq = firebaseService.subscribeToCollection<any>('equipments', (equipments) => setData(prev => ({ ...prev, equipments })));
    const unsubSO = firebaseService.subscribeToCollection<any>('serviceOrders', (serviceOrders) => setData(prev => ({ ...prev, serviceOrders })));
    const unsubNotif = firebaseService.subscribeToCollection<any>('notifications', (notifications) => setData(prev => ({ ...prev, notifications })));
    const unsubChk = firebaseService.subscribeToCollection<any>('checklistTemplates', (checklistTemplates) => setData(prev => ({ ...prev, checklistTemplates })));
    const unsubProd = firebaseService.subscribeToCollection<any>('products', (products) => setData(prev => ({ ...prev, products })));
    const unsubServ = firebaseService.subscribeToCollection<any>('services', (services) => setData(prev => ({ ...prev, services })));
    const unsubPlans = firebaseService.subscribeToCollection<any>('maintenancePlans', (maintenancePlans) => setData(prev => ({ ...prev, maintenancePlans })));
    const unsubEvents = firebaseService.subscribeToCollection<any>('maintenanceEvents', (maintenanceEvents) => setData(prev => ({ ...prev, maintenanceEvents })));
    const unsubContracts = firebaseService.subscribeToCollection<any>('contracts', (contracts) => setData(prev => ({ ...prev, contracts })));
    const unsubSales = firebaseService.subscribeToCollection<any>('sales', (sales) => setData(prev => ({ ...prev, sales })));
    const unsubFin = firebaseService.subscribeToCollection<any>('financialTransactions', (financialTransactions) => setData(prev => ({ ...prev, financialTransactions })));
    const unsubInv = firebaseService.subscribeToCollection<any>('invoices', (invoices) => setData(prev => ({ ...prev, invoices })));
    
    // Only admins see all users
    let unsubUsers: () => void;
    if (currentUser && currentUser.role === 'admin') {
        unsubUsers = firebaseService.subscribeToCollection<any>('systemUsers', (systemUsers) => setData(prev => ({ ...prev, systemUsers })));
    } else {
        setData(prev => ({ ...prev, systemUsers: currentUser ? [currentUser] : [] }));
    }
    
    const unsubSettings = onSnapshot(doc(db, 'settings', 'current'), (snapshot) => {
        if (snapshot.exists()) {
          setData(prev => ({ ...prev, settings: snapshot.data() as any }));
        }
    });

    return () => {
      unsubClients(); unsubTechs(); unsubEq(); unsubSO(); unsubNotif(); unsubChk(); unsubProd(); unsubServ();
      unsubPlans(); unsubEvents(); unsubContracts(); unsubSales(); unsubFin(); unsubInv();
      unsubSettings();
      if (unsubUsers) unsubUsers();
    };
  }, [currentUser, isPortalMode]);

  // Keep effect for syncing view if needed, but the main flag is now initialized
  useEffect(() => {
    if (isPortalMode) {
        setCurrentView('client-portal');
    }
  }, [isPortalMode]);

  const handleLogin = async (email: string, pass: string) => {
    try {
        console.log("Tentativa de login para:", email);
        const searchEmail = email.toLowerCase().trim();
        // Use search instead of getAll to satisfy security rules
        let users = await firebaseService.search<SystemUser>('systemUsers', 'email', '==', searchEmail);
        
        // Fallback: If not found, try searching exactly as typed (for legacy matching)
        if (users.length === 0 && email !== searchEmail) {
            users = await firebaseService.search<SystemUser>('systemUsers', 'email', '==', email.trim());
        }

        const user = users[0]; // Take the first result
        
        if (user) {
          console.log("Usuário encontrado no Firestore:", user.id, "Role:", user.role);
          if (!user.active) throw new Error('Usuário inativo. Contate o administrador.');

          let isValid = false;
          if (user.passwordHash && user.passwordHash.length === 64 && /^[0-9a-fA-F]+$/.test(user.passwordHash)) {
              isValid = await verifyPassword(pass, user.passwordHash);
          } else {
              isValid = pass === user.passwordHash;
          }

          if (isValid) {
            // Se o usuário está logado no Firebase (anônimo ou Google), vamos vincular a conta
            if (auth.currentUser && user.id !== auth.currentUser.uid) {
                const oldId = user.id;
                const newProfile = { ...user, id: auth.currentUser.uid, lastLogin: new Date().toISOString() };
                await firebaseService.save('systemUsers', newProfile);
                // Se não for o registro de bootstrap, removemos o antigo
                if (oldId !== 'admin_initial') {
                    try { await firebaseService.delete('systemUsers', oldId); } catch(e) {}
                }
                setCurrentUser(newProfile);
                localStorage.setItem('arl_user_session', JSON.stringify(newProfile));
            } else {
                setCurrentUser(user);
                localStorage.setItem('arl_user_session', JSON.stringify(user));
                // Update last login if possible, but don't fail login if permissions are denied
                try {
                    await firebaseService.update('systemUsers', { id: user.id, lastLogin: new Date().toISOString() });
                } catch (e) {
                    console.warn("Could not update last login:", e);
                }
            }
          } else {
            throw new Error('Senha incorreta');
          }
        } else {
          throw new Error('Usuário não encontrado');
        }
    } catch (e: any) {
        if (e.message?.includes('Missing or insufficient permissions')) {
            throw new Error('Permissão negada. Use o botão "Entrar com Google" para autorizar seu acesso pela primeira vez.');
        }
        throw e;
    }
  };

  const handleGoogleLogin = async () => {
    const { signInWithPopup, GoogleAuthProvider } = await import('firebase/auth');
    try {
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
    } catch (error: any) {
        throw new Error('Erro no login com Google: ' + error.message);
    }
  };

  const handleResetPassword = async (email: string, newPass: string) => {
      const userIndex = data.systemUsers.findIndex(u => u.email === email);
      if (userIndex === -1) throw new Error('Usuário não encontrado com este email.');

      const user = data.systemUsers[userIndex];
      const newHash = await hashPassword(newPass);
      await firebaseService.update('systemUsers', { id: user.id, passwordHash: newHash });
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch (e) {}
    setCurrentUser(null);
    localStorage.removeItem('arl_user_session');
    setCurrentView('dashboard');
  };

  const updateData = async (newData: AppData) => {
    // 1. Update local state immediately for snappy UI
    setData(newData);

    // 2. Diff and sync to Firestore
    const diffAndSync = async (prev: AppData, next: AppData) => {
        // CRITICAL: Must have active Firebase session to write to Firestore
        if (!auth.currentUser) return;

        try {
            const syncCollection = async (name: string, prevList: any[], nextList: any[]) => {
                if (JSON.stringify(prevList) !== JSON.stringify(nextList)) {
                    // Find additions/updates
                    for (const item of nextList) {
                        const prevItem = prevList.find(i => i.id === item.id);
                        if (!prevItem || JSON.stringify(prevItem) !== JSON.stringify(item)) {
                            // Don't try to sync current user profile in the general sync unless it's a real change.
                            // This avoids issues with lastLogin updating frequently.
                            if (name === 'systemUsers' && item.id === auth.currentUser?.uid) {
                                continue;
                            }
                            await firebaseService.save(name, item);
                        }
                    }
                    // Find deletions
                    for (const prevItem of prevList) {
                        if (!nextList.find(i => i.id === prevItem.id)) {
                             // Safety: never auto-delete current user
                            if (name === 'systemUsers' && prevItem.id === auth.currentUser?.uid) continue;
                            await firebaseService.delete(name, prevItem.id);
                        }
                    }
                }
            };

        const isAdminUser = (currentUser?.role === 'admin' || 
                            auth.currentUser?.email === 'alexandre@arlwebdesign.com.br' || 
                            auth.currentUser?.email === 'admin@arlclima.com.br' ||
                            auth.currentUser?.email === 'lizar007@gmail.com' ||
                            auth.currentUser?.uid === 'ohP34U5uOLcKX0HDkLDuV4KgbzB2');

        // Master UIDs can always sync
        const isMaster = auth.currentUser?.uid === 'ohP34U5uOLcKX0HDkLDuV4KgbzB2';

        if (isAdminUser || isMaster) {
            await syncCollection('clients', prev.clients, next.clients);
            await syncCollection('technicians', prev.technicians, next.technicians);
            
            // When systemUsers are updated (e.g. from ResourceManager technicians)
            // ensure we also sync the technicians collection if it's a technician role
            const techUsers = next.systemUsers.filter(u => u.role === 'technician');
            const legacyTechs = next.technicians;
            
            // Sync technicians collection from systemUsers
            for (const user of techUsers) {
                const exists = legacyTechs.find(t => t.id === user.id);
                // Filter out non-technician specific fields if necessary, but here we just need basic info
                const techData = {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    active: user.active,
                    phone: user.phone,
                    specialty: user.specialty,
                    signatureUrl: user.signatureUrl,
                    hasTR: user.hasTR,
                    passwordHash: user.passwordHash // Sync password too for legacy login if used
                };

                if (!exists || JSON.stringify(exists) !== JSON.stringify(techData)) {
                   await firebaseService.save('technicians', techData);
                }
            }
            await syncCollection('systemUsers', prev.systemUsers, next.systemUsers);
            if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
                await firebaseService.save('settings', { ...next.settings, id: 'current' });
            }
        }
            
            // Everyone can sync these operational results they have access to
            await syncCollection('equipments', prev.equipments, next.equipments);
            await syncCollection('serviceOrders', prev.serviceOrders, next.serviceOrders);
            await syncCollection('notifications', prev.notifications, next.notifications);
            await syncCollection('checklistTemplates', prev.checklistTemplates, next.checklistTemplates);
            await syncCollection('products', prev.products, next.products);
            await syncCollection('services', prev.services, next.services);
            await syncCollection('maintenancePlans', prev.maintenancePlans, next.maintenancePlans);
            await syncCollection('maintenanceEvents', prev.maintenanceEvents, next.maintenanceEvents);
            await syncCollection('contracts', prev.contracts, next.contracts);
            await syncCollection('sales', prev.sales, next.sales);
            await syncCollection('financialTransactions', prev.financialTransactions, next.financialTransactions);
            await syncCollection('invoices', prev.invoices, next.invoices);
        } catch (e: any) {
            console.error("Firestore sync error:", e);
            // Optionally alert user or revert state if it's a critical failure
            // For now, console log is enough as the snapshot listeners will eventually bring reality back.
        }
    };

    await diffAndSync(data, newData);
  };

  const markNotificationsRead = async () => {
    const updated = data.notifications.map(n => ({ ...n, read: true }));
    for (const n of updated) {
        await firebaseService.update('notifications', { id: n.id, read: true });
    }
  };

  if (loading) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
    );
  }

  if (isPortalMode) {
    return (
      <div className="h-screen bg-slate-50 overflow-y-auto">
        <ClientPortal data={data} onUpdate={updateData} />
        <div className="fixed bottom-4 left-0 w-full text-center pointer-events-none">
            <button 
                onClick={() => {
                    const url = new URL(window.location.href);
                    url.searchParams.delete('portal');
                    url.searchParams.delete('id');
                    window.history.replaceState({}, '', url.toString());
                    setIsPortalMode(false);
                }}
                className="pointer-events-auto bg-white/80 backdrop-blur-sm text-slate-400 hover:text-slate-600 text-[10px] px-2 py-1 rounded-full border border-slate-200 transition-all font-medium"
            >
                Acesso Administrativo
            </button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <Login 
        settings={data.settings} 
        onLogin={handleLogin} 
        onGoogleLogin={handleGoogleLogin}
        onResetPassword={handleResetPassword}
      />
    );
  }

  if (currentUser.role === 'technician') {
    return (
      <TechnicianPortal 
        data={data} 
        currentUser={currentUser} 
        onUpdate={updateData}
        onLogout={handleLogout}
      />
    );
  }

  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return <Dashboard data={data} onNavigate={setCurrentView} />;
      case 'os': return <ServiceOrderManager data={data} onUpdate={updateData} />;
      case 'agenda': return <Agenda data={data} onUpdate={updateData} />;
      case 'sales': return <SalesManager data={data} onUpdate={updateData} />;
      case 'contracts': return <ContractManager data={data} onUpdate={updateData} />;
      case 'financial': return <FinancialManager data={data} onUpdate={updateData} />;
      case 'invoices': return <InvoiceManager data={data} onUpdate={updateData} />;
      case 'pmoc-schedule': return <PMOCScheduler data={data} onUpdate={updateData} />;
      case 'checklists': return <ChecklistManager data={data} onUpdate={updateData} />;
      case 'equipments': return <EquipmentManager data={data} onUpdate={updateData} />;
      case 'technicians': return <ResourceManager data={data} type="technicians" onUpdate={updateData} />;
      case 'clients': return <ResourceManager data={data} type="clients" onUpdate={updateData} />;
      case 'products': return <ProductManager data={data} onUpdate={updateData} />;
      case 'services': return <ServiceManager data={data} onUpdate={updateData} />;
      case 'reports': return <Reports data={data} onNavigate={setCurrentView} />;
      case 'client-portal': return <ClientPortal data={data} onUpdate={updateData} />;
      case 'settings': return <SettingsManager data={data} onUpdate={updateData} />;
      default: return <Dashboard data={data} onNavigate={setCurrentView} />;
    }
  };

  return (
    <Layout
      currentView={currentView}
      onChangeView={setCurrentView}
      notifications={data.notifications}
      onMarkNotificationsRead={markNotificationsRead}
      companyName={data.settings.companyName}
      companyTradeName={data.settings.companyTradeName}
      companyLogo={data.settings.companyLogo}
      currentUser={currentUser}
      onLogout={handleLogout}
      settings={data.settings}
      data={data}
    >
      {renderView()}
    </Layout>
  );
};

export default App;