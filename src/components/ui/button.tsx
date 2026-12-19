'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from './utils'

const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-ms border font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ms-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ms-background disabled:pointer-events-none disabled:opacity-55 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'border-ms-primary bg-ms-primary text-ms-primary-foreground hover:bg-ms-primary-deep',
        secondary: 'border-ms-border bg-ms-secondary text-ms-secondary-foreground hover:bg-ms-card-2',
        outline: 'border-ms-border-strong bg-ms-card text-ms-foreground hover:bg-ms-secondary',
        ghost: 'border-transparent bg-transparent text-ms-foreground hover:bg-ms-secondary',
        destructive: 'border-ms-destructive bg-ms-destructive text-ms-primary-foreground hover:opacity-90',
        link: 'border-transparent bg-transparent text-ms-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-4 py-2 text-sm',
        sm: 'h-11 px-3 py-2 text-xs',
        lg: 'h-12 px-6 py-3 text-base',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
