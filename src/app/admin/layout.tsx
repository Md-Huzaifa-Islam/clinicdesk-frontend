import { RequireRole } from '@/components/auth/require-role';
import { StaffShell } from '@/components/shell/staff-shell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['ADMIN']}>
      <StaffShell>{children}</StaffShell>
    </RequireRole>
  );
}
