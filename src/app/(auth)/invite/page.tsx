'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { AuthCard } from '@/components/auth/auth-card';
import { NewPasswordForm } from '@/components/auth/new-password-form';
import { api, errorMessage } from '@/lib/api';

function Invite() {
  const token = useSearchParams().get('token');
  const router = useRouter();
  if (!token) return <AuthCard title="Missing link" description="Open the link from your invitation email." />;
  return (
    <AuthCard title="Join the ClinicDesk staff workspace" description="Choose a password. Next you'll set up two-step verification, which is required for staff.">
      <NewPasswordForm
        submitLabel="Create my account"
        onSubmit={async (password) => {
          try {
            const res = await api<{ email: string }>('/auth/invite/accept', { method: 'POST', body: { token, password }, noRefresh: true });
            toast.success(`Account created for ${res.email}. Sign in to set up two-step verification.`);
            router.replace('/login');
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </AuthCard>
  );
}

export default function InvitePage() {
  return (
    <React.Suspense>
      <Invite />
    </React.Suspense>
  );
}
