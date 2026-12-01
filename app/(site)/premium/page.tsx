import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PlayPremium } from "@/components/PlayPremium";
import { PremiumActions } from "@/components/PremiumActions";
import { RedeemVoucher } from "@/components/premium/RedeemVoucher";
import { VoucherCheckout } from "@/components/premium/VoucherCheckout";
import { isAIConfigured } from "@/lib/ai";
import { getCatalog } from "@/lib/content";
import { isAppRequest } from "@/lib/platform-server";
import { PAYMENTS_ENABLED, PREMIUM_PRICE_UZS, SUPPORT_TELEGRAM, formatUzs } from "@/lib/pricing";
import { getSupabaseServer, getViewer } from "@/lib/supabase/server";
import { formatDateUz } from "@/lib/voucher";

export const metadata: Metadata = {
  title: "Premium",
  description: "Bookly Premium: barcha kitoblar, har darsda mashq, internetsiz tinglash va har oy yangi kitoblar. Bir martalik to‘lov, avtomatik yechib olinmaydi.",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function premiumUntil(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const supabase = await getSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase
    .from("subscriptions")
    .select("current_period_end")
    .eq("user_id", userId)
    .in("status", ["active", "trialing"])
    .order("current_period_end", { ascending: false, nullsFirst: true })
    .limit(1)
    .maybeSingle();
  return (data?.current_period_end as string | null) ?? null;
}

export default async function PremiumPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // In the Android app, Premium is sold through Google Play Billing only (Play payments policy):
  // no local-payment prices or wording. Vouchers bought on the website can still be redeemed in the app.
  const [inApp, params, catalog, viewer] = await Promise.all([isAppRequest(), searchParams, getCatalog(), getViewer()]);
  const until = viewer.isPremium ? await premiumUntil(viewer.userId) : null;
  const voucherCheckout = !inApp && PAYMENTS_ENABLED;
  const total = catalog.length;
  const free = catalog.filter((s) => s.isFree).length;

  const BENEFITS = [
    { icon: "library", title: `Barcha ${total} ta kitob`, text: `Bepul ${free} ta o‘rniga — butun kutubxona va har oy yangi kitoblar.` },
    { icon: "target", title: "Har darsda mashq", text: "Savollar, yangi so‘zlar va bugun qo‘llasa bo‘ladigan topshiriq." },
    { icon: "download", title: "Internetsiz tinglash", text: "Kitobni yuklab oling — yo‘lda, metroda, internetsiz tinglang." },
    ...(isAIConfigured ? [{ icon: "sparkle", title: "AI tushuntirish", text: "Qiyin jumlani o‘zbekcha tushuntirib beradi — kuniga 100 tagacha." }] : []),
  ];

  const COMPARE: [string, string, string][] = [
    ["Kitoblar", `${free} ta`, `Hammasi · ${total} ta`],
    ["Inglizcha audio + o‘zbekcha tarjima", "✓", "✓"],
    ["Mashq va yangi so‘zlar", "Bepul kitoblarda", "Har kitobda"],
    ["Internetsiz tinglash", "Bepul kitoblarda", "Har kitobda"],
    ["Yangi kitoblar", "—", "Har oy"],
    ["Bugun: halqalar va reja", "✓", "✓"],
    ["Navbatdagi kitoblar", "3 ta", "Cheksiz"],
    ["Hafta yakuni rasmi", "Suv belgisi bilan", "Suv belgisiz"],
  ];

  const checkout = inApp ? (
    <PlayPremium />
  ) : voucherCheckout ? (
    <VoucherCheckout initialPlan={one(params.plan)} autoStart={one(params.go) === "1"} />
  ) : (
    <PremiumActions />
  );

  return (
    <main id="main" className="container page premium-page">
      {viewer.isPremium ? (
        <section className="premium-active" aria-labelledby="pa-title">
          <span className="pa-medal" aria-hidden>
            <Icon name="star" size={30} />
          </span>
          <div className="pa-copy">
            <p className="pa-kicker">Premium faol</p>
            <h1 className="pa-title" id="pa-title">
              Butun kutubxona sizniki
            </h1>
            <p className="pa-sub">
              {until ? <>{formatDateUz(until)} gacha · </> : null}
              {total} ta kitob ochiq
            </p>
          </div>
          <Link href="/library" className="btn btn-gold btn-lg">
            Kutubxonaga o‘tish <Icon name="arrow" />
          </Link>
        </section>
      ) : (
        <header className="premium-head">
          <p className="pa-kicker">
            <Icon name="star" size={16} /> Bookly Premium
          </p>
          <h1 className="page-title">Butun kutubxona. Bitta to‘lov.</h1>
          <p className="page-lead">
            Barcha kitoblar, har darsda mashq va har oy yangi kitoblar.
            {voucherCheckout && PREMIUM_PRICE_UZS ? <> Oyiga {formatUzs(PREMIUM_PRICE_UZS)}dan.</> : null}
          </p>
        </header>
      )}

      <div className="premium-grid">
        <section className="premium-benefits" aria-labelledby="pb-title">
          <h2 className="h3" id="pb-title">
            {viewer.isPremium ? "Sizda bor" : "Premium bilan"}
          </h2>
          <ul>
            {BENEFITS.map((b) => (
              <li key={b.title}>
                <span className="pb-icon" aria-hidden>
                  <Icon name={b.icon} size={20} />
                </span>
                <div>
                  <strong>{b.title}</strong>
                  <p>{b.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <article className="plan-card" id="pay" aria-label={viewer.isPremium ? "Muddatni uzaytirish" : "Rejani tanlang"}>
          <h2 className="h3">{viewer.isPremium ? "Muddatni uzaytirish" : "Rejani tanlang"}</h2>
          {checkout}
        </article>
      </div>

      {!viewer.isPremium && (
        <section className="compare" aria-labelledby="cmp-title">
          <h2 className="h3" id="cmp-title">
            Bepul va Premium
          </h2>
          <div className="compare-table" role="table">
            <div className="compare-row compare-headrow" role="row">
              <span role="columnheader" />
              <span role="columnheader">Bepul</span>
              <span role="columnheader" className="is-premium">
                <Icon name="star" size={14} /> Premium
              </span>
            </div>
            {COMPARE.map(([label, a, b]) => (
              <div className="compare-row" role="row" key={label}>
                <span role="rowheader">{label}</span>
                <span role="cell">{a}</span>
                <span role="cell" className="is-premium">
                  {b}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="redeem-section" id="kod" aria-label="Kodni faollashtirish">
        <RedeemVoucher initialCode={one(params.code)} />
      </section>

      <section className="terms" aria-labelledby="terms-title">
        <h2 className="h3" id="terms-title">
          Shartlar
        </h2>
        <div className="terms-grid terms-3">
          <div>
            <Icon name="sync" />
            <h3>{inApp ? "Obuna" : "Avtomatik to‘lov yo‘q"}</h3>
            <p>
              {inApp
                ? "Google Play orqali oylik obuna. Google Play → Obunalar bo‘limida istalgan vaqt bekor qilasiz."
                : "Bir martalik to‘lov. Muddat tugagach Premium o‘zi to‘xtaydi — xohlasangiz uzaytirasiz."}
            </p>
          </div>
          <div>
            <Icon name="lock" />
            <h3>Xavfsiz</h3>
            <p>{inApp ? "To‘lovni Google Play amalga oshiradi." : "Har bir to‘lov alohida chek kodi bilan tekshiriladi."} Karta ma’lumotlaringiz Bookly’da saqlanmaydi.</p>
          </div>
          <div>
            <Icon name="telegram" />
            <h3>Yordam</h3>
            <p>
              Savol bo‘lsa,{" "}
              <a href={SUPPORT_TELEGRAM} target="_blank" rel="noreferrer">
                Telegram’da yozing
              </a>
              . Odatda bir kun ichida javob beramiz.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
