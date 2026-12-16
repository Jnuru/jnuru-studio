// Stripe -> welcome email.
// When a deposit invoice is paid, this sends the client their onboarding link.
// Only invoices with metadata "onboarding" set to website, shopify, brand or brandsite trigger it.
// Optional invoice metadata: "business" (business name), "first" (client's first name).
//
// Netlify env vars: STRIPE_WEBHOOK_SECRET, DRIVE_URL, WELCOME_KEY
import crypto from "node:crypto";

const SCOPES = ["website", "shopify", "brand", "brandsite"];
const TZ = "America/Chicago";

const verify = (body, header, secret) => {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")).filter((p) => p.length === 2 && p[0] !== "v1"));
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 600) return false;
  const want = crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return sigs.some((s) => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
};

const ymd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const nice = (iso, add) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + add);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
};

export default async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const body = await req.text();
  if (!verify(body, req.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET)) {
    return new Response("bad signature", { status: 400 });
  }
  const event = JSON.parse(body);
  if (event.type !== "invoice.paid") return new Response("ignored");

  const inv = event.data.object;
  const md = inv.metadata || {};
  const scope = String(md.onboarding || "").toLowerCase().trim();
  if (!SCOPES.includes(scope)) return new Response("not an onboarding invoice");
  if (!inv.customer_email) return new Response("no email on invoice");

  const business = (md.business || inv.customer_name || "").trim();
  const first = (md.first || (md.business ? (inv.customer_name || "").split(/\s+/)[0] : "") || "").trim();
  const paid = ymd(new Date(((inv.status_transitions && inv.status_transitions.paid_at) || event.created) * 1000));

  const q = new URLSearchParams();
  if (business) q.set("b", business);
  if (first) q.set("n", first);
  q.set("s", scope);
  q.set("d", paid);

  const payload = {
    type: "welcome",
    key: process.env.WELCOME_KEY,
    invoice: inv.id,
    to: inv.customer_email,
    first,
    business,
    link: "https://jnuru.studio/onboarding/?" + q.toString(),
    assetsDue: nice(paid, 7),
    wordsDue: nice(paid, 10),
  };

  try {
    const r = await fetch(process.env.DRIVE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), redirect: "follow" });
    const out = await r.json();
    if (!out.ok) {
      console.error("welcome failed", out.error);
      return new Response("welcome failed", { status: 500 }); // Stripe retries; the script skips repeats
    }
    return new Response(out.skipped ? "already sent" : "welcome sent");
  } catch (e) {
    console.error("welcome error", e);
    return new Response("welcome error", { status: 500 });
  }
};
