import { useMemo, useState } from 'react';
import { useDemoStore } from '../store/demoStore';
import type { ClaimRecord } from '../types';
import {
  decisionChipClass,
  decisionRowClass,
  isAwaitingDriverCorrection,
  isDriverCorrected,
} from '../utils/status';
import { StatusPill } from './StatusPill';

const PAGE_SIZE = 10;

export function FleetManagerView() {
  const {
    records,
    analysisRuns,
    startAnalysis,
    approveRecord,
    rejectRecord,
    requestInvoice,
    statusMsg,
    setStatusMsg,
    resetDemo,
  } = useDemoStore();

  const [activeId, setActiveId] = useState<string | null>(records[0]?.id ?? null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [managerComment, setManagerComment] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      const matchesQuery =
        !q ||
        r.carRegistration.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q);
      const matchesStatus = !statusFilter || r.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [records, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const paged = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === activeId) ?? null,
    [records, activeId],
  );

  const activeRun = useMemo(
    () => analysisRuns.find((r) => r.recordId === activeId && r.status !== 'completed'),
    [analysisRuns, activeId],
  );

  const runningRuns = analysisRuns.filter((r) => r.status === 'running' || r.status === 'starting');

  const statusOptions = useMemo(() => {
    const set = new Set(records.map((r) => r.status));
    return [...set].sort();
  }, [records]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runAnalysis = (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    startAnalysis(ids);
    setBusy(false);
  };

  const withBusy = (fn: () => void) => {
    setBusy(true);
    fn();
    setBusy(false);
  };

  const handleRefresh = () => {
    setQuery('');
    setStatusFilter('');
    setPage(0);
    setStatusMsg(null);
    if (activeId && !records.some((r) => r.id === activeId)) {
      setActiveId(records[0]?.id ?? null);
    }
  };

  return (
    <>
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

      <div className="layout master-detail-layout">
        <section className="panel table-panel master-pane">
          <div className="panel-head">
            <h2>POC claims register</h2>
            <div className="panel-head-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleRefresh}>
                Refresh
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => resetDemo()}>
                Reset demo
              </button>
              <span className="panel-head-meta">{records.length} records</span>
            </div>
          </div>

          <div className="filter-row">
            <input
              className="filter-input"
              placeholder="Search: registration, service, status…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
            <select
              className="filter-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={paged.length > 0 && paged.every((r) => selectedIds.has(r.id))}
                      onChange={() => {
                        if (paged.every((r) => selectedIds.has(r.id))) {
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            paged.forEach((r) => next.delete(r.id));
                            return next;
                          });
                        } else {
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            paged.forEach((r) => next.add(r.id));
                            return next;
                          });
                        }
                      }}
                    />
                  </th>
                  <th>Registration</th>
                  <th>Service</th>
                  <th>Vendor</th>
                  <th className="col-numeric">Net</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {paged.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="center">
                      No matching records.
                    </td>
                  </tr>
                ) : (
                  paged.map((r) => (
                    <tr
                      key={r.id}
                      className={[
                        r.id === activeId ? 'row-active' : '',
                        decisionRowClass(r.status),
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setActiveId(r.id)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      </td>
                      <td>{r.carRegistration}</td>
                      <td>{r.serviceName}</td>
                      <td>{r.companyName}</td>
                      <td className="col-numeric">
                        {r.netPrice.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                      </td>
                      <td>
                        <span className={decisionChipClass(r.status)}>{r.status}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="pagination-row">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </button>
              <span className="pagination-meta">
                Page {safePage + 1} of {totalPages} ({filtered.length} records)
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
              </button>
            </div>
          )}

          <div className="table-actions">
            <button
              type="button"
              className="btn btn-analyze-dark"
              disabled={busy || selectedIds.size === 0}
              onClick={() => runAnalysis([...selectedIds])}
            >
              Start analysis ({selectedIds.size})
            </button>
            <button
              type="button"
              className="btn btn-analyze-dark"
              disabled={busy || !activeId}
              onClick={() => activeId && runAnalysis([activeId])}
            >
              Analyze current
            </button>
          </div>
        </section>

        <section className="panel detail-panel detail-pane">
          {!activeRecord ? (
            <p className="placeholder">Select a row from the register to view details.</p>
          ) : (
            <ClaimDetail
              record={activeRecord}
              run={activeRun}
              managerComment={managerComment}
              onCommentChange={setManagerComment}
              busy={busy}
              onApprove={() => withBusy(() => approveRecord(activeRecord.id, managerComment))}
              onReject={() => withBusy(() => rejectRecord(activeRecord.id, managerComment))}
              onRequestInvoice={() =>
                withBusy(() =>
                  requestInvoice(
                    activeRecord.id,
                    managerComment.trim() ||
                      'Attach a clear receipt with date and vehicle registration number.',
                  ),
                )
              }
              onAnalyze={() => runAnalysis([activeRecord.id])}
            />
          )}
        </section>
      </div>
    </>
  );
}

interface ClaimDetailProps {
  record: ClaimRecord;
  run?: { instanceId: string; latestRunStatus?: string; status: string };
  managerComment: string;
  onCommentChange: (v: string) => void;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onRequestInvoice: () => void;
  onAnalyze: () => void;
}

function ClaimDetail({
  record,
  run,
  managerComment,
  onCommentChange,
  busy,
  onApprove,
  onReject,
  onRequestInvoice,
  onAnalyze,
}: ClaimDetailProps) {
  const analysis = record.analysis;

  return (
    <>
      <div className="meta-row">
        <span className="meta-label">Record ID:</span>
        <span className="meta-value">{record.id}</span>
        <StatusPill status={record.status} />
      </div>

      <h3 className="section-title">Claim details</h3>
      <dl className="detail-grid">
        <DetailItem label="Registration" value={record.carRegistration} />
        <DetailItem label="Service" value={record.serviceName} />
        <DetailItem label="Vendor" value={record.companyName} />
        <DetailItem label="Tax ID" value={record.taxId || '—'} />
        <DetailItem
          label="Net amount"
          value={`${record.netPrice.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN`}
        />
        <DetailItem
          label="Invoice"
          value={record.hasInvoice ? (record.invoiceFileName ?? 'Yes') : 'None'}
        />
        <DetailItem label="Description" value={record.serviceDescription || '—'} />
        {record.fleetManagerNote && (
          <DetailItem label="Manager note" value={record.fleetManagerNote} />
        )}
      </dl>

      <div className="preview-box">
        {record.hasInvoice ? (
          <div className="preview-mock">
            <span className="preview-mock-icon">📄</span>
            <p>
              <strong>Invoice preview (mock)</strong>
            </p>
            <p className="hint-small">{record.invoiceFileName ?? 'invoice.pdf'}</p>
            <p className="preview-watermark">MOCKUP — no real PDF</p>
          </div>
        ) : (
          <p className="preview-empty">No invoice attachment</p>
        )}
      </div>

      <div className="analysis-panel">
        <div className="analysis-panel-head">
          <h3 className="section-title">AI analysis results (simulated)</h3>
          {run && (
            <span className="badge badge-muted analysis-run-badge">
              Instance: {run.instanceId} · {run.latestRunStatus ?? run.status}
            </span>
          )}
        </div>

        {!analysis && !run ? (
          <p className="placeholder analysis-panel--empty">
            No results yet — click &quot;Start analysis&quot; to simulate Maestro (~3 s).
          </p>
        ) : run && !analysis ? (
          <p className="placeholder">Analysis in progress…</p>
        ) : analysis ? (
          <>
            <div className="cards-row">
              <div className="card">
                <div className="card-label">Decision</div>
                <div className="card-value">{analysis.decision}</div>
              </div>
              <div className="card">
                <div className="card-label">Score</div>
                <div className="card-value score">{analysis.combinedScore}</div>
              </div>
              <div className="card">
                <div className="card-label">Risk</div>
                <div className="card-value">{analysis.riskLevel}</div>
              </div>
              <div className="card">
                <div className="card-label">Fraud</div>
                <div className="card-value">{analysis.fraudFlag ? 'YES' : 'NO'}</div>
              </div>
            </div>
            <p className="fraud-note">{analysis.fleetManagerNote}</p>
            {analysis.priceBenchmark && (
              <p className="meta-line">
                <strong>Benchmark:</strong> {analysis.priceBenchmark}
              </p>
            )}
          </>
        ) : null}
      </div>

      <div className="decision-hint">
        <p className="section-sub">Fleet manager decision</p>

        {isAwaitingDriverCorrection(record.status) && (
          <div className="driver-review-banner">
            <strong>Awaiting driver</strong>
            <p>
              Status Action Required — switch to Driver view and correct the submission in the
              archive.
            </p>
          </div>
        )}

        {isDriverCorrected(record.status) && (
          <div className="driver-corrected-banner">
            <strong>Driver Corrected</strong>
            <p>Driver saved a correction — re-analysis starts automatically (simulation).</p>
          </div>
        )}

        <textarea
          className="manager-comment"
          rows={3}
          placeholder="Decision comment or message to driver…"
          value={managerComment}
          onChange={(e) => onCommentChange(e.target.value)}
        />

        <div className="action-buttons">
          <button type="button" className="btn btn-approve" disabled={busy} onClick={onApprove}>
            Approve
          </button>
          <button type="button" className="btn btn-reject" disabled={busy} onClick={onReject}>
            Reject
          </button>
          <button
            type="button"
            className="btn btn-clarify"
            disabled={busy}
            onClick={onRequestInvoice}
            title="Ask for invoice / correction"
          >
            📎 Ask for invoice
          </button>
          <button type="button" className="btn btn-escalate" disabled={busy} onClick={onAnalyze}>
            ↑ Maestro analysis
          </button>
        </div>
        <p className="hint-small">
          Actions update local demo state (localStorage). No connection to UiPath.
        </p>
      </div>
    </>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
