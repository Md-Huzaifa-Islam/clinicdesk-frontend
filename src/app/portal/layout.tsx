import { RequireRole } from '@/components/auth/require-role';
import { PortalShell } from '@/components/shell/portal-shell';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['PATIENT']}>
      <PortalShell>{children}</PortalShell>
    </RequireRole>
  );
}
