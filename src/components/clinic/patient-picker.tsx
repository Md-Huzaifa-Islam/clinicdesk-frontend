'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import * as React from 'react';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { PatientHit } from '@/lib/types';
import { cn, fmtDate } from '@/lib/utils';

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Search by name, DOB, phone or email (encrypted fields match through their blind index). */
export function PatientPicker({ value, onChange }: { value: PatientHit | null; onChange: (p: PatientHit | null) => void }) {
  const [q, setQ] = React.useState('');
  const term = useDebounced(q.trim());
  const res = useQuery({ queryKey: ['patients', term], queryFn: () => api<PatientHit[]>(`/patients?q=${encodeURIComponent(term)}&limit=8`), enabled: term.length >= 2 });
  if (value) {
    return (
      <div className="flex items-center justify-between rounded-md border bg-accent/40 px-3 py-2 text-sm">
        <span>
          <span className="font-medium">
            {value.firstName} {value.lastName}
          </span>{' '}
          <span className="text-muted-foreground">· DOB {fmtDate(`${value.dob}T12:00:00Z`)}</span>
        </span>
        <button type="button" className="text-primary hover:underline" onClick={() => onChange(null)}>
          Change
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
      <Input aria-label="Find patient" placeholder="Name, DOB (MM/DD/YYYY), phone or email" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      {term.length >= 2 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover shadow-lg" role="listbox">
          {res.data?.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No patients found</li>}
          {res.data?.map((p) => (
            <li key={p.id}>
              <button type="button" role="option" aria-selected={false} onClick={() => onChange(p)} className={cn('w-full px-3 py-2 text-left text-sm hover:bg-accent')}>
                <span className="font-medium">
                  {p.lastName}, {p.firstName}
                </span>{' '}
                <span className="text-muted-foreground">
                  · {fmtDate(`${p.dob}T12:00:00Z`)}
                  {p.phoneLast4 ? ` · •••${p.phoneLast4}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
