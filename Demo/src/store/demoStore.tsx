import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createSeedRecords } from '../mock/seedData';
import type {
  AnalysisResult,
  AnalysisRun,
  ClaimRecord,
  ExpenseFormData,
} from '../types';

const STORAGE_KEY = 'hckfleetinteli-demo-v1';

interface PersistedState {
  records: ClaimRecord[];
  analysisRuns: AnalysisRun[];
}

interface DemoStoreValue {
  records: ClaimRecord[];
  analysisRuns: AnalysisRun[];
  statusMsg: string | null;
  setStatusMsg: (msg: string | null) => void;
  submitExpense: (form: ExpenseFormData) => string;
  updateRecord: (id: string, patch: Partial<ClaimRecord>) => void;
  startAnalysis: (ids: string[]) => void;
  approveRecord: (id: string, comment: string) => void;
  rejectRecord: (id: string, comment: string) => void;
  requestInvoice: (id: string, message: string) => void;
  saveDriverCorrection: (id: string, patch: Partial<ClaimRecord>) => void;
  resetDemo: () => void;
  getRecord: (id: string) => ClaimRecord | undefined;
}

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

function newId(): string {
  return `poc-${crypto.randomUUID().slice(0, 8)}`;
}

function newInstanceId(): string {
  return crypto.randomUUID().slice(0, 8).toUpperCase();
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (Array.isArray(parsed.records) && parsed.records.length > 0) {
        return parsed;
      }
    }
  } catch {
    /* use seed */
  }
  return { records: createSeedRecords(), analysisRuns: [] };
}

function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* quota */
  }
}

function simulateAnalysis(record: ClaimRecord): AnalysisResult {
  if (!record.hasInvoice) {
    return {
      decision: 'MANUAL-REVIEW',
      combinedScore: 48,
      riskLevel: 'MEDIUM',
      fleetManagerNote:
        'Brak załącznika faktury — wymagana ręczna weryfikacja (reguła biznesowa POC).',
      fraudFlag: false,
      invoiceValidated: false,
      priceBenchmark: 'Brak faktury',
    };
  }

  if (record.netPrice > 2000 || record.fraudFlag) {
    return {
      decision: 'AUTO-REJECT',
      combinedScore: 91,
      riskLevel: 'HIGH',
      fleetManagerNote:
        'Wykryto anomalie: zawyżona kwota, rozbieżność z benchmarkiem regionalnym.',
      fraudFlag: true,
      invoiceValidated: true,
      priceBenchmark: 'Powyżej mediany floty o 340%',
    };
  }

  if (record.netPrice > 800) {
    return {
      decision: 'MANUAL-REVIEW',
      combinedScore: 58,
      riskLevel: 'MEDIUM',
      fleetManagerNote: 'Kwota powyżej progu automatycznej akceptacji — weryfikacja menedżera.',
      fraudFlag: false,
      invoiceValidated: true,
      priceBenchmark: 'Lekko powyżej mediany',
    };
  }

  return {
    decision: 'AUTO-APPROVE',
    combinedScore: 14,
    riskLevel: 'LOW',
    fleetManagerNote: 'Analiza AI: brak istotnych anomalii. Faktura zweryfikowana.',
    fraudFlag: false,
    invoiceValidated: true,
    priceBenchmark: 'W normie rynkowej',
  };
}

