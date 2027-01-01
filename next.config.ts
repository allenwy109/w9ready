import { billingOrigin, sandboxApi } from './src/lib/billingOrigin.mjs'
import type { NextConfig } from 'next'
const config: NextConfig = {
  output: 'export',
  env: {
    NEXT_PUBLIC_BILLING_ORIGIN: billingOrigin(
      process.env.NEXT_PUBLIC_BILLING_ORIGIN ??
        (process.env.NEXT_PUBLIC_BILLING_SANDBOX === sandboxApi ? sandboxApi : undefined),
    ),
  },
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
}
export default config
