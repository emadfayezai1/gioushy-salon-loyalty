"use client";
import {useEffect,useState} from "react";

const ERRORS={
 pinTaken:"الرقم السري ده مستخدم مع موظف تاني. اختار رقم مختلف.",
 pinRequired:"لازم تحط رقم سري من ٤ لـ ٦ أرقام للموظف الجديد.",
 details:"راجع الاسم والرقم السري (٤ لـ ٦ أرقام).",
 auth:"سجّل دخول الاستقبال تاني.",
 tooMany:"محاولات كتير. استنى ٥ دقايق وجرب تاني."
};

function when(ms){
 if(!ms)return "لسه ما دخلش";
 const minutes=Math.floor((Date.now()-ms)/60000);
 if(minutes<60)return "من "+(minutes||1)+" دقيقة";
 const hours=Math.floor(minutes/60);
 if(hours<24)return "من "+hours+" ساعة";
 return "من "+Math.floor(hours/24)+" يوم";
}

export default function Staff({program,onBack}){
 const [rows,setRows]=useState([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [editing,setEditing]=useState(null);

 async function load(){
  setBusy(true);
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"staffList",programId:program?.id})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setRows(body.staff||[]);
  }catch(failure){setError(ERRORS[failure.message]||"تعذّر تحميل الموظفين.")}
  finally{setBusy(false)}
 }

 useEffect(()=>{load()},[program?.id]);

 async function save(draft){
  setError("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"staffSave",programId:program?.id,staff:draft})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setEditing(null);
   setNotice(draft.id?"اتحدّثت بيانات الموظف.":"الموظف اتضاف. اديله الرقم السري.");
   await load();
  }catch(failure){setError(ERRORS[failure.message]||"ماحصلش الحفظ.")}
 }

 const blank={name:"",pin:"",role:"staff",active:1};

 return <div className="editor">
  <div className="editor-head">
   <div>
    <h1>الموظفين</h1>
    <p>كل موظف له رقم سري خاص بيه. اللي بيسجّل زيارة بيتكتب باسمه، وتعرف مين شغّال على الاستقبال.</p>
   </div>
   <div className="editor-head-actions">
    <button className="primary" type="button" onClick={()=>{setNotice("");setEditing({...blank})}}>موظف جديد</button>
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للاستقبال</button>}
   </div>
  </div>

  {notice&&<aside role="status">{notice}</aside>}
  {error&&<aside role="status">{error}</aside>}

  <div className="customer-list">
   {busy&&rows.length===0&&<p className="editor-note">جاري التحميل…</p>}
   {!busy&&rows.length===0&&<p className="empty">مفيش موظفين لسه. ضيف أول واحد بالرقم السري بتاعه.</p>}
   {rows.map(row=>
    <div className="customer-row staff-row" key={row.id}>
     <div className="customer-id">
      <b>{row.name}{row.role==="owner"?" · مالك":""}</b>
      <small dir="ltr">{row.id}</small>
     </div>
     <div className="customer-meta">
      <small>زيارات ٣٠ يوم</small>
      <b>{row.visits30||0}</b>
     </div>
     <div className="customer-meta">
      <small>آخر دخول</small>
      <b>{when(row.last_login_at)}</b>
     </div>
     <div className="customer-meta">
      <small>الحالة</small>
      <b>{row.active?"شغّال":"موقوف"}</b>
     </div>
     <button className="link" type="button" onClick={()=>{setNotice("");setEditing({id:row.id,name:row.name,role:row.role,active:row.active,pin:""})}}>تعديل</button>
    </div>)}
  </div>

  <p className="editor-note">كلمة مرور الاستقبال القديمة لسه شغالة للمالك. الأرقام السرية دي بتسجّل دخول باسم صاحبها بس.</p>

  {editing&&<StaffSheet
    draft={editing}
    onClose={()=>setEditing(null)}
    onSave={save}
  />}
 </div>;
}

function StaffSheet({draft,onClose,onSave}){
 const [form,setForm]=useState(draft);
 const set=(field,value)=>setForm(current=>({...current,[field]:value}));
 return <div className="sheet-wrap">
  <button className="sheet-scrim" type="button" aria-label="إغلاق" onClick={onClose}/>
  <aside className="sheet" role="dialog" aria-label={draft.id?"تعديل موظف":"موظف جديد"}>
   <div className="sheet-head">
    <div>
     <h3>{draft.id?"تعديل موظف":"موظف جديد"}</h3>
     <p>الرقم السري من ٤ لـ ٦ أرقام، وكل موظف له رقم مختلف.</p>
    </div>
    <button className="sheet-close" type="button" onClick={onClose}>×</button>
   </div>
   <div className="sheet-body">
    <label className="field">
     <span>اسم الموظف</span>
     <input value={form.name} maxLength={40} onChange={event=>set("name",event.target.value)} placeholder="مثال: سارة"/>
     <small>الاسم اللي هيظهر في سجل الزيارات.</small>
    </label>
    <label className="field">
     <span>الرقم السري</span>
     <input value={form.pin} inputMode="numeric" dir="ltr" maxLength={6} onChange={event=>set("pin",event.target.value.replace(/\D/g,""))} placeholder={draft.id?"سيبه فاضي لو مش عايز تغيّره":"٤ لـ ٦ أرقام"}/>
     <small>{draft.id?"لو سيبته فاضي، الرقم القديم بيفضل زي ما هو.":"هو ده اللي بيدخل بيه على الاستقبال."}</small>
    </label>
    <label className="field">
     <span>الصلاحية</span>
     <select value={form.role} onChange={event=>set("role",event.target.value)}>
      <option value="staff">موظف استقبال</option>
      <option value="owner">مالك (كل الصلاحيات)</option>
     </select>
     <small>المالك بس هو اللي يضيف ويوقف الموظفين.</small>
    </label>
    <label className="field">
     <span>الحالة</span>
     <select value={form.active?1:0} onChange={event=>set("active",Number(event.target.value))}>
      <option value={1}>شغّال</option>
      <option value={0}>موقوف</option>
     </select>
     <small>الموقوف مايقدرش يدخل، وسجله بيفضل محفوظ.</small>
    </label>
   </div>
   <div className="sheet-foot">
    <button className="primary" type="button" onClick={()=>onSave({...form,active:form.active?1:0})}>{draft.id?"حفظ التعديل":"إضافة الموظف"}</button>
   </div>
  </aside>
 </div>;
}
