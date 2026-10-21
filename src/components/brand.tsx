import { cn } from '@/lib/utils';

export function Brand({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#e8f6f1" />
      </svg>
      {!compact && (
        <span className="leading-tight">
          ClinicDesk
          <span className="block text-[11px] font-normal text-muted-foreground">Riverside Family Health</span>
        </span>
      )}
    </span>
  );
}
