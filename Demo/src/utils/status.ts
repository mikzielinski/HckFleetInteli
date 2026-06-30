export type DecisionTone =
  | 'approved'
  | 'rejected'
  | 'flagged'
  | 'pending'
  | 'review'
  | 'action'
  | 'corrected'
  | 'neutral';

export function decisionTone(status: string): DecisionTone {
  const s = status.trim().toLowerCase();
  if (!s || s === '—') return 'neutral';
  if (/auto-approve|approved|zatwierdz/i.test(s)) return 'approved';
  if (/auto-reject|rejected|odrzucon/i.test(s)) return 'rejected';
  if (/driver corrected|poprawione/i.test(s)) return 'corrected';
  if (/action required|oczekuje.*kierow|awaiting.*driver/i.test(s)) return 'action';
  if (/flagged|flag/i.test(s)) return 'flagged';
  if (/manual-review|under review|w trakcie|weryfik/i.test(s)) return 'review';
  if (/pending|oczekuj/i.test(s)) return 'pending';
  return 'neutral';
}

export function decisionRowClass(status: string): string {
  const tone = decisionTone(status);
  return tone === 'neutral' ? '' : `row-decision-${tone}`;
}

export function decisionChipClass(status: string): string {
  const tone = decisionTone(status);
  if (tone === 'neutral') return 'status-chip';
  return `status-chip status-chip--${tone}`;
}

export function statusPillClass(status: string): string {
  const tone = decisionTone(status);
  const map: Record<DecisionTone, string> = {
    approved: 'status-approved',
    rejected: 'status-rejected',
    flagged: 'status-flagged',
    pending: 'status-pending',
    review: 'status-review',
    action: 'status-warn',
    corrected: 'status-approved',
    neutral: 'status-neutral',
  };
  return `status-pill ${map[tone]}`;
}

export function isAwaitingDriverCorrection(status: string): boolean {
  return decisionTone(status) === 'action';
}

export function isDriverCorrected(status: string): boolean {
  return decisionTone(status) === 'corrected';
}
