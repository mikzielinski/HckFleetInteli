export type DriverNotificationStatus = 'Open' | 'Closed' | undefined;

export interface AnalysisResult {
  decision: string;
  combinedScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  fleetManagerNote: string;
  fraudFlag: boolean;
  invoiceValidated?: boolean;
  priceBenchmark?: string;
}

export interface ClaimRecord {
  id: string;
  carRegistration: string;
  companyName: string;
  taxId: string;
  serviceName: string;
  serviceDescription: string;
  serviceType: string;
  netPrice: number;
  status: string;
  fleetManagerNote?: string;
  driverNotificationStatus?: DriverNotificationStatus;
  fraudFlag?: boolean;
  hasInvoice: boolean;
  invoiceFileName?: string;
  createTime: string;
  updateTime?: string;
  correctionRequestedAt?: string;
  correctionResolvedAt?: string;
  analysis?: AnalysisResult;
}

export interface AnalysisRun {
  recordId: string;
  instanceId: string;
  status: 'starting' | 'running' | 'completed' | 'failed';
  startedAt: number;
  latestRunStatus?: string;
}

export interface ExpenseFormData {
  carRegistration: string;
  companyName: string;
  taxId: string;
  serviceName: string;
  serviceDescription: string;
  serviceType: string;
  netPrice: string;
  invoiceFile: File | null;
}

export const EMPTY_FORM: ExpenseFormData = {
  carRegistration: 'WA 12345',
  companyName: '',
  taxId: '',
  serviceName: '',
  serviceDescription: '',
  serviceType: 'Paliwo',
  netPrice: '',
  invoiceFile: null,
};

export const SERVICE_TYPES = [
  'Paliwo',
  'Serwis / naprawa',
  'Myjnia / czyszczenie',
  'Parking / postój',
  'Opłaty drogowe',
  'Inne',
];
