"use client";
// Website checkout: pick a plan → transfer to the card → send the check code to Telegram → the admin
// approves → Premium switches on right here (the page polls the order while it is open).
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Icon } from "@/components/Icon";
import { haptic } from "@/lib/native/haptics";
import { DEFAULT_PLAN, PAYMENT_CARD, PAYMENT_CARD_HOLDER, PAYMENT_TELEGRAM, PLANS, formatCard, formatNumber, formatUzs, planById, type PlanId } from "@/lib/pricing";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { formatDateUz, monthsLabel, telegramLink, type VoucherOrder } from "@/lib/voucher";
import { CopyButton } from "./CopyButton";
import { PremiumWelcome } from "./PremiumWelcome";

const SENT_KEY = "bookly:order-sent";

function readSent(id: string): boolean {
  try {
    return localStorage.getItem(SENT_KEY) === id;
  } catch {
    return false;
  }
}
function writeSent(id: string) {
  try {
    localStorage.setItem(SENT_KEY, id);
  } catch {
    /* private mode: the step simply isn't remembered */
  }
}

export function VoucherCheckout({ initialPlan, autoStart = false }: { initialPlan?: string; autoStart?: boolean }) {
  const { enabled, user, isPremium, loading, signInWithGoogle, refreshEntitlements } = useAuth();
  const supabase = getSupabaseBrowser();
  const [plan, setPlan] = useState<PlanId | undefined>(() => (initialPlan && planById(initialPlan) ? (initialPlan as PlanId) : DEFAULT_PLAN));
  const [order, setOrder] = useState<VoucherOrder | null>(null);
  const [checked, setChecked] = useState(false);
  const [premiumUntil, setPremiumUntil] = useState<string | null>(null);
  const [extending, setExtending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [approved, setApproved] = useState<{ months: number; until: string | null } | null>(null);
  const autoStarted = useRef(false);

  const loadUntil = useCallback(async () => {
    if (!supabase || !user) return null;
    const { data } = await supabase
      .from("subscriptions")
      .select("current_period_end")
      .eq("user_id", user.id)
      .in("status", ["active", "trialing"])
      .order("current_period_end", { ascending: false, nullsFirst: true })
      .limit(1)
      .maybeSingle();
    const until = (data?.current_period_end as string | null) ?? null;
    setPremiumUntil(until);
    return until;
  }, [supabase, user]);

  // The learner's open order (or one rejected in the last day, so they see why).
  useEffect(() => {
    if (!supabase || !user) {
      setChecked(!loading);
      return;
    }
    let active = true;
    (async () => {
      const since = new Date(Date.now() - 3 * 864e5).toISOString();
      const { data } = await supabase
        .from("voucher_orders")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["pending", "rejected"])
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!active) return;
      const o = data as VoucherOrder | null;
      const recentReject = o?.status === "rejected" && o.decided_at && Date.now() - Date.parse(o.decided_at) < 864e5;
      if (o && (o.status === "pending" || recentReject)) {
        setOrder(o);
        setSent(readSent(o.id));
      }
      setChecked(true);
    })();
    void loadUntil();
    return () => {
      active = false;
    };
  }, [supabase, user, loading, loadUntil]);

  // While an order is waiting, check it every few seconds and as soon as the tab is visible again
  // (the learner is usually coming back from Telegram).
  useEffect(() => {
    if (!supabase || order?.status !== "pending") return;
    let stopped = false;
    const poll = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      const { data } = await supabase.from("voucher_orders").select("*").eq("id", order.id).maybeSingle();
      const o = data as VoucherOrder | null;
      if (!o || stopped || o.status === "pending") return;
      if (o.status === "approved") {
        await refreshEntitlements();
        const until = await loadUntil();
        track("purchase_complete", undefined, { method: "voucher", plan: o.plan });
        setApproved({ months: o.months, until });
        setOrder(null);
        setExtending(false);
      } else {
        setOrder(o);
      }
    };
    const t = setInterval(poll, 6000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [supabase, order, refreshEntitlements, loadUntil]);

  const start = useCallback(async () => {
    if (!plan) return;
    haptic("medium");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/vouchers/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.order) {
      haptic("error");
      return setError(json.error ?? "Buyurtma yaratib bo‘lmadi. Qayta urinib ko‘ring.");
    }
    track("voucher_order", undefined, { plan });
    const o = json.order as VoucherOrder;
    setOrder(o);
    setSent(readSent(o.id));
    requestAnimationFrame(() => document.getElementById("pay")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [plan]);

  // Signed in from the "Kirib davom etish" button: go straight to the payment step.
  useEffect(() => {
    if (!autoStart || autoStarted.current || !checked || !user || order || isPremium) return;
    if (!initialPlan || !planById(initialPlan)) return;
    autoStarted.current = true;
    window.history.replaceState(null, "", "/premium");
    void start();
  }, [autoStart, checked, user, order, isPremium, initialPlan, start]);

  const cancel = async () => {
    if (!supabase || !order) return;
    if (order.status === "pending") await supabase.rpc("cancel_my_voucher_order", { p_id: order.id });
    setOrder(null);
    setSent(false);
  };

  if (!enabled) return <p className="alert alert-info">Demo rejim: to‘lovlar Supabase ulanganidan keyin ishlaydi.</p>;
  if (approved) return <PremiumWelcome months={approved.months} until={approved.until} />;
  if (loading || (user && !checked)) return <div className="checkout-skeleton" aria-busy="true" />;

  // ── an order is open: payment instructions ─────────────────────────────
  if (order?.status === "pending") {
    const p = planById(order.plan);
    const message = [
      "Assalomu alaykum! Bookly Premium uchun to‘lov qildim.",
      `Chek kodi: ${order.code}`,
      `Reja: ${monthsLabel(order.months)} — ${formatUzs(order.amount_uzs)}`,
      order.email ? `Hisob: ${order.email}` : null,
      "To‘lov skrinshotini biriktiraman 👇",
    ]
      .filter(Boolean)
      .join("\n");
    return (
      <div className="pay" id="pay">
        <div className="pay-head">
          <div>
            <span className="pay-eyebrow">Buyurtma</span>
            <span className="pay-code">{order.code}</span>
          </div>
          <div className="pay-total">
            <span className="pay-eyebrow">{p?.label ?? monthsLabel(order.months)}</span>
            <strong>{formatUzs(order.amount_uzs)}</strong>
          </div>
        </div>

        <ol className="pay-steps">
          <li className={`pay-step${sent ? " is-done" : " is-current"}`}>
            <span className="pay-num" aria-hidden>
              {sent ? <Icon name="check" size={16} /> : 1}
            </span>
            <div className="pay-body">
              <h3>Kartaga {formatUzs(order.amount_uzs)} o‘tkazing</h3>
              <div className="pay-card">
                <div className="pay-card-top">
                  <span className="pay-chip" aria-hidden />
                  <Icon name="card" size={22} />
                </div>
                <div className="pay-card-number">{formatCard(PAYMENT_CARD)}</div>
                {PAYMENT_CARD_HOLDER && <div className="pay-card-holder">{PAYMENT_CARD_HOLDER}</div>}
              </div>
              <div className="pay-copy-row">
                <CopyButton value={PAYMENT_CARD} label="Karta raqami" />
                <CopyButton value={String(order.amount_uzs)} label={`Summa · ${formatNumber(order.amount_uzs)}`} />
              </div>
              <p className="tiny muted">Click, Payme, Uzum yoki bank ilovangiz orqali. Aynan shu summani o‘tkazing — shunda tezroq tasdiqlaymiz.</p>
            </div>
          </li>

          <li className={`pay-step${sent ? " is-done" : ""}`}>
            <span className="pay-num" aria-hidden>
              {sent ? <Icon name="check" size={16} /> : 2}
            </span>
            <div className="pay-body">
              <h3>Chekni Telegram’da yuboring</h3>
              <a
                className="btn btn-telegram btn-lg btn-block"
                href={telegramLink(PAYMENT_TELEGRAM, message)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  haptic("medium");
                  writeSent(order.id);
                  setSent(true);
                }}
              >
                <Icon name="telegram" /> Telegram’da yuborish
              </a>
              <p className="tiny muted">
                Xabar tayyor holda ochiladi — faqat to‘lov skrinshotini biriktiring. Ochilmasa, <strong>@{PAYMENT_TELEGRAM}</strong> ga kodni yuboring:{" "}
                <CopyButton value={order.code} label={order.code} className="copy-inline" />
              </p>
            </div>
          </li>

          <li className={`pay-step${sent ? " is-current" : ""}`}>
            <span className="pay-num" aria-hidden>
              3
            </span>
            <div className="pay-body">
              <h3>Premium avtomatik yoqiladi</h3>
              <p className="pay-wait">
                {sent && <span className="dot-pulse" aria-hidden />}
                {sent ? "To‘lovingiz tekshirilmoqda. Tasdiqlangach shu sahifada Premium ochiladi — sahifani yopsangiz ham bo‘ladi." : "Admin to‘lovni tasdiqlagach, Premium hisobingizda darhol ochiladi."}
              </p>
            </div>
          </li>
        </ol>

        <button type="button" className="link-btn center-block" onClick={cancel}>
          Rejani o‘zgartirish
        </button>
      </div>
    );
  }

  // ── already Premium ─────────────────────────────────────────────────────
  if (isPremium && !extending)
    return (
      <div className="premium-owned">
        <div className="premium-status">
          <Icon name="star" />
          <span>{premiumUntil ? <>Premium {formatDateUz(premiumUntil)} gacha faol. Rahmat!</> : "Siz Premium a’zosiz. Rahmat!"}</span>
        </div>
        <button type="button" className="btn btn-soft btn-block" onClick={() => setExtending(true)}>
          Muddatni uzaytirish
        </button>
      </div>
    );

  // ── choose a plan ───────────────────────────────────────────────────────
  const selected = plan ? planById(plan) : undefined;
  return (
    <div className="checkout">
      {order?.status === "rejected" && (
        <p className="alert" role="alert">
          {order.code} buyurtmasi tasdiqlanmadi{order.admin_note ? `: ${order.admin_note}` : "."} Savol bo‘lsa, Telegram’da yozing.
        </p>
      )}
      {isPremium && <p className="tiny muted">Yangi muddat hozirgi Premium tugaydigan kundan boshlab qo‘shiladi.</p>}

      <div className="plan-picker" role="radiogroup" aria-label="Rejani tanlang">
        {PLANS.map((p) => {
          const on = p.id === plan;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={`plan-option${on ? " is-on" : ""}`}
              onClick={() => {
                haptic("select");
                setPlan(p.id);
              }}
            >
              <span className="po-radio" aria-hidden />
              <span className="po-main">
                <strong>{p.label}</strong>
                {p.months > 1 && <small>{formatUzs(Math.round(p.priceUzs / p.months))} / oy</small>}
              </span>
              {p.tag && <span className="po-tag">{p.tag}</span>}
              <span className="po-price">{formatUzs(p.priceUzs)}</span>
            </button>
          );
        })}
      </div>

      <ul className="how-strip" aria-label="Qanday ishlaydi">
        <li>
          <Icon name="card" size={18} /> Kartaga o‘tkazma
        </li>
        <li>
          <Icon name="telegram" size={18} /> Chek Telegram’ga
        </li>
        <li>
          <Icon name="star" size={18} /> Premium ochiladi
        </li>
      </ul>

      {user ? (
        <button type="button" className="btn btn-gold btn-lg btn-block" disabled={!selected || busy} onClick={start}>
          {busy ? "Tayyorlanmoqda…" : selected ? <>Davom etish · {formatUzs(selected.priceUzs)}</> : "Rejani tanlang"}
        </button>
      ) : (
        <button type="button" className="btn btn-gold btn-lg btn-block" disabled={loading || !selected} onClick={() => signInWithGoogle(`/premium?plan=${plan}&go=1`)}>
          <Icon name="google" /> Kirish va davom etish
        </button>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <p className="tiny muted center">Bir martalik to‘lov — kartangizdan avtomatik pul yechilmaydi.</p>
      {!isPremium && (
        <Link href="/library" className="link-btn center-block">
          Avval bepul darslarni sinab ko‘raman
        </Link>
      )}
    </div>
  );
}
