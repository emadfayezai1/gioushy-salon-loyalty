"use client";
import {useState} from "react";

const ERRORS={
 details:"راجع الإيميل (لازم يكون إيميل صحيح).",
 weakPassword:"الباسورد لازم ٨ حروف أو أكتر.",
 passwordRequired:"لازم تحط باسورد أول مرة.",
 emailTaken:"الإيميل ده مستخدم في حساب تاني.",
 auth:"سجّل دخول تاني.",
 tooMany:"محاولات كتير. استنى ١٠ دقايق وجرب تاني."
};

export default function Account({program,account,onSaved,onBack}){
 const [form,setForm]=useState({name:account?.name||"المالك",email:account?.email||"",password:""});
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const set=(field,value)=>setForm(current=>({...current,[field]:value}));

 async function save(){
  setBusy(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"ownerAccount",programId:program?.id,account:form})});
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(body.error||"network");
   setForm(current=>({...current,password:""}));
   setNotice(account?"اتحدّث حساب المالك.":"اتعمل حساب المالك. تقدر تدخل بيه من صفحة الاستقبال.");
   onSaved?.();
  }catch(failure){setError(ERRORS[failure.message]||"ماحصلش الحفظ.")}
  finally{setBusy(false)}
 }

 return <div className="editor">
  <div className="editor-head">
   <div>
    <h1>حساب المالك</h1>
    <p>ده الحساب اللي بيدخل بيه صاحب المحل على لوحة التحكم لوحده، من غير كلمة مرور الاستقبال المشتركة.</p>
   </div>
   <div className="editor-head-actions">
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للاستقبال</button>}
   </div>
  </div>

  {notice&&<aside role="status">{notice}</aside>}
  {error&&<aside role="status">{error}</aside>}

  <div className="editor-fields">
   <label className="field">
    <span>اسم صاحب المحل</span>
    <input value={form.name} maxLength={40} onChange={event=>set("name",event.target.value)} placeholder="مثال: عماد"/>
    <small>الاسم اللي بيظهر في اللوحة.</small>
   </label>
   <label className="field">
    <span>الإيميل</span>
    <input value={form.email} dir="ltr" type="email" autoComplete="email" onChange={event=>set("email",event.target.value)} placeholder="owner@example.com"/>
    <small>بيدخل بيه على اللوحة. تقدر تغيّره في أي وقت.</small>
   </label>
   <label className="field">
    <span>الباسورد</span>
    <input value={form.password} dir="ltr" type="password" autoComplete="new-password" onChange={event=>set("password",event.target.value)} placeholder={account?.hasPassword?"سيبه فاضي لو مش عايز تغيّره":"٨ حروف أو أكتر"}/>
    <small>{account?.hasPassword?"سايبه فاضي = الباسورد القديم بيفضل زي ما هو.":"٨ حروف أو أكتر، ومش بنخزنه نص واضح."}</small>
   </label>
   <div className="editor-note">
    الحساب ده بيخص برنامج {program?.shopName||"المحل"} بس. الموظفين بيدخلوا بأرقامهم السرية، ومش بيقدروا يوصلوا للشاشة دي.
   </div>
  </div>

  <div className="editor-head-actions">
   <button className="primary" type="button" disabled={busy} onClick={save}>{account?"حفظ الحساب":"إنشاء الحساب"}</button>
  </div>
 </div>;
}
