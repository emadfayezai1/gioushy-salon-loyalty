"use client";
import {useEffect,useState} from "react";

const SEGMENTS=[
 {id:"all",label:"كل العملاء"},
 {id:"near",label:"قريب من المكافأة"},
 {id:"reward",label:"المكافأة جاهزة"},
 {id:"inactive",label:"مش نشطين ٣٠ يوم"},
 {id:"fresh",label:"لسه مسجلين"}
];

function when(ms,lang){
 if(!ms)return lang==="en"?"Never":"لسه مجاش";
 const days=Math.floor((Date.now()-ms)/86400000);
 if(days<=0)return lang==="en"?"Today":"النهاردة";
 if(days===1)return lang==="en"?"Yesterday":"امبارح";
 if(days<30)return (lang==="en"?days+" days ago":"من "+days+" يوم");
 return (lang==="en"?"Over a month ago":"من أكتر من شهر");
}

export default function Customers({program,onBack}){
 const [segment,setSegment]=useState("all");
 const [search,setSearch]=useState("");
 const [data,setData]=useState({customers:[],counts:{},goal:program?.goal||5});
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");

 useEffect(()=>{
  let alive=true;
  setBusy(true);
  const timer=setTimeout(async()=>{
   try{
    const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"customers",programId:program?.id,segment,search})});
    const body=await response.json();
    if(!response.ok)throw Error(body.error||"network");
    if(alive)setData(body);
   }catch(failure){if(alive)setError(failure.message==="auth"?"سجّل دخول الاستقبال تاني.":"تعذّر تحميل العملاء.")}
   finally{if(alive)setBusy(false)}
  },search?320:0);
  return ()=>{alive=false;clearTimeout(timer)};
 },[segment,search,program?.id]);

 const counts=data.counts||{};
 return <div className="editor">
  <div className="editor-head">
   <div>
    <h1>العملاء</h1>
    <p>كل عميل عنده كارت في {data.shopName||program?.shopName||"المحل"}. اختار شريحة وابعتلها عرض بعدين.</p>
   </div>
   <div className="editor-head-actions">
    <a className="link" href="/api/loyalty?export=members" download>تنزيل CSV</a>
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

  <div className="customer-search">
   <input value={search} onChange={event=>setSearch(event.target.value)} placeholder="دوّر بالاسم أو رقم الموبايل أو كود العضوية"/>
   {busy&&<span className="loading">جاري التحميل…</span>}
  </div>
  {error&&<aside role="status">{error}</aside>}

  <div className="customer-list">
   {data.customers.length===0&&!busy&&<p className="empty">مفيش عملاء في الشريحة دي لسه.</p>}
   {data.customers.map(customer=>
    <div className="customer-row" key={customer.id}>
     <div className="customer-id">
      <b>{customer.name}</b>
      <small dir="ltr">{customer.phone}</small>
     </div>
     <div className="customer-stamps" aria-label={customer.stamps+" من "+data.goal}>
      {Array.from({length:data.goal},(_,index)=><i key={index} className={index<customer.stamps?"on":""}/>)}
      <span>{customer.stamps} / {data.goal}</span>
     </div>
     <div className="customer-meta">
      <small>آخر زيارة</small>
      <b>{when(customer.last)}</b>
     </div>
     <div className="customer-meta">
      <small>{customer.inviterName?"دعاه "+customer.inviterName:"دعوات"}</small>
      <b>{customer.invited||0}</b>
     </div>
     <div className="customer-meta">
      <small>المستوى</small>
      <b>{customer.tierName||"—"}</b>
     </div>
     <code className="customer-code">{customer.id}</code>
    </div>)}
  </div>
  {data.customers.length>=200&&<p className="editor-note">عرضنا أول ٢٠٠ عميل. استخدم البحث أو نزّل CSV للكل.</p>}
 </div>;
}
