import * as React from 'react';
import { cn } from '../../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-11 w-full rounded-sm border border-zinc-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-zinc-400 focus-visible:outline-none focus-visible:border-[#0A1D37] focus-visible:ring-1 focus-visible:ring-[#0A1D37] disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';
