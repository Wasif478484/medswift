import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from './utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-ms-sm border px-2 py-0.5 text-xs font-semibold leading-tight',
  {
    variants: {
      variant: {
        default: 'border-ms-primary bg-ms-primary-soft text-ms-primary-deep',
        secondary: 'border-ms-border bg-ms-secondary text-ms-secondary-foreground',
        success: 'border-ms-success bg-ms-success-soft text-ms-success',
        warning: 'border-ms-warning bg-ms-warning-soft text-ms-warning',
        destructive: 'border-ms-accent bg-ms-accent-soft text-ms-accent',
        outline: 'border-ms-border bg-ms-card text-ms-foreground',
        rx: 'border-ms-accent bg-ms-accent-soft text-ms-accent',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
