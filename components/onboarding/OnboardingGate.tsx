"use client";
// Sends a newly signed-in learner to /welcome once (until they answer the three questions).
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";

const SKIP = ["/welcome", "/auth", "/privacy", "/terms", "/admin", "/offline", "/account/delete"];

export function OnboardingGate() {
  const { needsOnboarding } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!needsOnboarding || SKIP.some((p) => pathname.startsWith(p))) return;
    router.replace(`/welcome?next=${encodeURIComponent(pathname)}`);
  }, [needsOnboarding, pathname, router]);
  return null;
}
