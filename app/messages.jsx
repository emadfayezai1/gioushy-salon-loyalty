"use client";
import {useEffect,useMemo,useState} from "react";

const SEGMENTS=[
 {id:"all",label:"كل العملاء"},
 {id:"near",label:"قريب من المكافأة"},
 {id:"reward",label:"المكافأة جاهزة"},
 {id:"inactive",label:"مش نشطين ٣٠ يوم"},
 {id:"fresh",label:"لسه مسجلين"}
];

function waNumber(phone,code){
 const digits=String(phone||"").replace(/\D/g,"");
 if(!digits)return "";
 if(digits.startsWith("00"))return digits.slice(2);
 if(digits.startsWith(code))return digits;
 return code+digits.replace(/^0+/,"");
}

function fill(text,customer,goal){
 return String(text||"")
  .replaceAll("{name}",customer.name||"")
  .replaceAll("{stamps}",String(customer.stamps??0))
  .replaceAll("{left}",String(Math.max(0,(goal||0)-(customer.stamps??0))))
  .replaceAll("{code}",customer.id||"");
}

export default function Messages({program,onBack}){
 const [segment,setSegment]=useState("reward");
 const [data,setData]=useState({customers:[],counts:{},goal:program?.goal||5});
 const [text,setText]=useState("أهلاً {name} 🌟\nعندك {stamps} ختم في كارت {shop}، فاضل {left} وتاخد مكافأتك.\nكودك: {code}");
 const [countryCode,setCountryCode]=useState("20");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [copied,setCopied]=useState("");

 useEffect(()=>{
  let alive=true;
  setBusy(true);
  (async()=>{
   try{
    const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"customers",programId:program?.id,segment,search:""})});
    const body=await response.json();
    if(!response.ok)throw Error(body.error||"network");
    if(alive)setData(body);
   }catch(failure){if(alive)setError(failure.message==="auth"?"سجّل دخول الاستقبال تاني.":"تعذّر تحميل العملاء.")}
   finally{if(alive)setBusy(false)}
  })();
  return ()=>{alive=false};
 },[segment,program?.id]);

 const shop=data.shopName||program?.shopName||"المحل";
 const goal=data.goal||program?.goal||5;
 const prepared=useMemo(()=>text.replaceAll("{shop}",shop),[text,shop]);
 const rows=useMemo(()=>data.customers.map(customer=>({customer,message:fill(prepared,customer,goal),number:waNumber(customer.phone,countryCode)})),[prepared,data.customers,goal,countryCode]);
 const counts=data.counts||{};

 async function copyAll(){
  const body=rows.map(row=>row.number+"\n"+row.message).join("\n\n");
  try{await navigator.clipboard.writeText(body);setCopied("اتنسخت كل الرسايل مع الأرقام.")}
  catch{setCopied("المتصفح منع النسخ. انسخ رسالة رسالة من اللينك.")}
 }

 return <div className="editor">
  <div className="editor-head">
   <div>
    <h1>الرسايل</h1>
    <p>اكتب العرض مرة واحدة، والرسالة بتتظبط باسم كل عميل وأختامه. كل زرار بيفتح واتساب على رقمه.</p>
   </div>
   <div className="editor-head-actions">
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للاستقبال</button>}
   </div>
  </div>

  <div className="segment-row">
   {SEGMENTS.map(item=>{
    const value=item.id==="all"?counts.total:counts[item.id];
    return <button key={item.id} type="button" className={"segment"+(segment===item.id?" active":"")} onClick={()=>setSegment(item.id)}>
     <b>{value??0}</b><span>{item.label}</span>
    </button>;
   })}
  </div>

  <div className="editor-note">
   <label className="field"><span>نص الرسالة</span>
    <textarea rows={5} value={text} onChange={event=>setText(event.target.value)}/>
    <small>ممكن تستخدم {"{name}"} للاسم، {"{stamps}"} للأختام، {"{left}"} الفاضل، {"{shop}"} اسم المحل، {"{code}"} كود العضوية.</small>
   </label>
   <label className="field"><span>كود الدولة</span>
    <input value={countryCode} onChange={event=>setCountryCode(event.target.value.replace(/\D/g,"").slice(0,4))} dir="ltr" inputMode="numeric"/>
    <small>بنضيفه للأرقام اللي مابدونش كود دولة. افتراضي ٢٠ لمصر.</small>
   </label>
  </div>

  {error&&<aside role="status">{error}</aside>}
  {copied&&<aside role="status">{copied}</aside>}

  <div className="customer-list">
   {rows.length===0&&!busy&&<p className="empty">مفيش عملاء في الشريحة دي.</p>}
   {rows.map(({customer,message,number})=>
    <div className="customer-row" key={customer.id}>
     <div className="customer-id">
      <b>{customer.name}</b>
      <small dir="ltr">{customer.phone}</small>
     </div>
     <div className="customer-meta">
      <small>{customer.stamps} / {goal}</small>
      <b>{number||"رقم غير صالح"}</b>
     </div>
     {number
      ? <a className="link" href={"https://wa.me/"+number+"?text="+encodeURIComponent(message)} target="_blank" rel="noreferrer">افتح واتساب</a>
      : <span className="editor-note">تأكد من الرقم</span>}
    </div>)}
  </div>
  {rows.length>0&&<div className="editor-head-actions">
   <button className="link" type="button" onClick={copyAll}>انسخ كل الرسايل</button>
   <span className="editor-note">{rows.length} عميل في الشريحة دي (أول ٢٠٠).</span>
  </div>}
 </div>;
}
