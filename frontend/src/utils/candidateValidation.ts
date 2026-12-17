const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_10_REGEX = /^\d{10}$/;
const PIN_6_REGEX = /^\d{6}$/;
const ALPHA_NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const HAS_LETTER_REGEX = /\p{L}/u;

export const ACCEPTED_RESUME_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx'];
export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

export function validateCandidateName(value?: string | null, required = true, label = 'Full Name'): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) {
    return required ? `${label} is required.` : null;
  }
  if (!ALPHA_NAME_REGEX.test(trimmed) || !HAS_LETTER_REGEX.test(trimmed)) {
    return label === 'Full Name'
      ? 'Please enter a valid name without numbers.'
      : `Please enter a valid ${label.toLowerCase()} without numbers.`;
  }
  return null;
}

export function validateCandidateEmail(value?: string | null, required = true): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) {
    return required ? 'Email Address is required.' : null;
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validateIndianPhone(value?: string | null, required = true): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) {
    return required ? 'Phone Number is required.' : null;
  }
  if (!PHONE_10_REGEX.test(trimmed)) {
    return 'Please enter a valid 10-digit mobile number.';
  }
  return null;
}

export function validateIndianPostalCode(value?: string | null): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  if (!PIN_6_REGEX.test(trimmed)) {
    return 'Please enter a valid 6-digit Indian PIN code.';
  }
  return null;
}

export function validateCandidateSkills(value?: string | null, required = true): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) {
    return required ? 'Please enter valid skill names.' : null;
  }
  const tokens = trimmed
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return 'Please enter valid skill names.';
  }
  for (const token of tokens) {
    if (!HAS_LETTER_REGEX.test(token)) {
      return 'Please enter valid skill names.';
    }
  }
  return null;
}

export function validateGraduationYear(value?: number | null): string | null {
  if (value == null) return null;
  const maxYear = new Date().getFullYear() + 6;
  if (!Number.isInteger(value) || value < 1950 || value > maxYear) {
    return `Please enter a valid 4-digit graduation year (1950–${maxYear}).`;
  }
  return null;
}

export function validateHttpUrl(value?: string | null, label = 'URL'): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return `Please enter a valid ${label} (starting with http:// or https://).`;
    }
    return null;
  } catch {
    return `Please enter a valid ${label} (starting with http:// or https://).`;
  }
}

export function validateResumeFileClient(file: File): string | null {
  if (!file) return 'Please select a file to upload.';
  if (file.size > MAX_RESUME_SIZE_BYTES) {
    return 'File size must not exceed 5 MB.';
  }
  const lower = file.name.toLowerCase();
  const validExt = ACCEPTED_RESUME_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!validExt) {
    return 'Unsupported file format. Accepted formats: PDF, JPG, JPEG, PNG, DOC, DOCX.';
  }
  return null;
}
