import type { DemoCompany, DemoVehicle } from '../types';

export const DEMO_VEHICLES: DemoVehicle[] = [
  {
    id: 'veh-001',
    registration: 'WA 12345',
    area: 'Warsaw',
    courierCompany: 'DPD Warsaw North',
    healthScore: 84,
    healthGrade: 'B',
    complianceIssues: [],
  },
  {
    id: 'veh-002',
    registration: 'KR 98765',
    area: 'Krakow',
    courierCompany: 'DPD Krakow South',
    healthScore: 72,
    healthGrade: 'C',
    complianceIssues: ['Technical inspection due in 14 days'],
  },
  {
    id: 'veh-003',
    registration: 'GD 55432',
    area: 'Gdansk',
    courierCompany: 'DPD Gdansk Coast',
    healthScore: 91,
    healthGrade: 'A',
    complianceIssues: [],
  },
  {
    id: 'veh-004',
    registration: 'PO 77821',
    area: 'Poznan',
    courierCompany: 'DPD Poznan West',
    healthScore: 68,
    healthGrade: 'C',
    complianceIssues: ['Insurance renewal pending'],
  },
  {
    id: 'veh-005',
    registration: 'WZ 33410',
    area: 'Wroclaw',
    courierCompany: 'DPD Wroclaw Hub',
    healthScore: 77,
    healthGrade: 'B',
    complianceIssues: [],
  },
  {
    id: 'veh-006',
    registration: 'LD 90211',
    area: 'Lodz',
    courierCompany: 'DPD Lodz Central',
    healthScore: 55,
    healthGrade: 'D',
    complianceIssues: ['Repeated high-cost claims', 'Missing service log'],
  },
];

export const DEMO_COMPANIES: DemoCompany[] = [
  { id: 'co-001', name: 'DPD Warsaw North', area: 'Warsaw' },
  { id: 'co-002', name: 'DPD Krakow South', area: 'Krakow' },
  { id: 'co-003', name: 'DPD Gdansk Coast', area: 'Gdansk' },
  { id: 'co-004', name: 'DPD Poznan West', area: 'Poznan' },
  { id: 'co-005', name: 'DPD Wroclaw Hub', area: 'Wroclaw' },
  { id: 'co-006', name: 'DPD Lodz Central', area: 'Lodz' },
];
