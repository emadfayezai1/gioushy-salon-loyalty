"use client";
import {useEffect,useState} from "react";

const HM_ICON={
 key:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="8" cy="12" r="3.2"/><path d="M11 12h9M17 12v3M20 12v2"/></svg>,
 qr:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14h1M14 20h3M20 17v4"/></svg>,
 eye:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>,
 stamp:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M7 15h10l1 5H6z"/><path d="M10 15V9a2 2 0 1 1 4 0v6"/></svg>,
 play:<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>,
 star:<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z"/></svg>,
 tick:<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M4 12.5l5 5L20 6.5"/></svg>,
 chart:<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="4" y="12" width="4" height="8"/><rect x="10" y="7" width="4" height="13"/><rect x="16" y="10" width="4" height="10"/></svg>
};
function DashHome({t,en,data,onGo}){
 const [customers,setCustomers]=useState(null);
 const [sum,setSum]=useState(null);
 useEffect(()=>{
  fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"homeSummary",programId:data.programId})})
   .then(r=>r.json()).then(v=>{if(v&&!v.error)setSum(v)}).catch(()=>{});
 },[data.programId]);
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const r=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"customers",programId:data.programId})});
    const v=await r.json();
    if(live&&Array.isArray(v.customers))setCustomers(v.customers.length);
   }catch{}
  })();
  return ()=>{live=false};
 },[data.programId]);
 const program=data.program||{};
 const active=data.subscriptionState==="active";
 const shop=data.shopName||data.programName||t("محلك","Your shop");
 const checks=[
  {key:"card",label:t("الكارت","Card"),done:Boolean(program.shopName||data.shopName)},
  {key:"trial",label:t("التجربة","Trial"),done:active},
  {key:"video",label:t("الفيديو","Video"),done:false},
  {key:"pin",label:"PIN",done:data.staffRole==="owner"},
  {key:"first",label:t("أول زبون","First customer"),done:customers>0}
 ];
 const doneCount=checks.filter(c=>c.done).length;
 return <div className="dh">
  <header className="dh-top">
   <span className="dh-avatar">{String(shop).trim().charAt(0)}</span>
   <div><b>{shop}</b><small>{t("حسابك","Your account")}</small></div>
  </header>

  <section className={"dh-trial"+(active?" paid":"")}>
   <h2>{active?t("اشتراكك شغّال","Your plan is active"):t("الوضع التجريبي المجاني","Free trial")}</h2>
   {active&&<p>{t("كل المزايا مفتوحة لحد "+new Date(Number(data.subscriptionUntil||0)).toLocaleDateString("ar-EG"),"Every feature is open until "+new Date(Number(data.subscriptionUntil||0)).toLocaleDateString("en-GB"))}</p>}
   {!active&&<>
   <p>{t("جرّب كل المزايا مجاناً لمدة ٧ أيام، بدون حد للعملاء وبدون كارت بنكي.","Try every feature free for 7 days, with no customer limit and no bank card.")}</p>
   <a className="dh-trial-btn" href={"https://wa.me/201016649036?text="+encodeURIComponent(t("عايز أفعّل اشتراك "+shop,"I want to activate the subscription for "+shop))} target="_blank" rel="noreferrer">{t("ابدأ تجربتك المجانية (٧ أيام)","Start your free trial (7 days)")}</a></>}
  </section>

  <section className="dh-launch">
   <div className="dh-launch-head">
    <div><h2>{t("إطلاق برنامج الولاء","Launch your programme")}</h2><p>{t("الجاية: اتفرج على كارتك بيشتغل إزاي","Next: watch how your card works")}</p></div>
    <span className="dh-ring">{doneCount}/{checks.length}</span>
   </div>
   <div className="dh-checks">{checks.map(c=><span key={c.key} className={c.done?"on":""}>{c.done?"✓":"○"} {c.label}</span>)}</div>
   <button type="button" className="dh-video" onClick={()=>onGo("admin")}>
    <i>▶</i><span>{t("اتفرج على الكارت وهو بيشتغل، وانت بتختم أول زبون.","Watch the card work while you stamp your first customer.")}</span><b>{t("اتفرج (دقيقة)","Watch (a minute)")}</b>
   </button>
  </section>

  <section className="dh-hello">
   <small>{t("أهلاً بيك","Welcome")}</small>
   <h1>{shop}</h1>
   <div className="dh-codes">
    <button type="button" onClick={()=>onGo("admin")}>{t("QR التسجيل","Registration QR")}</button>
    <button type="button" onClick={()=>onGo("admin")}>{t("دخول الكاشير","Cashier sign in")}</button>
   </div>
  </section>

  <section className="dh-cards">
   <div className="dh-sec-head"><h2>{t("كارت الولاء","Loyalty card")}</h2></div>
   <article className="dh-card">
    <div className="dh-card-art"><span>{(data.programName||shop).slice(0,1)}</span></div>
    <div className="dh-card-body">
     <b>{data.programName||shop}</b>
     <small>{program.rewardText||t("خدمة مجانية","A free service")} · {program.goal||5} {t("أختام","stamps")}</small>
     <div className="dh-card-actions">
      <button type="button" className="dh-primary" onClick={()=>onGo("settings")}>{t("تعديل الكارت","Edit the card")}</button>
      <button type="button" className="dh-ghost" onClick={()=>onGo("admin")}>{t("QR ورابط","QR and link")}</button>
     </div>
    </div>
   </article>
  </section>

  <section className="dh-analytics">
   <div className="dh-sec-head"><h2>{t("التحليلات","Analytics")}</h2><button type="button" className="dh-more" onClick={()=>onGo("analytics")}>{t("عرض الكل","See all")}</button></div>
   <div className="dh-kpis">
    <div><small>{t("إجمالي العملاء","Total customers")}</small><b>{customers===null?"—":customers}</b></div>
    <div><small>{t("الكارت","The card")}</small><b dir="ltr">{program.goal||5}</b></div>
   </div>
   {customers===0&&<p className="dh-empty">{t("لسه مفيش عملاء. اطبع كود التسجيل وحطه على الكاشير.","No customers yet. Print the registration code and put it on the counter.")}</p>}
  </section>
 </div>;
}

