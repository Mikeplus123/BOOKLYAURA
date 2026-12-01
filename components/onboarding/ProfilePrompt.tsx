"use client";
// Learners who signed up before the onboarding questions existed get them once as a popup.
// "Keyinroq" hides it for this browser session; it comes back on the next visit until answered.
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Welcome } from "./Welcome";

const KEY = "bookly:profile-prompt-later";
const SKIP = ["/welcome", "/auth", "/admin", "/offline", "/privacy", "/terms", "/account/delete"];

export function ProfilePrompt() {
  const { profileIncomplete } = useAuth();
  const pathname = usePathname();
  const [later, setLater] = useState(true);
  useEffect(() => {
    try {
      setLater(sessionStorage.getItem(KEY) === "1");
    } catch {
      setLater(false);
    }
  }, []);
  // Never interrupt the reader mid-lesson; ask on the next ordinary page.
  const inLesson = /^\/s\/[^/]+\/(learn|practice)/.test(pathname);
  if (!profileIncomplete || later || inLesson || SKIP.some((p) => pathname.startsWith(p))) return null;
  return (
    <Welcome
      catalog={[]}
      next={pathname}
      variant="modal"
      onClose={() => {
        try {
          sessionStorage.setItem(KEY, "1");
        } catch {
          /* private mode */
        }
        setLater(true);
      }}
    />
  );
}
