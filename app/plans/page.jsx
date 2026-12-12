"use client";
import {useEffect,useState} from "react";

export default function Plans(){
 const [pricing,setPricing]=useState(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"pricing"})})
   .then(r=>r.json()).then(v=>setPricing((v&&v.settings)||{})).catch(()=>setFailed(true));
 },[]);
 const cur=pricing&&pricing.currency==="USD"?"$":"ج.م";
 const rows=[];
 if(pricing){
  if(Number(pricing.monthly_price)>0)rows.push({name:"الباقة الأساسية",note:"اشتراك شهري",price:Number(pricing.monthly_price)+" "+cur});
  if(Number(pricing.yearly_price)>0)rows.push({name:"الباقة الأساسية",note:"اشتراك سنوي",price:Number(pricing.yearly_price)+" "+cur});
  if(Number(pricing.multi_monthly_price)>0)rows.push({name:"باقة النمو",note:"اشتراك شهري",price:Number(pricing.multi_monthly_price)+" "+cur});
  if(Number(pricing.multi_yearly_price)>0)rows.push({name:"باقة النمو",note:"اشتراك سنوي",price:Number(pricing.multi_yearly_price)+" "+cur});
 }
 const trialDays=Number((pricing&&pricing.trial_days)||7);
 const box={background:"#fff",border:"1px solid #F0E3D2",borderRadius:16,padding:"16px",marginBottom:10};
 return <main dir="rtl" style={{minHeight:"100vh",background:"#FFF8EF",padding:"24px 18px"}}>
  <a href="/app" style={{color:"#E8730C",textDecoration:"none",fontSize:14}}>رجوع للوحة التحكم</a>
  <h1 style={{fontSize:24,margin:"18px 0 6px"}}>الاشتراك</h1>
  <p style={{color:"#6B6157",margin:"0 0 18px",fontSize:14}}>التجربة المجانية {trialDays} يوم من غير كارت بنكي، والاشتراك بيبدأ بعدها.</p>
  {failed&&<p style={{color:"#B42318"}}>مش قادرين نجيب الباقات دلوقتي. جرّب تاني بعد شوية.</p>}
  {!failed&&pricing&&rows.length===0&&<div style={box}>
   <b style={{display:"block",marginBottom:6}}>الأسعار لسه مش متحددة</b>
   <span style={{color:"#6B6157",fontSize:14}}>إدارة EF Stamp بتحدد أسعار الباقات. أول ما تتحط هتلاقيها هنا وتقدر تشترك.</span>
  </div>}
  {rows.map((row,i)=><div key={i} style={{...box,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
   <div><b style={{display:"block"}}>{row.name}</b><small style={{color:"#6B6157"}}>{row.note}</small></div>
   <b style={{color:"#E8730C"}}>{row.price}</b>
  </div>)}
  {rows.length>0&&<p style={{color:"#6B6157",fontSize:13,marginTop:12}}>للاشتراك كلّم إدارة EF Stamp وهتفعّل باقتك على طول.</p>}
 </main>;
}
