import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Users, X } from 'lucide-react';

export interface EmployeeSelectOption {
  membershipId: string;
  fullName: string;
  employeeId?: string;
  designation?: string;
}

interface Props {
  options: EmployeeSelectOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  emptyLabel?: string;
  singleSelect?: boolean;
}

export const EmployeeMultiSelect: React.FC<Props> = ({
  options,
  selectedIds,
  onChange,
  placeholder = 'Assign employees...',
  emptyLabel = 'No matching employees found.',
  singleSelect = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const optionMap = useMemo(() => {
    const map = new Map<string, EmployeeSelectOption>();
    options.forEach((o) => map.set(o.membershipId, o));
    return map;
  }, [options]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.fullName.toLowerCase().includes(q) ||
        (o.employeeId || '').toLowerCase().includes(q) ||
        (o.designation || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  const toggle = (membershipId: string) => {
    if (singleSelect) {
      onChange(selectedIds.includes(membershipId) ? [] : [membershipId]);
      setOpen(false);
      return;
    }
    if (selectedIds.includes(membershipId)) {
      onChange(selectedIds.filter((id) => id !== membershipId));
    } else {
      onChange([...selectedIds, membershipId]);
    }
  };

  return (
    <div ref={containerRef} className="relative text-xs">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer hover:border-slate-400"
      >
        <div className="flex flex-wrap items-center gap-1 flex-1 min-w-0">
          {selectedIds.length === 0 ? (
            <span className="text-slate-400 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> {placeholder}
            </span>
          ) : (
            selectedIds.map((id) => {
              const opt = optionMap.get(id);
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium text-[11px]"
                >
                  {opt ? opt.fullName : id}
                  <button
                    type="button"
                    aria-label={`Remove ${opt?.fullName || 'employee'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(selectedIds.filter((x) => x !== id));
                    }}
                    className="hover:text-indigo-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })
          )}
        </div>
        <ChevronDown className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>

      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search employee by name, ID, role..."
              className="w-full bg-transparent outline-none text-xs text-slate-800"
              autoFocus
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="text-slate-400 hover:text-slate-600">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-center text-slate-400">{emptyLabel}</div>
            ) : (
              filtered.map((opt) => {
                const checked = selectedIds.includes(opt.membershipId);
                return (
                  <button
                    key={opt.membershipId}
                    type="button"
                    onClick={() => toggle(opt.membershipId)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-slate-50 ${
                      checked ? 'bg-indigo-50/60' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{opt.fullName}</div>
                      {(opt.employeeId || opt.designation) && (
                        <div className="text-[11px] text-slate-500 truncate">
                          {[opt.employeeId, opt.designation].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <span
                      className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                        checked ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          {selectedIds.length > 0 && (
            <div className="px-3 py-1.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
              <span>{selectedIds.length} selected</span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-rose-600 hover:underline font-medium"
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
