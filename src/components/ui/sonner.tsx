'use client'

import { Toaster as SonnerToaster } from 'sonner'

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      theme="system"
      closeButton
      toastOptions={{
        classNames: {
          toast: '!rounded-ms !border !border-ms-border !bg-ms-card !text-ms-foreground !shadow-ms-md',
          title: '!font-semibold',
          description: '!text-ms-muted',
          actionButton: '!bg-ms-primary !text-ms-primary-foreground',
          cancelButton: '!bg-ms-secondary !text-ms-secondary-foreground',
        },
      }}
    />
  )
}
