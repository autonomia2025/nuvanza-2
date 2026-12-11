import { COMPANY } from "./company"

// Canonical public origin. Override per environment with NEXT_PUBLIC_SITE_URL.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.nuvanza.cl").replace(/\/+$/, "")
export const SITE_NAME = COMPANY.brand
