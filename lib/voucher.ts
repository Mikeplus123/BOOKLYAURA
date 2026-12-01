// Voucher helpers shared by the checkout, the redeem form and the admin panel. No DOM or Node imports.

export interface VoucherOrder {
  id: string;
  code: string;
  user_id: string;
  email: string | null;
  plan: "m1" | "m3" | "m12";
  months: number;
  amount_uzs: number;
  status: "pending" | "approved" | "rejected" | "cancelled";
  voucher_id: string | null;
  admin_note: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface Voucher {
  id: string;
  code: string;
  months: number;
  order_id: string | null;
  note: string | null;
  created_at: string;
  expires_at: string;
  redeemed_by: string | null;
  redeemed_email: string | null;
  redeemed_at: string | null;
  revoked_at: string | null;
}

export type VoucherStatus = "active" | "used" | "expired" | "revoked";

export function voucherStatus(v: Pick<Voucher, "redeemed_at" | "revoked_at" | "expires_at">, now = Date.now()): VoucherStatus {
  if (v.redeemed_at) return "used";
  if (v.revoked_at) return "revoked";
  if (Date.parse(v.expires_at) <= now) return "expired";
  return "active";
}

export const VOUCHER_STATUS_LABEL: Record<VoucherStatus, string> = {
  active: "Faol",
  used: "Ishlatilgan",
  expired: "Muddati o‘tgan",
  revoked: "Bekor qilingan",
};

/**
 * Tidies what a learner typed or pasted into the BOOK-XXXX-XXXX form (same rules as the database's
 * _normalize_voucher_code). Returns null when it cannot be a code. Accepts lower case, spaces and
 * a missing BOOK prefix.
 */
export function normalizeVoucherCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^BOOK[A-Z0-9]{8}$/.test(s)) return `BOOK-${s.slice(4, 8)}-${s.slice(8, 12)}`;
  if (/^[A-Z0-9]{8}$/.test(s)) return `BOOK-${s.slice(0, 4)}-${s.slice(4, 8)}`;
  return null;
}

/** Formats a code while it is being typed: "book abcd ef" → "BOOK-ABCD-EF". */
export function formatVoucherInput(input: string): string {
  let s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!s.startsWith("BOOK") && s.length > 0 && !"BOOK".startsWith(s)) s = `BOOK${s}`;
  s = s.slice(0, 12);
  const parts = [s.slice(0, 4), s.slice(4, 8), s.slice(8, 12)].filter(Boolean);
  return parts.join("-");
}

/** Telegram deep link that opens a chat with the admin, with the message typed in. */
export function telegramLink(username: string, text: string): string {
  return `https://t.me/${encodeURIComponent(username)}?text=${encodeURIComponent(text)}`;
}

export const REDEEM_ERRORS: Record<string, string> = {
  auth: "Kodni faollashtirish uchun hisobingizga kiring.",
  rate_limited: "Juda ko‘p urinish bo‘ldi. Bir soatdan keyin qayta urinib ko‘ring.",
  invalid: "Kod BOOK-XXXX-XXXX ko‘rinishida bo‘lishi kerak.",
  not_found: "Bunday kod topilmadi. Harflarni tekshirib, qayta kiriting.",
  used: "Bu kod allaqachon ishlatilgan.",
  already_yours: "Bu kodni siz allaqachon faollashtirgansiz — Premium hisobingizda.",
  expired: "Bu kodning muddati tugagan. Yangi kod uchun adminga yozing.",
  revoked: "Bu kod bekor qilingan. Adminga yozing.",
};

const MONTHS_UZ = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

/** "2027-03-12…" → "12-mart, 2027". */
export function formatDateUz(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}-${MONTHS_UZ[d.getMonth()]}, ${d.getFullYear()}`;
}

export function monthsLabel(months: number): string {
  return months === 12 ? "1 yil" : `${months} oy`;
}
