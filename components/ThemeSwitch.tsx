"use client";
// Avto / Yorug‘ / Tungi — a small segmented control (settings + account menu, never on the landing page).
import { haptic } from "@/lib/native/haptics";
import { setPrefs, useBookly, type Theme } from "@/lib/store";
import { Icon } from "./Icon";

const OPTIONS: { id: Theme; label: string; icon: string }[] = [
  { id: "system", label: "Avto", icon: "auto" },
  { id: "light", label: "Yorug‘", icon: "sun" },
  { id: "dark", label: "Tungi", icon: "moon" },
];

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const theme = useBookly((s) => s.prefs.theme);
  return (
    <div className={`seg${compact ? " seg-compact" : ""}`} role="radiogroup" aria-label="Mavzu">
      {OPTIONS.map((o) => {
        const on = theme === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={`seg-btn${on ? " is-on" : ""}`}
            onClick={() => {
              if (on) return;
              haptic("select");
              setPrefs({ theme: o.id });
            }}
          >
            <Icon name={o.icon} size={16} />
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
