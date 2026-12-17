import React, { useEffect, useState } from 'react';

interface DateAnd12HourTimeInputProps {
  value: string;
  onChange: (isoTimestamp: string) => void;
  required?: boolean;
  dateLabel?: string;
  timeLabel?: string;
}

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function parseToParts(val: string): {
  date: string;
  hour12: string;
  minute: string;
  meridiem: 'AM' | 'PM';
} {
  if (!val) {
    return { date: '', hour12: '10', minute: '30', meridiem: 'AM' };
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    return { date: '', hour12: '10', minute: '30', meridiem: 'AM' };
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const h24 = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const meridiem: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12Num = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    date: `${yyyy}-${mm}-${dd}`,
    hour12: String(h12Num).padStart(2, '0'),
    minute: min,
    meridiem,
  };
}

function buildIsoFromParts(
  date: string,
  hour12: string,
  minute: string,
  meridiem: 'AM' | 'PM'
): string {
  if (!date) return '';
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return '';
  let h24 = Number(hour12) % 12;
  if (meridiem === 'PM') h24 += 12;
  const local = new Date(y, m - 1, d, h24, Number(minute), 0, 0);
  if (Number.isNaN(local.getTime())) return '';
  return local.toISOString();
}

export const DateAnd12HourTimeInput: React.FC<DateAnd12HourTimeInputProps> = ({
  value,
  onChange,
  required = false,
  dateLabel = 'Interview Date *',
  timeLabel = 'Interview Time (12-hour) *',
}) => {
  const initial = parseToParts(value);
  const [date, setDate] = useState(initial.date);
  const [hour12, setHour12] = useState(initial.hour12);
  const [minute, setMinute] = useState(initial.minute);
  const [meridiem, setMeridiem] = useState<'AM' | 'PM'>(initial.meridiem);

  useEffect(() => {
    if (!value) return;
    const next = parseToParts(value);
    if (next.date) {
      setDate(next.date);
      setHour12(next.hour12);
      setMinute(next.minute);
      setMeridiem(next.meridiem);
    }
  }, [value]);

  const emit = (d: string, h: string, m: string, mer: 'AM' | 'PM') => {
    onChange(buildIsoFromParts(d, h, m, mer));
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">{dateLabel}</label>
        <input
          type="date"
          required={required}
          value={date}
          onChange={(e) => {
            const nextDate = e.target.value;
            setDate(nextDate);
            emit(nextDate, hour12, minute, meridiem);
          }}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">{timeLabel}</label>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Hour"
            value={hour12}
            onChange={(e) => {
              const nextH = e.target.value;
              setHour12(nextH);
              emit(date, nextH, minute, meridiem);
            }}
            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
          >
            {HOURS_12.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <span className="font-bold text-slate-500">:</span>
          <select
            aria-label="Minute"
            value={minute}
            onChange={(e) => {
              const nextM = e.target.value;
              setMinute(nextM);
              emit(date, hour12, nextM, meridiem);
            }}
            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
          >
            {MINUTES_60.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="AM or PM"
            value={meridiem}
            onChange={(e) => {
              const nextMer = e.target.value as 'AM' | 'PM';
              setMeridiem(nextMer);
              emit(date, hour12, minute, nextMer);
            }}
            className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-semibold bg-white"
          >
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      </div>
    </div>
  );
};
