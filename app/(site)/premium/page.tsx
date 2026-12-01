import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { PlayPremium } from "@/components/PlayPremium";
import { PremiumActions } from "@/components/PremiumActions";
import { WaitlistForm } from "@/components/WaitlistForm";
import { RedeemVoucher } from "@/components/premium/RedeemVoucher";
import { VoucherCheckout } from "@/components/premium/VoucherCheckout";
import { PAYMENTS_ENABLED, PREMIUM_PRICE_UZS, SUPPORT_TELEGRAM, formatUzs } from "@/lib/pricing";
import { isAppRequest } from "@/lib/platform-server";
import { isAIConfigured } from "@/lib/ai";

export const metadata: Metadata = {
  title: "Premium",
  description: "Bookly Premium: kengroq kutubxona, barcha mashqlar va ko‘proq AI tushuntirishlar. Shaffof narx va istalgan vaqtda bekor qilish.",
};

const ALL_FREE = ["Bir nechta to‘liq bepul dars", "O‘qish, tinglash va ikki tilli rejim", "Mashqlar (bepul darslarda)", "Kuniga 15 ta AI tushuntirish", "Progressni qurilmalararo saqlash"];
const ALL_PREMIUM = ["Butun kutubxona — har oy yangi darslar", "Barcha darslarda mashq va lug‘at", "Kuniga 100 ta AI tushuntirish", "Yangi darslarga birinchilardan kirish", "Mavzuli o‘quv to‘plamlari (tez orada)"];

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PremiumPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // In the Android app, Premium is sold through Google Play Billing only (Play payments policy):
  // no local-payment prices or wording, and the price comes from the Play Store. Vouchers bought on
  // the website can still be redeemed in the app.
  const inApp = await isAppRequest();
  const params = await searchParams;
  const voucherCheckout = !inApp && PAYMENTS_ENABLED;
  // Only promise AI explanations once they are switched on.
  const FREE = ALL_FREE.filter((f) => isAIConfigured || !f.includes("AI"));
  const PREMIUM = ALL_PREMIUM.filter((f) => isAIConfigured || !f.includes("AI"));
  return (
    <main id="main" className="container page">
      <header className="page-head center">
        <p className="eyebrow eyebrow-gold">Premium</p>
        <h1 className="page-title">Ko‘proq g‘oyalar. Ko‘proq amaliyot.</h1>
        <p className="page-lead">Bookly’ni avval bepul sinab ko‘ring. Foydali bo‘lsa — Premium bilan butun kutubxonani oching.</p>
      </header>

      <div className="plans">
        <article className="plan">
          <h2>Bepul</h2>
          <p className="plan-price">
            0 so‘m <small>doim</small>
          </p>
          <ul>
            {FREE.map((f) => (
              <li key={f}>
                <Icon name="check" size={18} /> {f}
              </li>
            ))}
          </ul>
        </article>
        <article className="plan plan-premium">
          <span className="plan-ribbon" aria-hidden />
          <h2>
            Premium {!voucherCheckout && <span className="badge badge-premium">Oylik</span>}
          </h2>
          <p className="plan-price">
            {inApp ? (
              <>
                Google Play orqali <small>oylik obuna</small>
              </>
            ) : PREMIUM_PRICE_UZS ? (
              <>
                {voucherCheckout && <small>oyiga </small>}
                {formatUzs(PREMIUM_PRICE_UZS)} <small>{voucherCheckout ? "dan" : "/ oy"}</small>
              </>
            ) : (
              <>
                Sinov narxi <small>tez orada e’lon qilinadi</small>
              </>
            )}
          </p>
          <ul>
            {PREMIUM.map((f) => (
              <li key={f}>
                <Icon name="check" size={18} /> {f}
              </li>
            ))}
          </ul>
          {inApp ? <PlayPremium /> : voucherCheckout ? <VoucherCheckout initialPlan={one(params.plan)} autoStart={one(params.go) === "1"} /> : <PremiumActions />}
        </article>
      </div>

      <section className="redeem-section" id="kod" aria-label="Kodni faollashtirish">
        <RedeemVoucher initialCode={one(params.code)} />
      </section>

      {!inApp && !voucherCheckout && (
      <section className="premium-waitlist" aria-labelledby="pw-title">
        <h2 className="h3" id="pw-title">
          Rasmiy ishga tushishni kutyapsizmi?
        </h2>
        <p className="muted">Bookly hozir beta. Email qoldiring — Premium va to‘liq kutubxona ochilganda xabar beramiz.</p>
        <WaitlistForm source="premium" compact />
      </section>
      )}

      <section className="terms" aria-labelledby="terms-title">
        <h2 className="h3" id="terms-title">
          Shaffof shartlar
        </h2>
        <div className="terms-grid">
          <div>
            <Icon name="sync" />
            <h3>Yangilanish</h3>
            <p>
              {inApp
                ? "Obuna har oy Google Play orqali avtomatik yangilanadi."
                : voucherCheckout
                  ? "Kartangizdan avtomatik pul yechilmaydi. Muddat tugagach, xohlasangiz bir bosishda uzaytirasiz."
                  : "Obuna har oy avtomatik yangilanadi. Yangilanishdan oldin eslatma yuboramiz."}
            </p>
          </div>
          <div>
            <Icon name="close" />
            <h3>Bekor qilish</h3>
            <p>
              {inApp
                ? "Google Play → Obunalar bo‘limida istalgan vaqtda bekor qiling — to‘langan davr oxirigacha Premium ishlayveradi."
                : voucherCheckout
                  ? "Bekor qiladigan obuna yo‘q: to‘langan muddat tugagach, Premium o‘zi to‘xtaydi."
                  : "Istalgan vaqtda bekor qiling — to‘langan davr oxirigacha Premium ishlayveradi."}
            </p>
          </div>
          <div>
            <Icon name="lock" />
            <h3>Xavfsiz to‘lov</h3>
            <p>
              {inApp
                ? "To‘lovni Google Play xavfsiz amalga oshiradi."
                : voucherCheckout
                  ? "Har bir to‘lov alohida chek kodi bilan qo‘lda tekshiriladi."
                  : "To‘lov mahalliy to‘lov tizimlari orqali amalga oshiriladi."}{" "}
              Karta ma’lumotlaringiz Bookly’da saqlanmaydi.
            </p>
          </div>
          <div>
            <Icon name="info" />
            <h3>Yordam</h3>
            <p>
              Savollar bo‘lsa,{" "}
              <a href={SUPPORT_TELEGRAM} target="_blank" rel="noreferrer">
                Telegram orqali
              </a>{" "}
              yozing — odatda bir kun ichida javob beramiz.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
