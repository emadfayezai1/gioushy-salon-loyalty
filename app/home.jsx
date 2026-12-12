"use client";
import {useEffect,useState} from "react";

const HM_ICON={
 key:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="8" cy="12" r="3.2"/><path d="M11 12h9M17 12v3M20 12v2"/></svg>,
 qr:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14h1M14 20h3M20 17v4"/></svg>,
 eye:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>,
 stamp:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M7 15h10l1 5H6z"/><path d="M10 15V9a2 2 0 1 1 4 0v6"/></svg>,
 star:<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z"/></svg>,
 tick:<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M4 12.5l5 5L20 6.5"/></svg>,
 chart:<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="4" y="12" width="4" height="8"/><rect x="10" y="7" width="4" height="13"/><rect x="16" y="10" width="4" height="10"/></svg>,
 play:<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>
};

// The dashboard home, in the reference's order: trial banner, onboarding, the
// greeting, the two desk buttons, the card, the four figures, the latest work.
export default function DashHome({t,en,data,onGo}){
 const [customers,setCustomers]=useState(null);
 const [sum,setSum]=useState(null);
 useEffect(()=>{
  fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"customers",programId:data.programId})})
   .then(r=>r.json()).then(v=>{if(Array.isArray(v.customers))setCustomers(v.customers.length)}).catch(()=>{});
  fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"homeSummary",programId:data.programId})})
   .then(r=>r.json()).then(v=>{if(v&&!v.error)setSum(v)}).catch(()=>{});
 },[data.programId]);
 const program=data.program||{};
 const active=String(data.subscriptionState||"trial")==="active";
 const until=Number(data.subscriptionUntil||0);
 const shop=data.shopName||data.programName||t("محلك","Your shop");
 const checks=[
  {key:"card",label:t("الكارت","Card"),done:Boolean(program.shopName||data.shopName)},
  {key:"trial",label:t("التجربة","Trial"),done:active},
  {key:"video",label:t("الفيديو","Video"),done:false},
  {key:"pin",label:"PIN",done:data.staffRole==="owner"},
  {key:"first",label:t("أول زبون","First customer"),done:Number(customers||0)>0}
 ];
 const doneCount=checks.filter(item=>item.done).length;
 const figures=[
  [t("إجمالي العملاء","Total customers"),sum?sum.customers:(customers??0),"hm-i1"],
  [t("الكروت النشطة","Active cards"),sum?sum.activeCards:0,"hm-i2"],
  [t("الأختام اليوم","Stamps today"),sum?sum.stampsToday:0,"hm-i3"],
  [t("المكافآت المستبدلة","Rewards redeemed"),sum?sum.rewardsRedeemed:0,"hm-i4"]
 ];
 const recent=(sum&&sum.recent)?sum.recent:[];
 return <div className="dh">
  <header className="dh-top">
   <span className="dh-avatar">{String(shop).trim().charAt(0)}</span>
   <div><b>{shop}</b><small>{t("حسابك","Your account")}</small></div>
  </header>

  <section className={"dh-trial"+(active?" paid":"")}>
   <h2>{active?t("اشتراكك شغّال","Your plan is active"):t("الوضع التجريبي المجاني","Free trial")}</h2>
   {active
    ?<p>{t("كل المزايا مفتوحة لحد "+new Date(until).toLocaleDateString("ar-EG"),"Every feature is open until "+new Date(until).toLocaleDateString("en-GB"))}</p>
    :<><p>{t("جرّب كل المزايا مجاناً لمدة ٧ أيام، بدون حد للعملاء وبدون كارت بنكي.","Try every feature free for 7 days, with no customer limit and no bank card.")}</p>
     <a className="dh-trial-btn" style={{background:"#e8720c"}} href="/#pricing">{t("ابدأ تجربتك المجانية (7 يوم)","Start your free trial (7 days)")}</a></>}
   {active&&<a className="dh-trial-btn" style={{background:"#e8720c"}} href="/#pricing">{t("اشترك الآن","Subscribe now")}</a>}
  </section>

  <section className="dh-launch">
   <div className="dh-launch-head">
    <div><h2>{t("إطلاق برنامج الولاء","Launch your programme")}</h2><p>{t("خمس خطوات صغيرة وبرنامجك شغّال.","Five small steps and your programme is live.")}</p></div>
    <span className="dh-ring">{doneCount}/{checks.length}</span>
   </div>
   <div className="dh-checks">{checks.map(item=><span key={item.key} className={item.done?"on":""}>{item.done?"✓":"○"} {item.label}</span>)}</div>
   <div className="hm-video">
    <span className="hm-video-play">{HM_ICON.play}</span>
    <div><strong>{t("اتفرج على برنامجك بيشتغل إزاي","See how your programme works")}</strong><p>{t("دقيقة واحدة من أول ما الزبون يشترك لحد ما ياخد مكافأته.","One minute from the customer joining to collecting the reward.")}</p></div>
    <span className="hm-video-soon">{t("الفيديو جاي قريب","The clip is coming")}</span>
   </div>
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
     <div><strong>{t("الباقة الأساسية","Basic")}</strong><small>{Number(program.goal||data.goal||5)+" "+t("ختمات","stamps")}</small></div>
    </div>
    <div className="hm-card-actions">
     <button type="button" onClick={()=>onGo("launch")}>{t("QR و رابط","QR and link")}</button>
     <button type="button" onClick={()=>onGo("settings")}>{t("تعديل الكارت","Edit the card")}</button>
    </div>
   </article>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("الأداء","Performance")}</h2><button type="button" className="hm-mini" onClick={()=>onGo("analytics")}>{t("التحليلات ‹","Analytics ‹")}</button></div>
   <div className="hm-figs">{figures.map(([label,value,cls])=>
    <div className="hm-fig" key={label}><span className={cls}>{HM_ICON.chart}</span><small>{label}</small><b>{value}</b></div>)}
   </div>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("أحدث العمليات","Latest operations")}</h2><button type="button" className="hm-mini" onClick={()=>onGo("activity")}>{t("عرض الكل ‹","View all ‹")}</button></div>
   {recent.map((row,index)=>
    <div className="hm-op" key={index}><span>{row.kind==="reward"?HM_ICON.star:HM_ICON.tick}</span><b>{row.name||t("زبون","Customer")}</b><small>{row.kind==="reward"?t("استبدال مكافأة","Reward redeemed"):t("ختم جديد","New stamp")}</small></div>)}
   {recent.length?null:<p className="hm-empty">{t("لسه مفيش عمليات. أول ختم هيظهر هنا.","No operations yet. The first stamp shows up here.")}</p>}
  </section>
 </div>;
}
