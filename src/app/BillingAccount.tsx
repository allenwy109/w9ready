"use client"

import { lazy, Suspense } from 'react'

const Sandbox = process.env.NEXT_PUBLIC_BILLING_SANDBOX
  ? lazy(() => import('./BillingSandbox'))
  : null

export default function BillingAccount(props: { product: string; origin: string }) {
  return Sandbox ? <Suspense fallback={null}><Sandbox {...props} /></Suspense> : null
}
