// Instant placeholder shown while a server-rendered page loads (app/**/loading.tsx). It also lets
// Next.js prefetch dynamic routes, so navigation responds immediately instead of freezing.
export function PageSkeleton({ variant = "page" }: { variant?: "page" | "lesson" | "reader" }) {
  if (variant === "lesson")
    return (
      <main className="container page skel-page" aria-busy="true" aria-label="Yuklanmoqda">
        <div className="skel-lesson">
          <div className="skel skel-cover" />
          <div className="skel-stack">
            <div className="skel skel-chip" />
            <div className="skel skel-title" />
            <div className="skel skel-line w60" />
            <div className="skel skel-line w40" />
            <div className="skel skel-block" />
          </div>
        </div>
      </main>
    );
  if (variant === "reader")
    return (
      <main className="container narrow page skel-page" aria-busy="true" aria-label="Yuklanmoqda">
        <div className="skel skel-line w40" />
        <div className="skel skel-title" />
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className={`skel skel-line${i % 3 === 2 ? " w60" : ""}`} />
        ))}
      </main>
    );
  return (
    <main className="container page skel-page" aria-busy="true" aria-label="Yuklanmoqda">
      <div className="skel skel-chip" />
      <div className="skel skel-title" />
      <div className="skel skel-line w60" />
      <div className="skel-grid">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skel skel-card" />
        ))}
      </div>
    </main>
  );
}
