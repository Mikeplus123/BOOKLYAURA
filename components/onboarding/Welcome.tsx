"use client";
// First sign-in: three short questions, then a first book picked for the learner.
// Name + birthday → English level → interests (optional). Saved on the learner's own profile.
import Link from "next/link";
import { Bukla } from "@/components/Bukla";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BookCover } from "@/components/BookCover";
import { Icon } from "@/components/Icon";
import { LogoMark } from "@/components/Logo";
import { haptic } from "@/lib/native/haptics";
import { setPrefs } from "@/lib/store";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { LEVELS, TOPICS, type SummaryMeta } from "@/lib/types";

const LEVEL_HINT: Record<string, string> = {
  beginner: "Oddiy so‘z va iboralarni tushunaman",
  elementary: "Sekin gapirilsa, oddiy matnni tushunaman",
  intermediate: "Ko‘p narsani tushunaman, ba’zi so‘zlar qiyin",
  "upper-intermediate": "Bemalol o‘qiyman va tinglayman",
  advanced: "Deyarli hamma narsani tushunaman",
};
const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const LEVEL_ORDER = LEVELS.map((l) => l.id as string);

function pickFirstBook(catalog: SummaryMeta[], level: string, interests: string[], isPremium: boolean): SummaryMeta | undefined {
  const open = catalog.filter((s) => s.isFree || isPremium);
  const lvl = LEVEL_ORDER.indexOf(level);
  const score = (s: SummaryMeta) => (interests.includes(s.topic) ? 2 : 0) + (LEVEL_ORDER.indexOf(s.level) <= Math.max(lvl, 2) ? 1 : 0) + (s.isFree ? 0.5 : 0);
  return [...open].sort((a, b) => score(b) - score(a) || a.sortOrder - b.sortOrder)[0] ?? catalog[0];
}

