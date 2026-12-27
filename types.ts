

export enum OSType {
  PREVENTIVA = 'Preventiva',
  CORRETIVA = 'Corretiva',
  GARANTIA = 'Garantia',
  ORCAMENTO = 'Orçamento',
  INSTALACAO = 'Instalação'
}

export enum OSStatus {
  ABERTA = 'Aberta',
  EM_ORCAMENTO = 'Em Orçamento',
  EM_ANDAMENTO = 'Em Andamento',
  AGUARDANDO_PECAS = 'Aguardando Peças',
  FINALIZADA = 'Finalizada',
  FATURAMENTO = 'Faturamento',
  CANCELADA = 'Cancelada'
}

export enum ChecklistFrequency {
  DIARIO = 'Diário',
  MENSAL = 'Mensal',
  TRIMESTRAL = 'Trimestral',
  SEMESTRAL = 'Semestral',
  ANUAL = 'Anual'
}

export interface ChecklistItem {
  id: string;
  task: string;
  isChecked?: boolean; // For execution
  frequency?: ChecklistFrequency; // Optional: to know where it came from
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  equipmentType: string; // Target (e.g., Split, VRF, Chiller)
  frequency: ChecklistFrequency;
  items: ChecklistItem[];
}

// PMOC Schedule Logic
export interface MaintenancePlan {
  id: string;
  clientId: string;
  equipmentId: string;
  checklistTemplateId: string;
  startDate: string;
  active: boolean;
  hasTR?: boolean; // Responsible Technician for PMOC
}

export interface MaintenanceEvent {
  id: string;
  planId: string;
  dueDate: string;
  status: 'Pending' | 'Generated' | 'Completed' | 'Late';
  serviceOrderId?: string;
}

// PMOC Contracts (NBR 17.037:2023)
export interface PmocContract {
  id: string;
  clientId: string;
  contractNumber: string;
  startDate: string;
  endDate: string;
  monthlyValue: number;
  totalValue?: number; // Total value of the contract
  installmentsCount?: number; // Number of installments
  description: string;
  status: 'Ativo' | 'Vencido' | 'Rascunho' | 'Cancelado';
  equipmentIds: string[]; // List of equipment covered by this contract
  terms: string; // The full text of the contract based on NBR 17.037
  technicalManager?: string; // Name of the TR (Responsável Técnico)
  clientSignature?: string; // Optional specific signature for this contract
  techSignature?: string; // Optional specific signature for this contract
}

// Financial Module Types
export interface FinancialTransaction {
  id: string;
  date: string; // Due Date (Vencimento)
  paidDate?: string; // Data do pagamento efetivo
  description: string;
  amount: number;
  type: 'income' | 'expense'; // Receita ou Despesa
  category: string; // Ex: 'Contrato PMOC', 'Aluguel', 'Venda Peça'
  status: 'paid' | 'pending' | 'late';
  paymentMethod?: string;
  
  // Relations
  relatedContractId?: string;
  relatedOSId?: string;
  relatedSaleId?: string;
  relatedClientId?: string; // Direct link to client
}

// --- INVOICE MODULE (MEI) ---
export interface Invoice {
  id: string;
  number: number; // Sequential Invoice Number
  series: string; // Série (ex: 1, A, NFS-e)
  issueDate: string;
  clientId: string;
  description: string;
  value: number;
  status: 'Emitida' | 'Cancelada' | 'Rascunho' | 'Transmitida'; // Added Transmitida
  verificationCode?: string; // Código de verificação para simular autenticidade
  
  // MEI Specifics
  serviceCode?: string; // Código do serviço (LC 116/03)
  issRetained?: boolean;
  govProtocol?: string; // Protocolo da API Nacional
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string; // Full formatted address for display
  document: string; // CPF/CNPJ
  
  // Structured Address Fields
  zipCode?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  signatureUrl?: string; // Base64 stored signature
}

export interface Technician {
  id: string;
  name: string;
  specialty: string;
  phone: string;
  active: boolean;
  signatureUrl?: string; // Base64 stored signature
}

export interface Equipment {
  id: string;
  clientId: string;
  name: string; // e.g. "Split Sala de Reunião"
  brand: string;
  model: string;
  btu: number;
  serialNumber: string;
  installDate: string;
  nextMaintenanceDate?: string;
  qrCodeUrl?: string; // Generated URL
  pmocPlan?: string; // Saved PMOC plan text
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string;
  price: number; // Sale Price
  purchasePrice: number; // Cost Price
  margin: number; // Profit Margin %
  stock: number;
  minStock: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string; // e.g., 'Hora', 'Unidade', 'm2'
}

export interface ServiceOrderProduct {
  productId: string;
  name: string; // Snapshot name
  quantity: number;
  unitPrice: number; // Snapshot price
}

export interface ServiceOrderService {
  serviceId: string;
  name: string; // Snapshot name
  quantity: number;
  unitPrice: number; // Snapshot price
}

export interface ServiceOrderPhoto {
  id: string;
  url: string; // Base64
  timestamp: string;
  description?: string;
}

export interface ServiceOrder {
  id: string;
  clientId: string;
  equipmentId: string;
  technicianId?: string;
  type: OSType;
  status: OSStatus;
  description: string;
  technicalReport: string; // Laudo
  defectObs: string;
  generalObs: string;
  openDate: string;
  scheduledDate?: string;
  closeDate?: string;
  
  // Financials
  partsCost: number;
  laborCost: number; // Now calculated from usedServices
  totalValue: number;
  
