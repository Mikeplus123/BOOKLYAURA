// Premium plans sold by card transfer + voucher (website only; the Android app uses Google Play).
// Prices come from the environment so they can change without a code change:
//   NEXT_PUBLIC_PRICE_1M_UZS, NEXT_PUBLIC_PRICE_3M_UZS, NEXT_PUBLIC_PRICE_12M_UZS
// A plan without a price is hidden. NEXT_PUBLIC_PAYMENTS_ENABLED=true switches the checkout on.
// Safe to import from client and server code.

export type PlanId = "m1" | "m3" | "m12";

export interface Plan {
  id: PlanId;
  months: number;
  priceUzs: number;
  label: string;
  /** Short selling point shown on the plan card. */
  tag?: string;
}

function price(raw: string | undefined): number | null {
  const n = Number(String(raw ?? "").replace(/[\s_]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

// Each NEXT_PUBLIC_ variable must be read literally so Next.js can inline it in the browser bundle.
const RAW_PRICES: Record<PlanId, string | undefined> = {
  m1: process.env.NEXT_PUBLIC_PRICE_1M_UZS ?? process.env.NEXT_PUBLIC_PREMIUM_PRICE_UZS,
  m3: process.env.NEXT_PUBLIC_PRICE_3M_UZS,
  m12: process.env.NEXT_PUBLIC_PRICE_12M_UZS,
};

const PLAN_META: Record<PlanId, { months: number; label: string }> = {
  m1: { months: 1, label: "1 oy" },
  m3: { months: 3, label: "3 oy" },
  m12: { months: 12, label: "12 oy" },
};

export function buildPlans(raw: Record<PlanId, string | undefined>): Plan[] {
  const plans: Plan[] = [];
  for (const id of ["m1", "m3", "m12"] as const) {
    const p = price(raw[id]);
    if (p) plans.push({ id, months: PLAN_META[id].months, priceUzs: p, label: PLAN_META[id].label });
  }
  // Show the saving against paying monthly; the longest plan is the "best value".
  const monthly = plans.find((p) => p.months === 1)?.priceUzs;
  for (const p of plans) {
    if (!monthly || p.months === 1) continue;
    const saving = Math.round((1 - p.priceUzs / (monthly * p.months)) * 100);
    if (saving >= 5) p.tag = `${saving}% tejaysiz`;
  }
  return plans;
}

export const PLANS: Plan[] = buildPlans(RAW_PRICES);
export const planById = (id: string): Plan | undefined => PLANS.find((p) => p.id === id);
/** Default selection: the 3-month plan when it exists (best balance), else the first. */
export const DEFAULT_PLAN: PlanId | undefined = (PLANS.find((p) => p.id === "m3") ?? PLANS[0])?.id;

/** Lowest monthly price, for "from X / month" copy. */
export const PREMIUM_PRICE_UZS: number | null = PLANS.length ? Math.min(...PLANS.map((p) => Math.round(p.priceUzs / p.months))) : null;

export const PAYMENT_CARD = (process.env.NEXT_PUBLIC_PAYMENT_CARD ?? "").replace(/\D/g, "");
export const PAYMENT_CARD_HOLDER = (process.env.NEXT_PUBLIC_PAYMENT_CARD_HOLDER ?? "").trim();
export const PAYMENT_TELEGRAM = (process.env.NEXT_PUBLIC_PAYMENT_TELEGRAM ?? "").trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "");

/** Card checkout is live only when switched on and fully configured. */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true" && PLANS.length > 0 && PAYMENT_CARD.length >= 16 && PAYMENT_TELEGRAM.length > 0;

export const SUPPORT_TELEGRAM = process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || (PAYMENT_TELEGRAM ? `https://t.me/${PAYMENT_TELEGRAM}` : "https://t.me/");

export function formatUzs(n: number): string {
  return `${formatNumber(n)} so‘m`;
}

/** 1234567 → "1 234 567" (non-breaking spaces, independent of the runtime's locale data). */
export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** "8600123412341234" → "8600 1234 1234 1234". */
export function formatCard(card: string): string {
  return card.replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ");
}
