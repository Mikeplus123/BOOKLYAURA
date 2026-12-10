"use client";
// "Hafta yakuni": this week in four numbers + Bukla, shareable as a story-sized image (1080×1350).
import { useMemo, useRef, useState } from "react";
import { haptic } from "@/lib/native/haptics";
import { getState, useBookly } from "@/lib/store";
import { activeDays, localDay } from "@/lib/streak";
import { track } from "@/lib/track";
import type { SummaryMeta } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { Bukla } from "./Bukla";
import { Icon } from "./Icon";
import { Sheet } from "./ui/Sheet";

export function WeeklyRecap({ week, today, catalog, streak, onClose }: { week: string[]; today: string; catalog: SummaryMeta[]; streak: number; onClose: () => void }) {
  const { isPremium } = useAuth();
  const progress = useBookly((s) => s.progress);
  const practice = useBookly((s) => s.practice);
  const words = useBookly((s) => s.prefs.words);
  const buklaRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const stats = useMemo(() => {
    const inWeek = (iso: string | null | undefined) => Boolean(iso) && week.includes(localDay(iso!));
    const bySlug = new Map(catalog.map((s) => [s.slug, s]));
    let books = 0;
    let minutes = 0;
    for (const [slug, p] of Object.entries(progress)) {
      const meta = bySlug.get(slug);
      if (!meta) continue;
      if (inWeek(p.completedAt)) {
        books++;
        minutes += meta.durationMin;
      } else if (inWeek(p.updatedAt)) minutes += (meta.durationMin * p.percent) / 100;
    }
    const w = week.reduce((a, d) => a + (words?.[d] ?? 0), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const days = [...activeDays(getState())].filter((d) => week.includes(d)).length;
    return { books, minutes: Math.round(minutes), words: w, days };
  }, [week, progress, practice, words, catalog]);

  const range = `${fmt(week[0])} – ${fmt(week[6])}`;

  const share = async () => {
    setBusy(true);
    setNote(null);
    haptic("tap");
    try {
      const blob = await renderImage({ ...stats, streak, range, watermark: !isPremium, bukla: buklaRef.current?.querySelector("svg") ?? null });
      const file = new File([blob], "bookly-hafta.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Bookly — hafta yakuni", text: "Bu hafta Bookly’da 📚" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "bookly-hafta.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setNote("Rasm yuklab olindi — Telegram yoki Instagram’ga joylang.");
      }
      track("share", "weekly_recap");
    } catch {
      /* cancelled */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="Hafta yakuni" onClose={onClose}>
      <div className="recap">
        <div className="recap-card">
          <div className="recap-top">
            <span className="recap-brand">Bookly</span>
            <span className="recap-range">{range}</span>
          </div>
          <div className="recap-bukla" ref={buklaRef}>
            <Bukla pose={stats.books > 0 || stats.days >= 3 ? "trophy" : "reading"} size={120} />
          </div>
          <h3>{stats.days >= 5 ? "Ajoyib hafta!" : stats.days >= 2 ? "Yaxshi hafta!" : "Yangi hafta — yangi imkoniyat"}</h3>
          <dl className="recap-stats">
            <div>
              <dt>Kitob</dt>
              <dd>{stats.books}</dd>
            </div>
            <div>
              <dt>Daqiqa</dt>
              <dd>{stats.minutes}</dd>
            </div>
            <div>
              <dt>So‘z</dt>
              <dd>{stats.words}</dd>
            </div>
            <div>
              <dt>🔥 Seriya</dt>
              <dd>{streak}</dd>
            </div>
          </dl>
          <p className="recap-days">
            {week.map((d) => (
              <span key={d} className={activeDays(getState()).has(d) ? "is-on" : d > today ? "is-future" : ""} />
            ))}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-block" onClick={share} disabled={busy}>
          <Icon name="share" size={17} /> {busy ? "Tayyorlanmoqda…" : "Rasm sifatida ulashish"}
        </button>
        {note && <p className="muted small center">{note}</p>}
        {!isPremium && <p className="muted small center">Premium bilan rasm suv belgisiz bo‘ladi.</p>}
      </div>
    </Sheet>
  );
}

const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];
function fmt(day: string) {
  const [, m, d] = day.split("-").map(Number);
  return `${d}-${MONTHS[m - 1]}`;
}

/** Inline computed colours so the SVG renders the same outside the page (canvas). */
function svgToImage(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = svg.querySelectorAll("*");
  clone.querySelectorAll("*").forEach((el, i) => {
    const cs = getComputedStyle(src[i]);
    (el as SVGElement).setAttribute("fill", cs.fill);
    (el as SVGElement).setAttribute("stroke", cs.stroke);
    if (cs.opacity !== "1") (el as SVGElement).setAttribute("opacity", cs.opacity);
    (el as SVGElement).removeAttribute("class");
  });
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "400");
  clone.setAttribute("height", "400");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

async function renderImage(o: { books: number; minutes: number; words: number; days: number; streak: number; range: string; watermark: boolean; bukla: SVGSVGElement | null }): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  await document.fonts?.ready;

  g.fillStyle = "#0d0f0e";
  g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(13,15,14,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  };
  glow(860, 160, 620, "rgba(31,143,110,0.55)");
  glow(160, 520, 520, "rgba(43,165,160,0.32)");
  glow(560, 1220, 560, "rgba(217,180,92,0.28)");

  g.fillStyle = "#3fa383";
  g.font = "800 48px Manrope Variable, Manrope, sans-serif";
  g.fillText("Bookly", 80, 120);
  g.fillStyle = "rgba(238,232,220,0.7)";
  g.font = "600 34px Manrope Variable, Manrope, sans-serif";
  g.textAlign = "right";
  g.fillText(o.range, W - 80, 120);
  g.textAlign = "left";

  if (o.bukla) {
    try {
      const img = await svgToImage(o.bukla);
      g.drawImage(img, (W - 420) / 2, 170, 420, 420);
    } catch {
      /* skip mascot */
    }
  }

  g.fillStyle = "#eee8dc";
  g.font = "600 76px Fraunces Variable, Fraunces, Georgia, serif";
  g.textAlign = "center";
  g.fillText("Hafta yakuni", W / 2, 680);

  const cells: [string, string][] = [
    ["Kitob", String(o.books)],
    ["Daqiqa", String(o.minutes)],
    ["So‘z", String(o.words)],
    ["Seriya 🔥", String(o.streak)],
  ];
  cells.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 80 + col * 470;
    const y = 740 + row * 230;
    g.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(g, x, y, 450, 200, 36);
    g.fill();
    g.fillStyle = "#eee8dc";
    g.font = "700 104px Manrope Variable, Manrope, sans-serif";
    g.fillText(value, x + 225, y + 120);
    g.fillStyle = "rgba(238,232,220,0.65)";
    g.font = "700 34px Manrope Variable, Manrope, sans-serif";
    g.fillText(label, x + 225, y + 170);
  });

  g.fillStyle = "#d9b45c";
  g.font = "700 34px Manrope Variable, Manrope, sans-serif";
  g.fillText(o.watermark ? "bookly · Dunyo bestsellerlari 10 daqiqada" : `${o.days} kun faol · Bookly Premium`, W / 2, 1260);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/png"));
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
