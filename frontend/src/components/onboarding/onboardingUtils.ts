export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
    case 'SIGNED':
    case 'PROVISIONED':
    case 'ACTIVATED':
    case 'ACTIVE':
    case 'ACKNOWLEDGED':
    case 'ATTENDED':
    case 'VERIFIED':
    case 'ISSUED':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200/80';
    case 'IN_PROGRESS':
    case 'ALLOCATED':
    case 'SCHEDULED':
      return 'bg-indigo-50 text-indigo-700 border border-indigo-200/80';
    case 'ON_HOLD':
    case 'REUPLOAD_REQUESTED':
    case 'UPLOADED':
    case 'UNDER_REVIEW':
    case 'SENT_FOR_SIGNATURE':
    case 'VIEWED':
    case 'SUBMITTED':
    case 'PENDING_EMPLOYEE':
    case 'PENDING_HR':
    case 'PENDING_MANAGER':
    case 'REQUESTED':
    case 'ASSIGNED':
      return 'bg-amber-50 text-amber-700 border border-amber-200/80';
    case 'CANCELLED':
    case 'REJECTED':
    case 'BLOCKED':
    case 'DECLINED':
    case 'EXPIRED':
    case 'ABSENT':
    case 'OVERDUE':
      return 'bg-rose-50 text-rose-700 border border-rose-200/80';
    case 'PENDING':
    case 'NOT_STARTED':
    case 'PENDING_UPLOAD':
    case 'NOT_ACTIVATED':
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200/80';
  }
}

export function formatStatusLabel(status?: string | null): string {
  if (!status) return 'Unknown';
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const DOCUMENT_CATEGORIES = [
  { value: 'IDENTITY_PROOF', label: 'Identity Proof (Aadhaar / PAN / Passport)' },
  { value: 'ADDRESS_PROOF', label: 'Address Proof' },
  { value: 'EDUCATIONAL_CERTIFICATES', label: 'Educational Certificates' },
  { value: 'PREVIOUS_EMPLOYMENT', label: 'Previous Employment Documents' },
  { value: 'BANK_DOCUMENTS', label: 'Bank Documents' },
  { value: 'EXPERIENCE_LETTERS', label: 'Experience & Relieving Letters' },
  { value: 'OTHER', label: 'Other Company-Specific Documents' },
];
