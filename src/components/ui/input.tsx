import * as React from 'react'
import { cn } from './utils'

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        'flex h-11 w-full rounded-ms border border-ms-border-strong bg-ms-card px-3 py-2 text-sm text-ms-foreground placeholder:text-ms-muted-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ms-ring disabled:cursor-not-allowed disabled:opacity-55',
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = 'Input'

export { Input }