function mapDecisionToStatus(decision: string): string {
  if (decision === 'AUTO-APPROVE') return 'AUTO-APPROVE';
  if (decision === 'AUTO-REJECT') return 'AUTO-REJECT';
  if (decision === 'MANUAL-REVIEW') return 'MANUAL-REVIEW';
  return decision;
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState<ClaimRecord[]>(() => loadState().records);
  const [analysisRuns, setAnalysisRuns] = useState<AnalysisRun[]>(
    () => loadState().analysisRuns,
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    saveState({ records, analysisRuns });
  }, [records, analysisRuns]);

  const updateRecord = useCallback((id: string, patch: Partial<ClaimRecord>) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, ...patch, updateTime: new Date().toISOString() } : r,
      ),
    );
  }, []);

  const getRecord = useCallback(
    (id: string) => records.find((r) => r.id === id),
    [records],
  );

  const completeAnalysis = useCallback((recordId: string, instanceId: string) => {
    setRecords((prev) => {
      const record = prev.find((r) => r.id === recordId);
      if (!record) return prev;
      const analysis = simulateAnalysis(record);
      return prev.map((r) =>
        r.id === recordId
          ? {
              ...r,
              status: mapDecisionToStatus(analysis.decision),
              analysis,
              fraudFlag: analysis.fraudFlag,
              fleetManagerNote: analysis.fleetManagerNote,
              updateTime: new Date().toISOString(),
            }
          : r,
      );
    });
    setAnalysisRuns((prev) =>
      prev.map((run) =>
        run.instanceId === instanceId
          ? { ...run, status: 'completed', latestRunStatus: 'Successful' }
          : run,
      ),
    );
    setStatusMsg('Analiza zakończona — zaktualizowano decyzję AI.');
  }, []);

  const startAnalysis = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setStatusMsg(`Uruchamianie analizy Maestro (${ids.length})…`);

      for (const recordId of ids) {
        const instanceId = newInstanceId();
        const startedAt = Date.now();
        const run: AnalysisRun = {
          recordId,
          instanceId,
          status: 'running',
          startedAt,
          latestRunStatus: 'Running',
        };
        setAnalysisRuns((prev) => [...prev.filter((r) => r.recordId !== recordId), run]);
        updateRecord(recordId, { status: 'Under Review' });

        window.setTimeout(() => completeAnalysis(recordId, instanceId), 3000);
      }
    },
    [completeAnalysis, updateRecord],
  );

  const submitExpense = useCallback((form: ExpenseFormData): string => {
    const id = newId();
    const hasInvoice = Boolean(form.invoiceFile);
    const record: ClaimRecord = {
      id,
      carRegistration: form.carRegistration.trim(),
      companyName: form.companyName.trim(),
      taxId: form.taxId.trim(),
      serviceName: form.serviceName.trim(),
      serviceDescription: form.serviceDescription.trim(),
      serviceType: form.serviceType,
      netPrice: parseFloat(form.netPrice.replace(',', '.')) || 0,
      status: 'Pending',
      hasInvoice,
      invoiceFileName: form.invoiceFile?.name,
      createTime: new Date().toISOString(),
    };
    setRecords((prev) => [record, ...prev]);
    setStatusMsg(
      hasInvoice
        ? `Zgłoszenie zapisane (${id}) — faktura załączona.`
        : `Zgłoszenie zapisane (${id}) — bez faktury.`,
    );
    return id;
  }, []);

  const approveRecord = useCallback(
    (id: string, comment: string) => {
      updateRecord(id, {
        status: 'Approved',
        fleetManagerNote: comment.trim() || 'Zatwierdzone przez menedżera floty.',
        driverNotificationStatus: 'Closed',
      });
      setStatusMsg('Zapisano decyzję: Approved');
    },
    [updateRecord],
  );

  const rejectRecord = useCallback(
    (id: string, comment: string) => {
      updateRecord(id, {
        status: 'Rejected',
        fleetManagerNote: comment.trim() || 'Odrzucone przez menedżera floty.',
        driverNotificationStatus: 'Closed',
      });
      setStatusMsg('Zapisano decyzję: Rejected');
    },
    [updateRecord],
  );

  const requestInvoice = useCallback(
    (id: string, message: string) => {
      updateRecord(id, {
        status: 'Action Required',
        fleetManagerNote: message,
        driverNotificationStatus: 'Open',
        correctionRequestedAt: new Date().toISOString(),
      });
      setStatusMsg('Wysłano prośbę o poprawkę do kierowcy.');
    },
    [updateRecord],
  );

  const saveDriverCorrection = useCallback(
    (id: string, patch: Partial<ClaimRecord>) => {
      updateRecord(id, {
        ...patch,
        status: 'Driver Corrected',
        driverNotificationStatus: 'Closed',
        correctionResolvedAt: new Date().toISOString(),
      });
      setStatusMsg('Poprawka zapisana — status: Driver Corrected. Uruchom ponowną analizę w panelu menedżera.');
      window.setTimeout(() => startAnalysis([id]), 500);
    },
    [updateRecord, startAnalysis],
  );

  const resetDemo = useCallback(() => {
    setRecords(createSeedRecords());
    setAnalysisRuns([]);
    setStatusMsg('Przywrócono dane demonstracyjne (33 rekordy POC).');
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(
    (): DemoStoreValue => ({
      records,
      analysisRuns,
      statusMsg,
      setStatusMsg,
      submitExpense,
      updateRecord,
      startAnalysis,
      approveRecord,
      rejectRecord,
      requestInvoice,
      saveDriverCorrection,
      resetDemo,
      getRecord,
    }),
    [
      records,
      analysisRuns,
      statusMsg,
      submitExpense,
      updateRecord,
      startAnalysis,
      approveRecord,
      rejectRecord,
      requestInvoice,
      saveDriverCorrection,
      resetDemo,
      getRecord,
    ],
  );

  return (
    <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>
  );
}

export function useDemoStore(): DemoStoreValue {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) throw new Error('useDemoStore must be used within DemoStoreProvider');
  return ctx;
}
