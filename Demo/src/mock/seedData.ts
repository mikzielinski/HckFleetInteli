import type { ClaimRecord } from '../types';

const PLATES = ['WA 12345', 'KR 98765', 'GD 55432', 'PO 77821', 'WZ 33410', 'LD 90211'];
const COMPANIES = [
  { name: 'Orlen Station 412', tax: '7740001454' },
  { name: 'Auto Spa Warsaw', tax: '5210123456' },
  { name: 'ParkFly', tax: '9512345678' },
  { name: 'Tire Express', tax: '6340123987' },
  { name: 'e-TOLL', tax: '5260250274' },
  { name: 'Auto Climate', tax: '1132876543' },
  { name: 'Unknown vendor', tax: '0000000000' },
  { name: 'Express Car Wash', tax: '7891234560' },
];
const SERVICES = [
  'Diesel fuel',
  'Car wash',
  'Airport parking',
  'Tire replacement',
  'Toll fees',
  'AC service',
  'AdBlue refill',
  'Wiper replacement',
  'Engine oil',
  'Technical inspection',
  'Bumper repair',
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
      serviceDescription: `Fleet service #${i + 1}`,
      serviceType: 'Fuel',
      netPrice,
      status,
      hasInvoice,
      invoiceFileName: hasInvoice ? `invoice-${id}.pdf` : undefined,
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
            ? 'Price anomaly and suspicious vendor detected.'
            : status === 'MANUAL-REVIEW'
              ? 'Requires fleet manager verification.'
              : 'AI analysis: no significant anomalies.',
        fraudFlag: status === 'AUTO-REJECT',
        invoiceValidated: hasInvoice,
        priceBenchmark: hasInvoice ? 'Within market range' : 'No invoice',
      };
    }

    if (status === 'Action Required') {
      record.fleetManagerNote =
        'Attach a clear receipt with date and vehicle registration number.';
      record.driverNotificationStatus = 'Open';
      record.correctionRequestedAt = daysAgo(2);
      record.updateTime = daysAgo(2);
    }

    if (i === 31) {
      record.status = 'Driver Corrected';
      record.fleetManagerNote = 'Amount corrected and receipt scan attached.';
      record.driverNotificationStatus = 'Closed';
      record.correctionResolvedAt = daysAgo(0);
      record.updateTime = daysAgo(0);
      record.hasInvoice = true;
      record.invoiceFileName = 'receipt-corrected.pdf';
    }

    records.push(record);
  }

  return records;
}
