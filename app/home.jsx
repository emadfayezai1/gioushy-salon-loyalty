"use client";
import {useEffect,useState} from "react";

const HM_ICON={
 key:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="8" cy="12" r="3.1"/><path d="M11 12h9M17 12v3M20 12v2"/></svg>,
 qr:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14h1M14 20h3M20 17v4"/></svg>,
 eye:<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>,
 stamp:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M7 15h10l1 5H6z"/><path d="M10 15V9a2 2 0 1 1 4 0v6"/></svg>,
 star:<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z"/></svg>,
 check:<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3"><path d="M4 12.5l5 5L20 6.5"/></svg>,
 play:<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>,
 card:<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/></svg>,
 users:<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.5a3 3 0 0 1 0 5.6M18 20c0-2.4-.8-4.2-2-5.2"/></svg>,
 clock:<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>,
 gift:<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="8" width="18" height="4"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8C10 8 7.5 7 7.5 5.2A2 2 0 0 1 11 4c1 1 1 4 1 4zM12 8c2 0 4.5-1 4.5-2.8A2 2 0 0 0 13 4c-1 1-1 4-1 4z"/></svg>,
 chevron:<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>,
 info:<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.6"/></svg>
};

// The dashboard home, block for block in the reference's order and shape.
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
 const steps=[
  {key:"card",label:t("الكارت","Card"),done:Boolean(program.shopName||data.shopName),icon:HM_ICON.card},
  {key:"trial",label:t("التجربة","Trial"),done:active,icon:HM_ICON.star},
  {key:"video",label:t("الفيديو","Video"),done:false,current:true,icon:HM_ICON.play},
  {key:"pin",label:"PIN",done:data.staffRole==="owner",icon:HM_ICON.key},
  {key:"first",label:t("أول زبون","First customer"),done:Number(customers||0)>0,icon:HM_ICON.users}
 ];
 const doneCount=steps.filter(item=>item.done).length;
 const nextStep=steps.find(item=>!item.done);
 const figures=[
  {label:t("إجمالي العملاء","Total customers"),value:sum?sum.customers:(customers??0),icon:HM_ICON.users,cls:"hm-i1"},
  {label:t("الكروت النشطة","Active cards"),value:sum?sum.activeCards:0,icon:HM_ICON.card,cls:"hm-i2"},
  {label:t("الأختام اليوم","Stamps today"),value:sum?sum.stampsToday:0,icon:HM_ICON.stamp,cls:"hm-i3"},
  {label:t("المكافآت المستبدلة","Rewards redeemed"),value:sum?sum.rewardsRedeemed:0,icon:HM_ICON.gift,cls:"hm-i4"}
 ];
 const recent=(sum&&sum.recent)?sum.recent:[];
 return <div className="dh">
  <header className="dh-brand">
   <span className="dh-brand-mark">{String(shop).trim().charAt(0)}</span>
   <div className="dh-brand-text"><b>{shop}</b><small>{t("لوحة التحكم","Dashboard")}</small></div>
   <span className="dh-brand-chev">{HM_ICON.chevron}</span>
  </header>

  <section className={"dh-trial"+(active?" paid":"")}>
   <span className="dh-trial-ico">{HM_ICON.info}</span>
   <div className="dh-trial-body">
    <h2>{active?t("اشتراكك شغّال","Your plan is active"):t("الوضع التجريبي المجاني","Free trial")}</h2>
    {active
     ?<p>{t("كل المزايا مفتوحة لحد "+new Date(until).toLocaleDateString("ar-EG"),"Every feature is open until "+new Date(until).toLocaleDateString("en-GB"))}</p>
     :<p>{t("جرّب كل المزايا مجاناً لمدة ٧ أيام، بدون حد للعملاء وبدون كارت بنكي.","Try every feature free for 7 days, with no customer limit and no bank card.")}</p>}
   </div>
   <a className="dh-trial-btn" href="/#pricing">{active?t("اشترك الآن","Subscribe now"):t("ابدأ تجربتك المجانية (7 يوم)","Start your free trial (7 days)")}</a>
  </section>

  <section className="dh-launch">
   <div className="dh-launch-head">
    <div><h2>{t("إطلاق برنامج الولاء","Launch your programme")}</h2>
     {nextStep&&<p>{t("الجاية: "+nextStep.label,"Next: "+nextStep.label)}</p>}</div>
    <span className="dh-ring">{doneCount}/{steps.length}</span>
   </div>
   <div className="dh-steps">{steps.map((item,index)=>
    <div className={"dh-step"+(item.done?" on":"")+(item.current&&!item.done?" now":"")} key={item.key}>
     {index?<i className="dh-step-line"/>:null}
     <span className="dh-step-dot">{item.done?HM_ICON.check:item.icon}</span>
     <small>{item.label}</small>
    </div>)}
   </div>
   <div className="hm-video">
    <span className="hm-video-play">{HM_ICON.play}</span>
    <div><strong>{t("اتفرج على برنامجك بيشتغل إزاي","See how your programme works")}</strong><p>{t("دقيقة واحدة من أول ما الزبون يشترك لحد ما ياخد مكافأته.","One minute from the customer joining to collecting the reward.")}</p></div>
    <span className="hm-video-pill">{t("اتفرج (دقيقة)","Watch (1 min)")}</span>
   </div>
  </section>

  <section className="hm-hello">
   <div className="hm-hello-text">
    <small>{t("أهلا بيك","Welcome")}</small>
    <h1>{shop}</h1>
    <p>{t("دي نظرة سريعة على كروتك وعملائك الجوارد.","A quick look at your card and your loyal customers.")}</p>
   </div>
   <div className="hm-hello-actions">
    <button type="button" onClick={()=>onGo("launch")}>{HM_ICON.qr}{t("QR التسجيل","Sign-up QR")}</button>
    <button type="button" onClick={()=>onGo("admin")}>{HM_ICON.key}{t("دخول الكاشير","Cashier sign in")}</button>
   </div>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("كارت الولاء","Loyalty card")}</h2><button type="button" className="hm-mini" disabled title={t("قريبًا","Soon")}>{t("+ برنامج جديد","+ New programme")}</button></div>
   <article className="hm-card">
    <div className="hm-card-top">
     <div className="hm-card-name"><strong>{t("الباقة الأساسية","Basic")}</strong><small>{Number(program.goal||data.goal||5)+" "+t("ختمات","stamps")}</small></div>
     <span className="hm-card-mark">{HM_ICON.stamp}</span>
     <button type="button" className="hm-eye" onClick={()=>onGo("settings")} aria-label={t("معاينة","Preview")}>{HM_ICON.eye}</button>
    </div>
    <div className="hm-card-actions">
     <button type="button" className="hm-card-main" onClick={()=>onGo("settings")}>{t("تعديل الكارت","Edit the card")}</button>
     <button type="button" onClick={()=>onGo("launch")}>{HM_ICON.qr}{t("QR و رابط","QR and link")}</button>
    </div>
   </article>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("الأداء","Performance")}</h2><button type="button" className="hm-mini" onClick={()=>onGo("analytics")}>{t("التحليلات ‹","Analytics ‹")}</button></div>
   <div className="hm-perf">{figures.map(item=>
    <div className="hm-fig" key={item.label}><span className={item.cls}>{item.icon}</span><small>{item.label}</small><b>{item.value}</b></div>)}
   </div>
  </section>

  <section className="hm-block">
   <div className="hm-block-head"><h2>{t("أحدث العمليات","Latest operations")}</h2><button type="button" className="hm-mini" onClick={()=>onGo("activity")}>{t("عرض الكل ‹","View all ‹")}</button></div>
   <div className="hm-ops">
    {recent.map((row,index)=>
     <div className="hm-op" key={index}>
      <span className="hm-op-ava">{String(row.name||shop).trim().charAt(0)}</span>
      <div className="hm-op-body"><b>{row.name||t("زبون","Customer")}</b>
       <small>{row.kind==="reward"?t("استبدل مكافأة","redeemed a reward"):t("ختم جديد","scored another stamp")}</small></div>
      <span className="hm-op-time">{row.when||t("النهاردة","today")}</span>
     </div>)}
    {recent.length?null:<p className="hm-empty">{t("لسه مفيش عمليات. أول ختم هيظهر هنا.","No operations yet. The first stamp shows up here.")}</p>}
   </div>
  </section>
 </div>;
}
