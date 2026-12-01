"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/Icon";
import { haptic } from "@/lib/native/haptics";
import { formatDateUz, monthsLabel } from "@/lib/voucher";

/** The moment Premium switches on: shown after an approved order or a redeemed code. */
export function PremiumWelcome({ months, until }: { months?: number; until?: string | null }) {
  useEffect(() => haptic("success"), []);
  return (
    <div className="premium-welcome" role="status">
      <div className="pw-burst" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      <span className="pw-medal" aria-hidden>
        <Icon name="star" size={34} />
      </span>
      <h3>Premium faollashdi!</h3>
      <p>
        {months ? <>{monthsLabel(months)} qo‘shildi. </> : null}
        {until ? (
          <>
            Butun kutubxona <strong>{formatDateUz(until)}</strong> gacha ochiq.
          </>
        ) : (
          "Butun kutubxona endi ochiq."
        )}
      </p>
      <Link href="/library" className="btn btn-gold btn-lg btn-block">
        Kutubxonaga o‘tish <Icon name="arrow" />
      </Link>
    </div>
  );
}
