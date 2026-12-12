"use client";
import {useEffect,useState} from "react";

const KINDS=[
 {id:"all",label:"الكل"},
 {id:"stamp",label:"أختام مسجلة"},
 {id:"reward",label:"مكافآت مستبدلة"},
 {id:"join",label:"انضمام جديد"}
];

function whenText(ms){
 if(!ms)return "";
 const minutes=Math.floor((Date.now()-ms)/60000);
 if(minutes<1)return "الآن";
 if(minutes<60)return "منذ "+minutes+" دقيقة";
 const hours=Math.floor(minutes/60);
 if(hours<24)return "منذ "+hours+" ساعة";
 const days=Math.floor(hours/24);
 if(days===1)return "امبارح";
 if(days<30)return "من "+days+" يوم";
 return "من أكتر من شهر";
}

function eventText(row,goal){
 if(row.kind==="stamp")return "حصل على ختم جديد! ("+(row.ordinal||0)+"/"+(goal||5)+")";
 if(row.kind==="reward")return row.service?"استخدم مكافأته — "+row.service:"استخدم مكافأته";
 return "انضم إلى البرنامج وحصل على كارت الولاء";
}

export default function Activity({program,onBack,onGo}){
 const [kind,setKind]=useState("all");
 const [search,setSearch]=useState("");
 const [page,setPage]=useState(0);
 const [data,setData]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");

 async function load(){
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"activity",programId:program?.id,kind,search,page})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setData(body);
  }catch(failure){setError(failure.message==="auth"||failure.message==="forbidden"?"سجّل دخول المحل تاني.":"تعذّر تحميل سجل العمليات.")}
  finally{setBusy(false)}
 }

 useEffect(()=>{load()},[kind,page,program?.id]);
 useEffect(()=>{
  const timer=setTimeout(()=>{setPage(0);load()},320);
  return ()=>clearTimeout(timer);
 },[search]);

 const rows=data?.rows||[];
 const counts=data?.counts||{all:0,stamp:0,reward:0,join:0};
 const goal=data?.goal||program?.goal||5;
 const total=data?.total||0;
 const perPage=data?.perPage||20;
 const pages=Math.max(1,Math.ceil(total/perPage));

 function exportCsv(){
  const head=["النوع","الاسم","رقم الهاتف","كود العضوية","التفاصيل","التاريخ"];
  const lines=rows.map(row=>[row.kind==="stamp"?"ختم":row.kind==="reward"?"مكافأة":"انضمام",row.name,row.phone,row.member,eventText(row,goal),new Date(row.time).toISOString()]);
  const csv=[head,...lines].map(line=>line.map(cell=>'"'+String(cell??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;link.download="activity.csv";link.click();
  URL.revokeObjectURL(url);
 }

 return <div className="editor activity">
  <div className="editor-head">
   <div>
    <h1>سجل النشاط والعمليات <span className="an-badge">{total} عملية</span></h1>
    <p>متابعة حية لكافة عمليات الختم، جمع النقاط، واستبدال المكافآت مع البحث بالاسم ورقم الهاتف.</p>
   </div>
   <div className="editor-head-actions">
    <button className="link" type="button" onClick={exportCsv} disabled={rows.length===0}>تصدير</button>
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للرئيسية</button>}
   </div>
  </div>

  <div className="ac-filters">
   {KINDS.map(item=>
    <button key={item.id} type="button" className={"ac-chip"+(kind===item.id?" active":"")} onClick={()=>{setKind(item.id);setPage(0)}}>
     <b>{counts[item.id]??0}</b><span>{item.label}</span>
    </button>)}
  </div>

  <div className="customer-search">
   <input value={search} onChange={event=>setSearch(event.target.value)} placeholder="دوّر بالاسم أو رقم الموبايل"/>
   {busy&&<span className="loading">جاري التحميل…</span>}
  </div>
  {error&&<aside role="status">{error}</aside>}

  <div className="ac-list">
   {rows.length===0&&!busy&&<p className="empty">مفيش عمليات في الفترة دي لسه.</p>}
   {rows.map(row=>
    <div className="ac-row" key={row.id}>
     <span className={"ac-dot "+row.kind}/>
     <div className="ac-body">
      <small>{data?.shopName||program?.shopName||"المحل"}</small>
      <b>{eventText(row,goal)}</b>
      <small>{row.name} · {row.phone?<span dir="ltr">{row.phone}</span>:"بدون هاتف"}</small>
     </div>
     <div className="ac-meta">
      <small>{whenText(row.time)}</small>
      <button type="button" className="link" onClick={()=>onGo&&onGo("customers")}>عرض السجل</button>
     </div>
    </div>)}
  </div>

  {total>0&&<div className="customer-pager">
   <button type="button" className="chip-btn" disabled={page===0} onClick={()=>setPage(page-1)}>السابق</button>
   <span>عرض {page*perPage+1} إلى {Math.min(total,(page+1)*perPage)} من إجمالي {total} عملية</span>
   <button type="button" className="chip-btn" disabled={page>=pages-1} onClick={()=>setPage(page+1)}>التالي</button>
  </div>}
  {total>0&&<p className="editor-note">صفحة {page+1} من {pages}</p>}
 </div>;
}
