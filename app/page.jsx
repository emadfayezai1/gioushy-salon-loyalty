"use client";
import {useEffect,useState} from "react";
import CardScanner from "./card-scanner";
import CardSettings from "./card-settings";
import Customers from "./customers";
import Messages from "./messages";
import Staff from "./staff";
import Account from "./account";
const messages={
 offerSent:["جوجل قبِل إشعار العرض.","Google accepted the offer notification."],
 offerLimit:["جوجل وقف الإرسال بسبب حد الإشعارات. جرّب لاحقًا.","Google’s notification limit was reached. Try later."],
 offerFailed:["جوجل ما قبلش الإشعار. راجع إعدادات Google Wallet.","Google rejected the notification. Check Google Wallet setup."],
 offerUnconfirmed:["تعذّر تأكيد الإرسال. راجع الكارت قبل ما تبعت تاني.","Could not confirm delivery. Check a pass before resending."],
 walletUnavailable:["فعّل قناة Wallet الأول.","Set up a Wallet channel first."],camera:["تعذّر فتح الكاميرا. اسمح بالوصول إليها أو اكتب كود العضوية.","Camera unavailable. Allow camera access or type the member number."],credited:["اتسجلت زيارتك واتضاف ختم للكارت.","Visit recorded. Your stamp is on the card."],cooldown:["زيارتك اتسجلت بالفعل. تقدر تسجل تاني بعد مرور ٢٤ ساعة.","Your visit is already recorded. Allow 24 hours between visits."],ready:["مكافأتك جاهزة. ورّي كود العضوية للاستقبال.","Your reward is ready. Show reception your member code."],redeemed:["تم تأكيد استخدام المكافأة.","Reward redemption confirmed."],auth:["الكود غير صحيح. حاول مرة تانية.","That code didn’t match. Try again."],session:["الجلسة انتهت. سجّل الدخول تاني من الاستقبال.","Your session ended. Sign in at reception again."],passwordMismatch:["كلمتين السر مش زي بعض.","The two passwords do not match."],weakPassword:["كلمة السر قصيرة. خليها ٨ أحرف على الأقل.","That password is short. Use at least 8 characters."],emailTaken:["الإيميل ده مستخدم بالفعل.","That email is already in use."],ownerExists:["في حساب لصاحب المحل بالفعل. اللينك ده مقفول.","An owner account already exists. This link is closed."],forbidden:["الإجراء ده لصاحب المحل بس.","Owner only."],duplicate:["في تصنيف بنفس الاسم بالفعل. اختار اسم تاني.","A tier with this name already exists."],exists:["الرقم ده له كارت بالفعل. استخدم كود الاسترجاع.","This phone already has a card. Use your recovery code."],details:["راجع البيانات المدخلة.","Please check your details."],scan:["امسح QR الموجود في الصالون.","Scan the QR at the salon."],missing:["رقم العضوية غير موجود.","Member number not found."],ineligible:["تعذّر الاستبدال. راجع الرصيد وموعد آخر زيارة.","Unable to redeem. Check the balance and last visit."],saved:["تم حفظ العرض.","Offer saved."],network:["تعذّر الاتصال. حاول تاني.","Connection failed. Please try again."],already:["الكوبون مستلم بالفعل.","You already claimed this coupon."],full:["عدد الكوبونات خلص.","This coupon is fully claimed."],expired:["الكوبون منتهي.","This coupon has expired."],couponRedeemed:["تم استخدام الكوبون.","Coupon redeemed."]};
const empty={goal:5,discount:100,member:null};
// The platform's own front page. It is the only page a visitor sees at the
// root: what EF Stamp is, what a card does, and the two ways in, a business
// signing up or an owner signing in. A business's card page lives at /c/<slug>.
function Landing({t,en,platform,onDone}){
 const [view,V]=useState("signup");
 const [form,F]=useState({businessName:"",email:"",password:"",slug:""});
 const [busy,BUSY]=useState(false);
 const [error,ERR]=useState("");
 const set=(k,v)=>F(current=>({...current,[k]:v}));
 async function call(body){
  const r=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const v=await r.json().catch(()=>({}));
  if(!r.ok){const err=Error(v.error||"network");err.detail=v.detail||"";throw err}
  return v;
 }
 async function submit(event){
  event.preventDefault();ERR("");BUSY(true);
  try{
   if(view==="signup"){
    const made=await call({action:"businessSignup",businessName:form.businessName,phone:form.phone||"",email:form.email,password:form.password,slug:form.slug||form.businessName});
    if(made&&made.programId){location.href="/app?wizard=1&program="+encodeURIComponent(made.programId);return}
   }else{
    const session=await call({action:"ownerLogin",email:form.email,password:form.password});
    if(session&&session.programId){location.href="/app?program="+encodeURIComponent(session.programId);return}
    onDone&&onDone();
    location.reload();
    return;
   }
  }catch(failure){
   ERR(failure.message||"network");
  }finally{BUSY(false)}
 }
 return <><main className="landing">
  <section className="landing-hero">
   <div className="landing-copy">
    <span className="eyebrow">{t("كارت ولاء رقمي لمحلك","A digital loyalty card for your shop")}</span>
    <h1>{t("كارت ولاء لمحلك، على تليفون عميلك","Your shop's loyalty card, on your customer's phone")}</h1>
    <p>{t("اعمل حساب لمحلك في دقيقة، صمّم الكارت باسمك وألوانك، وخلّي عملاءك يجمعوا الأختام من غير ورق ولا تطبيق.","Create your shop's account in a minute, design the card in your own name and colours, and let customers collect stamps with no paper and no app.")}</p>
    <div className="landing-actions">
     <a className="primary" href="#join">{t("اعمل حساب لمحلك","Create your shop account")}</a>
     <a className="ghost" href="#login" onClick={()=>V("login")}>{t("دخول المحلات","Business sign in")}</a>
    </div>
    <ul className="join-points landing-points">
     <li>{t("كارت على Google Wallet من غير تطبيق","A card in Google Wallet, no app")}</li>
     <li>{t("أختام ومكافآت وكوبونات وإحالات","Stamps, rewards, coupons and referrals")}</li>
     <li>{t("كل محل ببياناته لوحده","Every business keeps its own data")}</li>
    </ul>
   </div>
   <div className="landing-art" aria-hidden="true">
    <div className="landing-card">
     <div className="landing-card-top"><span className="landing-mark">{platform}</span></div>
     <div className="landing-dots">{Array.from({length:6},(_,i)=><i key={i} className={i<4?"on":""}/>)}<b>✧</b></div>
     <div className="landing-card-foot"><span>{t("المكافأة","Reward")}<b>{t("خدمة مجانية","A free service")}</b></span><span>{t("الأختام","Stamps")}<b dir="ltr">4 / 6</b></span></div>
    </div>
   </div>
  </section>

  <section className="landing-form" id="join">
   <div className="landing-form-copy">
    <span className="eyebrow">{view==="signup"?t("ابدأ من هنا","Start here"):t("دخول المحلات","Business sign in")}</span>
    <h2>{view==="signup"?t("اعمل حساب لمحلك","Create your shop account"):t("ادخل على لوحة محلك","Open your dashboard")}</h2>
    <p>{view==="signup"?t("الإيميل ده هو اللي هتدخل بيه على لوحة التحكم. مفيش رسالة تأكيد دلوقتي، الحساب بيفتح على طول.","This email is what you sign in with. There is no confirmation email yet, the account opens straight away."):t("نفس الإيميل وكلمة السر اللي عملت بيهم الحساب.","The same email and password you signed up with.")}</p>
   </div>
   <form className="join-form landing-signup" id="login" onSubmit={submit}>
    {view==="signup"&&<label>{t("اسم المحل","Shop name")}<input value={form.businessName} maxLength={60} required onChange={e=>set("businessName",e.target.value)} placeholder={t("مثال: صالون النور","For example: Nour Salon")}/></label>}
    {view==="signup"&&<label>{t("رقم الموبايل (واتساب)","Mobile (WhatsApp)")}<input dir="ltr" inputMode="tel" value={form.phone||""} maxLength={20} onChange={e=>set("phone",e.target.value)} placeholder="01xxxxxxxxx"/></label>}
    <label>{t("الإيميل","Email")}<input type="email" dir="ltr" value={form.email} required autoComplete="email" onChange={e=>set("email",e.target.value)} placeholder="you@shop.com"/></label>
    <label>{t("كلمة السر","Password")}<input type="password" dir="ltr" value={form.password} required autoComplete={view==="signup"?"new-password":"current-password"} onChange={e=>set("password",e.target.value)} placeholder={t("٨ أحرف على الأقل","At least 8 characters")}/></label>
    {view==="signup"&&<label>{t("عنوان صفحتك (اختياري)","Your page address (optional)")}<input dir="ltr" value={form.slug} maxLength={40} onChange={e=>set("slug",e.target.value)} placeholder={t("اسم-المحل","my-shop")}/><small className="landing-hint">{t("هيبقى لينك محلك: /c/اسم-المحل. تقدر تغيّره بعدين من لوحة التحكم.","That becomes your shop link: /c/your-name. You can change it later from the dashboard.")}</small></label>}
    {error&&<aside role="status">{MESSAGES[error]?.[+en]||error}</aside>}
    <button className="primary" disabled={busy} type="submit">{busy?t("لحظة…","One moment…"):view==="signup"?t("إنشاء الحساب","Create the account"):t("دخول","Sign in")}</button>
    <button className="link" type="button" onClick={()=>{ERR("");V(view==="signup"?"login":"signup")}}>{view==="signup"?t("عندي حساب بالفعل","I already have an account"):t("معنديش حساب، أعمل واحد","No account yet, create one")}</button>
   </form>
  </section>

  <section className="landing-steps">
   {[[t("١","1"),t("اعمل حساب","Create an account"),t("اسم المحل وإيميل وكلمة سر. الكارت بيتعمل على طول.","Your shop name, an email and a password. The card exists immediately.")],
     [t("٢","2"),t("صمّم الكارت","Design the card"),t("الاسم واللوجو والألوان وعدد الأختام والمكافأة. كله من لوحة واحدة.","Name, logo, colours, stamp count and reward, all from one dashboard.")],
     [t("٣","3"),t("خلّي عملاءك يجمعوا","Let customers collect"),t("كل عميل بيعمل كارت لوحده من لينك محلك، والأختام بتتسجل عند الاستقبال.","Each customer makes their own card from your link, and stamps are recorded at the desk.")]].map(([num,title,body])=>
    <article className="landing-step" key={title}><i>{num}</i><h3>{title}</h3><p>{body}</p></article>)}
  </section>

  <footer className="landing-foot"><span className="landing-mark">{platform}</span><small>{t("كروت ولاء للمحلات، من غير ورق.","Loyalty cards for shops, without paper.")}</small></footer>
 </main></>;
}

