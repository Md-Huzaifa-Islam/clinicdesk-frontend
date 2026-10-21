'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, ImageIcon, ShieldAlert, Upload } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';
import type { DocumentCategory } from '@/lib/shared';
import type { Doc } from '@/lib/types';
import { fmtBytes, fmtDate } from '@/lib/utils';

export const CATEGORY_LABEL: Record<DocumentCategory, string> = {
  LAB: 'Lab result',
  ID: 'ID',
  INSURANCE: 'Insurance card',
  CLINICAL: 'Clinical',
  CONSENT: 'Consent / signature',
  OTHER: 'Other',
};

/** Opens a document through a 5-minute pre-signed URL (each one is an audited read). */
export async function openDocument(id: string) {
  const win = window.open('', '_blank', 'noopener');
  try {
    const { url } = await api<{ url: string }>(`/documents/${id}/url?inline=true`);
    if (win) win.location.href = url;
    else window.location.href = url;
  } catch (err) {
    win?.close();
    toast.error(errorMessage(err));
  }
}

export function DocumentRow({ doc, actions }: { doc: Doc; actions?: React.ReactNode }) {
  const Icon = doc.mime === 'application/pdf' ? FileText : ImageIcon;
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{doc.fileName}</p>
        <p className="text-xs text-muted-foreground">
          {CATEGORY_LABEL[doc.category]} · {fmtBytes(doc.size)} · {fmtDate(doc.createdAt)}
        </p>
      </div>
      {doc.scanStatus === 'INFECTED' ? (
        <Badge variant="destructive">
          <ShieldAlert className="size-3" aria-hidden /> Blocked by scan
        </Badge>
      ) : (
        <Button size="sm" variant="outline" onClick={() => void openDocument(doc.id)}>
          <ExternalLink /> Open
        </Button>
      )}
      {actions}
    </li>
  );
}

export function UploadDialog({ endpoint, categories, invalidate, allowShare }: { endpoint: string; categories: DocumentCategory[]; invalidate: unknown[]; allowShare?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [category, setCategory] = React.useState<DocumentCategory>(categories[0]!);
  const [share, setShare] = React.useState(false);
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.set('category', category);
      if (allowShare) fd.set('sharedWithPatient', String(share));
      fd.set('file', file!);
      return api<Doc>(endpoint, { method: 'POST', formData: fd });
    },
    onSuccess: () => {
      toast.success('Uploaded and scanned');
      void qc.invalidateQueries({ queryKey: invalidate });
      setOpen(false);
      setFile(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>
        <Upload /> Upload
      </Button>
      <DialogContent title="Upload a document" description="PDF, JPG or PNG up to 10 MB. Files are scanned for malware and stored encrypted.">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (file) upload.mutate();
          }}
        >
          <Field label="Type" htmlFor="doc-category">
            <NativeSelect id="doc-category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="File" htmlFor="doc-file">
            <input id="doc-file" type="file" accept="application/pdf,image/jpeg,image/png" className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          {allowShare && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              Share with the patient in their portal
            </label>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={upload.isPending} disabled={!file}>
              Upload
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
