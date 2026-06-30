import { statusPillClass } from '../utils/status';

interface StatusPillProps {
  status: string;
}

export function StatusPill({ status }: StatusPillProps) {
  return <span className={statusPillClass(status)}>{status}</span>;
}
