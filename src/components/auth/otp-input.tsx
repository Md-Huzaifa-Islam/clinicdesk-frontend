'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';

/** Six-digit TOTP field with the attributes password managers and phones understand. */
export const OtpInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>((props, ref) => (
  <Input
    ref={ref}
    inputMode="numeric"
    autoComplete="one-time-code"
    pattern="\d{6}"
    maxLength={6}
    placeholder="123456"
    className="h-11 text-center font-mono text-lg tracking-[0.4em]"
    {...props}
  />
));
OtpInput.displayName = 'OtpInput';