  // Invoice Info (Nota Fiscal)
  invoiceIssued?: boolean;
  invoiceNumber?: string;
  
  // Associated Items
  usedProducts: ServiceOrderProduct[];
  usedServices: ServiceOrderService[];
  
  // PMOC Execution
  checklist?: ChecklistItem[]; // Snapshot of items to be checked

  // Photos / Evidence
  photos?: ServiceOrderPhoto[];

  // Signatures
  clientSignature?: string; // Base64 Data URL
  clientSignatureName?: string; // Readable name of who signed
  technicianSignature?: string; // Base64 Data URL
  googleEventId?: string; // ID of the event in Google Calendar
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  read: boolean;
  date: string;
  targetUserId?: string; // Could be client or tech ID
}

// --- SALES MODULE TYPES ---
export interface SaleItem {
  itemId: string; // Points to Product or Service ID
  type: 'product' | 'service';
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Sale {
  id: string;
  date: string;
  clientId?: string;
  clientName?: string; // Snapshot name for quick display
  items: SaleItem[];
  totalValue: number;
  status: 'Finalizada' | 'Cancelada';
  paymentMethod?: string;
}

// --- USER & SETTINGS TYPES ---

export type UserRole = 'admin' | 'manager' | 'technician';

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  lastLogin?: string;
  passwordHash?: string; // Encrypted storage (SHA-256)
  
  // Technician specific fields (Associated)
  phone?: string;
  specialty?: string;
  signatureUrl?: string;
  hasTR?: boolean;
}

export type LayoutStyle = 'sidebar-modern' | 'sidebar-classic' | 'top-nav' | 'minimal' | 'glass';

export interface SystemSettings {
  companyName: string;
  companyTradeName?: string;
  companyLogo?: string;
  companyDocument: string;
  companyPhone: string;
  companyEmail: string;
  companyAddress: string; // Used as Street/Logradouro
  
  // New Structured Address Fields
  companyZipCode?: string;
  companyAddressNumber?: string;
  companyAddressComplement?: string;
  companyNeighborhood?: string;
  companyCity?: string;
  companyState?: string;

  defaultWarrantyDays: number;
  enableNotifications: boolean;
  
  // Notification Channels
  enableEmailNotifications: boolean;
  enableSMSNotifications: boolean;
  emailProvider?: 'sendgrid' | 'resend' | 'smtp';
  emailApiKey?: string;
  emailFromAddress?: string;
  smsProvider?: 'twilio' | 'totalvoice' | 'aws-sns';
  smsApiKey?: string;
  smsApiSecret?: string;
  smsAccountSid?: string;
  smsFromNumber?: string;
  
  // Module Visibility Control
  enabledModules?: string[]; 
  // Module Ordering
  moduleSectionsOrder?: string[];

  // OS Numbering
  osNumberingType: 'random' | 'sequential';
  nextOSSequence: number;

  // Appearance
  themeColor: string; // 'blue' | 'emerald' | 'violet' | 'slate' | 'amber'
  layoutMode: 'modern' | 'compact';
  layoutStyle: LayoutStyle; // New Layout Style

  // Payment Integrations
  enableMercadoPago: boolean;
  mercadoPagoPublicKey?: string;
  mercadoPagoAccessToken?: string;
  mercadoPagoClientId?: string;
  mercadoPagoClientSecret?: string;
  mercadoPagoBoletoExpirationDays?: number; // Days for Boleto expiration

  // Pix Proprio
  pixKey?: string;
  pixKeyType?: 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'RANDOM';
  pixBeneficiaryName?: string;
  pixBeneficiaryCity?: string;
  
  // Invoice Config
  nextInvoiceNumber?: number;

  // NFS-e Nacional / Gov API
  nfseGovEnabled?: boolean;
  nfseGovEnvironment?: 'production' | 'homologation';
  nfseGovApiProvider?: 'focusnfe' | 'plugnotas' | 'webmanianfe';
  nfseGovApiKey?: string;
  nfseGovCertificateBase64?: string; // Pfx in base64
  nfseGovCertificateName?: string;
  nfseGovPassword?: string;
  nfseGovCnae?: string; // CNAE principal do MEI
  nfseGovServiceCode?: string; // Código tributação nacional
  nfseGovStatus?: 'connected' | 'disconnected' | 'error';
  
  // AI Config
  geminiApiKey?: string;
  recaptchaSiteKey?: string;

  // Google Drive Backup Config
  googleDriveClientId?: string;
  googleDriveClientSecret?: string;
  googleDriveApiKey?: string;
  googleDriveRefreshToken?: string;
  googleDriveBackupInterval?: 'daily' | 'weekly' | 'manual' | 'on_change';
  googleDriveLastBackup?: string;
  localBackupEnabled?: boolean;
  localBackupInterval?: 'daily' | 'weekly' | 'manual' | 'on_change';
  lastLocalBackup?: string;
  qrCodeDomain?: string; // Dominio customizado para QR Codes
}

// Simulated "Database" state
export interface AppData {
  clients: Client[];
  technicians: Technician[];
  equipments: Equipment[];
  serviceOrders: ServiceOrder[];
  notifications: Notification[];
  checklistTemplates: ChecklistTemplate[];
  products: Product[];
  services: ServiceItem[];
  maintenancePlans: MaintenancePlan[];
  maintenanceEvents: MaintenanceEvent[];
  contracts: PmocContract[]; 
  sales: Sale[];
  financialTransactions: FinancialTransaction[]; 
  invoices: Invoice[]; // New Module
  settings: SystemSettings;
  systemUsers: SystemUser[]; 
}