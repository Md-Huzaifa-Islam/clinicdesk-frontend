import { RequireRole } from '@/components/auth/require-role';
import { StaffShell } from '@/components/shell/staff-shell';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['FRONT_DESK', 'PROVIDER', 'ADMIN']}>
      <StaffShell>{children}</StaffShell>
    </RequireRole>
  );
}
