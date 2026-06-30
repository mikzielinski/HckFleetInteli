import type { ClaimRecord, DemoCompany, DemoVehicle, FleetCostStats, InsightItem } from '../types';

const FLAGGED_STATUSES = new Set([
  'Flagged',
  'AUTO-REJECT',
  'Rejected',
  'MANUAL-REVIEW',
  'Action Required',
]);

function normalizePlate(plate: string): string {
  return plate.replace(/\s+/g, '').toUpperCase();
}

export function recordsForVehicle(records: ClaimRecord[], registration: string): ClaimRecord[] {
  const target = normalizePlate(registration);
  return records.filter((r) => normalizePlate(r.carRegistration) === target);
}

export function recordsForCompany(
  records: ClaimRecord[],
  vehicles: DemoVehicle[],
  companyName: string,
): ClaimRecord[] {
  const plates = new Set(
    vehicles
      .filter((v) => v.courierCompany === companyName)
      .map((v) => normalizePlate(v.registration)),
  );
  return records.filter((r) => plates.has(normalizePlate(r.carRegistration)));
}

export function computeFleetStats(records: ClaimRecord[]): FleetCostStats {
  const totalCost = records.reduce((sum, r) => sum + r.netPrice, 0);
  const claimCount = records.length;
  const flaggedCount = records.filter(
    (r) => r.fraudFlag || FLAGGED_STATUSES.has(r.status),
  ).length;

  const decisionMap = new Map<string, number>();
  for (const r of records) {
    decisionMap.set(r.status, (decisionMap.get(r.status) ?? 0) + 1);
  }

  const categoryMap = new Map<string, number>();
  for (const r of records) {
    categoryMap.set(r.serviceType, (categoryMap.get(r.serviceType) ?? 0) + r.netPrice);
  }

  return {
    totalCost,
    claimCount,
    avgCost: claimCount > 0 ? totalCost / claimCount : 0,
    flaggedCount,
    byDecision: [...decisionMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    byCategory: [...categoryMap.entries()]
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total),
  };
}

export function computeVehicleStats(records: ClaimRecord[], vehicle: DemoVehicle): FleetCostStats {
  return computeFleetStats(recordsForVehicle(records, vehicle.registration));
}

export function computeCompanyStats(
  records: ClaimRecord[],
  vehicles: DemoVehicle[],
  company: DemoCompany,
): FleetCostStats {
  return computeFleetStats(recordsForCompany(records, vehicles, company.name));
}

export function vehicleCountForCompany(vehicles: DemoVehicle[], companyName: string): number {
  return vehicles.filter((v) => v.courierCompany === companyName).length;
}

function riskScoreForRecord(record: ClaimRecord, fleetMedian: number): number {
  let score = 0;
  if (record.fraudFlag) score += 35;
  if (record.status === 'Flagged' || record.status === 'AUTO-REJECT') score += 30;
  if (record.status === 'MANUAL-REVIEW' || record.status === 'Action Required') score += 20;
  if (record.analysis?.combinedScore) score += Math.round(record.analysis.combinedScore * 0.3);
  if (fleetMedian > 0 && record.netPrice > fleetMedian * 2) score += 25;
  else if (fleetMedian > 0 && record.netPrice > fleetMedian * 1.5) score += 15;
  if (!record.hasInvoice) score += 10;
  return Math.min(100, score);
}

export function buildInsightItems(records: ClaimRecord[]): InsightItem[] {
  const fleetMedian =
    records.length > 0
      ? records.reduce((s, r) => s + r.netPrice, 0) / records.length
      : 0;

  return records
    .map((record) => {
      const riskScore = riskScoreForRecord(record, fleetMedian);
      const signals: string[] = [];
      if (record.fraudFlag) signals.push('Fraud flag');
      if (record.status === 'Flagged') signals.push('Flagged');
      if (record.analysis?.riskLevel === 'HIGH') signals.push('High risk');
      if (record.analysis?.combinedScore && record.analysis.combinedScore >= 60) signals.push('High AI score');
      if (fleetMedian > 0 && record.netPrice > fleetMedian * 1.5) signals.push('High cost');
      if (!record.hasInvoice) signals.push('No invoice');
      if (record.status === 'MANUAL-REVIEW' || record.status === 'Pending') signals.push('Pending review');

      return { id: record.id, record, riskScore, signals };
    })
    .filter((item) => item.riskScore >= 25 || item.signals.length > 0)
    .sort((a, b) => b.riskScore - a.riskScore);
}

export function fleetMedianCost(records: ClaimRecord[]): number {
  if (records.length === 0) return 0;
  const sorted = [...records].map((r) => r.netPrice).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
