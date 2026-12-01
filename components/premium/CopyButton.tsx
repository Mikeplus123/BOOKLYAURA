"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { haptic } from "@/lib/native/haptics";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure context: fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Copies `value` and briefly shows "Nusxa olindi". */
export function CopyButton({ value, label = "Nusxa", className = "copy-btn", onCopied }: { value: string; label?: string; className?: string; onCopied?: () => void }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <button
      type="button"
      className={`${className}${done ? " is-done" : ""}`}
      onClick={async () => {
        if (await copyText(value)) {
          haptic("select");
          setDone(true);
          onCopied?.();
        }
      }}
      aria-live="polite"
    >
      <Icon name={done ? "check" : "copy"} size={16} />
      <span>{done ? "Nusxa olindi" : label}</span>
    </button>
  );
}