// The dashboard's own way in. One screen, one job: sign the business in.
function AppAuth({t,en,platform,staffOpen,setStaffOpen}){
 const [form,F]=useState({email:"",password:"",key:"",pin:""});
 const [busy,BUSY]=useState(false);
 const [error,ERR]=useState("");
 const set=(k,v)=>F(current=>({...current,[k]:v}));
 async function send(body){
  BUSY(true);ERR("");
  try{
   const r=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const v=await r.json().catch(()=>({}));
   if(!r.ok)throw Error(v.error||"network");
   const target=v.programId?("/app?program="+encodeURIComponent(v.programId)):"/app";
   location.href=target;
  }catch(failure){ERR(MESSAGES[failure.message]?.[+en]||failure.message||"network")}
  finally{BUSY(false)}
 }
 return <div className="app-auth">
  <div className="app-auth-card">
   <div className="app-auth-brand"><span className="landing-brand-mark">EF</span><span>{platform}</span></div>
   <h1>{t("دخول لوحة التحكم","Sign in to your dashboard")}</h1>
   <p>{t("بإيميل المحل وكلمة السر.","With your shop email and password.")}</p>
   <form onSubmit={event=>{event.preventDefault();send({action:"ownerLogin",email:form.email,password:form.password})}}>
    <label>{t("إيميل صاحب المحل","Owner email")}<input dir="ltr" type="email" autoComplete="email" value={form.email} onChange={e=>set("email",e.target.value)} placeholder="you@shop.com"/></label>
    <label>{t("كلمة السر","Password")}<input dir="ltr" type="password" autoComplete="current-password" value={form.password} onChange={e=>set("password",e.target.value)} placeholder="••••••••"/></label>
    {error&&<aside role="status">{error}</aside>}
    <button className="primary" type="submit" disabled={busy}>{busy?t("لحظة…","One moment…"):t("دخول","Sign in")}</button>
   </form>
   <button className="app-auth-more" type="button" onClick={()=>setStaffOpen(!staffOpen)}>{staffOpen?t("إخفاء دخول الموظفين","Hide staff sign in"):t("دخول الموظفين","Staff sign in")}</button>
   {staffOpen&&<div className="app-auth-staff">
    <form onSubmit={event=>{event.preventDefault();send({action:"staffPin",pin:form.pin})}}>
     <label>{t("الرقم السري بتاعك","Your PIN")}<input dir="ltr" inputMode="numeric" maxLength={6} type="password" value={form.pin} onChange={e=>set("pin",e.target.value)} placeholder="••••"/></label>
     <button className="ghost" type="submit" disabled={busy}>{t("دخول بالرقم السري","Sign in with PIN")}</button>
    </form>
    <form onSubmit={event=>{event.preventDefault();send({action:"staff",key:form.key})}}>
     <label>{t("كلمة مرور الاستقبال","Reception password")}<input dir="ltr" type="password" value={form.key} onChange={e=>set("key",e.target.value)} placeholder="••••••••"/></label>
     <button className="ghost" type="submit" disabled={busy}>{t("دخول الاستقبال","Reception sign in")}</button>
    </form>
   </div>}
   <a className="app-auth-back" href="/">{t("رجوع للموقع","Back to the site")}</a>
  </div>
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

export default function Home(){
 const [mounted,setMounted]=useState(false),[editOpen,setEditOpen]=useState(false),[editName,setEditName]=useState(""),[editPhone,setEditPhone]=useState(""),[cc,setCc]=useState("+20"),[setupTok,setSetupTok]=useState(""),[setupOn,setSetupOn]=useState(false),[setupDetail,setSetupDetail]=useState(""),[pw,setPw]=useState(""),[en,E]=useState(false),[data,D]=useState(empty),[mode,M]=useState("card"),[notice,N]=useState(""),[busy,B]=useState(false),[recovery,R]=useState(""),[record,Q]=useState(null),[loaded,L]=useState(false);
 const [offerPreview,setOfferPreview]=useState(""),[offerResult,setOfferResult]=useState(null);
 const [scanner,S]=useState(""),[code,C]=useState(""),[walletWarning,W]=useState(false),[svcState,SV]=useState([]),[claim,setClaim]=useState(null),[origin,setOrigin]=useState(""),[gone,GONE]=useState(false),[scanProgram,setScanProgram]=useState(""),[staffOpen,setStaffOpen]=useState(false);
useEffect(()=>{setMounted(true)},[]);
 useEffect(()=>{
  try{
   const slug=(/^\/c\/([a-z0-9-]{1,40})/i.exec(location.pathname||"")||[])[1]||"";
   const app=/^\/app(\/|$)/i.test(location.pathname||"");
   const shop=data.programName||data.shopName||"";
   document.title=slug?(shop||"EF Stamp")+" | كارت الولاء":app?("لوحة التحكم | "+(data.platform?.name||"EF Stamp")):(data.platform?.name||"EF Stamp")+" | كروت ولاء للمحلات";
  }catch(e){}
 },[data.programName,data.shopName,data.platform]);
 const t=(a,b)=>en?b:a,m=data.member,goal=data.goal,count=m?.stamps||0;
 const services=data.services||[];
 const cardMode=data.mode||"stamps";
 const serviceList=(data.serviceList||[]).filter(item=>item.active!==false);
 // Which business this page is for: /c/<slug> on the platform, nothing on the
 // root, where the default business answers.
 const tenant=()=>{try{
  const hit=/^\/c\/([a-z0-9-]{1,40})/i.exec(location.pathname||"");
  if(hit)return hit[1].toLowerCase();
  // The dashboard opens as /staff?program=<id>, because an owner's session is
  // only valid for their own business.
  return (new URLSearchParams(location.search).get("program")||"").toLowerCase();
 }catch{return ""}};
 // Browser-only values must never be read during the server render: the page
 // renders on the server first, where neither storage nor location exists.
 const visitKey=()=>{try{return sessionStorage.getItem("visit")||""}catch{return ""}};
 // The dashboard is its own place: /app, with an app shell and no marketing
 // chrome around it.
 const isApp=()=>{try{return /^\/app(\/|$)/i.test(location.pathname||"")}catch{return false}};
 const post=async(body)=>{const slug=tenant()||scanProgram;const r=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(slug?{...body,programId:slug}:body)});const v=await r.json();if(!r.ok){const err=Error(v.error||"network");err.detail=v.detail||"";throw err}return v};
 async function refresh(){
  const slug=tenant();
  const visit=slug?"":visitKey();
  const query=slug?"?program="+encodeURIComponent(slug):(visit?"?scan="+encodeURIComponent(visit):"");
  const r=await fetch("/api/loyalty"+query,{cache:"no-store"});
  if(r.status===404){GONE(true);throw Error("notFound")}
  if(!r.ok)throw Error("network");
  let d=await r.json();D(d);L(true);
  // A scanned table QR lands on the platform page, so remember which business
  // that key belongs to and use it for everything the visitor does next.
  if(!slug&&visit)setScanProgram(d.programId||"");
  return d;
 }
 useEffect(()=>{
  E(localStorage.getItem("lang")==="en");
  setOrigin(location.origin);
  const ref=new URLSearchParams(location.search).get("ref");
  if(ref){sessionStorage.setItem("ref",ref.toUpperCase());history.replaceState(null,"",location.pathname);}
  const setupParams=new URLSearchParams(location.search);
  if(setupParams.has("setup")){setSetupTok(setupParams.get("setup")||"");setSetupOn(true);M("admin");}
  const tableKey=new URLSearchParams(location.hash.slice(1)).get("visit");
  if(tableKey){sessionStorage.setItem("visit",tableKey);history.replaceState(null,"",location.pathname+location.search);}
  if(location.pathname==="/staff"||new URLSearchParams(location.search).has("staff"))M("admin");
  refresh().catch(()=>N("network"));
  const onFocus=()=>refresh().catch(()=>{});
  window.addEventListener("focus",onFocus);
  return ()=>window.removeEventListener("focus",onFocus);
 },[]);
 useEffect(()=>{document.documentElement.lang=en?"en":"ar";document.documentElement.dir=en?"ltr":"rtl"},[en]);
 function switchMode(v){M(v);N("");R("");Q(null);S("");C("");W(false);setOfferPreview("");SV([])}
 async function run(fn){B(true);N("");W(false);try{await fn()}catch(e){N(messages[e.message]?e.message:"network")}finally{B(false)}}
 function form(fn){return e=>{e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));run(()=>fn(fields))}}
 async function sendOffer(message){
  setOfferPreview("");
  setOfferResult(null);
  const result=await post({action:"notifyOffer",message});
  const summary={google:result.google,accepted:0,failed:0,apple:result.appleRevision!==null};
  setOfferResult({...summary});
  if(!summary.apple)return;
  try{
   let cursor=0;
   do{
    const batch=await post({action:"notifyAppleBatch",revision:result.appleRevision,cursor});
    if(batch.superseded){summary.incomplete=true;break;}
    summary.accepted+=batch.accepted;
    summary.failed+=batch.failed;
    cursor=batch.next;
   }while(cursor!==null);
  }catch{
   summary.incomplete=true;
  }
  setOfferResult({...summary});
 }
 async function scanCard(value){
  const id=value.trim().toUpperCase();
  const action=scanner==="visit"&&!serviceList.length?"staffVisit":"lookup";
  S("");C(id);Q(null);SV([]);
  await run(async()=>{
   const result=await post({action,id});
   Q(result.record);
   SV(result.services||[]);
   if(result.goal)D(current=>({...current,goal:result.goal,discount:result.discount}));
   W(result.walletSynced===false);
   if(result.notice)N(result.notice);
  });
 }
 const cooldownHours=Number(data.cooldownHours)||24;
 const cooldown=t(cooldownHours===24?"زيارة واحدة كل يوم":"زيارة واحدة كل "+cooldownHours+" ساعة",cooldownHours===24?"One visit every day":"One visit every "+cooldownHours+" hours");
 const reward=data.rewardText||(data.discount===100?t("خدمة مجانية","A complimentary service"):t("خصم "+data.discount+"٪",data.discount+"% off"));
 const couponLine=item=>item.kind==="percent"?t("خصم "+item.value+"٪",item.value+"% off"):item.kind==="amount"?t("خصم "+item.value+" ج.م",item.value+" EGP off"):item.itemText;
 const coupons=data.coupons||[];
 const programFacts=[...(goal>0?[{v:String(goal),l:t("أختام تكمّل الكارت","stamps fill the card"),ltr:true}]:[]),...(reward?[{v:reward,l:t("مكافأتك لما تكمّل","your reward when it is full"),ltr:false}]:[]),...(coupons.length>0?[{v:String(coupons.length),l:t("كوبونات على الكارت","coupons on the card"),ltr:true}]:[])];
 const inviteLink=origin&&data.invite?.code?origin+"/?ref="+data.invite.code:"";
 const referralLine=data.referralReward==="stamp"?t("لما صاحبك ينضم بكودك، هتاخد ختم زيادة على كارتك.","When a friend joins with your code you get an extra stamp."):data.referralReward==="points"?t("لما صاحبك ينضم بكودك، هتاخد "+data.referralValue+" نقطة.","When a friend joins with your code you get "+data.referralValue+" points."):data.referralReward==="coupon"?t("لما صاحبك ينضم بكودك، هتاخد كوبون.","When a friend joins with your code you get a coupon."):t("كل صاحب يجي بكودك بيتسجل ليك.","Every friend who joins with your code is linked to you.");
 const input=(label,key,props={})=><label>{label}<input name={key} required {...props}/></label>;
 const submit=(a,b)=><button className="primary" disabled={busy||!loaded}>{t(a,b)}</button>;
 const onApp=isApp();
 const shellNav=data.staff?<nav className="shell-nav">
  {onApp&&<button type="button" className={"shell-tab"+(mode==="home"?" active":"")} onClick={()=>M("home")}>{t("الرئيسية","Home")}</button>}
  {[["admin","الاستقبال"],["settings","تعديل الكارت"],["customers","العملاء"],["messages","الرسايل"],["staff","الموظفين"],["account","الحساب"]].map(([key,label])=>
   <button key={key} type="button" className={"shell-tab"+(mode===key?" active":"")} disabled={key!=="admin"&&key!=="settings"&&data.staffRole!=="owner"} onClick={()=>M(key)}>{label}</button>)}
 </nav>:null;
 if(onApp&&!data.staff)return <AppAuth t={t} en={en} platform={data.platform?.name||"EF Stamp"} staffOpen={staffOpen} setStaffOpen={setStaffOpen}/>;
  // The server and the first client paint agree on this neutral screen, then the
 // real page renders. Without it the server emitted the legacy landing markup
 // and hydration replaced it, which is what looked like "the old site".
 if(!mounted||!loaded)return <main className="boot"><span className="boot-mark">EF</span><p>{t("لحظة…","One moment…")}</p></main>;
 const onPlatformRoot=!tenant()&&!scanProgram&&!visitKey();
 if(loaded&&onPlatformRoot&&!data.staff&&!data.member&&mode!=="admin")return <><header className="landing-head"><span className="landing-brand"><span className="landing-brand-mark">EF</span>{data.platform?.name||"EF Stamp"}</span><a className="head-signin" href="/app">{t("دخول","Sign in")}</a><button className="lang" onClick={()=>{E(!en);localStorage.setItem("lang",en?"ar":"en")}}>{en?"العربية":"English"}</button></header><Landing t={t} en={en} platform={data.platform?.name||"EF Stamp"} onDone={()=>refresh().catch(()=>{})}/></>;
 // The customer page for a business (never the platform root): a focused join
 // screen, then the card. No marketing chrome in front of a customer.
 const tenantSlug=(()=>{try{return /^\/c\/([a-z0-9-]{1,40})/i.exec(location.pathname||"")?.[1]||""}catch{return ""}})();
 if(loaded&&tenantSlug&&!data.staff&&!data.member&&mode!=="admin"){
  return <main className="join-page">
   <div className="join-page-head">
    <h1>{data.programName||data.shopName||""}</h1>
    <p>{mode==="restore"?t("استرجع كارتك","Restore your card"):t("انضم لبرنامج الولاء","Join our rewards program today")}</p>
   </div>
   <form className="join-page-form" onSubmit={form(async fields=>{const phone=String(fields.phone||"").trim();const v=await post({action:mode==="restore"?"restore":"register",public:true,scan:sessionStorage.getItem("visit"),ref:sessionStorage.getItem("ref"),...fields,phone:mode==="restore"?phone:(cc==="+20"?phone:cc+phone.replace(/^0+/,""))});if(v.recovery)R(v.recovery);M("card");await refresh()})}>
    {mode==="restore"?input(t("كود الاسترجاع","Recovery code"),"key"):<>
     {input(t("الاسم الكامل","Full name"),"name",{maxLength:70,autoComplete:"name",placeholder:t("مثال: أحمد عاصم","e.g. Ahmed Assem")})}
     <label>{t("رقم الموبايل","Phone number")}
      <div className="join-phone">
       <select value={cc} onChange={e=>setCc(e.target.value)} aria-label={t("كود الدولة","Country code")}>
        <option value="+20">+20</option><option value="+966">+966</option><option value="+971">+971</option><option value="+965">+965</option><option value="+974">+974</option><option value="+973">+973</option><option value="+962">+962</option><option value="+961">+961</option>
       </select>
       <input name="phone" type="tel" dir="ltr" required autoComplete="tel" placeholder="01xxxxxxxxx" onChange={e=>{e.target.dataset.cc=cc}}/>
      </div>
     </label>
    </>}
    <button className="primary" type="submit" disabled={busy||!loaded}>{mode==="restore"?t("استرجاع","Restore"):t("اعمل الكارت","Get my card")}</button>
    <p className="join-terms">{t("بالضغط على الزر أنت موافق على الشروط وسياسة الخصوصية.","By adding this card you agree to our Terms and Privacy Policy.")}</p>
   </form>
   <button className="link join-switch" type="button" onClick={()=>switchMode(mode==="restore"?"card":"restore")}>{mode==="restore"?t("اعمل كارت جديد","Create a new card"):t("عندي كارت بالفعل","I already have a card")}</button>
  </main>;
 }
 // The card a customer sees after joining, on the business's own page.
 if(loaded&&tenantSlug&&!data.staff&&data.member&&mode!=="admin"){
  const filledCount=Math.min(count,goal);
  return <main className="card-page">
   <div className="join-page-head">
    <h1>{data.programName||data.shopName||""}</h1>
    <p>{data.member.name}</p>
   </div>
   <div className="card-page-pass">
    <div className="pass" style={{background:data.color||"#2A2823",color:data.textColor||"#FFF5E2"}}>
     <div className="pass-top">
      <span className="pass-logo"><span>{String(data.programName||"").slice(0,1)}</span></span>
      <span className="pass-shop">{data.programName||data.shopName}</span>
      <span className="pass-badge"><small>{t("المكافأة","REWARD")}</small><b>CARD</b></span>
     </div>
     <div className="pass-band">
      <div className="pass-stamps rows">{Array.from({length:goal},(_,i)=><i key={i} className={i<filledCount?"on":""}/>)}</div>
      <div className="pass-scan"><span>{t("امسح للختم","Scan to stamp")}</span></div>
     </div>
     <div className="pass-bottom">
      <span className="pass-reward"><small>{t("المكافأة","REWARD")}</small><b>{reward||t("خدمة مجانية","A free service")}</b></span>
      <span className="pass-count"><small>{t("الأختام","STAMPS")}</small><b dir="ltr">{count} / {goal}</b></span>
     </div>
    </div>
   </div>
   <div className="card-page-actions">
    {data.googleWallet&&<a className="wallet-btn" href="/api/google-wallet">{t("إضافة إلى Google Wallet","Add to Google Wallet")}</a>}
    {data.wallet&&<a className="wallet-btn ghost" href="/api/wallet">{t("إضافة إلى Apple Wallet","Add to Apple Wallet")}</a>}
   </div>
   <p className="join-terms">{t("أضف الكارت على محفظة موبايلك، ووريه للاستقبال عشان تسجّل زيارتك.","Add the card to your phone wallet, then show it at the counter to record your visit.")}</p>
   {!editOpen?<button className="link" type="button" onClick={()=>{setEditName(data.member.name||"");setEditPhone("");setEditOpen(true)}}>{t("تعديل البيانات أو رقم الموبايل","Edit details or phone number")}</button>
   :<form className="join-page-form" onSubmit={form(async fields=>{await post({action:"memberUpdate",name:fields.name,phone:fields.phone});setEditOpen(false);await refresh()})}>
     {input(t("الاسم الكامل","Full name"),"name",{maxLength:70,defaultValue:data.member.name||""})}
     {input(t("رقم الموبايل","Phone number"),"phone",{type:"tel",dir:"ltr",placeholder:t("رقم جديد لو غيّرته","New number if it changed")})}
     <button className="primary" type="submit" disabled={busy}>{t("احفظ","Save")}</button>
     <button className="link" type="button" onClick={()=>setEditOpen(false)}>{t("إلغاء","Cancel")}</button>
    </form>}
  </main>;
 }
 if(gone)return <><main><section className="band gone-page"><span className="eyebrow">{t("مش موجودة","Not found")}</span><h1>{t("الصفحة دي مش موجودة","This page does not exist")}</h1><p>{t("الرابط ده مش تابع لأي محل على المنصة. اتأكد من اللينك، أو ابدأ من صفحة المنصة.","This link does not belong to a business on the platform. Check the link, or start from the platform page.")}</p><a className="primary" href="/">{t("صفحة المنصة","Platform page")}</a></section></main></>;
 const wizardOn=(()=>{try{return onApp&&data.staff&&new URLSearchParams(location.search).get("wizard")==="1"}catch{return false}})();
 if(wizardOn)return <CardWizard shopName={data.program?.shopName||data.programName} busy={busy}
  programId={data.programId}
  onDone={async v=>{await post({action:"editorSave",programId:data.programId,patch:v});await refresh();}} />;
 if(onApp&&data.staff&&(mode==="home"||mode==="card"))return <AppHome t={t} en={en} data={data} busy={busy} onGo={key=>M(key==="design"?"settings":key==="qr"?"admin":key==="customers"?"customers":"home")} save={patch=>post({action:"editorSave",patch})}/>;
 return <>{!onApp&&<header>{(data.logoUrl||data.wideLogoUrl)?<img src={data.logoUrl||data.wideLogoUrl} alt={data.shopName||"Loyalty card"}/>:<span className="brand-fallback">{data.programName||data.shopName||""}</span>}<button className="lang" onClick={()=>{E(!en);localStorage.setItem("lang",en?"ar":"en")}}>{en?"العربية":"English"}</button></header>}<main>
 {mode==="settings"||mode==="customers"||mode==="messages"||mode==="staff"||mode==="account"?null:mode!=="admin"?<><nav className="site-nav" aria-label="أقسام الصفحة"><a className="nav-brand" href="#top">{String(data.programName||data.shopName||"").toUpperCase()}{data.programId==="gioushy"&&<small>BEAUTY SALON</small>}</a><div className="nav-links"><a href="#join">{t("اعمل كارتك","Get your card")}</a><a href="#how">{t("إزاي بيشتغل","How it works")}</a><a href="#features">{t("المميزات","Features")}</a><a href="#compare">{t("ليه رقمي","Why digital")}</a><a href="#faq">{t("الأسئلة","FAQ")}</a></div><a className="nav-cta" href="/app">{t("دخول","Sign in")}</a></nav><section className="hero" id="top"><div className="hero-copy"><span className="eyebrow">{t("كارت ولاء رقمي","A digital loyalty card")}</span><h1>{t("كارتك في تليفونك، والأختام بتتجمّع لوحدها","Your card lives in your phone")}</h1><p className="lede">{t("من غير كارت ورق. تمسح كود الترابيزة عند الاستقبال، الختم بيتسجل على كارتك، ولما تكمّل بتاخد مكافأتك.","No paper card. Scan the table code at reception, your stamp is recorded, and your reward is waiting when the card is full.")}</p><div className="hero-cta"><a className="primary" href={m?"#balance":"#join"}>{m?t("شوف رصيدك","See your balance"):t("افتح كارتك","Get your card")}</a>{data.googleWallet&&<a className="ghost" href="/api/google-wallet">{t("إضافة إلى Google Wallet","Add to Google Wallet")}</a>}</div><small className="hero-note">{t("بيشتغل على Google Wallet، ومن غير ما تنزّل أي تطبيق.","Works with Google Wallet. No app to download.")}</small></div><div className="hero-art"><div className="phone-frame"><div className="phone-notch"></div><div className="membership" style={{background:data.color||"#2A2823",color:data.textColor||"#FFF5E2"}}><svg className="wave" viewBox="0 0 500 220" preserveAspectRatio="none" aria-hidden="true">{Array.from({length:38},(_,i)=><path key={i} d={'M '+(165+i*3)+' -20 C '+(400+i*1.7)+' 100 '+(160+i*3)+' 150 '+(370+i*4)+' 245'}/>)}</svg><div className="mc-top"><div className="mc-brand">{String(data.programName||data.shopName||"").toUpperCase()}{data.programId==="gioushy"&&<small>BEAUTY SALON</small>}</div><div className="mc-who"><small>{t("الاسم","NAME")}</small><b>{m?m.name:t("بطاقة العضوية","Membership card")}</b></div></div>{m?<div className="mc-face">{cardMode==="discount"?<div className="mc-big"><b>{data.discount}%</b><small>{t("خصم على كل زيارة","off every visit")}</small></div>:cardMode==="points"?<div className="mc-big"><b>{count}</b><small>{t("نقطة","points")}</small></div>:<div className="mc-stamps" style={data.stampsPerRow>0?{maxWidth:(Number(data.stampsPerRow)*44+8*Math.max(0,Number(data.stampsPerRow)-1))+"px"}:undefined}>{Array.from({length:goal},(_,i)=><span key={i} className={i<count?"on":""}><i>{i<count?"✓":i+1}</i></span>)}<span className="mc-gift">✧</span></div>}</div>:<div className="mc-empty"><b dir="ltr">LOYALTY</b><small>{t("امسح كود الترابيزة عند الاستقبال","Scan the table code at reception")}</small></div>}<div className="mc-rule"/><div className="mc-bottom"><div className="mc-field"><small>{t("المكافأة","REWARD")}</small><b>{cardMode==="discount"?t("خصم "+data.discount+"٪",data.discount+"% off"):(reward||t("خدمة مجانية","A free service"))}</b></div><div className="mc-field mc-count"><small>{t("الأختام","STAMPS")}</small><b dir="ltr">{count} / {goal}</b></div>{m&&<img className="mc-qr" src="/api/loyalty?memberQr" alt={t("رمز QR الخاص بكارت عضويتك","Your loyalty card QR code")}/>}</div></div></div><div className="phone-caption">{t("كارتك على Google Wallet","Your card on Google Wallet")}</div></div></section>{!m?<section className="band join-band" id="join"><div className="join-copy"><span className="eyebrow">{t("ابدأ من هنا","Start here")}</span><h2>{mode==="restore"?t("استرجاع الكارت","Restore your card"):t("افتح كارتك","Join the loyalty program")}</h2><p>{t("اكتب اسمك ورقم موبايلك والكارت بيتعمل على طول. ونفس الكارت هو اللي بتضيفه على Google Wallet من غير أي تطبيق.","Type your name and number and your card is created instantly. The same card is the one you add to Google Wallet, no app needed.")}</p><ul className="join-points"><li>{t("الكارت بيوصلك على طول","Your card is ready instantly")}</li><li>{t("أضفه على Google Wallet بزرار واحد","One tap adds it to Google Wallet")}</li><li>{t("الأختام والمكافأة على نفس الكارت","Stamps and rewards on the same card")}</li></ul></div><div className="join-form"><form onSubmit={form(async fields=>{const v=await post({action:mode==="restore"?"restore":"register",scan:sessionStorage.getItem("visit"),ref:sessionStorage.getItem("ref"),...fields});if(v.recovery)R(v.recovery);M("card");await refresh()})}>{mode==="restore"?input(t("كود الاسترجاع","Recovery code"),"key"):<>{input(t("الاسم","Name"),"name",{maxLength:70,autoComplete:"given-name"})}{input(t("رقم الموبايل","Phone number"),"phone",{type:"tel",dir:"ltr",autoComplete:"tel"})}</>}{submit(mode==="restore"?"استرجاع":"إنشاء الكارت",mode==="restore"?"Restore card":"Create card")}</form><button className="link" onClick={()=>switchMode(mode==="restore"?"card":"restore")}>{mode==="restore"?t("إنشاء كارت جديد","Create a new card"):t("عندي كارت بالفعل","I already have a card")}</button></div></section>:<section><h2>{cardMode!=="discount"&&count>=goal?t("مكافأتك مستنياك","Your reward is waiting"):t("زيارتك الجاية","Your next visit")}</h2><p>{cardMode==="discount"?t("ورّي كود العضوية للاستقبال عشان ياخد خصم "+data.discount+"٪ على زيارتك.","Show your member code at reception for "+data.discount+"% off your visit."):count>=goal?t("ورّي كود العضوية للاستقبال في الزيارة التالية لتأكيد الخدمة.","Show reception your member number on the next visit to redeem."):t("بعد الحساب، ورّي كارتك للاستقبال لتسجيل الزيارة. زيارة واحدة كل ٢٤ ساعة.","Show your card at checkout. One visit every 24 hours.")}</p><button className="link" onClick={()=>run(async()=>R((await post({action:"recovery"})).recovery))}>{t("عرض كود استرجاع الكارت","Show recovery code")}</button></section>}
 
 {services.length>0&&<section className="progress"><div className="row"><h2>{cardMode==="discount"?t("عضويتك","Your membership"):cardMode==="points"?t("رصيد النقاط","Points balance"):t("رصيد الزيارات","Visit balance")}</h2>{services.length===0&&cardMode!=="discount"&&<b>{count} / {goal}</b>}</div>{cardMode==="discount"?<div className="mode-discount"><b>{data.discount}%</b><small>{t("خصم لكل الأعضاء على كل زيارة. مفيش أختام تتجمع.","A member discount on every visit. Nothing to collect.")}</small></div>:services.length>0?<div className="svc-card-list">{services.map(item=><div key={item.id} className={"svc-card"+(item.goal&&item.stamps>=item.goal?" done":"")}><div className="svc-line"><span>{item.name}</span><small>{item.rewardText||reward}</small></div><div className="svc-dots-row"><div className="svc-dots">{Array.from({length:item.goal||goal},(_,i)=><i key={i} className={i<item.stamps?"on":""}/>)}</div><b>{item.stamps} / {item.goal||goal}</b></div></div>)}</div>:cardMode==="points"?<div className="points-balance"><div className="points-bar"><i style={{width:Math.min(100,Math.round((count/Math.max(1,goal))*100))+"%"}}/></div><small>{t(count+" من "+goal+" نقطة",count+" of "+goal+" points")}</small></div>:<div className={"stamps"+(data.stampsPerRow>0?" wrap":"")} style={data.stampsPerRow>0?{maxWidth:(Number(data.stampsPerRow)*46)+"px",marginInline:"auto"}:undefined}>{Array.from({length:goal},(_,i)=><span className={i<count?"filled":""} key={i}>{i<count?"✓":i+1}</span>)}<span className="gift">✧</span></div>}{services.length===0&&cardMode==="stamps"&&<><strong>{reward}</strong>{reward&&<p>{t("بعد "+goal+" زيارات، تقدر تستلم "+reward+" في الزيارة الجاية.","After "+goal+" visits you can collect "+reward+" on your next visit.")}</p>}</>}{services.length===0&&cardMode==="points"&&<>{reward&&<><strong>{reward}</strong><p>{t("لما توصل لـ "+goal+" نقطة تقدر تستلمها.","Collect it at "+goal+" points.")}</p></>}</>}{data.offerText&&<p>{data.offerText}</p>}</section>}
 {notice&&<aside role="status">{messages[notice]?.[+en]}</aside>}
 <section className="band" id="how"><div className="band-head"><span className="eyebrow">{t("سهل وبسيط","Simple")}</span><h2>{t("إزاي بيشتغل؟","How it works")}</h2></div><div className="steps"><article className="step"><i>1</i><h3>{t("امسح كود الترابيزة","Scan the table code")}</h3><p>{t("الكود موجود على الترابيزة عند الاستقبال. تفتحه بكاميرا الموبايل وتفتح كارتك في ثانية.","The code sits on the table at reception. Scan it and your card opens.")}</p></article><article className="step"><i>2</i><h3>{t("اجمع الأختام","Collect your stamps")}</h3><p>{t("كل زيارة بتتسجل بختم على كارتك، والكاشير بيختم من الماسح عند الحساب.","Every visit adds a stamp, recorded at the desk when you pay.")}</p></article><article className="step"><i>3</i><h3>{t("خد مكافأتك","Take your reward")}</h3><p>{t("لما تكمّل عدد الأختام، المكافأة بتستنّاك في الزيارة اللي بعدها.","When the card is full, your reward is waiting on the next visit.")}</p></article></div></section><section className="band" id="features"><div className="band-head"><span className="eyebrow">{t("المميزات","Features")}</span><h2>{t("كل حاجة في الكارت","Everything the card does")}</h2></div><div className="features"><article className="feature"><i className="chip gold">✧</i><h3>{t("الأختام","Stamps")}</h3><p>{t("زيارة = ختم، وبيتسجل في نفس اللحظة.","One visit, one stamp, recorded instantly.")}</p></article><article className="feature"><i className="chip green">★</i><h3>{t("المكافآت","Rewards")}</h3><p>{t("لما الكارت يكمّل، المكافأة بتستنّاك على الكارت.","A full card turns into a reward waiting for you.")}</p></article><article className="feature"><i className="chip blue">◈</i><h3>{t("الكوبونات","Coupons")}</h3><p>{t("عروض بتنزل على كارتك، بتستلمها بكود والاستقبال بيستخدمه مرة واحدة.","Offers land on your card, claimed with a code and used once.")}</p></article><article className="feature"><i className="chip purple">♦</i><h3>{t("الإحالات","Referrals")}</h3><p>{t("ابعت كودك لصاحبك، ولما ينضم بيه بتاخد مكافأة.","Send your code to a friend and earn when they join.")}</p></article><article className="feature"><i className="chip amber">✪</i><h3>{t("مستويات العملاء","Tiers")}</h3><p>{t("كل ما تزور أكتر، المستوى بيطلع وميزته بتزيد.","The more you visit, the higher your tier.")}</p></article></div></section><section className="band" id="compare"><div className="band-head"><span className="eyebrow">{t("ليه رقمي","Why digital")}</span><h2>{t("الكارت الورقي مقابل الكارت الرقمي","Paper card versus digital")}</h2></div><div className="compare"><div className="compare-col bad"><h3>{t("الكارت الورقي","Paper card")}</h3><ul><li>{t("بيتنسى في البيت أو بيضيع","Left at home or lost")}</li><li>{t("الأختام بتتمسح أو تتلخبط","Stamps smudged or miscounted")}</li><li>{t("مفيش فكرة عن رصيدك غير لما تيجي","You only know your balance at the counter")}</li></ul></div><div className="compare-col good"><h3>{t("كارت Gioushy الرقمي","The Gioushy digital card")}</h3><ul><li>{t("معاك على تليفونك على طول","Always with you on your phone")}</li><li>{t("كل ختم بيتسجل في مكانه","Every stamp recorded in place")}</li><li>{t("رصيدك ومكافأتك قدامك في أي وقت","Your balance and reward visible any time")}</li></ul></div></div></section>{programFacts.length>1&&<section className="band" id="program"><div className="band-head"><span className="eyebrow">{t("البرنامج","The programme")}</span><h2>{t("البرنامج في سطور","The programme in short")}</h2></div><div className="facts">{programFacts.map(item=><article className="fact" key={item.l}><b dir={item.ltr?"ltr":undefined}>{item.v}</b><small>{item.l}</small></article>)}</div></section>}<section className="band" id="faq"><div className="band-head"><span className="eyebrow">{t("أسئلة","Questions")}</span><h2>{t("الأسئلة الشائعة","Common questions")}</h2></div><div className="faq"><article><h3>{t("محتاج أنزّل تطبيق؟","Do I need an app?")}</h3><p>{t("لأ. الكارت بيشتغل من المتصفح، وتقدر تضيفه على Google Wallet من زرار واحد.","No. The card works in the browser, and one button adds it to Google Wallet.")}</p></article><article><h3>{t("الكارت بيضيع لو غيّرت الموبايل؟","What if I change phones?")}</h3><p>{t("لأ. كود الاسترجاع بيرجّع كارتك بنفس الأختام على أي جهاز.","No. Your recovery code restores the same card on any device.")}</p></article><article><h3>{t("الأختام بتتمسح إمتى؟","When do stamps reset?")}</h3><p>{t("الأختام بتتجمّع لكل خدمة لوحدها، ولما تكمّل بتستلم المكافأة.","Stamps collect per service, and a completed card turns into the reward.")}</p></article></div></section><section className="cta-band"><div><h2>{t("جاهز تبدأ تجمع؟","Ready to start collecting?")}</h2><p>{t("افتح كارتك في دقيقة، ومن غير أي تطبيق.","Open your card in a minute, no app needed.")}</p></div><a className="cta-btn" href="#join">{t("افتح كارتك","Get your card")}</a></section>
 

 {m&&data.invite?.code&&<section className="invite"><h2>{t("اعزم صاحبك","Invite a friend")}</h2>
  <p>{referralLine}</p>
  <div className="invite-row"><code dir="ltr">{data.invite.code}</code><button className="link" type="button" onClick={()=>navigator.clipboard?.writeText(data.invite.code)}>{t("انسخ الكود","Copy code")}</button></div>
  {inviteLink&&<div className="invite-row"><input readOnly dir="ltr" value={inviteLink}/><button className="link" type="button" onClick={()=>navigator.clipboard?.writeText(inviteLink)}>{t("انسخ اللينك","Copy link")}</button></div>}
  <small>{data.invite.invited>0?t("انضم "+data.invite.invited+" من دعوتك","+"+data.invite.invited+" joined with your code"):t("لسه محدش انضم بكودك.","Nobody has joined with your code yet.")}</small>
 </section>}
 {m&&data.tier?.current&&<section className="tier"><div className="tier-badge"><b>{data.tier.current.name}</b>{data.tier.current.perk&&<small>{data.tier.current.perk}</small>}</div>{data.tier.next&&<small className="tier-next">{t("بعد "+data.tier.next.remaining+" زيارة، توصل لـ «"+data.tier.next.name+"»",data.tier.next.remaining+" more visits to "+data.tier.next.name)}</small>}</section>}
 {recovery&&<aside>{t("احتفظ بالكود ده عشان تفتح كارتك على جهاز تاني.","Save this code to open your card on another device.")}<code>{recovery}</code></aside>}
 {m&&coupons.length>0&&<section className="coupons"><h2>{t("كوبوناتك","Your coupons")}</h2>
  {coupons.map(item=><div key={item.id} className={"coupon"+(item.mine?.redeemed?" used":"")}>
   <div className="svc-line"><b>{item.name}</b><small>{couponLine(item)}</small></div>
   {item.mine?<div className="coupon-code"><code dir="ltr">{item.mine.code}</code><small>{item.mine.redeemed?t("اتستخدم","Used"):item.mine.expired?t("انتهت صلاحيته","Expired"):item.mine.expires?t("صالح لحد "+new Date(item.mine.expires).toLocaleDateString("ar-EG"),""):t("من غير صلاحية","No expiry")}</small></div>
   :item.full?<small className="coupon-note">{t("العدد خلص","Fully claimed")}</small>
   :<button className="primary" disabled={busy} onClick={()=>run(async()=>{await post({action:"couponClaim",couponId:item.id});await refresh()})}>{t("استلم الكوبون","Claim coupon")}</button>}
   {item.terms&&<p className="coupon-terms">{item.terms}</p>}
  </div>)}
 </section>}
 {data.wallet&&<div className="wallet"><strong>Apple Wallet</strong>{m?<a href="/api/wallet">{t("إضافة إلى Apple Wallet","Add to Apple Wallet")}</a>:<span>{t("افتح كارتك للإضافة","Join to add")}</span>}</div>}</>:<>
 {shellNav}
 <h1>{t("إدارة الصالون","Salon desk")}</h1>
 <section className="desk-hero"><div><strong>شكل الكارت</strong><p>{t("عدّل اللوجو والاسم والألوان والأختام من مكان واحد.","Edit the logo, name, colours and stamps in one place.")}</p></div><div className="hero-actions"><button className="link" onClick={()=>M("card")}>شوف الكارت زي ما العميل بيشوفه</button>{data.owner&&!data.ownerAccount&&<button className="primary" onClick={()=>M("account")}>اعمل حساب المالك</button>}</div></section>{notice&&<aside role="status">{messages[notice]?.[+en]}</aside>}
 {walletWarning&&<aside role="status">{t("اتحفظ على الموقع. تعذّر تحديث Google Wallet الآن.","Saved on the site. Google Wallet could not be updated.")}</aside>}{!data.staff?(setupOn?(data.setupOpen===false?<section><h2>{t("اللينك ده مقفول","This link is closed")}</h2><p>{t("حساب صاحب المحل موجود بالفعل. ادخل من صفحة الدخول.","The owner account already exists. Sign in from the sign-in page.")}</p></section>:<section><h2>{t("إعداد حساب صاحب المحل","Owner account setup")}</h2><p>{t("اكتب إيميلك وكلمة سر قوية. ده الحساب اللي هتدخل بيه من بعد كده، ولو حد تاني فتح اللينك ده بعد كده مش هيشتغل.","Enter your email and a strong password. This is the account you sign in with from now on, and this link stops working once it exists.")}</p><form onSubmit={async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));setSetupDetail("");if(f.password!==f.confirm){N("passwordMismatch");return}B(true);N("");try{await post({action:"ownerSetup",token:setupTok,email:f.email,password:f.password});await refresh();setSetupTok("");history.replaceState(null,"","/");M("admin")}catch(err){N(messages[err.message]?err.message:"network");setSetupDetail(String(err.detail||err.message||""))}finally{B(false)}}}>{input(t("الإيميل","Email"),"email",{type:"email",dir:"ltr",autoComplete:"email"})}{input(t("كلمة السر","Password"),"password",{type:"password",autoComplete:"new-password",onChange:e=>setPw(e.target.value)})}{input(t("كلمة السر مرة تانية","Password again"),"confirm",{type:"password",autoComplete:"new-password"})}<small className="pw-hint">{(pw.length>=8?"✓ ":"• ")+t("٨ أحرف على الأقل","At least 8 characters")} · {pw.length>=10&&/[0-9]/.test(pw)&&/[A-Za-z\u0600-\u06FF]/.test(pw)?t("قوية","Strong"):t("خليها أطول","Make it longer")}</small>{submit("إنشاء الحساب","Create account")}{setupDetail&&<p className="editor-note" dir="ltr">{setupDetail}</p>}</form></section>):(<><section className="gate">
  <div className="gate-owner">
   <span className="eyebrow">{t("صاحب المحل","Owner")}</span>
   <h2>{t("ادخل على لوحة محلك","Open your dashboard")}</h2>
   <p>{t("الإيميل وكلمة السر اللي عملت بيهم حساب المحل.","The email and password you signed your shop up with.")}</p>
   <form onSubmit={form(async f=>{await post({action:"ownerLogin",...f});await refresh()})}>
    {input(t("إيميل صاحب المحل","Owner email"),"email",{type:"email",dir:"ltr",autoComplete:"email"})}
    {input(t("كلمة السر","Password"),"password",{type:"password",autoComplete:"current-password"})}
    {submit("دخول صاحب المحل","Owner sign in")}
   </form>
  </div>
  <details className="gate-staff">
   <summary>{t("الاستقبال والموظفين","Reception and staff")}</summary>
   <form onSubmit={form(async f=>{await post({action:"staff",...f});await refresh()})}>{input(t("كلمة مرور الاستقبال","Reception password"),"key",{type:"password"})}{submit("دخول","Sign in")}</form>
   <form onSubmit={form(async f=>{await post({action:"staffPin",...f});await refresh()})}>{input(t("الرقم السري بتاعك","Your PIN"),"pin",{type:"password",inputMode:"numeric",dir:"ltr",maxLength:6})}{submit("دخول بالرقم السري","Sign in with PIN")}</form>
  </details>
 </section>{data.setupOpen&&<p className="editor-note">{t("لسه مفيش حساب لصاحب المحل. الإعداد بيتم من لينك التفعيل.","No owner account yet. Setup happens through the activation link.")}</p>}</>)):<>
 <section>
 <h2>{t("تسجيل الزيارة وصرف المكافأة","Check-in and rewards")}</h2>
 {cardMode==="discount"&&<p className="editor-note">{t("كارت الخصم مالوش أختام: العميل بيعرض كود العضوية والاستقبال بيطبّق الخصم.","A discount card has no stamps: apply the discount when the customer shows their code.")}</p>}
 {cardMode!=="discount"&&<>
 <button className="primary" disabled={busy||!!scanner} onClick={()=>S("visit")}>{t("مسح كارت العميل","Scan customer card")}</button>{" "}
 <button className="link" disabled={busy||!!scanner} onClick={()=>S("reward")}>{t("مسح كارت للمكافأة","Scan card for redemption")}</button>
 {scanner&&<div><CardScanner label={t("كاميرا مسح الكارت","Card scanner camera")} onRead={scanCard} onError={()=>{S("");N("camera")}}/><button className="link" onClick={()=>S("")}>{t("إغلاق الكاميرا","Close camera")}</button></div>}
 </>}
 <form onSubmit={form(async f=>{Q(null);SV([]);const found=await post({action:"lookup",...f});Q(found.record);SV(found.services||[])})}>
 {input(t("كود العضوية","Member number"),"id",{value:code,onChange:e=>{C(e.target.value);Q(null)},dir:"ltr"})}{submit("عرض الكارت","Find card")}
 </form>
 {record&&serviceList.length>0&&cardMode!=="discount"&&<div className="desk-services">
  <div className="desk-services-head"><strong>{record.name}</strong><span dir="ltr">{record.id}</span></div>
  {svcState.map(item=><div key={item.id} className={"desk-service"+(item.goal&&item.stamps>=item.goal?" done":"")}>
   <div className="svc-line"><span>{item.name}</span><small>{item.rewardText||reward}</small></div>
   <div className="svc-dots-row"><div className="svc-dots">{Array.from({length:item.goal||goal},(_,i)=><i key={i} className={i<item.stamps?"on":""}/>)}</div><b>{item.stamps} / {item.goal||goal}</b></div>
   <div className="svc-actions">
    {item.goal>0&&item.stamps>=item.goal?<button type="button" className="primary" disabled={busy} onClick={()=>run(async()=>{const r=await post({action:"serviceRedeem",id:record.id,serviceId:item.id});Q(r.record);SV(r.services||[]);N(r.notice);W(r.walletSynced===false)})}>{t("صرف المكافأة","Redeem reward")}</button>
    :<button type="button" className="link" disabled={busy} onClick={()=>run(async()=>{const r=await post({action:"serviceVisit",id:record.id,serviceId:item.id});Q(r.record);SV(r.services||[]);N(r.notice);W(r.walletSynced===false)})}>{t(cardMode==="points"?"+ نقاط":"+ ختم",cardMode==="points"?"+ points":"+ stamp")}</button>}
   </div>
  </div>)}
 </div>}
 {record&&serviceList.length===0&&cardMode!=="discount"&&<form onSubmit={form(async f=>{const r=await post({action:"redeem",id:record.id,last:record.last,...f});Q(r.record);N(r.notice);W(r.walletSynced===false)})}>
 <strong>{record.name} · {record.stamps}/{goal}</strong>
 <p>{record.stamps>=goal?t("المكافأة مفتوحة","Reward unlocked"):t("المكافأة لسه مش مكتملة","Reward still locked")}</p>
 {record.stamps>=goal&&<><p>{reward}</p><label>{t("الخدمة","Service")}<select name="service"><option value="hair">{t("براشينج للشعر","Hair brushing")}</option><option value="pedi">{t("باديكير","Pedicure")}</option></select></label>
 {record.last+(data.cooldownMs||86400000)<=Date.now()?submit("تأكيد استخدام المكافأة","Confirm redemption"):<p>{t("الصرف متاح بعد "+cooldown+" من آخر زيارة.","Redemption opens after "+cooldown+" from the last visit.")}</p>}</>}
 </form>}
 </section>
 <section><h2>{t("كوبونات العملاء","Customer coupons")}</h2><p>{t("اكتب الكود اللي العميل بيوريه على كارت.","Type the code the customer shows.")}</p>
  <form onSubmit={form(async f=>{setClaim(null);setClaim((await post({action:"couponLookup",code:f.code})).claim)})}>
   {input(t("كود الكوبون","Coupon code"),"code",{dir:"ltr"})}{submit("بحث","Find")}
  </form>
  {claim&&<div className={"desk-service"+(claim.redeemed?"":" done")}>
   <div className="svc-line"><b>{claim.coupon}</b><span dir="ltr">{claim.code}</span></div>
   <small>{claim.memberName} · {claim.memberId}</small>
   <small>{claim.redeemed?t("اتستخدم بالفعل","Already used"):claim.expired?t("منتهي","Expired"):couponLine(claim)}</small>
   {!claim.redeemed&&!claim.expired&&<div className="svc-actions"><button type="button" className="primary" disabled={busy} onClick={()=>run(async()=>{const r=await post({action:"couponRedeem",code:claim.code});setClaim(r.claim);N("couponRedeemed")})}>{t("تأكيد الاستخدام","Confirm use")}</button></div>}
  </div>}
 </section>
 {data.staffRole==="owner"&&<section><h2>{t("تنزيل البيانات","Download data")}</h2><p>{t("نزّل ملف CSV لفتحه في Excel.","Download a CSV file for Excel.")}</p><a className="link" href="/api/loyalty?export=members" download>{t("تنزيل بيانات العملاء","Download members")}</a><br/><a className="link" href="/api/loyalty?export=rewards" download>{t("تنزيل سجل المكافآت","Download reward history")}</a></section>}
 {data.staffRole==="owner"&&<section><h2>{t("QR على الفاتورة","Invoice QR")}</h2><p>{t("نفس كود الترابيزة، بس على ورقة تتقص وتتلزق على الفاتورة. اطبع الورقة وسيبها جنب الكاشير.","The same code as the table QR, printed as a sheet to hand over with a bill.")}</p>{data.tableQr?<><img className="qr" src="/api/loyalty?invoiceQr" alt={t("QR الفاتورة","Invoice QR")}/><a className="primary" href="/api/loyalty?invoiceSheet" target="_blank" rel="noreferrer">{t("افتح ورقة الطباعة","Open the print sheet")}</a></>:<p className="editor-note">{t("مفيش كود متسجّل. ضيفه من إعدادات النشر عشان يظهر هنا.","No code configured yet. Add it in the deployment settings.")}</p>}</section>}
 {data.staffRole==="owner"&&<section><h2>{t("كود الترابيزة","Table QR")}</h2><p>{t("امسحه أول مرة عشان تسجّل عضويتك.","Scan to register your membership for the first time.")}</p>{data.tableQr?<img className="qr" src="/api/loyalty?qr" alt={t("كود الترابيزة","Table QR")}/>:<p className="editor-note">مفيش كود ترابيزة متسجّل. ضيفه من إعدادات النشر عشان يظهر هنا.</p>}<button className="link" onClick={()=>window.print()}>{t("طباعة QR","Print QR")}</button></section>}
 {data.staffRole==="owner"&&<section><h2>{t("إعدادات العرض","Offer settings")}</h2><p>{t("التعديل يطبق على الكروت الحالية. الأختام المسجلة بتفضل محفوظة.","Changes apply to existing cards. Recorded stamps are retained.")}</p><form onSubmit={form(async f=>{const result=await post({action:"policy",goal:+f.goal,discount:+f.discount,offerText:f.offerText});W(result.walletSynced===false);await refresh();N("saved");Q(null)})}>{input(t("الأختام المطلوبة","Stamps needed"),"goal",{type:"number",min:1,max:20,defaultValue:goal})}{input(t("نسبة الخصم ٪","Discount %"),"discount",{type:"number",min:1,max:100,defaultValue:data.discount})}{input(t("نص العرض الحالي","Current offer text"),"offerText",{maxLength:200,required:false,defaultValue:data.offerText||""})}{submit("حفظ العرض","Save offer")}</form></section>}{data.staffRole==="owner"&&<section>
 <h2>{t("إشعارات العروض","Offer notifications")}</h2>
 <p>{t("ابعت عرض مؤقت لحاملي الكارت على Apple Wallet وGoogle Wallet حسب القنوات المفعّلة. نص العرض الأساسي منفصل.", "Send a temporary offer through the enabled Apple Wallet and Google Wallet channels. The main card offer is separate.")}</p>
 <form onSubmit={e=>{
  e.preventDefault();
  const message=String(new FormData(e.currentTarget).get("notification")||"").trim();
  if(message){N("");setOfferPreview(message);}
 }}>
  <label>{t("نص الإشعار","Notification text")}<textarea name="notification" rows={3} maxLength={200} required onChange={()=>setOfferPreview("")}/></label>
  <button className="primary" disabled={busy}>{t("معاينة الإشعار","Preview notification")}</button>
  {offerPreview&&<aside><strong>{t("الإشعار اللي هيتبعت","Notification preview")}</strong><p>{offerPreview}</p>
   {data.googleWallet||data.appleUpdates?<button type="button" className="primary" disabled={busy} onClick={()=>run(async()=>{
    await sendOffer(offerPreview);
   })}>{t("تأكيد إرسال الإشعار","Confirm send")}</button>:<p>{t("الخانة جاهزة؛ الإرسال يتاح بعد إعداد Google أو Apple Wallet.","The offer field is ready. Sending is available after Google or Apple Wallet is configured.")}</p>}
  </aside>}
 </form>
 {offerResult&&<aside role="status">
  <p>Google Wallet · {messages[offerResult.google]?.[+en]}</p>
  <p>Apple Wallet · {offerResult.apple
   ? t("طلبات قبلتها Apple: "+offerResult.accepted+"، وتعذّر إرسال: "+offerResult.failed,"Accepted by Apple: "+offerResult.accepted+". Failed: "+offerResult.failed+".")
   : t("إشعارات Apple مش مفعّلة.","Apple notifications are disabled.")}</p>
  {offerResult.incomplete&&<p>{t("إرسال Apple اتوقف قبل ما يخلص.","Apple delivery stopped before the broadcast completed.")}</p>}
 </aside>}
 </section>}<button className="link" onClick={()=>run(async()=>{await post({action:"logout"});await refresh()})}>{t("خروج الاستقبال","Sign out of reception")}</button></>}</>}
 {mode!=="admin"&&shellNav}
 {mode==="customers"&&data.staff&&<Customers program={data.program} onBack={()=>M("admin")}/>}
 {mode==="messages"&&data.staff&&<Messages program={data.program} onBack={()=>M("admin")}/>}
 {mode==="staff"&&data.staffRole==="owner"&&<Staff program={data.program} onBack={()=>M("admin")}/>}
 {mode==="account"&&data.staffRole==="owner"&&<Account program={data.program} account={data.ownerAccount} onSaved={refresh} onBack={()=>M("admin")}/>}
 {mode==="settings"&&data.staff&&<CardSettings program={data.program} programs={data.programs} onSaved={refresh} onBack={()=>M("admin")} onNotify={()=>M("admin")}/>}
 {!onApp&&<footer className="site-footer"><div className="foot-brand">{String(data.programName||data.shopName||"").toUpperCase()}{data.programId==="gioushy"&&<small>BEAUTY SALON</small>}</div><nav className="foot-links" aria-label="روابط"><a href="#join">{t("اعمل كارتك","Get your card")}</a><a href="#how">{t("إزاي بيشتغل","How it works")}</a><a href="#features">{t("المميزات","Features")}</a><a href="#faq">{t("الأسئلة","FAQ")}</a></nav><button className="link" onClick={()=>switchMode(mode==="admin"?"card":"admin")}>{mode==="admin"?t("الرجوع للكارت","Back to card"):t("دخول الاستقبال","Reception sign-in")}</button></footer>}</main></>
}