// The dashboard home: the business's own setup, in the order it happens.
// Company details, then the card, then the design, then the code customers
// scan, then the customers themselves.
function AppHome({t,en,data,onGo,save,busy}){
 const [form,F]=useState({shopName:data.shopName||"",industry:data.industry||"",name:data.programName||""});
 const [saved,SAVED]=useState("");
 const set=(k,v)=>F(current=>({...current,[k]:v}));
 const companyDone=Boolean((data.shopName||"").trim()&&(data.industry||"").trim());
 const designDone=Boolean(data.logoUrl||data.color);
 const steps=[
  {key:"company",num:1,title:t("بيانات الشركة","Company details"),body:t("اسم الشركة ومجالها واسم الكارت.","The company, its field, and the card's name."),done:companyDone,cta:""},
  {key:"design",num:2,title:t("تصميم الكارت","Card design"),body:t("اللوجو والألوان وشكل الأختام والمكافأة.","Logo, colours, stamp shape and reward."),done:designDone,cta:t("صمّم الكارت","Design the card")},
  {key:"qr",num:3,title:t("كود الكارت","The card code"),body:t("QR خاص بمحلك. العميل بيمسحه ويسجل اسمه ورقمه.","Your own QR. Customers scan it and register with a name and a phone."),done:Boolean(data.tableQr),cta:t("اعرض الكود","Show the code")},
  {key:"customers",num:4,title:t("عملاؤك","Your customers"),body:t("كل عميل سجل عندك، وأختامه ومكافآته.","Everyone who registered with you, their stamps and rewards."),done:false,cta:t("افتح العملاء","Open customers")}
 ];
 return <div className="app-home">
  <header className="app-home-head">
   <div>
    <span className="eyebrow">{t("لوحة التحكم","Dashboard")}</span>
    <h1>{data.shopName||t("محلك","Your shop")}</h1>
    <p>{data.industry?data.industry:t("كمّل بيانات شركتك عشان كارتك يطلع كامل.","Add your company details so the card is complete.")}</p>
   </div>
   <div className="app-home-side">
    <a className="app-home-link" href={"/c/"+(data.slug||"")} target="_blank" rel="noreferrer">{t("صفحة محلك","Your page")} <span dir="ltr">/c/{data.slug||""}</span></a>
    <span className={"app-chip"+(data.subscriptionState==="active"?" paid":"")}>{data.subscriptionState==="active"?t("مشترك","Subscribed"):t("تجربة","Trial")}</span>
   </div>
  </header>

  <section className="app-company">
   <h2>{t("بيانات الشركة","Company details")}</h2>
   <form onSubmit={event=>{event.preventDefault();SAVED("");save({shopName:form.shopName,industry:form.industry,name:form.name}).then(()=>SAVED("ok")).catch(()=>SAVED("err"))}}>
    <label>{t("اسم الشركة","Company name")}<input value={form.shopName} maxLength={60} onChange={e=>set("shopName",e.target.value)} placeholder={t("مثال: صالون النور","For example: Nour Salon")}/></label>
    <label>{t("المجال","Field")}<input value={form.industry} maxLength={40} onChange={e=>set("industry",e.target.value)} placeholder={t("حلاقة، مطعم، جيم…","Salon, restaurant, gym…")}/></label>
    <label>{t("اسم الكارت","Card name")}<input value={form.name} maxLength={40} onChange={e=>set("name",e.target.value)} placeholder={t("كارت النور","Nour card")}/></label>
    <button className="primary" type="submit" disabled={busy}>{busy?t("بيتحفظ…","Saving…"):t("حفظ","Save")}</button>
    {saved==="ok"&&<small className="app-saved">{t("اتحفظ.","Saved.")}</small>}
    {saved==="err"&&<small className="app-error">{t("مقدرناش نحفظ. جرّب تاني.","Could not save. Try again.")}</small>}
   </form>
  </section>

  <section className="app-steps">
   {steps.map(step=>
    <article className={"app-step"+(step.done?" done":"")} key={step.key}>
     <span className="app-step-num">{step.done?"✓":step.num}</span>
     <div>
      <h3>{step.title}</h3>
      <p>{step.body}</p>
     </div>
     {step.cta&&<button className="app-step-cta" type="button" onClick={()=>onGo(step.key)}>{step.cta}</button>}
    </article>)}
  </section>

  <section className="hm-greet">
   <small>{t("أهلا بيك","Welcome")}</small>
   <h1>{shop}</h1>
  </section>

  <section className="hm-actions">
   <button type="button" className="hm-action" onClick={()=>onGo("admin")}><span>{HM_ICON.key}</span><strong>{t("دخول الكاشير","Cashier sign in")}</strong></button>
   <button type="button" className="hm-action" onClick={()=>onGo("launch")}><span>{HM_ICON.qr}</span><strong>{t("QR التسجيل","Sign-up QR")}</strong></button>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("كارت الولاء","Loyalty card")}</h2><button type="button" className="hm-mini" disabled title={t("قريبًا","Soon")}>{t("+ برنامج جديد","+ New programme")}</button></div>
   <article className="hm-card">
    <div className="hm-card-top">
     <button type="button" className="hm-eye" onClick={()=>onGo("settings")} aria-label={t("معاينة","Preview")}>{HM_ICON.eye}</button>
     <span className="hm-card-mark">{HM_ICON.stamp}</span>
     <div><strong>{data.plan==="multi"?t("باقة النمو","Growth"):t("الباقة الأساسية","Basic")}</strong><small>{Number(data.goal||0)+" "+t("ختمات","stamps")}</small></div>
    </div>
    <div className="hm-card-actions">
     <button type="button" onClick={()=>onGo("launch")}>{t("QR و رابط","QR and link")}</button>
     <button type="button" onClick={()=>onGo("settings")}>{t("تعديل الكارت","Edit the card")}</button>
    </div>
   </article>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("الأداء","Performance")}</h2><button type="button" className="hm-mini" onClick={()=>onGo("analytics")}>{t("التحليلات ‹","Analytics ‹")}</button></div>
   <div className="hm-figs">
    {[[t("إجمالي العملاء","Total customers"),sum?sum.customers:customers??0,"hm-i1"],[t("الكروت النشطة","Active cards"),sum?sum.activeCards:0,"hm-i2"],[t("الأختام اليوم","Stamps today"),sum?sum.stampsToday:0,"hm-i3"],[t("المكافآت المستبدلة","Rewards redeemed"),sum?sum.rewardsRedeemed:0,"hm-i4"]].map(([label,value,cls])=>
     <div className="hm-fig" key={label}><span className={cls}>{HM_ICON.chart}</span><small>{label}</small><b>{value}</b></div>)}
   </div>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("أحدث العمليات","Latest operations")}</h2><button type="button" className="hm-mini" onClick={()=>onGo("activity")}>{t("عرض الكل ‹","View all ‹")}</button></div>
   {(sum&&sum.recent?sum.recent:[]).map((row,index)=>
    <div className="hm-op" key={index}><span>{row.kind==="reward"?HM_ICON.star:HM_ICON.tick}</span><b>{row.name||t("زبون","Customer")}</b><small>{row.kind==="reward"?t("استبدال مكافأة","Reward redeemed"):t("ختم جديد","New stamp")}</small></div>)}
   {sum&&sum.recent&&sum.recent.length?null:<p className="hm-empty">{t("لسه مفيش عمليات. أول ختم هيظهر هنا.","No operations yet. The first stamp shows up here.")}</p>}
  </section>

  <section className="app-qr">
   <div>
    <h2>{t("كود محلك","Your shop code")}</h2>
    <p>{t("اطبعه وحطه على الترابيزة أو الكاشير. العميل بيمسحه بكاميرا تليفونه ويسجل اسمه ورقمه، والكارت بيتعمل على طول ويضيفه على محفظته.","Print it and put it on the table or the counter. A customer scans it, registers a name and a phone, and the card is created and added to their wallet.")}</p>
    <p className="app-qr-link" dir="ltr">{(typeof location!=="undefined"?location.origin:"")+"/c/"+(data.slug||"")}</p>
   </div>
   {data.tableQr?<div className="app-qr-img"><img src={"/api/loyalty?qr&program="+encodeURIComponent(data.programId||"")} alt={t("كود المحل","Shop code")}/><button className="ghost" type="button" onClick={()=>{if(typeof window!=="undefined")window.print()}}>{t("طباعة","Print")}</button></div>:<p>{t("الكود بيظهر بعد ما تحفظ بيانات الشركة.","The code appears once your company details are saved.")}</p>}
  </section>
 </div>;
}
export default DashHome;
