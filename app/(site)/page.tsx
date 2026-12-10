import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SummaryCard } from "@/components/SummaryCard";
import { CoverFan } from "@/components/landing/CoverFan";
import { FeaturedBook } from "@/components/FeaturedBook";
import { getCatalog, getFeatured } from "@/lib/content";
import { PAYMENTS_ENABLED, PREMIUM_PRICE_UZS, formatUzs } from "@/lib/pricing";

const STEPS = [
  { icon: "library", title: "Kitob tanlang", text: "Odatlar, pul, muloqot, biznes — dunyo bo‘ylab o‘qilgan kitoblar." },
  { icon: "headphones", title: "Tinglang va o‘qing", text: "Inglizcha yoki o‘zbekcha — tilni o‘zingiz tanlaysiz. Jumlani bosing — tarjimasi chiqadi." },
  { icon: "target", title: "Qo‘llang", text: "3 ta savol, yangi so‘zlar va bugun bajarsa bo‘ladigan bitta topshiriq." },
];

export default async function HomePage() {
  const [catalog, featured] = await Promise.all([getCatalog(), getFeatured()]);
  const free = catalog.filter((s) => s.isFree);
  const firstFree = free[0];
  // Hero: covers with artwork first, free ones before premium.
  const heroBooks = [...catalog].sort((a, b) => Number(Boolean(b.coverImage)) - Number(Boolean(a.coverImage)) || Number(b.isFree) - Number(a.isFree)).slice(0, 3);
  const startHref = firstFree ? `/s/${firstFree.slug}/learn` : "/library";
  const price = PAYMENTS_ENABLED && PREMIUM_PRICE_UZS ? PREMIUM_PRICE_UZS : null;

  const FAQ = [
    { q: "Bu kitobni o‘qish o‘rnini bosadimi?", a: "Yo‘q. Bookly kitobning asosiy g‘oyalarini tushuntiradi va amalda qo‘llashga yordam beradi. Yoqqan kitobni keyin to‘liq o‘qing." },
    { q: "Ingliz tilim kuchsiz. Mos keladimi?", a: "Ha. Darsni to‘liq o‘zbekcha o‘qish va tinglash mumkin. Inglizcha rejimda jumlani bossangiz, tarjimasi chiqadi; audioni sekinlashtirish va qayta tinglash ham bor." },
    {
      q: "Nima bepul?",
      a: `${free.length} ta kitob to‘liq bepul — Google bilan bir bosishda kirasiz va boshlaysiz. Premium butun kutubxonani ochadi.`,
    },
    {
      q: "Premium qanday to‘lanadi?",
      a: PAYMENTS_ENABLED
        ? "Kartaga o‘tkazma orqali, bir martalik to‘lov. Kartangizdan avtomatik pul yechilmaydi — muddat tugagach, xohlasangiz uzaytirasiz."
        : "Narx va shartlar to‘lovdan oldin aniq ko‘rsatiladi.",
    },
  ];

  return (
    <main id="main">
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title">
              Dunyo bestsellerlari. <span className="hl">10&nbsp;daqiqada.</span>
            </h1>
            <p className="hero-sub">Mashhur kitoblarning asosiy g‘oyalarini inglizcha yoki o‘zbekcha tinglang va o‘qing. Tushunmagan jumlani bosing — tarjimasi chiqadi.</p>
            <div className="hero-ctas">
              <Link href={startHref} className="btn btn-primary btn-lg">
                <Icon name="play" /> Bepul boshlash
              </Link>
              <Link href="/library" className="btn btn-ghost btn-lg">
                Kutubxona
              </Link>
            </div>
            <ul className="hero-trust">
              <li>
                <Icon name="book" size={16} /> {catalog.length} ta kitob
              </li>
              <li>
                <Icon name="check" size={16} /> {free.length} tasi bepul
              </li>
              <li>
                <Icon name="google" size={16} /> Google bilan 1 bosishda
              </li>
            </ul>
          </div>
          <div className="hero-art">
            <CoverFan books={heroBooks} />
          </div>
        </div>
      </section>

      {featured && (
        <section className="section section-tight">
          <div className="container">
            <FeaturedBook book={featured.book} settings={featured.settings} />
          </div>
        </section>
      )}

      {catalog.length > 0 && (
        <section className="section" aria-labelledby="books-title">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title" id="books-title">
                Kutubxonada
              </h2>
              <Link href="/library" className="link-arrow">
                Hammasi <Icon name="arrow" size={18} />
              </Link>
            </div>
            <div className="grid-cards">
              {catalog.slice(0, 8).map((s) => (
                <SummaryCard key={s.slug} meta={s} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section-tint" aria-labelledby="how-title">
        <div className="container">
          <h2 className="section-title" id="how-title">
            Bir dars — uch qadam
          </h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step-n" aria-hidden>
                  <Icon name={s.icon} size={22} />
                </span>
                <h3>
                  <span className="step-index">{i + 1}.</span> {s.title}
                </h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="premium-title">
        <div className="container">
          <div className="premium-teaser">
            <div>
              <h2 className="section-title" id="premium-title">
                Premium — butun kutubxona
              </h2>
              <p>
                Barcha kitoblar, mashqlar va har oy yangi darslar.
                {price ? <> Oyiga {formatUzs(price)}dan, avtomatik to‘lovsiz.</> : null}
              </p>
            </div>
            <Link href="/premium" className="btn btn-gold btn-lg">
              <Icon name="star" /> Premiumni ko‘rish
            </Link>
          </div>
        </div>
      </section>

      <section className="section section-tint" aria-labelledby="faq-title">
        <div className="container narrow">
          <h2 className="section-title" id="faq-title">
            Savollar
          </h2>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q}
                  <Icon name="chevron-down" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="container">
          <h2>Birinchi kitobni bugun tugating</h2>
          <p>10 daqiqa. Bepul. Google bilan bir bosishda kirasiz.</p>
          <Link href={startHref} className="btn btn-primary btn-lg">
            <Icon name="play" /> Bepul boshlash
          </Link>
        </div>
      </section>
    </main>
  );
}