export function Welcome({ catalog, next, variant = "page", onClose }: { catalog: SummaryMeta[]; next: string; variant?: "page" | "modal"; onClose?: () => void }) {
  const modal = variant === "modal";
  const { enabled, user, profile, loading, isPremium, refreshEntitlements } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [level, setLevel] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Signed-out visitors have nothing to set up.
  useEffect(() => {
    if (!modal && !loading && (!enabled || !user)) router.replace(next);
  }, [modal, loading, enabled, user, next, router]);

  useEffect(() => {
    if (!profile) return;
    setName((n) => n || profile.display_name || "");
    if (profile.english_level) setLevel((l) => l || profile.english_level!);
    if (profile.interests?.length) setInterests((i) => (i.length ? i : profile.interests!));
    if (profile.birth_date) {
      const [y, m, d] = profile.birth_date.split("-");
      setYear((v) => v || y);
      setMonth((v) => v || String(Number(m)));
      setDay((v) => v || String(Number(d)));
    }
  }, [profile]);

  const thisYear = new Date().getFullYear();
  const years = useMemo(() => Array.from({ length: 90 }, (_, i) => String(thisYear - 5 - i)), [thisYear]);
  const daysInMonth = month && year ? new Date(Number(year), Number(month), 0).getDate() : 31;
  const birthDate = day && month && year && Number(day) <= daysInMonth ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` : null;
  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const pick = useMemo(() => pickFirstBook(catalog, level, interests, isPremium), [catalog, level, interests, isPremium]);

  const canNext = step === 0 ? name.trim().length >= 2 && Boolean(birthDate) : step === 1 ? Boolean(level) : true;

  const finish = async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase || !user) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase
      .from("profiles")
      .update({ display_name: name.trim().slice(0, 60), birth_date: birthDate, english_level: level, interests, onboarded_at: profile?.onboarded_at ?? new Date().toISOString() })
      .eq("id", user.id);
    setBusy(false);
    if (err) {
      haptic("error");
      return setError("Saqlab bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.");
    }
    // One text language at a time: A1–A2 start with the Uzbek text, B1+ with English (tap a sentence for its translation).
    if (!modal) setPrefs({ mode: level === "beginner" || level === "elementary" ? "uzbek" : "english" });
    haptic("success");
    await refreshEntitlements();
    if (modal) onClose?.();
    else setStep(3);
  };

  const go = () => {
    if (!canNext) return;
    haptic("select");
    if (step === 2) void finish();
    else setStep((s) => s + 1);
  };

  if (loading || !user) return modal ? null : <div className="welcome" aria-busy="true" />;

  return (
    <div className={modal ? "welcome welcome-modal" : "welcome"} role={modal ? "dialog" : undefined} aria-modal={modal || undefined} aria-label={modal ? "Profilni to‘ldirish" : undefined}>
      <div className="welcome-card">
        <header className="welcome-top">
          {step > 0 && step < 3 ? (
            <button type="button" className="icon-btn sm" aria-label="Orqaga" onClick={() => setStep((s) => s - 1)}>
              <Icon name="back" />
            </button>
          ) : modal ? (
            <button type="button" className="icon-btn sm" aria-label="Keyinroq" onClick={onClose}>
              <Icon name="close" />
            </button>
          ) : (
            <LogoMark size={34} />
          )}
          {step < 3 && (
            <ol className="welcome-dots" aria-label={`${step + 1}-qadam, jami 3`}>
              {[0, 1, 2].map((i) => (
                <li key={i} className={i <= step ? "is-on" : ""} />
              ))}
            </ol>
          )}
          <span className="welcome-top-spacer" />
        </header>

        <div className="welcome-step" key={step}>
          {step === 0 && (
            <>
              <div className="welcome-bukla">
                <Bukla pose="waving" size={96} />
              </div>
              <h1>{modal ? "Profilingizni to‘ldiring" : "Tanishib olaylik"}</h1>
              <p className="welcome-sub">{modal ? "Bookly yangilandi: darslarni sizga moslashtirish uchun 3 ta qisqa savol." : "Darslarni sizga moslashtiramiz. Bir daqiqa ham olmaydi."}</p>
              <label className="field">
                <span className="field-label">Ismingiz</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Masalan, Aziza" autoComplete="given-name" maxLength={60} autoFocus />
              </label>
              <fieldset className="field birth">
                <legend className="field-label">Tug‘ilgan kuningiz</legend>
                <div className="birth-row">
                  <select value={day} onChange={(e) => setDay(e.target.value)} aria-label="Kun">
                    <option value="">Kun</option>
                    {Array.from({ length: daysInMonth }, (_, i) => (
                      <option key={i + 1} value={String(i + 1)}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                  <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Oy">
                    <option value="">Oy</option>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={String(i + 1)}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Yil">
                    <option value="">Yil</option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </fieldset>
            </>
          )}

          {step === 1 && (
            <>
              <h1>Ingliz tilingiz qanday?</h1>
              <p className="welcome-sub">Taxminan tanlang — keyin istalgan vaqt o‘zgartirasiz.</p>
              <div className="choice-list" role="radiogroup" aria-label="Ingliz tili darajasi">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={level === l.id}
                    className={`choice${level === l.id ? " is-on" : ""}`}
                    onClick={() => {
                      haptic("select");
                      setLevel(l.id);
                    }}
                  >
                    <span className="choice-cefr">{l.cefr}</span>
                    <span className="choice-text">
                      <strong>{l.uz}</strong>
                      <small>{LEVEL_HINT[l.id]}</small>
                    </span>
                    <span className="choice-check" aria-hidden>
                      <Icon name="check" size={16} />
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1>Nimalar qiziqtiradi?</h1>
              <p className="welcome-sub">Bir nechtasini tanlang. Birinchi kitobni shunga qarab tavsiya qilamiz.</p>
              <div className="interest-grid">
                {TOPICS.map((t) => {
                  const on = interests.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={on}
                      className={`interest${on ? " is-on" : ""}`}
                      onClick={() => {
                        haptic("select");
                        setInterests((list) => (on ? list.filter((x) => x !== t.id) : [...list, t.id]));
                      }}
                    >
                      <span aria-hidden>{t.emoji}</span> {t.uz}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <div className="welcome-done">
              <div className="welcome-bukla">
                <Bukla pose="cheering" size={110} />
              </div>
              <h1>Tayyor{firstName ? `, ${firstName}` : ""}!</h1>
              <p className="welcome-sub">Sizga mos birinchi kitob:</p>
              {pick && (
                <Link href={`/s/${pick.slug}`} className="welcome-pick">
                  <span className="welcome-pick-cover">
                    <BookCover meta={pick} size="sm" />
                  </span>
                  <span>
                    <strong>{pick.titleUz || pick.title}</strong>
                    <small>
                      {pick.author} · {pick.durationMin} daqiqa
                    </small>
                  </span>
                  <Icon name="arrow" />
                </Link>
              )}
            </div>
          )}
        </div>

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <footer className="welcome-foot">
          {step < 3 ? (
            <>
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!canNext || busy} onClick={go}>
                {busy ? "Saqlanmoqda…" : step === 2 ? (interests.length ? "Tayyor" : "O‘tkazib yuborish") : "Davom etish"}
              </button>
            </>
          ) : (
            <>
              {pick && (
                <Link href={`/s/${pick.slug}`} className="btn btn-primary btn-lg btn-block">
                  <Icon name="play" /> Boshlash
                </Link>
              )}
              <Link href={next === "/" ? "/library" : next} className="link-btn center-block">
                {next === "/" || next === "/me" ? "Kutubxonani ko‘rish" : "Davom etish"}
              </Link>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
