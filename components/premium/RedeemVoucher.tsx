"use client";
// "Kodingiz bormi?" — activate a BOOK-XXXX-XXXX voucher. Works on the website and inside the app.
// A link like /premium?code=BOOK-ABCD-EFGH fills the code in, so the admin can send a one-tap link.
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Icon } from "@/components/Icon";
import { haptic } from "@/lib/native/haptics";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { REDEEM_ERRORS, formatVoucherInput, normalizeVoucherCode } from "@/lib/voucher";
import { PremiumWelcome } from "./PremiumWelcome";

export function RedeemVoucher({ initialCode = "", compact = false }: { initialCode?: string; compact?: boolean }) {
  const { enabled, user, loading, signInWithGoogle, refreshEntitlements } = useAuth();
  const [code, setCode] = useState(() => formatVoucherInput(initialCode));
  const [state, setState] = useState<"idle" | "busy">("idle");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ months: number; until: string } | null>(null);

  if (!enabled) return null;
  if (done) return <PremiumWelcome months={done.months} until={done.until} />;

  const valid = normalizeVoucherCode(code) !== null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeVoucherCode(code);
    if (!normalized) return setError(REDEEM_ERRORS.invalid);
    const supabase = getSupabaseBrowser();
    if (!supabase || !user) return;
    setState("busy");
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("redeem_voucher", { p_code: normalized });
    setState("idle");
    const res = data as { ok: boolean; error?: string; months?: number; premium_until?: string } | null;
    if (rpcError || !res) {
      haptic("error");
      return setError("Ulanishda xatolik. Qayta urinib ko‘ring.");
    }
    if (!res.ok) {
      haptic("error");
      return setError(REDEEM_ERRORS[res.error ?? ""] ?? "Kodni faollashtirib bo‘lmadi.");
    }
    track("voucher_redeem", undefined, { months: res.months });
    await refreshEntitlements();
    setDone({ months: res.months ?? 0, until: res.premium_until ?? "" });
  };

  return (
    <form className={`redeem${compact ? " redeem-compact" : ""}`} onSubmit={submit} noValidate>
      <label className="redeem-label" htmlFor="voucher-code">
        <Icon name="gift" size={18} /> Kodingiz bormi?
      </label>
      <div className="redeem-row">
        <input
          id="voucher-code"
          className="redeem-input"
          value={code}
          onChange={(e) => {
            setCode(formatVoucherInput(e.target.value));
            setError(null);
          }}
          placeholder="BOOK-XXXX-XXXX"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          maxLength={14}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "voucher-error" : undefined}
        />
        {user ? (
          <button type="submit" className="btn btn-primary" disabled={!valid || state === "busy"}>
            {state === "busy" ? "Tekshirilmoqda…" : "Faollashtirish"}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={loading} onClick={() => signInWithGoogle(`/premium?code=${encodeURIComponent(code)}#kod`)}>
            <Icon name="google" size={18} /> Kirib faollashtirish
          </button>
        )}
      </div>
      {error ? (
        <p className="redeem-error" id="voucher-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="tiny muted">Kod bir marta ishlatiladi va berilganidan keyin 7 kun amal qiladi.</p>
      )}
    </form>
  );
}
