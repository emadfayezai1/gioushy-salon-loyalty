"use client";
import {useEffect,useState} from "react";

const TABS=[
 {id:"instant",label:"إرسال فوري"},
 {id:"scheduled",label:"المجدولة والتلقائية"},
 {id:"log",label:"سجل العمليات"}
];

const AUDIENCES=[
 {id:"all",title:"كافة العملاء",hint:"إرسال لجميع حاملي الكارت"},
 {id:"picked",title:"عملاء محددون",hint:"إرسال لعميل أو أكثر"},
 {id:"group",title:"مجموعة مخصصة",hint:"فلترة حسب التفاعل والولاء"}
];

function whenText(ms){
 if(!ms)return "";
 const days=Math.floor((Date.now()-ms)/86400000);
 if(days<=0)return "النهاردة";
 if(days===1)return "امبارح";
 return "من "+days+" يوم";
}

function cycleDate(ms){
 if(!ms)return "—";
 try{return new Date(Number(ms)).toLocaleDateString("ar-EG",{day:"numeric",month:"long"})}
 catch{return "—"}
}

export default function Messages({program,onBack,onGo}){
 const [tab,setTab]=useState("instant");
 const [audience,setAudience]=useState("all");
 const [text,setText]=useState("");
 const [status,setStatus]=useState(null);
 const [busy,setBusy]=useState(false);
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");
 const [note,setNote]=useState("");

 async function load(){
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"notifyStatus",programId:program?.id})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setStatus(body);
  }catch(failure){setError(failure.message==="auth"||failure.message==="forbidden"?"سجّل دخول المحل تاني.":"تعذّر تحميل رصيد الإشعارات.")}
  finally{setBusy(false)}
 }

 useEffect(()=>{load()},[program?.id]);

 const shop=program?.shopName||program?.programName||"المحل";
 const left=status?status.left:0;
 const allowance=status?status.allowance:0;
 const used=status?status.used:0;
 const log=status?.log||[];
 const canSend=Boolean(text.trim())&&!sending;

 async function send(){
  if(!text.trim())return;
  setSending(true);setNote("");setError("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"notifyOffer",programId:program?.id,message:text.trim()})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setNote("الإشعار اتبعت.");
   setText("");
   await load();
  }catch(failure){setError(failure.message==="walletUnavailable"?"فعّل قناة Wallet الأول.":"مقدرناش نرسل الإشعار.")}
  finally{setSending(false)}
 }

 return <div className="editor notify">
  <div className="editor-head">
   <div>
    <h1>إشعارات الـ Push والمجدولة</h1>
    <p>أرسل عروض فورية أو جدول إشعارات ذكية ودورية لأعياد الميلاد والمناسبات.</p>
   </div>
   <div className="editor-head-actions">
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للرئيسية</button>}
   </div>
  </div>

  <section className="nt-balance">
   <h2>الرصيد المتبقي للإشعارات</h2>
   <b className="nt-left">{left} إشعار متاح</b>
   <small>استهلكت {used} من أصل {allowance} في هذه الدورة · يتجدد الرصيد في {cycleDate(status?.cycleEnd)}</small>
   <button type="button" className="nt-buy" onClick={()=>onGo&&onGo("account")}>شراء باقة إضافية</button>
  </section>

  <div className="nt-tabs">
   {TABS.map(item=>
    <button key={item.id} type="button" className={"nt-tab"+(tab===item.id?" active":"")} onClick={()=>setTab(item.id)}>{item.label}</button>)}
  </div>

  {error&&<aside role="status">{error}</aside>}
  {note&&<aside role="status">{note}</aside>}

  {tab==="instant"&&<>
   <section className="nt-block">
    <h3>الجمهور المستهدف</h3>
    <div className="nt-audience">
     {AUDIENCES.map(item=>
      <button key={item.id} type="button" className={"nt-aud"+(audience===item.id?" active":"")} onClick={()=>{
       if(item.id==="all"){setAudience("all");return}
       if(onGo)onGo("customers");
      }}>
       <b>{item.title}</b>
       <small>{item.hint}</small>
      </button>)}
    </div>
   </section>

   <section className="nt-block">
    <h3>نص الرسالة</h3>
    <div className="nt-compose">
     <textarea rows={4} value={text} onChange={event=>setText(event.target.value)} maxLength={200} placeholder="اكتب رسالة الإشعار"/>
     <div className="nt-compose-bar">
      <button type="button" className="chip-btn" onClick={()=>setText(current=>current+"{name}")}>+ إدراج {"{name}"}</button>
      <span>{text.length} حرف</span>
     </div>
    </div>
    <small className="nt-hint">استخدم {"{name}"} لتخصيص الرسالة باسم كل عميل تلقائياً.</small>
   </section>

   <section className="nt-block">
    <h3>إرفاق قسيمة (اختياري)</h3>
    <div className="nt-coupon">
     <span>بدون قسيمة، الرسالة فقط</span>
     <button type="button" className="link" onClick={()=>onGo&&onGo("settings")}>إدارة القسائم</button>
    </div>
    <p className="empty">لا توجد قسائم بعد. أضف واحدة من إعدادات البرنامج.</p>
   </section>

   <section className="nt-block">
    <h3>معاينة الإشعار على شاشة القفل <small>كما يظهر للعميل</small></h3>
    <div className="nt-lock">
     <header><span className="nt-lock-app">إشعار شاشة القفل</span><span className="nt-lock-time">الآن</span></header>
     <div className="nt-lock-body">
      <span className="nt-lock-avatar">{String(shop).trim().charAt(0)}</span>
      <div>
       <b>{shop}</b>
       <small>منذ قليل</small>
       <p>{text.trim()?text.replaceAll("{name}","عميل").slice(0,120):"نص رسالة الإشعار سيظهر هنا على شاشة قفل هاتف العميل."}</p>
      </div>
     </div>
    </div>
   </section>

   <button type="button" className="nt-send" disabled={!canSend} onClick={send}>{sending?"بيبعت…":"إرسال الإشعار الفوري"}</button>
  </>}

  {tab==="scheduled"&&<section className="nt-block">
   <h3>المجدولة والتلقائية</h3>
   <p className="empty">مفيش إشعارات مجدولة لسه. أول ما تجدول إشعار لأعياد الميلاد أو المناسبات هيظهر هنا.</p>
  </section>}

  {tab==="log"&&<section className="nt-block">
   <h3>سجل العمليات</h3>
   {log.length===0?<p className="empty">لسه مفيش إشعارات اتبعتت.</p>:
    <div className="nt-log">
     {log.map(row=>
      <div className="nt-log-row" key={row.id}>
       <div><b>{row.body||"—"}</b><small>{row.audience==="all"?"كافة العملاء":row.audience}</small></div>
       <span>{row.recipients} مستلم</span>
       <small>{whenText(row.time)}</small>
      </div>)}
    </div>}
  </section>}

  {busy&&<p className="editor-note">جاري تحميل الرصيد…</p>}
 </div>;
}
