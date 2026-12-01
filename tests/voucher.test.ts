import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlans, formatCard, formatNumber } from "../lib/pricing.ts";
import { formatVoucherInput, normalizeVoucherCode, telegramLink, voucherStatus } from "../lib/voucher.ts";

test("normalizeVoucherCode accepts the forms people type or paste", () => {
  assert.equal(normalizeVoucherCode("BOOK-ABCD-EF23"), "BOOK-ABCD-EF23");
  assert.equal(normalizeVoucherCode(" book abcd ef23 "), "BOOK-ABCD-EF23");
  assert.equal(normalizeVoucherCode("bookabcdef23"), "BOOK-ABCD-EF23");
  assert.equal(normalizeVoucherCode("abcd-ef23"), "BOOK-ABCD-EF23");
  assert.equal(normalizeVoucherCode("BOOK-ABC"), null);
  assert.equal(normalizeVoucherCode(""), null);
});

test("formatVoucherInput formats while typing", () => {
  assert.equal(formatVoucherInput("b"), "B");
  assert.equal(formatVoucherInput("book"), "BOOK");
  assert.equal(formatVoucherInput("bookab"), "BOOK-AB");
  assert.equal(formatVoucherInput("abcd"), "BOOK-ABCD");
  assert.equal(formatVoucherInput("BOOK-ABCD-EF23XYZ"), "BOOK-ABCD-EF23");
  assert.equal(formatVoucherInput(""), "");
});

test("voucherStatus: used beats revoked beats expired", () => {
  const now = Date.parse("2026-12-01T00:00:00Z");
  const future = "2026-12-08T00:00:00Z";
  const past = "2026-11-01T00:00:00Z";
  assert.equal(voucherStatus({ redeemed_at: null, revoked_at: null, expires_at: future }, now), "active");
  assert.equal(voucherStatus({ redeemed_at: null, revoked_at: null, expires_at: past }, now), "expired");
  assert.equal(voucherStatus({ redeemed_at: null, revoked_at: past, expires_at: future }, now), "revoked");
  assert.equal(voucherStatus({ redeemed_at: past, revoked_at: null, expires_at: past }, now), "used");
});

test("buildPlans skips unpriced plans and computes the saving", () => {
  const plans = buildPlans({ m1: "30 000", m3: "75000", m12: undefined });
  assert.deepEqual(
    plans.map((p) => [p.id, p.priceUzs, p.tag]),
    [
      ["m1", 30000, undefined],
      ["m3", 75000, "17% tejaysiz"],
    ],
  );
  assert.deepEqual(buildPlans({ m1: "", m3: "abc", m12: "0" }), []);
});

test("number, card and Telegram formatting", () => {
  assert.equal(formatNumber(1234567), "1 234 567");
  assert.equal(formatCard("8600123412341234"), "8600 1234 1234 1234");
  assert.equal(telegramLink("bookly_admin", "Chek: BK-1\nOK"), "https://t.me/bookly_admin?text=Chek%3A%20BK-1%0AOK");
});
