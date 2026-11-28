import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#141414] text-white hover:bg-[#27272A] active:scale-[0.99]',
        secondary: 'bg-[#F3EFEA] text-[#141414] hover:bg-[#E7E0D6]',
        outline:
          'border border-zinc-300 bg-white text-[#141414] hover:border-[#141414] hover:bg-zinc-50',
        ghost: 'text-[#141414] hover:bg-zinc-100',
        gold: 'bg-[#D4B483] text-[#111111] font-semibold hover:bg-[#C6A26E] active:scale-[0.99]',
        destructive: 'bg-red-700 text-white hover:bg-red-800',
        link: 'text-[#141414] underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        default: 'h-11 px-6 py-2.5 rounded-sm',
        sm: 'h-9 px-4 py-2 text-xs rounded-sm',
        lg: 'h-12 px-8 py-3 text-sm rounded-sm',
        icon: 'h-10 w-10 rounded-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
