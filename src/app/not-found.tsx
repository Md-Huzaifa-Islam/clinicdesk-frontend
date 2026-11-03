import Link from 'next/link';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center"
    >
      <Brand />
      <p className="mt-10 text-sm font-medium text-primary">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">We can’t find that page</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        The link may be old or mistyped. If you followed a link from an email, sign in and open it
        from your portal.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Back to ClinicDesk</Link>
      </Button>
    </main>
  );
}
