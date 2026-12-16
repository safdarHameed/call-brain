"use client"

import React, { createContext, useContext } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { toast as sonnerToast } from 'sonner'

interface ToastContextType {
  toast: (message: string) => void
  success: (message: string) => void
  error: (message: string) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const toast = (message: string) => {
    sonnerToast(message)
  }

  const success = (message: string) => {
    sonnerToast.success(message)
  }

  const error = (message: string) => {
    sonnerToast.error(message)
  }

  return (
    <ToastContext.Provider value={{ toast, success, error }}>
      {children}
      <Toaster />
    </ToastContext.Provider>
  )
}

export function useToastContext() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToastContext must be used within ToastProvider')
  }
  return context
}