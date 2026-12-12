"use client";
import {useEffect,useState} from "react";

const TABS=[
 {id:"overview",label:"نظرة عامة"},
 {id:"places",label:"الأماكن"},
 {id:"plans",label:"الباقات"},
 {id:"log",label:"السجل"}
];

const STATE_LABEL={trial:"تجربة",active:"مفعّل",stopped:"موقوف",expired:"منتهي"};

function dayText(ms){
 if(!ms)return "—";
 try{return new Date(Number(ms)).toLocaleDateString("ar-EG",{day:"numeric",month:"short",year:"numeric"})}
 catch{return "—"}
}

async function post(body){
 const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(data.message||data.error||"network");
 return data;
}

export default function Console(){
 const [configured,setConfigured]=useState(null);
 const [signedIn,setSignedIn]=useState(false);
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [tab,setTab]=useState("overview");
 const [overview,setOverview]=useState(null);
 const [places,setPlaces]=useState([]);
 const [plans,setPlans]=useState(null);
 const [log,setLog]=useState([]);
 const [note,setNote]=useState("");

 useEffect(()=>{
  post({action:"consoleStatus"}).then(body=>setConfigured(Boolean(body.configured))).catch(()=>setConfigured(false));
 },[]);

 async function loadAll(){
  const [o,p,pl,l]=await Promise.all([
   post({action:"consoleOverview"}),
   post({action:"consolePlaces"}),
   post({action:"consolePlans"}),
   post({action:"consoleLog"})
  ]);
  setOverview(o);setPlaces(p.places||[]);setPlans(pl.plans||{});setLog(l.rows||[]);
 }

 async function submit(event){
  event.preventDefault();
  setBusy(true);setError("");
  try{
   if(!configured){
    if(password!==confirm)throw Error("passwordMismatch");
    await post({action:"consoleSetup",email,password});
   }else{
    const reset=new URLSearchParams(location.search).get("reset")||"";
    await post(reset?{action:"consoleLogin",email,password,reset}:{action:"consoleLogin",email,password});
   }
   setSignedIn(true);
   setPassword("");setConfirm("");
   await loadAll();
  }catch(failure){
   setError(failure.message==="passwordMismatch"?"كلمتين السر مش زي بعض.":failure.message==="ownerExists"?"في حساب للكونسول بالفعل. سجّل الدخول.":failure.message==="auth"?"الإيميل أو كلمة السر مش صح.":"راجع البيانات وحاول تاني.");
  }finally{setBusy(false)}
 }

 async function placeAction(place,mode,days){
  setNote("");
  try{
   await post({action:"consolePlaceSet",id:place.id,mode,days});
   setNote("اتحدث "+place.shopName+".");
   await loadAll();
  }catch{setNote("ماحصلش التحديث.")}
 }

 async function savePlans(event){
  event.preventDefault();
  setNote("");
  try{
   await post({action:"consolePlanSave",
    monthlyPrice:plans.monthly_price,yearlyPrice:plans.yearly_price,
    multiMonthlyPrice:plans.multi_monthly_price,multiYearlyPrice:plans.multi_yearly_price,
    currency:plans.currency,notificationsIncluded:plans.notifications_included,
    notificationsMulti:plans.notifications_multi,trialDays:plans.trial_days});
   setNote("اتحفظت الباقات.");
   await loadAll();
  }catch{setNote("ماحصلش الحفظ.")}
 }

 async function logout(){
  await post({action:"consoleLogout"}).catch(()=>{});
  setSignedIn(false);
 }

 if(configured===null)return <div className="cn-wrap"><p className="cn-loading">جاري التحميل…</p></div>;

 if(!signedIn)return <div className="cn-wrap">
  <header className="cn-auth-head"><b>EF Stamp</b><small>كونسول المنصة</small></header>
  <form className="cn-auth" onSubmit={submit}>
   <h1>{configured?"دخول الكونسول":"إنشاء حساب الكونسول"}</h1>
   <p>{configured?"بحسابك الخاص، مش حساب أي محل.":"حسابك انت وحدك، بيتعمل مرة واحدة ويقفل اللينك بعده."}</p>
   <label><span>الإيميل</span><input type="email" dir="ltr" value={email} onChange={event=>setEmail(event.target.value)} required/></label>
   <label><span>كلمة السر</span><input type="password" dir="ltr" value={password} onChange={event=>setPassword(event.target.value)} minLength={8} required/></label>
   {!configured&&<label><span>تأكيد كلمة السر</span><input type="password" dir="ltr" value={confirm} onChange={event=>setConfirm(event.target.value)} minLength={8} required/></label>}
   {error&&<aside role="status">{error}</aside>}
   <button type="submit" disabled={busy}>{busy?"لحظة…":configured?"دخول":"إنشاء الحساب"}</button>
  </form>
 </div>;

 return <div className="cn">
  <header className="cn-head">
   <div className="cn-brand"><b>EF Stamp</b><small>كونسول المنصة</small></div>
   <nav className="cn-tabs">
    {TABS.map(item=><button key={item.id} type="button" className={"cn-tab"+(tab===item.id?" active":"")} onClick={()=>setTab(item.id)}>{item.label}</button>)}
   </nav>
   <button type="button" className="cn-out" onClick={logout}>خروج</button>
  </header>

  {note&&<p className="cn-note">{note}</p>}

  {tab==="overview"&&<section className="cn-body">
   <div className="cn-kpis">
    <div><small>إجمالي الأماكن</small><b>{places.length}</b></div>
    <div><small>في التجربة</small><b>{overview?.businesses?.trial??0}</b></div>
    <div><small>مفعّل</small><b>{overview?.businesses?.active??0}</b></div>
    <div><small>موقوف</small><b>{overview?.businesses?.stopped??0}</b></div>
    <div><small>انتهت تجربته</small><b>{overview?.businesses?.expired??0}</b></div>
    <div><small>أختام مسجلة</small><b>{overview?.visits??0}</b></div>
   </div>
   <div className="cn-split">
    <section className="cn-card">
     <h2>الباقات الحالية</h2>
     <dl className="cn-facts">
      <div><dt>الباقة الأساسية شهري</dt><dd>{overview?.plans?.monthly_price??0} {overview?.plans?.currency||"EGP"}</dd></div>
      <div><dt>الباقة الأساسية سنوي</dt><dd>{overview?.plans?.yearly_price??0}</dd></div>
      <div><dt>باقة الخمس كروت شهري</dt><dd>{overview?.plans?.multi_monthly_price??0}</dd></div>
      <div><dt>باقة الخمس كروت سنوي</dt><dd>{overview?.plans?.multi_yearly_price??0}</dd></div>
      <div><dt>إشعارات الأساسية</dt><dd>{overview?.plans?.notifications_included??0}</dd></div>
      <div><dt>إشعارات الخمس كروت</dt><dd>{overview?.plans?.notifications_multi??0}</dd></div>
     </dl>
    </section>
    <section className="cn-card">
     <h2>آخر الحركات</h2>
     {(overview?.recent||[]).length===0?<p className="cn-empty">لسه مفيش حركات.</p>:
      <ul className="cn-mini">
       {(overview?.recent||[]).map((row,index)=><li key={index}><b>{row.target}</b><span>{row.note}</span><small>{dayText(row.time)}</small></li>)}
      </ul>}
    </section>
   </div>
  </section>}

  {tab==="places"&&<section className="cn-body">
   <div className="cn-prune-row">
    <button type="button" className="cn-prune" onClick={async()=>{
     setNote("");
     try{
      const result=await post({action:"consolePlacesPrune"});
      setNote("اتشال "+result.removed+" مكان فاضي.");
      await loadAll();
     }catch{setNote("ماحصلش التنضيف.")}
    }}>تنضيف الأماكن الفاضية</button>
    <small>بيشيل الأماكن اللي ملهاش ولا عميل، وبيسيب أي محل فيه عملاء.</small>
   </div>
   {places.length===0?<p className="cn-empty">لسه مفيش أماكن مسجلة.</p>:
    <div className="cn-places">
     {places.map(place=>
      <article className="cn-place" key={place.id}>
       <header>
        <div><b>{place.shopName}</b><small dir="ltr">/c/{place.slug}</small></div>
        <span className={"cn-state "+place.state}>{STATE_LABEL[place.state]||place.state}</span>
       </header>
       <dl className="cn-facts tight">
        <div><dt>الباقة</dt><dd>{place.plan}</dd></div>
        <div><dt>نهاية التجربة</dt><dd>{dayText(place.trialEnds)}</dd></div>
        <div><dt>مدفوع لحد</dt><dd>{dayText(place.until)}</dd></div>
       </dl>
       <div className="cn-actions">
        <button type="button" onClick={()=>placeAction(place,"activate",30)}>تفعيل ٣٠ يوم</button>
        <button type="button" onClick={()=>placeAction(place,"extend",30)}>تمديد ٣٠ يوم</button>
        <button type="button" className="ghost" onClick={()=>placeAction(place,"trial",7)}>رجوع للتجربة</button>
        <button type="button" className="danger" onClick={()=>placeAction(place,"stop")}>إيقاف</button>
        <button type="button" className="danger" onClick={async()=>{
         setNote("");
         try{await post({action:"consolePlaceDelete",id:place.id});setNote("اتحذف "+place.shopName+".");await loadAll()}
         catch(e){setNote(e.message&&e.message!=="network"?e.message:"ماحصلش الحذف.")}
        }}>حذف</button>
       </div>
      </article>)}
    </div>}
  </section>}

  {tab==="plans"&&<section className="cn-body">
   <form className="cn-card cn-form" onSubmit={savePlans}>
    <h2>الباقات والأسعار</h2>
    <div className="cn-grid">
     <label><span>الأساسية شهري</span><input type="number" min="0" value={plans?.monthly_price??0} onChange={event=>setPlans({...plans,monthly_price:event.target.value})}/></label>
     <label><span>الأساسية سنوي</span><input type="number" min="0" value={plans?.yearly_price??0} onChange={event=>setPlans({...plans,yearly_price:event.target.value})}/></label>
     <label><span>الخمس كروت شهري</span><input type="number" min="0" value={plans?.multi_monthly_price??0} onChange={event=>setPlans({...plans,multi_monthly_price:event.target.value})}/></label>
     <label><span>الخمس كروت سنوي</span><input type="number" min="0" value={plans?.multi_yearly_price??0} onChange={event=>setPlans({...plans,multi_yearly_price:event.target.value})}/></label>
     <label><span>إشعارات الأساسية</span><input type="number" min="0" value={plans?.notifications_included??0} onChange={event=>setPlans({...plans,notifications_included:event.target.value})}/></label>
     <label><span>إشعارات الخمس كروت</span><input type="number" min="0" value={plans?.notifications_multi??0} onChange={event=>setPlans({...plans,notifications_multi:event.target.value})}/></label>
     <label><span>مدة التجربة (يوم)</span><input type="number" min="0" max="90" value={plans?.trial_days??7} onChange={event=>setPlans({...plans,trial_days:event.target.value})}/></label>
     <label><span>العملة</span>
      <select value={plans?.currency||"EGP"} onChange={event=>setPlans({...plans,currency:event.target.value})}>
       <option value="EGP">جنيه</option>
       <option value="USD">دولار</option>
      </select>
     </label>
    </div>
    <button type="submit">حفظ الباقات</button>
   </form>
  </section>}

  {tab==="log"&&<section className="cn-body">
   {log.length===0?<p className="cn-empty">السجل فاضي.</p>:
    <ul className="cn-log">
     {log.map((row,index)=><li key={index}><span className={"cn-kind "+row.kind}>{row.kind}</span><b>{row.target}</b><span>{row.note}</span><small>{dayText(row.time)}</small></li>)}
    </ul>}
  </section>}
 </div>;
}
