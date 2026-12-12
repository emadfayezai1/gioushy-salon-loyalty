"use client";
import {useEffect,useState} from "react";

export default function Launch({program,onBack,onGo}){
 const [origin,setOrigin]=useState("");
 const [pinSet,setPinSet]=useState(false);
 const [pin,setPin]=useState("");
 const [editingPin,setEditingPin]=useState(false);
 const [pinNote,setPinNote]=useState("");
 const [savingPin,setSavingPin]=useState(false);
 const [copied,setCopied]=useState("");

 useEffect(()=>{setOrigin(window.location.origin)},[]);

 useEffect(()=>{
  let alive=true;
  (async()=>{
   try{
    const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"deskPinState",programId:program?.id})});
    const body=await response.json();
    if(response.ok&&alive)setPinSet(Boolean(body.set));
   }catch{}
  })();
  return ()=>{alive=false};
 },[program?.id]);

 async function savePin(){
  setSavingPin(true);setPinNote("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"deskPinSave",programId:program?.id,pin})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setPinSet(true);setEditingPin(false);setPin("");setPinNote("الرمز اتحفظ. الموظف بيكتبه لما يفتح الماسح.");
  }catch(failure){setPinNote(failure.message==="details"?"الرمز لازم 4 أرقام على الأقل.":"ماحصلش حفظ الرمز.")}
  finally{setSavingPin(false)}
 }

 const shop=program?.shopName||program?.programName||"المحل";
 const slug=program?.slug||program?.id||"";
 // The desk link carries the shop: a PIN belongs to one business, so a bare
 // /app cannot resolve it. This is the link he sends and the desk bookmarks.
 const scannerLink=origin?(origin+"/app?program="+encodeURIComponent(program?.id||"")):"";
 const customerLink=origin&&slug?origin+"/c/"+slug:"";
 const qrSrc="/api/loyalty?program="+encodeURIComponent(program?.id||"")+"&qr";

 async function copy(value,label){
  try{await navigator.clipboard.writeText(value);setCopied(label)}
  catch{setCopied("المتصفح منع النسخ. انسخ اللينك من فوق.")}
 }

 return <div className="editor launch">
  <div className="editor-head">
   <div>
    <h1>جهّز محلك</h1>
    <p>آخر خطوة. حاجتين بس: رمز ورابط للموظفين، وكود تطبعه للزباين. وتلاقيهم تاني في أي وقت في لوحة التحكم.</p>
   </div>
   <div className="editor-head-actions">
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للرئيسية</button>}
   </div>
  </div>

  <section className="ln-step">
   <header><span className="ln-num">1</span><h2>لموظفينك</h2><small>بيختموا بيهم من موبايلاتهم</small></header>

   <article className="ln-card">
    <div className="ln-card-head"><span className="ln-letter">أ</span><h3>رمز الكاشير (PIN)</h3></div>
    <p>4 أرقام على الأقل. الموظف بيكتبه مرة واحدة لما يفتح الماسح.</p>
    {pinSet&&!editingPin
     ? <div className="ln-actions">
        <span className="ln-state on">الرمز متظبط</span>
        <button type="button" className="ln-btn ghost" onClick={()=>{setEditingPin(true);setPinNote("")}}>تغيير الرمز</button>
       </div>
     : <div className="ln-pin">
        <input value={pin} onChange={event=>setPin(event.target.value.replace(/\D/g,"").slice(0,6))} dir="ltr" inputMode="numeric" placeholder="••••" aria-label="رمز الكاشير"/>
        <button type="button" className="ln-btn" disabled={savingPin||pin.length<4} onClick={savePin}>{savingPin?"بيحفظ…":"حفظ"}</button>
       </div>}
    {pinNote&&<small className={pinNote.includes("اتحفظ")?"ln-state on":"ln-state"}>{pinNote}</small>}
   </article>

   <article className="ln-card">
    <div className="ln-card-head"><span className="ln-letter">ب</span><h3>ابعت رابط الماسح للموظف</h3></div>
    <p>اختار الرمز الأول، وبعدين ابعت الرابط.</p>
    <code className="ln-link" dir="ltr">{scannerLink||"—"}</code>
    <div className="ln-actions">
     <a className="ln-btn" href={"https://wa.me/?text="+encodeURIComponent("رابط ماسح "+shop+": "+scannerLink)} target="_blank" rel="noreferrer">ابعته للموظف</a>
     <a className="ln-btn ghost" href={scannerLink||"/app"} target="_blank" rel="noreferrer">جرّبه هنا</a>
    </div>
    <small className="ln-note">للموظفين بس، متطبعهوش ولا تحطه للزباين.</small>
   </article>
  </section>

  <section className="ln-step">
   <header><span className="ln-num">2</span><h2>للزباين</h2><small>اطبعه وحطه جنب الكاشير</small></header>

   <article className="ln-card qr">
    <div className="ln-card-head"><span className="ln-letter">•</span><h3>كود الاشتراك للزباين</h3></div>
    <div className="ln-qr">
     {program?.id?<img src={qrSrc} alt="كود اشتراك الزباين"/>:null}
     <div>
      <b>{shop}</b>
      <small>امسح الكود واجمع أختامك</small>
     </div>
    </div>
    <div className="ln-actions">
     <a className="ln-btn" href={"/api/loyalty?program="+encodeURIComponent(program?.id||"")+"&invoiceSheet"} target="_blank" rel="noreferrer">تحميل للطباعة</a>
     <button type="button" className="ln-btn ghost" onClick={()=>copy(customerLink,"اتنسخ رابط الزباين.")}>رابط للزباين</button>
    </div>
    <code className="ln-link" dir="ltr">{customerLink||"—"}</code>
    {copied&&<small className="ln-state on">{copied}</small>}
   </article>
  </section>

  <p className="ln-foot">متقلقش لو مخلصتهمش دلوقتي: الرمز ورابط الماسح وكود الزباين تلاقيهم في أي وقت في لوحة التحكم.</p>
  <div className="ln-actions end">
   <button type="button" className="ln-btn" onClick={()=>onGo&&onGo("home")}>تمام، روح للوحة التحكم</button>
  </div>
 </div>;
}