const PRESETS=[
 {key:"cafe",label:"كافيه",reward:"مشروب مجاني",goal:8},
 {key:"restaurant",label:"مطعم",reward:"وجبة مجانية",goal:10},
 {key:"dentist",label:"عيادة أسنان",reward:"تنظيف مجاني",goal:5},
 {key:"clinic",label:"عيادة",reward:"كشف مجاني",goal:5},
 {key:"carwash",label:"غسيل عربيات",reward:"غسلة مجانية",goal:6},
 {key:"barber",label:"حلاق",reward:"حلاقة مجانية",goal:6},
 {key:"beauty",label:"بيوتي سنتر",reward:"خدمة مجانية",goal:6},
 {key:"other",label:"حاجة تانية",reward:"",goal:5}
];

const TYPES=[
 {key:"stamps",title:"أختام",note:"اشتري ٥ وخد ١ ببلاش",tag:"الأشهر للكافيهات"},
 {key:"points",title:"نقاط",note:"كل شراء بنقاط، والنقاط بهدايا",tag:"للمحلات والصالونات"},
 {key:"subscription",title:"اشتراكات",note:"باقة شهرية: ١٠ غسلات أو ٣٠ قهوة",tag:"قريباً",soon:true}
];

function CardWizard({shopName,programId,onDone,busy}){
 const [step,setStep]=useState(0);
 const [launched,setLaunched]=useState(false);
 const [mode,setMode]=useState("stamps");
 const [preset,setPreset]=useState(null);
 const [reward,setReward]=useState("");
 const [goal,setGoal]=useState(5);
 const steps=["type","business","reward","count","review"];

 const pickPreset=p=>{setPreset(p);if(p.reward)setReward(p.reward);setGoal(p.goal);};
 const next=()=>setStep(s=>Math.min(s+1,steps.length-1));
 const back=()=>setStep(s=>Math.max(s-1,0));
 const current=steps[step];

 const filled=Math.max(0,Math.min(goal,1));
 const stamps=Array.from({length:goal},(_,i)=><i key={i} className={i<filled?"on":""}/>);

 if(launched)return <div className="wizard">
  <div className="wizard-body wizard-done">
   <h2>مبروك!  كارتك شغّال</h2>
   <p className="wizard-note">يلا نجرّبه سوا: ضيفه على محفظة موبايلك واختم أول ختم.</p>
   <div className="wizard-celebrate">
    <strong>1. ضيف الكارت على محفظة موبايلك</strong>
    <p className="wizard-note">افتح كاميرا موبايلك وامسح الكود، وبعدها اضغط «إضافة إلى المحفظة». ده كارت تجريبي خاص بيك ومش هيتحسب من العملاء.</p>
    <div className="wizard-qr"><img src={"/api/loyalty?qr&program="+encodeURIComponent(programId||"")} alt="رمز QR"/></div>
   </div>
   <div className="wizard-celebrate">
    <strong>2. اختم أول ختم لنفسك</strong>
    <p className="wizard-note">افتح الماسح وامسح كارتك من الموبايل. ده بالظبط اللي عملاؤك هيشوفوه.</p>
    <a className="ghost" href={"/app?program="+encodeURIComponent(programId||"")+"&scan=1"}>افتح الماسح</a>
   </div>
   <div className="wizard-actions">
    <button type="button" className="primary" onClick={()=>{try{history.replaceState(null,"","/app?program="+(programId||""))}catch{} location.reload()}}>كمّل للداشبورد</button>
   </div>
  </div>
 </div>;

 return <div className="wizard">
  <div className="wizard-steps">
   {steps.map((s,i)=><span key={s} className={i===step?"on":i<step?"done":""}/>)}
  </div>

  <div className="wizard-card">
   <div className="pass" style={{background:"#2A2823",color:"#FFF5E2"}}>
    <div className="pass-top">
     <span className="pass-logo"><span>+ لوجو</span></span>
     <span className="pass-shop">{shopName||"اسم المحل"}</span>
     <span className="pass-badge"><small>المكافأة</small><b>CARD</b></span>
    </div>
    <div className="pass-band">
     <div className="pass-stamps rows">{stamps}</div>
     <div className="pass-scan"><span>امسح للختم</span></div>
    </div>
    <div className="pass-bottom">
     <span className="pass-reward"><small>المكافأة</small><b>{reward||"اسم المكافأة"}</b></span>
     <span className="pass-count"><small>{mode==="points"?"نقاط":"أختام"}</small><b>{mode==="points"?goal:"0 / "+goal}</b></span>
    </div>
   </div>
  </div>

  <div className="wizard-body">
   {current==="type"&&<section>
    <h2>زباينك هيجمعوا إيه؟ </h2>
    <div className="wizard-grid">
     {TYPES.map(ty=><button key={ty.key} type="button" disabled={ty.soon} className={mode===ty.key?"tile on":"tile"}
      onClick={()=>{setMode(ty.key);next();}}>
      <b>{ty.title}{ty.soon&&<em> {ty.tag}</em>}</b><small>{ty.note}</small>
     </button>)}
    </div>
   </section>}

   {current==="business"&&<section>
    <h2>محلك إيه؟  اختار وأنا أجهّزلك الكارت</h2>
    <div className="wizard-grid">
     {PRESETS.map(p=><button key={p.key} type="button" className={preset?.key===p.key?"tile on":"tile"}
      onClick={()=>{pickPreset(p);next();}}>
      <b>{p.label}</b><small>{p.reward?p.reward+" · "+p.goal+" أختام":"هتختار الهدية"}</small>
     </button>)}
    </div>
    <p className="wizard-note">مش لازم تختار صح من أول مرة. الهدية وعدد الأختام وشكل الكارت تقدر تغيّرهم في أي وقت.</p>
   </section>}

   {current==="reward"&&<section>
    <h2>الزبون هياخد إيه لما يكمّل الكارت؟ 🎁</h2>
    <input value={reward} maxLength={40} placeholder="مثال: مشروب مجاني" onChange={e=>setReward(e.target.value)}/>
    <div className="wizard-actions"><button type="button" className="ghost" onClick={back}>رجوع</button>
     <button type="button" className="primary" disabled={!reward.trim()} onClick={next}>التالي</button></div>
   </section>}

   {current==="count"&&<section>
    <h2>محتاج كام ختم عشان ياخد «{reward||"المكافأة"}»؟</h2>
    <div className="wizard-stepper">
     <button type="button" onClick={()=>setGoal(g=>Math.max(2,g-1))}>−</button>
     <b>{goal}</b>
     <button type="button" onClick={()=>setGoal(g=>Math.min(20,g+1))}>+</button>
    </div>
    <div className="wizard-actions"><button type="button" className="ghost" onClick={back}>رجوع</button>
     <button type="button" className="primary" onClick={next}>التالي</button></div>
   </section>}

   {current==="review"&&<section>
    <h2>الكارت جاهز!  راجعه، ولو تمام دوس «اعمل الكارت»</h2>
    <ul className="wizard-summary">
     <li><small>نوع الكارت</small><b>{mode==="points"?"نقاط":"أختام"}</b></li>
     <li><small>الهدية</small><b>{reward||"—"}</b></li>
     <li><small>عدد الختمات</small><b>{goal} ختمات</b></li>
    </ul>
    <p className="wizard-note">بعد ما تجرّب الكارت هتكمّل الباقي: اللوجو بتاعك، ألوانك، مكان المحل.</p>
    <div className="wizard-actions"><button type="button" className="ghost" onClick={back}>رجوع</button>
     <button type="button" className="primary" disabled={busy} onClick={async()=>{await onDone({mode,rewardText:reward,goal,industry:preset?.label||""});setLaunched(true)}}>
      {busy?"لحظة…":"اعمل الكارت"}</button></div>
   </section>}
  </div>
 </div>;
}
