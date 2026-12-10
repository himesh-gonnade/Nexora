export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
    case 'SIGNED':
    case 'PROVISIONED':
    case 'ACTIVATED':
    case 'ACKNOWLEDGED':
    case 'ATTENDED':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'IN_PROGRESS':
    case 'UPLOADED':
    case 'UNDER_REVIEW':
    case 'SENT_FOR_SIGNATURE':
    case 'VIEWED':
    case 'SUBMITTED':
    case 'VERIFIED':
    case 'ALLOCATED':
    case 'SCHEDULED':
      return 'bg-sky-50 text-sky-700 border border-sky-200';
    case 'ON_HOLD':
    case 'REUPLOAD_REQUESTED':
    case 'PENDING':
    case 'NOT_STARTED':
    case 'PENDING_UPLOAD':
    case 'REQUESTED':
    case 'ASSIGNED':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'CANCELLED':
    case 'REJECTED':
    case 'BLOCKED':
    case 'DECLINED':
    case 'EXPIRED':
    case 'ABSENT':
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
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
