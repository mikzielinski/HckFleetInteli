import type { ClaimRecord } from '../types';

const PLATES = ['WA 12345', 'KR 98765', 'GD 55432', 'PO 77821', 'WZ 33410', 'LD 90211'];
const COMPANIES = [
  { name: 'Orlen Stacja 412', tax: '7740001454' },
  { name: 'Auto Spa Warszawa', tax: '5210123456' },
  { name: 'ParkFly', tax: '9512345678' },
  { name: 'Opony Express', tax: '6340123987' },
  { name: 'e-TOLL', tax: '5260250274' },
  { name: 'Auto-Klima', tax: '1132876543' },
  { name: 'Nieznany kontrahent', tax: '0000000000' },
  { name: 'Myjnia Express', tax: '7891234560' },
];
const SERVICES = [
  'Paliwo ON',
  'Myjnia samochodowa',
  'Parking lotnisko',
  'Wymiana opon',
  'Opłaty drogowe',
  'Serwis klimatyzacji',
  'Tankowanie AdBlue',
  'Wymiana wycieraczek',
  'Olej silnikowy',
  'Przegląd techniczny',
  'Naprawa zderzaka',
];

const STATUSES: Array<{ status: string; weight: number }> = [
  { status: 'Pending', weight: 6 },
  { status: 'Approved', weight: 8 },
  { status: 'AUTO-APPROVE', weight: 4 },
  { status: 'MANUAL-REVIEW', weight: 5 },
  { status: 'AUTO-REJECT', weight: 2 },
  { status: 'Rejected', weight: 3 },
  { status: 'Flagged', weight: 3 },
  { status: 'Action Required', weight: 2 },
];

function pickStatus(index: number): string {
  const item = STATUSES[index % STATUSES.length];
  return item.status;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

export function createSeedRecords(): ClaimRecord[] {
  const records: ClaimRecord[] = [];

  for (let i = 0; i < 33; i++) {
    const plate = PLATES[i % PLATES.length];
    const company = COMPANIES[i % COMPANIES.length];
    const service = SERVICES[i % SERVICES.length];
    const status = pickStatus(i);
    const hasInvoice = i % 5 !== 2;
    const netPrice = Math.round((45 + (i * 37) % 2800 + (i % 7) * 12.5) * 100) / 100;
    const id = `poc-${String(i + 1).padStart(3, '0')}`;

    const record: ClaimRecord = {
      id,
      carRegistration: plate,
      companyName: company.name,
      taxId: company.tax,
      serviceName: service,
      serviceDescription: `Usługa flotowa #${i + 1}`,
      serviceType: 'Paliwo',
      netPrice,
      status,
      hasInvoice,
      invoiceFileName: hasInvoice ? `faktura-${id}.pdf` : undefined,
      createTime: daysAgo(33 - i),
      fraudFlag: status === 'AUTO-REJECT' || (status === 'Rejected' && i % 3 === 0),
    };

    if (status === 'AUTO-APPROVE' || status === 'AUTO-REJECT' || status === 'MANUAL-REVIEW') {
      record.analysis = {
        decision: status,
        combinedScore: status === 'AUTO-REJECT' ? 87 : status === 'MANUAL-REVIEW' ? 52 : 18,
        riskLevel: status === 'AUTO-REJECT' ? 'HIGH' : status === 'MANUAL-REVIEW' ? 'MEDIUM' : 'LOW',
        fleetManagerNote:
          status === 'AUTO-REJECT'
            ? 'Wykryto rozbieżność cenową i podejrzanego kontrahenta.'
            : status === 'MANUAL-REVIEW'
              ? 'Wymaga weryfikacji menedżera floty.'
              : 'Analiza AI: brak istotnych anomalii.',
        fraudFlag: status === 'AUTO-REJECT',
        invoiceValidated: hasInvoice,
        priceBenchmark: hasInvoice ? 'W normie rynkowej' : 'Brak faktury',
      };
    }

    if (status === 'Action Required') {
      record.fleetManagerNote =
        'Dołącz czytelny paragon z datą i numerem rejestracyjnym pojazdu.';
      record.driverNotificationStatus = 'Open';
      record.correctionRequestedAt = daysAgo(2);
      record.updateTime = daysAgo(2);
    }

    if (i === 31) {
      record.status = 'Driver Corrected';
      record.fleetManagerNote = 'Poprawiono kwotę i załączono skan paragonu.';
      record.driverNotificationStatus = 'Closed';
      record.correctionResolvedAt = daysAgo(0);
      record.updateTime = daysAgo(0);
      record.hasInvoice = true;
      record.invoiceFileName = 'paragon-poprawiony.pdf';
    }

    records.push(record);
  }

  return records;
}
