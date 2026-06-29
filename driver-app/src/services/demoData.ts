import type { EntityGetResponse } from '@uipath/uipath-typescript/entities';
import { DPD_POC_ENTITY_ID } from '../config';
import type { DpdRecord } from '../utils/record';
import type { EntityContext } from './dataFabric';

export const BYPASS_AUTH = import.meta.env.VITE_BYPASS_AUTH === 'true';

const MOCK_RECORDS: DpdRecord[] = [
  {
    Id: 'demo-001',
    CarRegistration: 'WA 12345',
    ServiceName: 'Myjnia samochodowa',
    CompanyName: 'Auto Spa Warszawa',
    NetPrice: 89.5,
    Status: 'Pending',
    CreateTime: '2026-06-10T08:00:00Z',
  },
  {
    Id: 'demo-002',
    CarRegistration: 'WA 12345',
    ServiceName: 'Paliwo ON',
    CompanyName: 'Orlen Stacja 412',
    NetPrice: 312.4,
    Status: 'Approved',
    CreateTime: '2026-06-05T14:30:00Z',
  },
  {
    Id: 'demo-003',
    CarRegistration: 'WA 12345',
    ServiceName: 'Parking lotnisko',
    CompanyName: 'ParkFly',
    NetPrice: 145,
    Status: 'Action Required',
    FleetManagerNote: 'Dołącz czytelny paragon z datą i numerem rejestracyjnym pojazdu.',
    DriverNotificationStatus: 'Open',
    CorrectionRequestedAt: '2026-06-14T10:20:00Z',
    CreateTime: '2026-05-28T09:15:00Z',
    UpdateTime: '2026-06-14T10:20:00Z',
  },
  {
    Id: 'demo-003b',
    CarRegistration: 'WA 12345',
    ServiceName: 'Wymiana wycieraczek',
    CompanyName: 'Auto-Części',
    NetPrice: 78,
    Status: 'Flagged',
    FleetManagerNote: 'Kwota wydaje się zawyżona — sprawdź pozycje na fakturze.',
    DriverNotificationStatus: 'Open',
    CreateTime: '2026-06-12T13:00:00Z',
    UpdateTime: '2026-06-13T08:45:00Z',
  },
  {
    Id: 'demo-004',
    CarRegistration: 'WA 12345',
    ServiceName: 'Serwis klimatyzacji',
    CompanyName: 'Auto-Klima',
    NetPrice: 890,
    Status: 'Rejected',
    CreateTime: '2026-05-20T11:00:00Z',
  },
  {
    Id: 'demo-005',
    CarRegistration: 'WA 12345',
    ServiceName: 'Tankowanie AdBlue',
    CompanyName: 'Nieznany kontrahent',
    NetPrice: 2400,
    Status: 'Rejected',
    FraudFlag: true,
    CreateTime: '2026-05-12T16:45:00Z',
  },
  {
    Id: 'demo-006',
    CarRegistration: 'KR 98765',
    ServiceName: 'Wymiana opon',
    CompanyName: 'Opony Express',
    NetPrice: 1840,
    Status: 'Approved',
    CreateTime: '2026-05-01T11:15:00Z',
  },
  {
    Id: 'demo-007',
    CarRegistration: 'KR 98765',
    ServiceName: 'Opłaty drogowe',
    CompanyName: 'e-TOLL',
    NetPrice: 67.2,
    Status: 'Flagged',
    CreateTime: '2026-04-18T07:30:00Z',
  },
];

export function getAllMockRecords(): DpdRecord[] {
  return MOCK_RECORDS.map((r) => ({ ...r }));
}

export function mockEntityContext(): EntityContext {
  return {
    entity: {
      id: DPD_POC_ENTITY_ID,
      displayName: 'DPD_POC',
      fields: [
        { name: 'CarRegistration', displayName: 'Car Registration' },
        { name: 'CompanyName', displayName: 'Company Name' },
        { name: 'TaxID', displayName: 'Tax ID' },
        { name: 'ServiceName', displayName: 'Service Name' },
        { name: 'ServiceDescription', displayName: 'Service Description' },
        { name: 'ServiceType', displayName: 'Service Type' },
        { name: 'NetPrice', displayName: 'Net Price' },
        { name: 'InvoiceRecipt', fieldDisplayType: 'File', displayName: 'Invoice/ Recipt' },
        { name: 'Status', displayName: 'Status' },
        { name: 'FleetManagerNote', displayName: 'Fleet Manager Note' },
        { name: 'DriverNotificationStatus', displayName: 'Driver Notification Status' },
        { name: 'CorrectionRequestedAt', displayName: 'Correction Requested At' },
        { name: 'CorrectionResolvedAt', displayName: 'Correction Resolved At' },
      ],
    } as EntityGetResponse,
    serviceTypeOptions: [
      { id: 1, label: 'Paliwo' },
      { id: 2, label: 'Serwis / naprawa' },
      { id: 3, label: 'Myjnia / czyszczenie' },
      { id: 4, label: 'Parking / postój' },
      { id: 5, label: 'Inne' },
    ],
    invoiceFieldName: 'InvoiceRecipt',
  };
}
