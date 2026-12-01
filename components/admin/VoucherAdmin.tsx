"use client";
// Payments & vouchers. The admin receives a check code (BK-XXXXXX) on Telegram, finds the order here
// and presses "Tasdiqlash": a single-use voucher is minted and redeemed for the buyer at once, so
// their Premium opens without typing anything. Gift / promo codes are made in the "Vaucherlar" tab.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { CopyButton } from "@/components/premium/CopyButton";
import { formatUzs } from "@/lib/pricing";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { VOUCHER_STATUS_LABEL, formatDateUz, monthsLabel, voucherStatus, type Voucher, type VoucherOrder, type VoucherStatus } from "@/lib/voucher";

type Tab = "orders" | "vouchers";
type OrderFilter = "pending" | "all";
type VoucherFilter = "all" | VoucherStatus;

const ORDER_STATUS_LABEL: Record<VoucherOrder["status"], string> = {
  pending: "Kutilmoqda",
  approved: "Tasdiqlangan",
  rejected: "Rad etilgan",
  cancelled: "Bekor qilingan",
};

function ago(iso: string): string {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "hozirgina";
  if (m < 60) return `${m} daqiqa oldin`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} soat oldin`;
  return `${Math.round(h / 24)} kun oldin`;
}

function dateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
}

interface Approved {
  orderCode: string;
  voucher_code: string;
  premium_until: string;
  email: string | null;
  months: number;
}

export function VoucherAdmin() {
  const supabase = getSupabaseBrowser();
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<VoucherOrder[] | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[] | null>(null);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("pending");
  const [voucherFilter, setVoucherFilter] = useState<VoucherFilter>("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approved, setApproved] = useState<Approved | null>(null);

  // generator
  const [genMonths, setGenMonths] = useState(1);
  const [genCount, setGenCount] = useState(1);
  const [genDays, setGenDays] = useState(7);
  const [genNote, setGenNote] = useState("");
  const [created, setCreated] = useState<Voucher[]>([]);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [o, v] = await Promise.all([
      supabase.from("voucher_orders").select("*").order("created_at", { ascending: false }).limit(300),
      supabase.from("vouchers").select("*").order("created_at", { ascending: false }).limit(500),
    ]);
    const err = o.error ?? v.error;
    if (err) {
      setError(/voucher|relation|schema cache/i.test(err.message) ? "To‘lovlar uchun 0005_vouchers.sql migratsiyasini Supabase’da ishga tushiring." : err.message);
      setOrders([]);
      setVouchers([]);
      return;
    }
    setOrders(o.data as VoucherOrder[]);
    setVouchers(v.data as Voucher[]);
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  // New payments arrive while the admin is on Telegram: refresh every 20 s and on return to the tab.
  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && void load();
    const t = setInterval(refresh, 20000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const stats = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const since = monthStart.getTime();
    const list = orders ?? [];
    const vs = vouchers ?? [];
    return {
      pending: list.filter((o) => o.status === "pending").length,
      revenue: list.filter((o) => o.status === "approved" && o.decided_at && Date.parse(o.decided_at) >= since).reduce((s, o) => s + o.amount_uzs, 0),
      sales: list.filter((o) => o.status === "approved" && o.decided_at && Date.parse(o.decided_at) >= since).length,
      active: vs.filter((v) => voucherStatus(v) === "active").length,
    };
  }, [orders, vouchers]);

  if (!supabase) return null;

  const q = query.trim().toLowerCase().replace(/\s/g, "");
  const shownOrders = (orders ?? []).filter((o) => {
    if (q) return o.code.toLowerCase().replace(/-/g, "").includes(q.replace(/-/g, "")) || (o.email ?? "").toLowerCase().includes(q);
    return orderFilter === "all" || o.status === "pending";
  });
  const shownVouchers = (vouchers ?? []).filter((v) => {
    if (q && !(v.code.toLowerCase().replace(/-/g, "").includes(q.replace(/-/g, "")) || (v.redeemed_email ?? "").toLowerCase().includes(q) || (v.note ?? "").toLowerCase().includes(q))) return false;
    return voucherFilter === "all" || voucherStatus(v) === voucherFilter;
  });
  const voucherCounts = (vouchers ?? []).reduce<Record<string, number>>((acc, v) => {
    const s = voucherStatus(v);
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});

  const approve = async (o: VoucherOrder) => {
    if (!window.confirm(`${o.code} · ${formatUzs(o.amount_uzs)} · ${monthsLabel(o.months)}\n\nPul kartaga tushganini tekshirdingizmi? Tasdiqlansa, ${o.email ?? "xaridor"} uchun Premium darhol yoqiladi.`)) return;
    setBusy(o.id);
    setError(null);
    const { data, error } = await supabase.rpc("admin_approve_order", { p_id: o.id });
    setBusy(null);
    if (error) return setError(error.message.includes("already_approved") ? "Bu buyurtma allaqachon tasdiqlangan." : error.message);
    setApproved({ orderCode: o.code, ...(data as Omit<Approved, "orderCode">) });
    void load();
  };

  const reject = async (o: VoucherOrder) => {
    const note = window.prompt(`${o.code} rad etilsin. Sabab (xaridor ko‘radi, ixtiyoriy):`, "To‘lov topilmadi");
    if (note === null) return;
    setBusy(o.id);
    setError(null);
    const { error } = await supabase.rpc("admin_reject_order", { p_id: o.id, p_note: note });
    setBusy(null);
    if (error) return setError(error.message);
    void load();
  };

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("gen");
    setError(null);
    const { data, error } = await supabase.rpc("admin_create_vouchers", { p_months: genMonths, p_count: genCount, p_note: genNote, p_valid_days: genDays });
    setBusy(null);
    if (error) return setError(error.message);
    setCreated(data as Voucher[]);
    void load();
  };

  const revoke = async (v: Voucher) => {
    if (!window.confirm(`${v.code} bekor qilinsinmi? Uni endi hech kim faollashtira olmaydi.`)) return;
    setBusy(v.id);
    const { error } = await supabase.rpc("admin_revoke_voucher", { p_id: v.id });
    setBusy(null);
    if (error) return setError(error.message);
    void load();
  };

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const giftMessage = (v: Voucher) =>
    `🎁 Bookly Premium kodi: ${v.code}\n${monthsLabel(v.months)} Premium. Faollashtirish: ${origin}/premium?code=${v.code}\nKod ${formatDateUz(v.expires_at)} gacha amal qiladi.`;
  const replyMessage = (a: Approved) =>
    `✅ To‘lovingiz tasdiqlandi!\nBookly Premium ${formatDateUz(a.premium_until)} gacha faol (${monthsLabel(a.months)}).\nIlova yoki saytni yangilang — butun kutubxona ochiq.\nChek: ${a.orderCode} · Vaucher: ${a.voucher_code}`;

  return (
    <section className="voucher-admin" aria-labelledby="va-title">
      <div className="va-head">
        <h2 className="h3" id="va-title">
          <Icon name="card" /> To‘lovlar va vaucherlar
        </h2>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => void load()}>
          <Icon name="sync" size={16} /> Yangilash
        </button>
      </div>

      <div className="stats va-stats">
        <div className={`stat${stats.pending ? " stat-alert" : ""}`}>
          <strong>{orders ? stats.pending : "…"}</strong>
          <span>Tasdiq kutmoqda</span>
        </div>
        <div className="stat">
          <strong>{orders ? formatUzs(stats.revenue).replace(" so‘m", "") : "…"}</strong>
          <span>Bu oy tushum (so‘m)</span>
        </div>
        <div className="stat">
          <strong>{orders ? stats.sales : "…"}</strong>
          <span>Bu oy sotuv</span>
        </div>
        <div className="stat">
          <strong>{vouchers ? stats.active : "…"}</strong>
          <span>Faol vaucherlar</span>
        </div>
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {approved && (
        <div className="va-approved" role="status">
          <div>
            <strong>
              <Icon name="check" size={18} /> {approved.orderCode} tasdiqlandi
            </strong>
            <p className="small">
              {approved.email ?? "Xaridor"} uchun Premium {formatDateUz(approved.premium_until)} gacha yoqildi. Vaucher <code>{approved.voucher_code}</code> unga avtomatik biriktirildi.
            </p>
          </div>
          <div className="va-approved-actions">
            <CopyButton value={replyMessage(approved)} label="Telegram javobini nusxalash" className="btn btn-primary btn-sm" />
            <button type="button" className="icon-btn sm" aria-label="Yopish" onClick={() => setApproved(null)}>
              <Icon name="close" />
            </button>
          </div>
        </div>
      )}

      <div className="va-toolbar">
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "orders"} className={tab === "orders" ? "is-on" : ""} onClick={() => setTab("orders")}>
            To‘lovlar {stats.pending > 0 && <span className="chip-count">{stats.pending}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === "vouchers"} className={tab === "vouchers" ? "is-on" : ""} onClick={() => setTab("vouchers")}>
            Vaucherlar
          </button>
        </div>
        <label className="search va-search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tab === "orders" ? "Chek kodi (BK-…) yoki email" : "Kod, email yoki izoh"} aria-label="Qidirish" />
        </label>
      </div>

      {tab === "orders" ? (
        <>
          {!q && (
            <div className="chips">
              <button type="button" className={`chip${orderFilter === "pending" ? " is-on" : ""}`} onClick={() => setOrderFilter("pending")}>
                Kutilayotganlar <span className="chip-count">{stats.pending}</span>
              </button>
              <button type="button" className={`chip${orderFilter === "all" ? " is-on" : ""}`} onClick={() => setOrderFilter("all")}>
                Barchasi
              </button>
            </div>
          )}
          {orders === null ? (
            <p className="muted">
              <span className="dot-pulse" /> Yuklanmoqda…
            </p>
          ) : shownOrders.length === 0 ? (
            <p className="muted va-empty">{q ? "Bu kod bo‘yicha buyurtma topilmadi." : orderFilter === "pending" ? "Tasdiq kutayotgan to‘lov yo‘q. 🎉" : "Hali buyurtma yo‘q."}</p>
          ) : (
            <ul className="va-orders">
              {shownOrders.map((o) => (
                <li key={o.id} className={`va-order is-${o.status}`}>
                  <div className="va-order-main">
                    <span className="va-code">{o.code}</span>
                    <span className="va-amount">{formatUzs(o.amount_uzs)}</span>
                    <span className="badge">{monthsLabel(o.months)}</span>
                  </div>
                  <div className="va-order-meta small muted">
                    {o.email ?? "—"} · {ago(o.created_at)}
                    {o.status !== "pending" && (
                      <>
                        {" "}
                        · <span className={`va-status is-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span>
                        {o.admin_note && ` — ${o.admin_note}`}
                      </>
                    )}
                  </div>
                  {o.status === "pending" && (
                    <div className="va-order-actions">
                      <button type="button" className="btn btn-primary btn-sm" disabled={busy === o.id} onClick={() => approve(o)}>
                        <Icon name="check" size={16} /> {busy === o.id ? "…" : "Tasdiqlash"}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy === o.id} onClick={() => reject(o)}>
                        Rad etish
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <form className="panel va-gen" onSubmit={generate}>
            <h3 className="h4">
              <Icon name="gift" /> Vaucher yaratish
            </h3>
            <div className="va-gen-grid">
              <label className="field">
                <span className="field-label">Muddat</span>
                <select value={genMonths} onChange={(e) => setGenMonths(Number(e.target.value))}>
                  <option value={1}>1 oy</option>
                  <option value={3}>3 oy</option>
                  <option value={12}>12 oy</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Soni</span>
                <input type="number" min={1} max={100} value={genCount} onChange={(e) => setGenCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} />
              </label>
              <label className="field">
                <span className="field-label">Amal qilish (kun)</span>
                <input type="number" min={1} max={365} value={genDays} onChange={(e) => setGenDays(Math.max(1, Math.min(365, Number(e.target.value) || 7)))} />
              </label>
              <label className="field">
                <span className="field-label">Izoh</span>
                <input value={genNote} onChange={(e) => setGenNote(e.target.value)} placeholder="Masalan: sovg‘a, konkurs" maxLength={120} />
              </label>
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy === "gen"}>
              <Icon name="plus" size={18} /> {busy === "gen" ? "Yaratilmoqda…" : `${genCount} ta kod yaratish`}
            </button>
            {created.length > 0 && (
              <div className="va-created">
                <div className="va-created-head">
                  <strong>Yangi kodlar</strong>
                  <CopyButton value={created.map((v) => v.code).join("\n")} label="Barchasini nusxalash" />
                </div>
                <ul>
                  {created.map((v) => (
                    <li key={v.id}>
                      <code>{v.code}</code>
                      <CopyButton value={giftMessage(v)} label="Xabar" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>

          <div className="chips">
            {(["all", "active", "used", "expired", "revoked"] as const).map((f) => (
              <button key={f} type="button" className={`chip${voucherFilter === f ? " is-on" : ""}`} onClick={() => setVoucherFilter(f)}>
                {f === "all" ? "Barchasi" : VOUCHER_STATUS_LABEL[f]} <span className="chip-count">{f === "all" ? (vouchers?.length ?? 0) : (voucherCounts[f] ?? 0)}</span>
              </button>
            ))}
          </div>

          {vouchers === null ? (
            <p className="muted">
              <span className="dot-pulse" /> Yuklanmoqda…
            </p>
          ) : shownVouchers.length === 0 ? (
            <p className="muted va-empty">Vaucher topilmadi.</p>
          ) : (
            <div className="table-wrap">
              <table className="table va-table">
                <thead>
                  <tr>
                    <th>Kod</th>
                    <th>Holat</th>
                    <th>Muddat</th>
                    <th>Kim ishlatdi</th>
                    <th>Yaratilgan / amal qiladi</th>
                    <th aria-label="Amallar" />
                  </tr>
                </thead>
                <tbody>
                  {shownVouchers.map((v) => {
                    const s = voucherStatus(v);
                    return (
                      <tr key={v.id}>
                        <td>
                          <code>{v.code}</code>
                          {v.note && <small>{v.note}</small>}
                        </td>
                        <td>
                          <span className={`va-status is-${s}`}>{VOUCHER_STATUS_LABEL[s]}</span>
                        </td>
                        <td>{monthsLabel(v.months)}</td>
                        <td>
                          {v.redeemed_email ?? (v.redeemed_by ? "—" : "")}
                          {v.redeemed_at && <small>{dateTime(v.redeemed_at)}</small>}
                        </td>
                        <td>
                          {dateTime(v.created_at)}
                          <small>{s === "active" ? `${dateTime(v.expires_at)} gacha` : ""}</small>
                        </td>
                        <td className="va-row-actions">
                          {s === "active" && (
                            <>
                              <CopyButton value={giftMessage(v)} label="Xabar" />
                              <button type="button" className="link-btn danger" disabled={busy === v.id} onClick={() => revoke(v)}>
                                Bekor qilish
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
