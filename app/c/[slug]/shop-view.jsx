"use client";
import { useEffect, useState } from "react";

// The customer page for a shop link, and nothing else. This route is the
// boundary: an owner, a cashier and a stranger all get this same page.
const COUNTRY_CODES = ["+20", "+966", "+971", "+965", "+974", "+973", "+962", "+961"];

export default function ShopView({ slug }) {
  const [data, setData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cc, setCc] = useState("+20");
  const [err, setErr] = useState("");
  const [recovery, setRecovery] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");

  const refresh = async () => {
    try {
      const r = await fetch("/api/loyalty?program=" + encodeURIComponent(slug), { cache: "no-store" });
      const j = await r.json();
      if (r.ok) setData(j);
    } catch (e) {}
    setLoaded(true);
  };

  useEffect(() => { refresh(); }, [slug]);

  useEffect(() => {
    const shop = (data && (data.shopName || data.programName)) || "";
    if (shop) document.title = shop + " | كارت الولاء";
  }, [data]);

  const post = async (body) => {
    const r = await fetch("/api/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, programId: slug }),
    });
    const v = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((v && (v.error || v.reason)) || "error");
    return v;
  };

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(form.name.value || "").trim();
    const phone = String(form.phone.value || "").trim();
    if (!name || !phone) { setErr("اكتب الاسم ورقم الموبايل."); return; }
    setBusy(true); setErr("");
    try {
      const v = await post({
        action: "register",
        public: true,
        name,
        phone: cc === "+20" ? phone : cc + phone.replace(/^0+/, ""),
      });
      if (v && v.recovery) setRecovery(v.recovery);
      await refresh();
    } catch (e) {
      setErr("حصلت مشكلة، جرّب تاني.");
    }
    setBusy(false);
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setBusy(true); setErr("");
    try {
      await post({ action: "memberUpdate", name: editName, phone: editPhone });
      setEditOpen(false);
      await refresh();
    } catch (e) {
      setErr("حصلت مشكلة، جرّب تاني.");
    }
    setBusy(false);
  };

  if (!loaded) {
    return (
      <main className="join-page">
        <div className="join-page-head"><h1>&nbsp;</h1></div>
      </main>
    );
  }

  const shop = (data && (data.shopName || data.programName)) || "";
  const member = data && data.member;
  const goal = Number((data && (data.goal || data.stampsGoal)) || 0) || 0;
  const count = member ? Number(member.stamps || 0) : 0;
  const reward = (data && data.rewardText) || "";

  if (member) {
    return (
      <main className="card-page">
        <div className="join-page-head">
          <h1>{shop}</h1>
        </div>
        <div className="card-page-pass">
          <div className="pass" style={{ background: (data && data.color) || "#2A2823", color: (data && data.textColor) || "#FFF5E2" }}>
            <div className="pass-top">
              <span className="pass-shop">{shop}</span>
              <span className="pass-badge"><small>المكافأة</small><b>CARD</b></span>
            </div>
            <div className="pass-band">
              <div className="pass-stamps rows">
                {Array.from({ length: goal }, (_, i) => <i key={i} className={i < Math.min(count, goal) ? "on" : ""} />)}
              </div>
              <div className="pass-scan"><span>امسح للختم</span></div>
            </div>
            <div className="pass-bottom">
              <span className="pass-reward"><small>المكافأة</small><b>{reward || "خدمة مجانية"}</b></span>
              <span className="pass-count"><small>الأختام</small><b dir="ltr">{count} / {goal}</b></span>
            </div>
          </div>
        </div>
        <div className="card-code" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", margin: "16px 0 6px" }}>
          <img
            src={"/api/loyalty?memberQr&program=" + encodeURIComponent(slug)}
            alt="رمز QR الخاص بكارتك"
            style={{ width: "148px", height: "148px", background: "#fff", borderRadius: "14px", padding: "8px" }}
          />
          <b dir="ltr" style={{ fontSize: "16px", letterSpacing: "1.5px" }}>{member.id}</b>
          <small style={{ opacity: 0.7, textAlign: "center" }}>اعرض الكود ده للاستقبال عشان يسجّل زيارتك</small>
        </div>
        <div className="card-page-actions">
          {data && data.googleWallet && <a className="wallet-btn" href="/api/google-wallet">أضف إلى Google Wallet</a>}
          {data && data.wallet
            ? <a className="wallet-btn ghost" href="/api/wallet">أضف إلى Apple Wallet</a>
            : <span className="wallet-btn ghost soon" aria-disabled="true">أضف إلى Apple Wallet<em>قريبًا</em></span>}
        </div>
        <p className="join-terms">دي معاينة الكارت. ضيفه على محفظتك من الزر اللي فوق، أو اعرضه من الصفحة دي عند الاستقبال.</p>
        <p className="join-terms">بالضغط على أي زر فوق أنت موافق على الشروط وسياسة الخصوصية.</p>
        {recovery && <p className="join-terms">كود الاسترجاع: <code dir="ltr">{recovery}</code></p>}
        {!editOpen ? (
          <button className="link" type="button" onClick={() => { setEditName(member.name || ""); setEditPhone(""); setEditOpen(true); }}>تعديل البيانات أو رقم الموبايل</button>
        ) : (
          <form className="join-page-form" onSubmit={saveEdit}>
            <label>الاسم الكامل
              <input name="name" value={editName} maxLength={70} onChange={(e) => setEditName(e.target.value)} />
            </label>
            <label>رقم الموبايل
              <input name="phone" type="tel" dir="ltr" placeholder="رقم جديد لو غيّرته" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
            </label>
            <button className="primary" type="submit" disabled={busy}>احفظ</button>
            <button className="link" type="button" onClick={() => setEditOpen(false)}>إلغاء</button>
          </form>
        )}
        {err && <p className="join-terms">{err}</p>}
      </main>
    );
  }

  return (
    <main className="join-page">
      <div className="join-page-head">
        <h1>{shop}</h1>
        <p>انضم لبرنامج الولاء</p>
      </div>
      <form className="join-page-form" onSubmit={submit}>
        <label>الاسم الكامل *
          <input name="name" maxLength={70} autoComplete="name" placeholder="مثال: أحمد عاصم" />
        </label>
        <label>رقم الموبايل
          <div className="join-phone">
            <select value={cc} onChange={(e) => setCc(e.target.value)} aria-label="كود الدولة">
              {COUNTRY_CODES.map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
            <input name="phone" type="tel" dir="ltr" required autoComplete="tel" placeholder="01xxxxxxxxx" />
          </div>
        </label>
        <button className="primary" type="submit" disabled={busy}>اعمل الكارت ←</button>
        <p className="join-terms">بالضغط على الزر أنت موافق على الشروط وسياسة الخصوصية.</p>
      </form>
      {err && <p className="join-terms">{err}</p>}
    </main>
  );
}
