"use client"

import { lazy, Suspense } from 'react'
import { useAccess as useSandboxAccess } from '../lib/billingAccess'

export const useAccess = process.env.NEXT_PUBLIC_BILLING_SANDBOX
  ? useSandboxAccess
  : () => null

const Sandbox = process.env.NEXT_PUBLIC_BILLING_SANDBOX
  ? lazy(() => import('./BillingSandbox'))
  : null

export default function BillingAccount(props: { product: string; origin: string }) {
  return Sandbox ? <Suspense fallback={null}><Sandbox {...props} /></Suspense> : null
}
