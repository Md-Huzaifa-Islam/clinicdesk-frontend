import Link from 'next/link';
import { Brand } from '@/components/brand';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-accent/60 to-background">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center px-4">
        <Link href="/" aria-label="ClinicDesk home">
          <Brand />
        </Link>
      </header>
      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 pb-16 pt-6">
        {children}
      </main>
      <footer className="pb-6 text-center text-xs text-muted-foreground">
        Portfolio demo with synthetic data. Not a certified HIPAA-compliant product.
      </footer>
    </div>
  );
}
