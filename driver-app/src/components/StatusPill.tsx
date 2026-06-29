import type { SubmissionStatusInfo } from '../utils/submissionStatus';
import { statusToneClass } from '../utils/submissionStatus';

interface StatusPillProps {
  status: SubmissionStatusInfo;
}

export function StatusPill({ status }: StatusPillProps) {
  return (
    <span className={`status-pill ${statusToneClass(status.tone)}`}>{status.label}</span>
  );
}
