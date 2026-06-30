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
  serviceType: 'Fuel',
  netPrice: '',
  invoiceFile: null,
};

export const SERVICE_TYPES = [
  'Fuel',
  'Service / repair',
  'Car wash / cleaning',
  'Parking',
  'Toll fees',
  'Other',
];

export type FleetTab = 'dashboard' | 'claims' | 'vehicles' | 'companies' | 'insights' | 'settings';

export interface DemoVehicle {
  id: string;
  registration: string;
  area: string;
  courierCompany: string;
  healthScore: number;
  healthGrade: 'A' | 'B' | 'C' | 'D' | 'F';
  complianceIssues: string[];
}

export interface DemoCompany {
  id: string;
  name: string;
  area: string;
}

export interface FleetCostStats {
  totalCost: number;
  claimCount: number;
  avgCost: number;
  flaggedCount: number;
  byDecision: Array<{ label: string; count: number }>;
  byCategory: Array<{ category: string; total: number }>;
}

export interface InsightItem {
  id: string;
  record: ClaimRecord;
  riskScore: number;
  signals: string[];
}
