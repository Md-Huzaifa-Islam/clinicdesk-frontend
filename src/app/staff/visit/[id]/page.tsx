'use client';

import { useParams } from 'next/navigation';
import { VisitRoom } from '@/components/clinic/visit-room';
import { PageHeader } from '@/components/shell/staff-shell';

export default function ProviderVisitPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div>
      <PageHeader title="Video visit" />
      <VisitRoom appointmentId={id} leaveHref="/staff/calendar" />
    </div>
  );
}
