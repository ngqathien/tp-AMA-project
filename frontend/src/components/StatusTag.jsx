const COLORS = {
  Created: 'text-bg-light border',
  'Pending for approval': 'text-bg-primary',
  Adjusted: 'text-bg-info',
  'Auto Answer': 'text-bg-secondary',
  'Answer by Manager': 'text-bg-success',
};
export const STATUSES = Object.keys(COLORS);

export function StatusTag({ status }) {
  return <span className={`badge ${COLORS[status]}`}>{status}</span>;
}
