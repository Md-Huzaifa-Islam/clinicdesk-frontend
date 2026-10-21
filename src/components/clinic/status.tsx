import { Video, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AppointmentStatus, VisitMode } from '@/lib/types';

const STATUS: Record<AppointmentStatus, { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline' }> = {
  BOOKED: { label: 'Booked', variant: 'default' },
  CHECKED_IN: { label: 'Checked in', variant: 'success' },
  COMPLETED: { label: 'Completed', variant: 'secondary' },
  CANCELLED: { label: 'Cancelled', variant: 'outline' },
  NO_SHOW: { label: 'No-show', variant: 'destructive' },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const s = STATUS[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function ModeBadge({ mode }: { mode: VisitMode }) {
  return mode === 'TELEHEALTH' ? (
    <Badge variant="secondary">
      <Video className="size-3" aria-hidden /> Video
    </Badge>
  ) : (
    <Badge variant="outline">
      <MapPin className="size-3" aria-hidden /> In person
    </Badge>
  );
}
