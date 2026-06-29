import type { DpdRecord } from './record';
import { normalizeDpdRecord } from './record';

export type SubmissionStatusTone =
  | 'fraud'
  | 'flagged'
  | 'approved'
  | 'rejected'
  | 'pending'
  | 'review'
  | 'neutral';

export interface SubmissionStatusInfo {
  label: string;
  tone: SubmissionStatusTone;
  /** @deprecated Supplementary tag removed — fraud uses tone only. Always false. */
  showFraudTag: boolean;
}

function readStatusLabel(record: DpdRecord): string {
  const r = normalizeDpdRecord(record);
  const raw = r.Status ?? r.status ?? r.decision ?? r.Decision ?? '—';
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const name = o.displayName ?? o.name ?? o.label ?? o.value;
    if (name != null && String(name).trim() !== '') return String(name).trim();
  }
  const text = String(raw).trim();
  return text || '—';
}

function parseAffirmativeFlag(raw: unknown): boolean | null {
  if (raw === true) return true;
  if (raw === false || raw == null) return false;
  if (typeof raw === 'number') return raw === 1 ? true : raw === 0 ? false : null;
  if (typeof raw === 'string') {
    const v = raw.trim().toLowerCase();
    if (!v || v === 'false' || v === 'no' || v === '0' || v === 'nie' || v === '—') return false;
    if (v === 'true' || v === 'yes' || v === '1' || v === 'tak' || v === 'fraud') return true;
    return null;
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const nested = o.value ?? o.Value;
    if (nested !== undefined && nested !== raw) return parseAffirmativeFlag(nested);
    const display = String(o.displayName ?? o.name ?? o.label ?? '').trim().toLowerCase();
    if (display === 'true' || display === 'yes' || display === 'tak' || display === 'fraud') return true;
    if (display === 'false' || display === 'no' || display === 'nie') return false;
  }
  return null;
}

/** FraudFlag field on record (boolean/choice only — not anomaly reason text). */
export function hasFraudFlag(record: DpdRecord): boolean {
  const r = normalizeDpdRecord(record);
  const raw = r.fraudFlag ?? r.FraudFlag;
  return parseAffirmativeFlag(raw) === true;
}

/** True when fraud is explicitly marked on the record (flag or status text). */
export function isExplicitFraud(record: DpdRecord): boolean {
  const status = readStatusLabel(record).toLowerCase();
  return /\bfraud\b/i.test(status) || hasFraudFlag(record);
}

function isFlaggedStatus(statusLower: string): boolean {
  if (/\bunflagged\b/i.test(statusLower)) return false;
  return /\bflagged\b/i.test(statusLower);
}

function isReviewStatus(statusLower: string): boolean {
  return (
    /\bunder review\b/i.test(statusLower) ||
    /\bin review\b/i.test(statusLower) ||
    statusLower.includes('review') ||
    statusLower.includes('clarif') ||
    statusLower.includes('weryf') ||
    statusLower.includes('wyjaś')
  );
}

export function resolveSubmissionStatus(record: DpdRecord): SubmissionStatusInfo {
  const label = readStatusLabel(record);
  const statusLower = label.toLowerCase();
  const fraudFlag = hasFraudFlag(record);
  const noTag = { showFraudTag: false as const };

  if (/\bfraud\b/i.test(statusLower)) {
    return { label, tone: 'fraud', ...noTag };
  }
  if (statusLower.includes('approv') || statusLower.includes('zatwier')) {
    return { label, tone: 'approved', ...noTag };
  }
  if (statusLower.includes('reject') || statusLower.includes('odrzuc')) {
    return { label, tone: 'rejected', ...noTag };
  }
  if (statusLower.includes('driver corrected') || statusLower.includes('poprawione')) {
    return { label, tone: 'approved', ...noTag };
  }
  if (statusLower.includes('action') || statusLower.includes('popraw')) {
    return { label, tone: 'flagged', ...noTag };
  }
  if (statusLower.includes('pending') || statusLower.includes('oczek')) {
    return { label, tone: 'pending', ...noTag };
  }
  if (isReviewStatus(statusLower)) {
    return { label, tone: 'review', ...noTag };
  }
  if (isFlaggedStatus(statusLower)) {
    return { label, tone: fraudFlag ? 'fraud' : 'flagged', ...noTag };
  }
  if (fraudFlag) {
    return { label, tone: 'fraud', ...noTag };
  }
  return { label, tone: 'neutral', ...noTag };
}

export type StatusFilterKey = 'pending' | 'flagged' | 'approved' | 'rejected' | 'fraud';

export function getStatusFilterOptions(
  t: (key: string) => string,
): { key: StatusFilterKey; label: string; tone: string }[] {
  return [
    { key: 'pending', label: t('status.pending'), tone: 'status-pending' },
    { key: 'flagged', label: t('status.flagged'), tone: 'status-flagged' },
    { key: 'approved', label: t('status.approved'), tone: 'status-approved' },
    { key: 'rejected', label: t('status.rejected'), tone: 'status-rejected' },
    { key: 'fraud', label: t('status.fraud'), tone: 'status-fraud' },
  ];
}

export function matchesStatusFilter(record: DpdRecord, activeFilters: ReadonlySet<StatusFilterKey>): boolean {
  if (activeFilters.size === 0) return true;

  const status = resolveSubmissionStatus(record);

  for (const key of activeFilters) {
    if (key === 'fraud') {
      if (status.tone === 'fraud' || isExplicitFraud(record)) return true;
      continue;
    }
    if (key === 'flagged') {
      if (status.tone === 'flagged' || status.tone === 'review') return true;
      continue;
    }
    if (status.tone === key) return true;
  }

  return false;
}

export function statusToneClass(tone: SubmissionStatusTone): string {
  switch (tone) {
    case 'fraud':
      return 'status-fraud';
    case 'flagged':
      return 'status-flagged';
    case 'approved':
      return 'status-approved';
    case 'rejected':
      return 'status-rejected';
    case 'pending':
      return 'status-pending';
    case 'review':
      return 'status-review';
    default:
      return 'status-neutral';
  }
}
