'use client';

import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckSquare, ChevronDown, GripVertical, List, PenTool, Plus, Trash2, Type, AlignLeft } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { FormRenderer } from '@/components/clinic/form-renderer';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, errorMessage } from '@/lib/api';
import { formSchema, type FormAnswers, type FormField, type FormFieldType } from '@/lib/shared';
import type { Template } from '@/lib/types';
import { cn } from '@/lib/utils';

const PALETTE: { type: FormFieldType; label: string; icon: typeof Type }[] = [
  { type: 'text', label: 'Short text', icon: Type },
  { type: 'textarea', label: 'Long text', icon: AlignLeft },
  { type: 'select', label: 'Choice', icon: List },
  { type: 'checkbox', label: 'Checkbox', icon: CheckSquare },
  { type: 'date', label: 'Date', icon: Calendar },
  { type: 'signature', label: 'Signature', icon: PenTool },
];

interface Draft {
  key: string | null;
  name: string;
  description: string;
  appliesTo: Template['appliesTo'];
  active: boolean;
  fields: (FormField & { uid: string })[];
}

let seq = 0;
const uid = () => `f${Date.now().toString(36)}${seq++}`;
const slug = (label: string, taken: Set<string>) => {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'f_$1').slice(0, 36) || 'field';
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}_${i}`;
  return id;
};

function newField(type: FormFieldType, taken: Set<string>): FormField & { uid: string } {
  const label = PALETTE.find((p) => p.type === type)!.label;
  return { uid: uid(), id: slug(type === 'signature' ? 'signature' : label, taken), type, label: type === 'signature' ? 'Signature' : 'New question', required: type === 'signature', ...(type === 'select' ? { options: ['Yes', 'No'] } : {}) };
}

function fromTemplate(t: Template): Draft {
  return { key: t.key, name: t.name, description: t.description, appliesTo: t.appliesTo, active: t.active, fields: t.schema.fields.map((f) => ({ ...f, uid: uid() })) };
}

const BLANK: Draft = { key: null, name: 'New form', description: '', appliesTo: 'ALL', active: true, fields: [] };

export default function FormsPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['admin', 'templates'], queryFn: () => api<Template[]>('/intake-templates') });
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [errors, setErrors] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (list.data && !draft) setDraft(list.data[0] ? fromTemplate(list.data[0]) : BLANK);
  }, [list.data, draft]);

  const save = useMutation({
    mutationFn: () => {
      const body = { name: draft!.name, description: draft!.description, appliesTo: draft!.appliesTo, active: draft!.active, schema: { fields: draft!.fields.map(({ uid: _u, ...f }) => f) } };
      const parsed = formSchema.safeParse(body.schema);
      if (!parsed.success) {
        setErrors(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        throw new Error('Fix the highlighted problems first');
      }
      setErrors([]);
      return draft!.key ? api<Template>(`/intake-templates/${draft!.key}`, { method: 'PUT', body }) : api<Template>('/intake-templates', { method: 'POST', body });
    },
    onSuccess: (t) => {
      toast.success(`Saved as version ${t.version}. Earlier answers keep the version they were given on.`);
      setDraft(fromTemplate(t));
      void qc.invalidateQueries({ queryKey: ['admin', 'templates'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (list.isLoading || !draft) return <Skeleton className="h-96" />;
  return (
    <div>
      <PageHeader
        title="Intake forms"
        description="Drag field types onto the form. Saving creates a new version; patients see the latest active version for their visit type."
        actions={
          <Button variant="outline" onClick={() => setDraft(BLANK)}>
            <Plus /> New form
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[14rem_1fr]">
        <Card className="h-fit p-2">
          <ul className="grid gap-1" aria-label="Forms">
            {list.data?.map((t) => (
              <li key={t.key}>
                <button type="button" onClick={() => setDraft(fromTemplate(t))} aria-current={draft.key === t.key ? 'true' : undefined} className={cn('w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent', draft.key === t.key && 'bg-accent')}>
                  <span className="block font-medium">{t.name}</span>
                  <span className="text-xs text-muted-foreground">
                    v{t.version} · {t.appliesTo === 'ALL' ? 'all visits' : t.appliesTo === 'TELEHEALTH' ? 'video visits' : 'in-person'}
                    {!t.active && ' · inactive'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-4">
          <Card className="grid gap-3 p-4 sm:grid-cols-[1fr_12rem_auto]">
            <Field label="Form name" htmlFor="t-name">
              <Input id="t-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Required for" htmlFor="t-applies">
              <NativeSelect id="t-applies" value={draft.appliesTo} onChange={(e) => setDraft({ ...draft, appliesTo: e.target.value as Template['appliesTo'] })}>
                <option value="ALL">All visits</option>
                <option value="IN_PERSON">In-person visits</option>
                <option value="TELEHEALTH">Video visits</option>
              </NativeSelect>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Active
            </label>
            <Field label="Description for patients" htmlFor="t-desc" className="sm:col-span-3">
              <Input id="t-desc" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
          </Card>
          <Tabs defaultValue="build">
            <div className="flex flex-wrap items-center gap-2">
              <TabsList>
                <TabsTrigger value="build">Build</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>
              <Button className="ml-auto" loading={save.isPending} onClick={() => save.mutate()}>
                {draft.key ? 'Save new version' : 'Create form'}
              </Button>
            </div>
            {errors.length > 0 && (
              <ul role="alert" className="mt-3 list-inside list-disc rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <TabsContent value="build">
              <Builder draft={draft} setDraft={setDraft} />
            </TabsContent>
            <TabsContent value="preview">
              <Preview draft={draft} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function Builder({ draft, setDraft }: { draft: Draft; setDraft: (d: Draft) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const taken = new Set(draft.fields.map((f) => f.id));
  const add = (type: FormFieldType, index = draft.fields.length) => {
    const f = newField(type, taken);
    const fields = [...draft.fields];
    fields.splice(index, 0, f);
    setDraft({ ...draft, fields });
    setOpenId(f.uid);
  };
  const onStart = (e: DragStartEvent) => setDragging(String(e.active.id));
  const onEnd = (e: DragEndEvent) => {
    setDragging(null);
    const active = String(e.active.id);
    const over = e.over ? String(e.over.id) : null;
    if (!over) return;
    if (active.startsWith('palette:')) {
      const index = over === 'canvas' ? draft.fields.length : draft.fields.findIndex((f) => f.uid === over);
      add(active.slice(8) as FormFieldType, index < 0 ? draft.fields.length : index);
      return;
    }
    const from = draft.fields.findIndex((f) => f.uid === active);
    const to = draft.fields.findIndex((f) => f.uid === over);
    if (from >= 0 && to >= 0 && from !== to) setDraft({ ...draft, fields: arrayMove(draft.fields, from, to) });
  };
  const update = (u: string, patch: Partial<FormField>) => setDraft({ ...draft, fields: draft.fields.map((f) => (f.uid === u ? { ...f, ...patch } : f)) });

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onStart} onDragEnd={onEnd}>
      <div className="grid gap-4 md:grid-cols-[11rem_1fr]">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Field types</p>
          {PALETTE.map((p) => (
            <PaletteItem key={p.type} type={p.type} label={p.label} icon={p.icon} onAdd={() => add(p.type)} />
          ))}
          <p className="text-xs text-muted-foreground">Drag onto the form, or click to add at the end.</p>
        </div>
        <Canvas empty={draft.fields.length === 0}>
          <SortableContext items={draft.fields.map((f) => f.uid)} strategy={verticalListSortingStrategy}>
            {draft.fields.map((f) => (
              <SortableField key={f.uid} field={f} open={openId === f.uid} onToggle={() => setOpenId(openId === f.uid ? null : f.uid)} onChange={(p) => update(f.uid, p)} onRemove={() => setDraft({ ...draft, fields: draft.fields.filter((x) => x.uid !== f.uid) })} />
            ))}
          </SortableContext>
        </Canvas>
      </div>
      <DragOverlay>{dragging?.startsWith('palette:') ? <div className="rounded-md border bg-card px-3 py-2 text-sm shadow-lg">{PALETTE.find((p) => `palette:${p.type}` === dragging)?.label}</div> : null}</DragOverlay>
    </DndContext>
  );
}

function PaletteItem({ type, label, icon: Icon, onAdd }: { type: FormFieldType; label: string; icon: typeof Type; onAdd: () => void }) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `palette:${type}` });
  return (
    <button ref={setNodeRef} type="button" {...listeners} {...attributes} onClick={onAdd} className="flex w-full cursor-grab items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:border-primary hover:bg-accent" aria-label={`Add ${label} field`}>
      <Icon className="size-4 text-primary" aria-hidden /> {label}
    </button>
  );
}

function Canvas({ empty, children }: { empty: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' });
  return (
    <div ref={setNodeRef} className={cn('min-h-48 space-y-2 rounded-xl border-2 border-dashed p-3', isOver ? 'border-primary bg-accent/40' : 'border-border')} data-testid="form-canvas">
      {empty && <p className="py-12 text-center text-sm text-muted-foreground">Drop fields here</p>}
      {children}
    </div>
  );
}

function SortableField({ field, open, onToggle, onChange, onRemove }: { field: FormField & { uid: string }; open: boolean; onToggle: () => void; onChange: (p: Partial<FormField>) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.uid });
  const Icon = PALETTE.find((p) => p.type === field.type)!.icon;
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn('rounded-lg border bg-card', isDragging && 'opacity-60 shadow-lg')}>
      <div className="flex items-center gap-2 px-2 py-2">
        <button type="button" className="cursor-grab rounded p-1 text-muted-foreground hover:bg-accent" aria-label={`Reorder ${field.label}`} {...attributes} {...listeners}>
          <GripVertical className="size-4" />
        </button>
        <Icon className="size-4 text-primary" aria-hidden />
        <button type="button" className="flex flex-1 items-center gap-2 text-left text-sm" onClick={onToggle} aria-expanded={open}>
          <span className="font-medium">{field.label}</span>
          {field.required && <Badge variant="secondary">required</Badge>}
          <span className="font-mono text-xs text-muted-foreground">{field.id}</span>
          <ChevronDown className={cn('ml-auto size-4 transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${field.label}`} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
      {open && (
        <div className="grid gap-3 border-t p-3 sm:grid-cols-2">
          <Field label="Question" htmlFor={`${field.uid}-label`}>
            <Input id={`${field.uid}-label`} value={field.label} onChange={(e) => onChange({ label: e.target.value })} />
          </Field>
          <Field label="Field id (in the data)" htmlFor={`${field.uid}-id`} hint="Lower case, digits and _">
            <Input id={`${field.uid}-id`} value={field.id} onChange={(e) => onChange({ id: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Help text" htmlFor={`${field.uid}-help`} className="sm:col-span-2">
            <Input id={`${field.uid}-help`} value={field.help ?? ''} onChange={(e) => onChange({ help: e.target.value || undefined })} />
          </Field>
          {field.type === 'select' && (
            <Field label="Options (one per line)" htmlFor={`${field.uid}-opts`} className="sm:col-span-2">
              <Textarea id={`${field.uid}-opts`} value={(field.options ?? []).join('\n')} onChange={(e) => onChange({ options: e.target.value.split('\n').map((s) => s.trimStart()).filter((s, i, a) => s || i === a.length - 1) })} />
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={field.required} onChange={(e) => onChange({ required: e.target.checked })} /> Required
          </label>
        </div>
      )}
    </div>
  );
}

function Preview({ draft }: { draft: Draft }) {
  const [values, setValues] = React.useState<FormAnswers>({});
  const schema = { fields: draft.fields.map(({ uid: _u, ...f }) => ({ ...f, options: f.options?.filter(Boolean) })) };
  return (
    <Card className="max-w-xl p-5">
      <h2 className="font-semibold">{draft.name}</h2>
      <p className="mb-4 text-sm text-muted-foreground">{draft.description}</p>
      {schema.fields.length ? <FormRenderer schema={schema} values={values} errors={{}} idPrefix="preview" onChange={(id, v) => setValues({ ...values, [id]: v })} onSignature={() => undefined} /> : <p className="text-sm text-muted-foreground">Add fields to see the preview.</p>}
    </Card>
  );
}
