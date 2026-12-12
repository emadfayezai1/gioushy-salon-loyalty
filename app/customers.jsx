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
 const [sort,setSort]=useState("new");
 const [page,setPage]=useState(0);
 const [busyRow,setBusyRow]=useState("");
 const [rowNote,setRowNote]=useState("");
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
 const rows=[...data.customers].sort((a,b)=>{
  if(sort==="visits")return (b.stamps||0)-(a.stamps||0);
  if(sort==="close")return ((b.stamps||0)/(data.goal||5))-((a.stamps||0)/(data.goal||5));
  return (b.joined||b.last||0)-(a.joined||a.last||0);
 });
 const perPage=20;
 const pages=Math.max(1,Math.ceil(rows.length/perPage));
 const current=Math.min(page,pages-1);
 const shownRows=rows.slice(current*perPage,current*perPage+perPage);
 async function stamp(customer){
  setBusyRow(customer.id);setRowNote("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"staffVisit",programId:program?.id,id:customer.id})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setRowNote(body.notice==="cooldown"?"زيارته اتسجلت قبل كده، جرّب بعدين.":body.notice==="credited"?"اتسجل ختم لـ "+customer.name:"مفيش ختم جديد.");
   setData(current=>{
    const next=(current.customers||[]).map(item=>item.id===customer.id?{...item,stamps:body.record?body.record.stamps:item.stamps,last:body.record?body.record.last:item.last}:item);
    return {...current,customers:next};
   });
  }catch{setRowNote("مقدرناش نسجل الختم.")}
  finally{setBusyRow("")}
 }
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
  <div className="customer-sort">
   <label>الترتيب:
    <select value={sort} onChange={event=>{setSort(event.target.value);setPage(0)}}>
     <option value="new">الأحدث انضماماً</option>
     <option value="visits">الأكثر زيارة</option>
     <option value="close">الأقرب للمكافأة</option>
    </select>
   </label>
   {rowNote&&<span className="customer-note">{rowNote}</span>}
  </div>

  <div className="customer-list">
   {data.customers.length===0&&!busy&&<p className="empty">مفيش عملاء في الشريحة دي لسه.</p>}
   {shownRows.map(customer=>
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
     <div className="customer-actions">
      <button type="button" className="customer-action" disabled={busyRow===customer.id} onClick={()=>stamp(customer)}>ختم</button>
      <a className="customer-action" href={"https://wa.me/"+String(customer.phone||"").replace(/^0/,"20")} target="_blank" rel="noreferrer">واتساب</a>
     </div>
    </div>)}
  </div>
  {rows.length>perPage&&<div className="customer-pager">
   <button type="button" className="chip-btn" disabled={current===0} onClick={()=>setPage(current-1)}>السابق</button>
   <span>عرض {current*perPage+1}–{Math.min(rows.length,(current+1)*perPage)} من {rows.length}</span>
   <button type="button" className="chip-btn" disabled={current>=pages-1} onClick={()=>setPage(current+1)}>التالي</button>
  </div>}
  {data.customers.length>=200&&<p className="editor-note">عرضنا أول ٢٠٠ عميل. استخدم البحث أو نزّل CSV للكل.</p>}
 </div>;
}
