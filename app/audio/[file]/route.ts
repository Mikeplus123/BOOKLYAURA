import { NextResponse, type NextRequest } from "next/server";
import { LOCAL_SUMMARIES } from "@/content/summaries";
import { isR2Configured, parseAudioFile, r2AudioUrl } from "@/lib/r2";
import { getSupabaseServer, getViewer } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// /audio/<slug>[.uz|.ru].mp3 → a short-lived signed link to the private R2 bucket.
// Free lessons play for everyone; Premium lessons only for Premium members and admins.
// Lesson JSON keeps the stable /audio/… address, so the player, offline downloads and the
// service worker's cache keys don't change.

async function lessonAccess(slug: string): Promise<"ok" | "login" | "premium" | "missing"> {
  const supabase = await getSupabaseServer();
  let isFree: boolean | null = null;
  if (supabase) {
    // RLS returns published lessons to everyone and unpublished ones to admins only.
    const { data, error } = await supabase.from("summaries").select("is_free").eq("slug", slug).maybeSingle();
    if (!error) {
      if (!data) return "missing";
      isFree = Boolean(data.is_free);
    }
  }
  if (isFree === null) {
    const doc = LOCAL_SUMMARIES.find((d) => d.slug === slug && d.isPublished);
    if (!doc) return "missing";
    isFree = doc.isFree;
  }
  // Every lesson needs an account; Premium lessons also need Premium.
  const viewer = await getViewer();
  if (!viewer.userId) return "login";
  if (isFree) return "ok";
  return viewer.isPremium || viewer.isAdmin ? "ok" : "premium";
}

async function handle(req: NextRequest, file: string, method: "GET" | "HEAD") {
  const parsed = parseAudioFile(file);
  if (!parsed) return new NextResponse("Not found", { status: 404 });
  if (!isR2Configured) return new NextResponse("Audio storage is not configured (R2_* environment variables).", { status: 503 });

  const access = await lessonAccess(parsed.slug);
  if (access === "missing") return new NextResponse("Not found", { status: 404 });
  if (access === "login") return new NextResponse("Sign in required", { status: 401, headers: { "Cache-Control": "private, no-store" } });
  if (access === "premium") return new NextResponse("Premium required", { status: 403, headers: { "Cache-Control": "private, no-store" } });

  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: r2AudioUrl(file, method),
      // The browser may reuse this redirect for a few minutes (seeking sends many range requests);
      // the signed link itself stays valid for at least 50 minutes.
      "Cache-Control": "private, max-age=300",
      Vary: "Cookie",
    },
  });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ file: string }> }) {
  return handle(req, (await ctx.params).file, "GET");
}

export async function HEAD(req: NextRequest, ctx: { params: Promise<{ file: string }> }) {
  return handle(req, (await ctx.params).file, "HEAD");
}
