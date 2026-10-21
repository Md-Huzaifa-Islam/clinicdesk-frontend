'use client';

import * as React from 'react';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import type { FormAnswers, FormField, FormSchema } from '@/lib/shared';
import { SignaturePad } from './signature-pad';

/**
 * Renders a clinic-defined form (the same JSON schema the admin builder produces and the API
 * validates). Pure presentation: values and errors come from the caller.
 */
export function FormRenderer({
  schema,
  values,
  errors,
  onChange,
  onSignature,
  hasSignature,
  disabled,
  idPrefix = 'f',
}: {
  schema: FormSchema;
  values: FormAnswers;
  errors: Record<string, string>;
  onChange: (id: string, value: string | boolean) => void;
  onSignature?: (png: string | null) => void;
  hasSignature?: boolean;
  disabled?: boolean;
  idPrefix?: string;
}) {
  return (
    <div className="grid gap-5">
      {schema.fields.map((field) => (
        <FieldInput key={field.id} field={field} id={`${idPrefix}-${field.id}`} value={values[field.id]} error={errors[field.id]} onChange={(v) => onChange(field.id, v)} onSignature={onSignature} hasSignature={hasSignature} disabled={disabled} />
      ))}
    </div>
  );
}

function FieldInput({ field, id, value, error, onChange, onSignature, hasSignature, disabled }: { field: FormField; id: string; value: string | boolean | undefined; error?: string; onChange: (v: string | boolean) => void; onSignature?: (png: string | null) => void; hasSignature?: boolean; disabled?: boolean }) {
  const label = `${field.label}${field.required ? ' *' : ''}`;
  const common = { id, disabled, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined, 'aria-required': field.required };
  switch (field.type) {
    case 'textarea':
      return (
        <Field label={label} htmlFor={id} error={error} hint={field.help}>
          <Textarea {...common} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    case 'select':
      return (
        <Field label={label} htmlFor={id} error={error} hint={field.help}>
          <NativeSelect {...common} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)}>
            <option value="">Choose…</option>
            {field.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </NativeSelect>
        </Field>
      );
    case 'checkbox':
      return (
        <div>
          <label htmlFor={id} className="flex items-start gap-3 text-sm">
            <input type="checkbox" {...common} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
            <span>{label}</span>
          </label>
          {error && (
            <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      );
    case 'date':
      return (
        <Field label={label} htmlFor={id} error={error} hint={field.help}>
          <Input type="date" {...common} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    case 'signature':
      return (
        <Field label={label} htmlFor={id} error={error} hint={hasSignature ? 'A signature is on file. Draw a new one to replace it.' : field.help}>
          {disabled ? <p className="text-sm text-muted-foreground">{hasSignature ? 'Signed' : 'Not signed'}</p> : <SignaturePad id={id} invalid={!!error} onChange={(png) => onSignature?.(png)} />}
        </Field>
      );
    default:
      return (
        <Field label={label} htmlFor={id} error={error} hint={field.help}>
          <Input {...common} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
  }
}

/** Read-only answers, as staff see them in the chart. */
export function AnswersView({ schema, answers }: { schema: FormSchema; answers: FormAnswers }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {schema.fields
        .filter((f) => f.type !== 'signature')
        .map((f) => {
          const v = answers[f.id];
          return (
            <div key={f.id}>
              <dt className="text-xs font-medium text-muted-foreground">{f.label}</dt>
              <dd className="text-sm">{v === undefined || v === '' ? '—' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v}</dd>
            </div>
          );
        })}
    </dl>
  );
}
