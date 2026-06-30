import { useMemo, useState } from 'react';
import { useDemoStore } from '../store/demoStore';
import type { FleetTab } from '../types';
import { ClaimsRegisterTab } from './fleet/ClaimsRegisterTab';
import { CompaniesTab } from './fleet/CompaniesTab';
import { DashboardTab } from './fleet/DashboardTab';
import { InsightsTab } from './fleet/InsightsTab';
import { SettingsTab } from './fleet/SettingsTab';
import { VehiclesTab } from './fleet/VehiclesTab';

const TABS: { id: FleetTab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'claims', label: 'Settlement register' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'companies', label: 'Companies' },
  { id: 'insights', label: 'Insights' },
  { id: 'settings', label: 'Settings' },
];

export function FleetManagerView() {
  const { analysisRuns, statusMsg, setStatusMsg } = useDemoStore();
  const [mainSection, setMainSection] = useState<FleetTab>('claims');
  const [claimsPlateFilter, setClaimsPlateFilter] = useState('');
  const [pendingClaimId, setPendingClaimId] = useState<string | null>(null);
  const [pendingVehiclePlate, setPendingVehiclePlate] = useState<string | null>(null);

  const runningRuns = useMemo(
    () => analysisRuns.filter((r) => r.status === 'running' || r.status === 'starting'),
    [analysisRuns],
  );

  const navigate = (tab: FleetTab) => setMainSection(tab);

  const openClaim = (recordId: string) => {
    setPendingClaimId(recordId);
    setMainSection('claims');
  };

  const openClaimsForPlate = (plate: string) => {
    setClaimsPlateFilter(plate);
    setMainSection('claims');
  };

  const openVehicle = (registration: string) => {
    setPendingVehiclePlate(registration);
    setMainSection('vehicles');
  };

  return (
    <>
      <nav className="main-nav" aria-label="Fleet manager sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={
              mainSection === tab.id ? 'main-nav-btn main-nav-btn-active' : 'main-nav-btn'
            }
            onClick={() => setMainSection(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {runningRuns.length > 0 && (
        <div className="progress-banner">
          <div className="loading-spinner small" />
          <span>
            {runningRuns.length === 1
              ? `Analysis in progress — instance ${runningRuns[0].instanceId} (${runningRuns[0].latestRunStatus ?? 'Running'})`
              : `Analysis in progress — ${runningRuns.length} cases`}
          </span>
        </div>
      )}

      {statusMsg && runningRuns.length === 0 && (
        <div className="info-banner">
          {statusMsg}
          <button type="button" className="banner-dismiss" onClick={() => setStatusMsg(null)}>
            ×
          </button>
        </div>
      )}

      <div className="main-workspace">
        {mainSection === 'dashboard' && <DashboardTab onNavigate={navigate} />}
        {mainSection === 'claims' && (
          <ClaimsRegisterTab
            key={`${claimsPlateFilter}-${pendingClaimId ?? ''}`}
            initialPlateFilter={claimsPlateFilter}
            initialClaimId={pendingClaimId}
            onConsumedNavigation={() => {
              setClaimsPlateFilter('');
              setPendingClaimId(null);
            }}
          />
        )}
        {mainSection === 'vehicles' && (
          <VehiclesTab
            key={pendingVehiclePlate ?? ''}
            initialPlateFilter={pendingVehiclePlate}
            onOpenClaim={openClaim}
            onOpenClaimsForPlate={openClaimsForPlate}
            onConsumedNavigation={() => setPendingVehiclePlate(null)}
          />
        )}
        {mainSection === 'companies' && <CompaniesTab onOpenVehicle={openVehicle} />}
        {mainSection === 'insights' && (
          <InsightsTab onOpenClaim={openClaim} initialClaimId={pendingClaimId} />
        )}
        {mainSection === 'settings' && <SettingsTab />}
      </div>
    </>
  );
}
