import { NextResponse, type NextRequest } from "next/server";
import * as z from "zod/v4";
import { PAYMENTS_ENABLED, planById } from "@/lib/pricing";
import { isAppUserAgent } from "@/lib/platform";
import { getSupabaseAdmin, getSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Creates (or reuses) a card-transfer order and returns its check code. The amount comes from the
// server's price list, never from the browser. Not offered inside the Android app (Play policy).
const Body = z.object({ plan: z.enum(["m1", "m3", "m12"]) });

export async function POST(req: NextRequest) {
  if (!PAYMENTS_ENABLED) return NextResponse.json({ error: "To‘lov hozircha yoqilmagan." }, { status: 503 });
  if (isAppUserAgent(req.headers.get("user-agent")))
    return NextResponse.json({ error: "Ilovada Premium Google Play orqali sotib olinadi." }, { status: 403 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  const plan = parsed.success ? planById(parsed.data.plan) : undefined;
  if (!plan) return NextResponse.json({ error: "Bunday reja yo‘q." }, { status: 400 });

  const supabase = await getSupabaseServer();
  const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!data.user) return NextResponse.json({ error: "Avval hisobingizga kiring." }, { status: 401 });

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY sozlanmagan." }, { status: 503 });

  const { data: order, error } = await admin.rpc("create_voucher_order", {
    p_user: data.user.id,
    p_email: data.user.email ?? null,
    p_plan: plan.id,
    p_months: plan.months,
    p_amount: plan.priceUzs,
  });
  if (error) {
    console.error("[vouchers/order]", error);
    const tooMany = error.message.includes("too_many_orders");
    const missing = error.message.includes("create_voucher_order");
    return NextResponse.json(
      { error: tooMany ? "Bugun juda ko‘p buyurtma yaratildi. Ertaga urinib ko‘ring yoki adminga yozing." : missing ? "0005 migratsiyasini ishga tushiring." : "Buyurtma yaratib bo‘lmadi." },
      { status: tooMany ? 429 : 500 },
    );
  }
  return NextResponse.json({ order });
}
