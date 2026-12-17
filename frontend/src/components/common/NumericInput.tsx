import React, { useEffect, useState } from 'react';

interface NumericInputProps {
  id?: string;
  value: number | string | null | undefined;
  onChangeValue: (num: number | undefined, raw: string) => void;
  allowDecimal?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  onBlur?: () => void;
  className?: string;
}

/**
 * Controlled numeric input that preserves string state while typing so:
 * - Backspace removes digits cleanly down to '' without forcing '0'
 * - Typing a new digit never prepends an unwanted leading zero (e.g. '056')
 * - Decimals are preserved cleanly when allowDecimal is true
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  id,
  value,
  onChangeValue,
  allowDecimal = false,
  min,
  max,
  placeholder,
  required = false,
  disabled = false,
  onBlur,
  className = '',
}) => {
  const toStr = (v: number | string | null | undefined) =>
    v === undefined || v === null ? '' : String(v);

  const [text, setText] = useState<string>(() => toStr(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(toStr(value));
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value;
    const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
    if (!pattern.test(raw)) {
      return;
    }

    // Prevent unwanted leading zeros like "056" -> "56" (keep "0" or "0.x")
    if (raw.length > 1 && raw.startsWith('0') && raw[1] !== '.') {
      raw = raw.replace(/^0+/, '') || '0';
    }

    setText(raw);
    if (raw === '' || raw === '.') {
      onChangeValue(undefined, raw);
      return;
    }
    const parsed = Number(raw);
    onChangeValue(Number.isNaN(parsed) ? undefined : parsed, raw);
  };

  const handleBlur = () => {
    setFocused(false);
    if (text === '' || text === '.') {
      setText('');
      onChangeValue(undefined, '');
      return;
    }
    let parsed = Number(text);
    if (Number.isNaN(parsed)) {
      setText('');
      onChangeValue(undefined, '');
      return;
    }
    if (min !== undefined && parsed < min) parsed = min;
    if (max !== undefined && parsed > max) parsed = max;
    const normalized = String(parsed);
    setText(normalized);
    onChangeValue(parsed, normalized);
    onBlur?.();
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      required={required}
      disabled={disabled}
      value={text}
      placeholder={placeholder}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      onChange={handleChange}
      className={className}
    />
  );
};
