// Short-lived signed links to the private Cloudflare R2 bucket that holds the narration.
// R2 speaks the S3 API, so a link is an AWS Signature V4 "presigned URL" (query-string auth).
// No SDK: Node's crypto is enough. Env (server only): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
// R2_SECRET_ACCESS_KEY, R2_BUCKET.
import { createHash, createHmac } from "node:crypto";

export interface PresignInput {
  method: "GET" | "HEAD";
  host: string;
  /** Path starting with "/", already in its final form (e.g. "/bucket/key.mp3"). */
  path: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Seconds the link stays valid. */
  expires: number;
  date: Date;
}

/** RFC 3986 encoding, as Signature V4 requires. */
export function rfc3986(s: string): string {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

const hmac = (key: string | Buffer, data: string) => createHmac("sha256", key).update(data).digest();
const sha256 = (data: string) => createHash("sha256").update(data).digest("hex");

export function presign(i: PresignInput): string {
  const iso = i.date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20130524T000000Z
  const day = iso.slice(0, 8);
  const scope = `${day}/${i.region}/s3/aws4_request`;
  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${i.accessKeyId}/${scope}`,
    "X-Amz-Date": iso,
    "X-Amz-Expires": String(i.expires),
    "X-Amz-SignedHeaders": "host",
  };
  const query = Object.keys(params)
    .sort()
    .map((k) => `${rfc3986(k)}=${rfc3986(params[k])}`)
    .join("&");
  const canonical = [i.method, i.path, query, `host:${i.host}`, "", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", iso, scope, sha256(canonical)].join("\n");
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${i.secretAccessKey}`, day), i.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", kSigning).update(toSign).digest("hex");
  return `https://${i.host}${i.path}?${query}&X-Amz-Signature=${signature}`;
}

const env = {
  account: process.env.R2_ACCOUNT_ID?.trim() ?? "",
  key: process.env.R2_ACCESS_KEY_ID?.trim() ?? "",
  secret: process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "",
  bucket: process.env.R2_BUCKET?.trim() || "bookly-audio",
};

export const isR2Configured = Boolean(env.account && env.key && env.secret);

/** Links are signed for 10-minute time slots, so the same listener gets the same URL (browser cache works). */
const SLOT_MS = 10 * 60 * 1000;
export const R2_LINK_SECONDS = 3600;

/** Signed URL for an object in the audio bucket, valid for 50–60 minutes. */
export function r2AudioUrl(objectKey: string, method: "GET" | "HEAD" = "GET", now = Date.now()): string {
  if (!isR2Configured) throw new Error("r2_not_configured");
  return presign({
    method,
    host: `${env.account}.r2.cloudflarestorage.com`,
    path: `/${rfc3986(env.bucket)}/${objectKey.split("/").map(rfc3986).join("/")}`,
    region: "auto",
    accessKeyId: env.key,
    secretAccessKey: env.secret,
    expires: R2_LINK_SECONDS,
    date: new Date(Math.floor(now / SLOT_MS) * SLOT_MS),
  });
}

/** "atomic-habits.uz.mp3" → { slug: "atomic-habits", lang: "uz" }. Null for anything that isn't a narration file. */
export function parseAudioFile(file: string): { slug: string; lang: "en" | "uz" | "ru" } | null {
  const m = /^([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.(uz|ru))?\.mp3$/.exec(file);
  return m ? { slug: m[1], lang: (m[2] as "uz" | "ru" | undefined) ?? "en" } : null;
}
