'use client';

import { useParams } from 'next/navigation';
import { VisitRoom } from '@/components/clinic/visit-room';

export default function PatientVisitPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Video visit</h1>
      <VisitRoom appointmentId={id} leaveHref="/portal/appointments" />
    </div>
  );
}
