import { createHmac, scryptSync, randomBytes, timingSafeEqual } from "node:crypto";

const json = (o, s = 200) =>
  new Response(JSON.stringify(o), {
    status: s,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const g = globalThis;
g.__sorahagi = g.__sorahagi || { akun: new Map(), hasil: new Map(), kunci: {} };
const store = g.__sorahagi;

const eq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
const sign = (enc) => createHmac("sha256", secret()).update("u:" + enc).digest("hex");
const adminOk = (req) => {
  const p = process.env.ADMIN_PASSWORD;
  return !!p && eq(req.headers.get("x-admin-pw") || "", p);
};
function userKey(req) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  const i = t.lastIndexOf(".");
  if (i < 1) return null;
  const enc = t.slice(0, i);
  if (!secret() || !eq(t.slice(i + 1), sign(enc))) return null;
  try { return decodeURIComponent(enc); } catch { return null; }
}
const num = (v, lo, hi) => Number.isFinite(+v) && +v >= lo && +v <= hi;

export default async (req) => {
  try {
    const url = new URL(req.url);
    const qPath = url.searchParams.get("path");
    let path = qPath ? "/" + String(qPath).replace(/^\/+/, "") : url.pathname.replace(/^\/api/, "");
    path = path.replace(/\/$/, "") || "/";

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

    if (path === "/kunci" && req.method === "GET") return json(store.kunci || {});

    if (path === "/login" && req.method === "POST") {
      if (!secret()) return json({ error: "Server belum dikonfigurasi (ADMIN_PASSWORD)." }, 503);
      const name = String(body.id || "").trim().slice(0, 40), pw = String(body.pw || "");
      if (name.length < 3) return json({ error: "ID Peserta minimal 3 karakter." }, 400);
      if (pw.length < 4 || pw.length > 60) return json({ error: "Password minimal 4 karakter." }, 400);
      const key = name.toLowerCase(), enc = encodeURIComponent(key);
      let a = store.akun.get(enc);
      if (!a) {
        const salt = randomBytes(16).toString("hex");
        a = { name, salt, h: scryptSync(pw, salt, 32).toString("hex"), t: Date.now() };
        store.akun.set(enc, a);
      } else if (!eq(scryptSync(pw, a.salt, 32).toString("hex"), a.h)) {
        return json({ error: "Password salah untuk ID Peserta ini." }, 401);
      }
      const h = store.hasil.get(enc) || [];
      return json({ token: enc + "." + sign(enc), name: a.name, hasil: h });
    }

    if (path === "/hasil") {
      const key = userKey(req);
      if (!key) return json({ error: "Sesi berakhir, silakan masuk lagi." }, 401);
      const enc = encodeURIComponent(key);
      if (req.method === "GET") return json(store.hasil.get(enc) || []);
      if (req.method === "POST") {
        if (!store.akun.get(enc)) return json({ error: "Akun tidak ditemukan." }, 401);
        if (!num(body.nilai, 0, 100) || !num(body.benar, 0, 500) || !num(body.total, 1, 500))
          return json({ error: "Data tidak valid." }, 400);
        const list = store.hasil.get(enc) || [];
        list.push({
          q: String(body.quiz || "").slice(0, 30),
          nama: String(body.nama || "").slice(0, 80),
          nilai: +body.nilai, benar: +body.benar, total: +body.total,
          jawab: Array.isArray(body.jawab) ? body.jawab.slice(0, 500).map((x) => (Number.isInteger(x) ? x : null)) : [],
          t: Date.now(),
        });
        store.hasil.set(enc, list.slice(-200));
        return json({ ok: true });
      }
    }

    if (path === "/check" || path.startsWith("/admin")) {
      if (!process.env.ADMIN_PASSWORD) return json({ error: "ADMIN_PASSWORD belum diatur di Vercel." }, 503);
      if (!adminOk(req)) return json({ error: "Password admin salah." }, 401);

      if (path === "/check" || path === "/admin/check") return json({ ok: true });

      if (path === "/admin/data") {
        const peserta = Array.from(store.akun.entries()).map(([k, a]) => ({
          key: k,
          name: a?.name || decodeURIComponent(k),
          t: a?.t,
          h: store.hasil.get(k) || [],
        }));
        return json({ peserta });
      }
      if (path === "/admin/kunci" && req.method === "POST") {
        store.kunci[String(body.id)] = !!body.locked;
        return json({ ok: true });
      }
      if (path === "/admin/reset" && req.method === "POST") {
        store.hasil.set(String(body.key), []);
        return json({ ok: true });
      }
      if (path === "/admin/hapus" && req.method === "POST") {
        store.akun.delete(String(body.key));
        store.hasil.delete(String(body.key));
        return json({ ok: true });
      }
    }

    return json({ error: "Tidak ditemukan." }, 404);
  } catch (e) {
    return json({ error: "Kesalahan server." }, 500);
  }
};
