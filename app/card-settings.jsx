"use client";
import {useEffect,useMemo,useState} from "react";

const COLOR_PRESETS=["#2A2823","#7A1F4F","#F2540D","#DC2626","#D97706","#16A34A","#0D9488","#2563EB","#7C3AED","#DB2777","#18181B","#78350F"];
const TEXT_PRESETS=["#FFF5E2","#FFFFFF","#18181B","#FEF3C7","#1E3A8A"];
const STAMP_PRESETS=[["●","○"],["★","☆"],["♥","♡"],["✦","✧"],["◆","◇"],["✓","○"]];
const BRAND_SQUARE="https://raw.githubusercontent.com/emadfayezai1/gioushy-brand/main/2-logo-square.png";
const BRAND_WIDE="https://raw.githubusercontent.com/emadfayezai1/gioushy-brand/main/1-logo-wide.png";
const COOLDOWN_PRESETS=[12,24,48,72];
const MODE_LABELS={stamps:"كارت أختام",points:"كارت نقاط",discount:"كارت خصم"};
const MODE_KEYS=["stamps","points","discount"];
const COUPON_KINDS={item:"منتج مجاني",percent:"خصم %",amount:"خصم مبلغ"};
const REFERRAL_LABELS={none:"بدون مكافأة",stamp:"ختم مجاني",points:"نقاط",coupon:"كوبون"};
const couponLine=item=>item.kind==="percent"?item.value+"% خصم":item.kind==="amount"?item.value+" ج.م خصم":item.itemText;
const MODE_HINTS={
 stamps:"زيارة = ختم، ولما الكارت يكمل بياخد المكافأة.",
 points:"كل زيارة بتضيف عدد نقاط، والمكافأة عند عدد نقاط معيّن.",
 discount:"خصم ثابت لكل الأعضاء، من غير أختام ولا جمع."
};

const TABS=[
 {key:"card",label:"الكارت"},
 {key:"rewards",label:"المكافآت"},
 {key:"look",label:"الشكل"},
 {key:"rules",label:"القواعد"},
 {key:"referral",label:"الإحالات"},
 {key:"notify",label:"الإشعارات"}
];

const MESSAGES={
 saved:"اتحفظ على الموقع، واتظبط على Google Wallet.",
 savedWalletPending:"اتحفظ على الموقع. تعذّر تحديث Google Wallet دلوقتي، جرّب تحفظ تاني بعد شوية.",
 details:"راجع القيم المدخلة.",
 network:"تعذّر الاتصال. جرّب تاني.",
 auth:"الجلسة انتهت. سجّل دخول الاستقبال تاني.",
 serviceSaved:"الخدمة اتحفظت.",
 serviceStaged:"التعديل اتضاف. اضغط حفظ التعديلات تحت عشان يتحفظ ويتظبط على Wallet.",
 serviceDeleted:"الخدمة اتشالت.",
 hasStamps:"مش هينفع تمسح خدمة ليها أختام عند عملاء. اقفلها بدل ما تمسحها.",
 missing:"الخدمة مش موجودة. حدّث الصفحة وجرّب تاني.",
 serviceName:"اكتب اسم الخدمة الأول.",
 couponSaved:"الكوبون اتحفظ.",
 couponDeleted:"الكوبون اتشال.",
 hasClaims:"مش هينفع تمسح كوبون استلمه عملاء. اقفله بدل ما تمسحه.",
 couponName:"اكتب عنوان الكوبون الأول.",
 couponItem:"اكتب الهدية أو القيمة.",
 tierSaved:"المستوى اتحفظ.",
 tierDeleted:"المستوى اتشال.",
 tierName:"اكتب اسم المستوى الأول."
};

function Sheet({title,helper,onClose,children}){
 return <div className="sheet-wrap" role="dialog" aria-modal="true">
  <button className="sheet-scrim" type="button" aria-label="إغلاق" onClick={onClose}/>
  <section className="sheet">
   <header className="sheet-head"><div><h3>{title}</h3><p>{helper}</p></div><button className="sheet-close" type="button" onClick={onClose}>×</button></header>
   <div className="sheet-body">{children}</div>
   <footer className="sheet-foot"><button className="primary" type="button" onClick={onClose}>تم</button></footer>
  </section>
 </div>;
}

function Field({label,hint,children}){
 return <label className="field"><span className="field-label">{label}</span>{children}<span className="field-hint">{hint}</span></label>;
}

function Swatches({value,options,onPick}){
 return <div className="swatches">{options.map(color=>
  <button key={color} type="button" className={"swatch"+(String(value).toUpperCase()===color?" active":"")} style={{background:color}} aria-label={color} onClick={()=>onPick(color)}/>
 )}</div>;
}

export default function CardSettings({program,programs,onSaved,onBack,onNotify}){
 const [draft,setDraft]=useState({...program});
 const [saved,setSaved]=useState({...program});
 const [tab,setTab]=useState("card");
 const [status,setStatus]=useState("");
 const [busy,setBusy]=useState(false);
 const [side,setSide]=useState("front");
 const [services,setServices]=useState([]);
 const [savedServices,setSavedServices]=useState([]);
 const [staged,setStaged]=useState(0);
 const [deletedIds,setDeletedIds]=useState([]);
 const [previewService,setPreviewService]=useState("");
 const [svc,setSvc]=useState({id:"",name:"",goal:0,rewardText:"",active:true});
 const [svcStatus,setSvcStatus]=useState("");
 const [coupons,setCoupons]=useState([]);
 const [cp,setCp]=useState({id:"",name:"",kind:"item",value:0,itemText:"",terms:"",days:0,maxClaims:0});
 const [cpStatus,setCpStatus]=useState("");
 const [tiers,setTiers]=useState([]);
 const [tier,setTier]=useState({id:"",name:"",threshold:0,perk:""});
 const [tierStatus,setTierStatus]=useState("");
 const [logoBusy,setLogoBusy]=useState(false);
 const [placeOpen,setPlaceOpen]=useState(false);
 const [placeBusy,setPlaceBusy]=useState(false);
 const [logoError,setLogoError]=useState("");
 const dirty=useMemo(()=>JSON.stringify(draft)!==JSON.stringify(saved)||staged>0,[draft,saved,staged]);
 const tabIndex=Math.max(0,TABS.findIndex(item=>item.key===tab));
 const goal=Math.min(20,Math.max(1,Number(draft.goal)||5));
 const shownServices=services.filter(item=>item.active!==false);
 const shown=shownServices.find(item=>item.id===previewService)||shownServices[0]||null;
 const passGoal=shown?Math.min(20,Math.max(1,Number(shown.goal)||goal)):goal;
 const passReward=shown?(shown.rewardText||draft.rewardText):draft.rewardText;
 const sample=Math.min(passGoal,2);
 const set=(field,value)=>setDraft(current=>({...current,[field]:value}));
 const cooldownLine=(Number(draft.cooldownHours)||24)===24?"زيارة واحدة كل يوم":"زيارة واحدة كل "+draft.cooldownHours+" ساعة";

 function useMyLocation(){
  if(typeof navigator==="undefined"||!navigator.geolocation)return;
  setPlaceBusy(true);
  navigator.geolocation.getCurrentPosition(
   position=>{
    setDraft(current=>({...current,placeLat:Math.round(position.coords.latitude*1e6)/1e6,placeLng:Math.round(position.coords.longitude*1e6)/1e6}));
    setPlaceBusy(false);
   },
   ()=>{setPlaceBusy(false)},
   {enableHighAccuracy:false,timeout:8000,maximumAge:600000}
  );
 }

 async function uploadLogo(event,field="logoUrl",square=true){
  const file=event.target.files&&event.target.files[0];
  if(!file)return;
  setLogoError("");
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)){setLogoError("الصورة لازم تكون PNG أو JPG.");return}
  if(file.size>300*1024){setLogoError("الصورة أكبر من ٣٠٠ كيلوبايت.");return}
  const dataUrl=await new Promise(done=>{const reader=new FileReader();reader.onload=()=>done(String(reader.result||""));reader.readAsDataURL(file)});
  if(square){
   const squared=await new Promise(done=>{const img=new Image();img.onload=()=>done(Math.abs(img.width-img.height)<=Math.max(8,img.width*0.02));img.onerror=()=>done(false);img.src=dataUrl});
   if(!squared){setLogoError("اللوجو المربع لازم يكون عرضه قد طوله.");return}
  }
  setLogoBusy(true);
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"uploadLogo",programId:draft.id,dataUrl})});
   const value=await response.json();
   if(!response.ok)throw Error(value.error||"network");
   set(field,(typeof location!=="undefined"?location.origin:"")+value.logoUrl);
  }catch{setLogoError("مقدرناش نرفع الصورة. جرّب تاني.")}
  finally{setLogoBusy(false)}
 }

 async function save(){
  setBusy(true);setStatus("");
  try{
   const payload={action:"editorSave",programId:draft.id,patch:draft,
    services:services.map(item=>({id:item.id,name:item.name,goal:Number(item.goal)||0,rewardText:item.rewardText||"",active:item.active!==false})),
    deletedServiceIds:deletedIds};
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(body.error||"network");
   setSaved({...body.program});setDraft({...body.program});
   setServices(body.services||[]);setSavedServices(body.services||[]);setDeletedIds([]);setStaged(0);
   setSvcStatus("");setCpStatus("");setTierStatus("");
   setStatus(body.walletSynced===false?"savedWalletPending":"saved");
   onSaved?.();
  }catch(error){setStatus(MESSAGES[error.message]?error.message:"network")}
  finally{setBusy(false)}
 }

 async function call(body){
  const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({programId:draft.id,...body})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.error||"network");
  return result;
 }

 useEffect(()=>{call({action:"services"}).then(result=>{setServices(result.services||[]);setSavedServices(result.services||[]);setStaged(0);setDeletedIds([])}).catch(()=>{})},[draft.id]);
 useEffect(()=>{call({action:"coupons"}).then(result=>setCoupons(result.coupons||[])).catch(()=>{})},[draft.id]);
 useEffect(()=>{call({action:"tiers"}).then(result=>setTiers(result.tiers||[])).catch(()=>{})},[draft.id]);

 async function saveTierRow(){
  if(!tier.name.trim()){setTierStatus("tierName");return}
  setBusy(true);setTierStatus("");
  try{
   const result=await call({action:"tierSave",tier:{id:tier.id||undefined,name:tier.name,threshold:Number(tier.threshold)||0,perk:tier.perk}});
   setTiers(result.tiers||[]);
   setTier({id:"",name:"",threshold:0,perk:""});
   setTierStatus("tierSaved");
  }catch(error){setTierStatus(MESSAGES[error.message]?error.message:"network")}
  finally{setBusy(false)}
 }

 async function removeTierRow(item){
  setBusy(true);setTierStatus("");
  try{
   const result=await call({action:"tierDelete",tierId:item.id});
   setTiers(result.tiers||[]);
   setTierStatus("tierDeleted");
  }catch(error){setTierStatus(MESSAGES[error.message]?error.message:"network")}
  finally{setBusy(false)}
 }

 async function saveCoupon(){
  if(!cp.name.trim()){setCpStatus("couponName");return}
  if(cp.kind==="item"&&!cp.itemText.trim()){setCpStatus("couponItem");return}
  setBusy(true);setCpStatus("");
  try{
   const result=await call({action:"couponSave",coupon:{id:cp.id||undefined,name:cp.name,kind:cp.kind,value:Number(cp.value)||0,itemText:cp.itemText,terms:cp.terms,days:Number(cp.days)||0,maxClaims:Number(cp.maxClaims)||0,active:true}});
   setCoupons(result.coupons||[]);
   setCp({id:"",name:"",kind:"item",value:0,itemText:"",terms:"",days:0,maxClaims:0});
   setCpStatus("couponSaved");
  }catch(error){setCpStatus(MESSAGES[error.message]?error.message:"network")}
  finally{setBusy(false)}
 }

 async function removeCoupon(item){
  setBusy(true);setCpStatus("");
  try{
   const result=await call({action:"couponDelete",couponId:item.id});
   setCoupons(result.coupons||[]);
   setCpStatus("couponDeleted");
  }catch(error){setCpStatus(MESSAGES[error.message]?error.message:"network")}
  finally{setBusy(false)}
 }

 function saveService(){
  if(!svc.name.trim()){setSvcStatus("serviceName");return}
  const row={id:svc.id||("tmp-"+Date.now().toString(36)),name:svc.name.trim(),goal:Number(svc.goal)||0,rewardText:svc.rewardText||"",active:svc.active!==false};
  setServices(list=>svc.id?list.map(item=>item.id===svc.id?{...item,...row}:item):[...list,row]);
  setSvc({id:"",name:"",goal:0,rewardText:"",active:true});
  setStaged(count=>count+1);setSvcStatus("serviceStaged");
 }

 function saveServiceActive(item){
  setServices(list=>list.map(row=>row.id===item.id?{...row,active:row.active===false}:row));
  setStaged(count=>count+1);setSvcStatus("serviceStaged");
 }

 function removeService(item){
  setServices(list=>list.filter(row=>row.id!==item.id));
  if(!String(item.id).startsWith("tmp-"))setDeletedIds(list=>[...list,item.id]);
  if(previewService===item.id)setPreviewService("");
  setStaged(count=>count+1);setSvcStatus("serviceStaged");
 }

 const rowCounts=(()=>{
  let perRow=Number(draft.stampsPerRow)||0;
  if(!perRow)perRow=draft.cardLayout==="two-rows"?Math.ceil(passGoal/2):passGoal;
  const out=[];
  for(let left=passGoal;left>0;left-=perRow)out.push(Math.min(perRow,left));
  return out;
 })();
 const stampRow=(()=>{
  let index=0;
  return rowCounts.map((count,rowIndex)=><div className="pass-stamp-row" key={rowIndex} style={{gridTemplateColumns:"repeat("+count+",1fr)"}}>
   {Array.from({length:count},()=>{
    const at=index++;
    return <span key={at} className={at<sample?"earned":""}>{at<sample?draft.stampFilled:draft.stampEmpty}</span>;
   })}
  </div>);
 })();

 return <div className="editor">
  <div className="editor-head">
   <div>
    <h1>تعديل الكارت</h1>
    <p>كل حاجة على الكارت تعدّلها من هنا، والتغيير بيوصل Google Wallet لوحده.</p>
   </div>
   <div className="editor-head-actions">
    {programs&&programs.length>1&&<select className="program-pick" value={draft.id} onChange={event=>{const next=programs.find(item=>item.id===event.target.value);if(next){setDraft({...next});setSaved({...next});setStatus("")}}}>
     {programs.map(item=><option key={item.id} value={item.id}>{item.shopName||item.name}</option>)}
    </select>}
    {onBack&&<button className="link" type="button" onClick={onBack}>رجوع للرئيسية</button>}
   </div>
  </div>

  <div className="editor-grid">
   <div className="editor-preview">
    <div className="preview-caption">دوس على أي جزء في الكارت عشان تغيّره</div>
    {shownServices.length>0&&<div className="svc-tabs" role="tablist" aria-label="خدمات الكارت">
     {shownServices.map(item=><button key={item.id} type="button" role="tab" aria-selected={shown?.id===item.id} className={"svc-tab"+(shown?.id===item.id?" active":"")} onClick={()=>setPreviewService(item.id)}>{item.name}</button>)}
    </div>}
    {side==="front"?<div className="pass" style={{background:draft.color,color:draft.textColor}}>
     <div className="pass-top">
      <button className="pass-logo" type="button" onClick={()=>setTab("card")}>
       {draft.logoUrl?<img src={draft.logoUrl} alt="لوجو المحل"/>:<span>+ لوجو</span>}
      </button>
      <button className="pass-shop" type="button" onClick={()=>setTab("card")}>{draft.shopName||"اسم المحل"}</button>
      <button className="pass-badge" type="button" onClick={()=>setTab("card")}><small>{draft.rewardLabel||"المكافأة"}</small><b>CARD</b></button>
     </div>
     {(draft.mode||"stamps")==="discount"?<button className="pass-band pass-discount" type="button" onClick={()=>setTab("card")}>
      <b>{Number(draft.discount)||10}%</b>
      <span>خصم لكل الأعضاء</span>
     </button>:<button className="pass-band" type="button" onClick={()=>setTab("card")}>
      <div className="pass-stamps rows">{stampRow}</div>
      <div className="pass-scan" onClick={event=>{event.stopPropagation();setTab("rules")}}><span>{draft.scanCaption||"امسح للختم"}</span><i>▣</i></div>
     </button>}
     <div className="pass-bottom">
      <button className="pass-reward" type="button" onClick={()=>setTab("card")}><small>{draft.rewardLabel||"المكافأة"}</small><b>{passReward||"اسم المكافأة"}</b></button>
      <button className="pass-count" type="button" onClick={()=>setTab("card")}><small>{shown?shown.name:(draft.mode||"stamps")==="points"?"نقاط":draft.stampsLabel||"الأختام"}</small><b>{sample} / {passGoal}</b></button>
     </div>
     <div className="pass-qr"><img src="/api/loyalty?qr" alt="رمز QR" onError={event=>{event.currentTarget.style.display="none"}}/></div>
    </div>:<div className="pass pass-back" style={{background:draft.color,color:draft.textColor}}>
     <div className="pass-back-row"><small>{draft.stampsLabel||"الأختام"}</small><b>{goal}</b></div>
     <div className="pass-back-row"><small>{draft.rewardLabel||"المكافأة"}</small><b>{draft.rewardText||"اسم المكافأة"}</b></div>
     <div className="pass-back-row"><small>المدة بين الزيارات</small><b>{cooldownLine}</b></div>
     {draft.offerText&&<p className="pass-back-offer">{draft.offerText}</p>}
     <button className="pass-back-edit" type="button" onClick={()=>setTab("rules")}>تعديل بيانات الضهر</button>
    </div>}
    <div className="preview-actions">
     <button type="button" className="preview-btn" onClick={()=>setTab("notify")}><i className="ico"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/></svg></i>الإشعارات</button>
     <button type="button" className="preview-btn" onClick={()=>setSide(side==="front"?"back":"front")}><i className="ico"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M3 21v-5h5"/><path d="M21 3v5h-5"/></svg></i>{side==="front"?"ضهور الكارت":"وش الكارت"}</button>
     <button type="button" className="preview-btn" onClick={()=>setTab("look")}><i className="ico"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="9.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="13.5" r="1.2" fill="currentColor" stroke="none"/><path d="M12 21a3 3 0 0 1 0-6 2.5 2.5 0 0 0 0-5"/></svg></i>الألوان</button>
    </div>
    <div className="preview-more">
     <h4>مميزات إضافية</h4>
     <button type="button" className="more-row" onClick={()=>setTab("rewards")}><span>قسائم وعروض</span><em>{coupons.length?coupons.length+" كوبون":"افتح"}</em></button>
     <button type="button" className="more-row" onClick={()=>setTab("rewards")}><span>مستويات العملاء</span><em>{tiers.length?tiers.length+" مستوى":"افتح"}</em></button>
     <button type="button" className="more-row" onClick={()=>setTab("referral")}><span>هات صاحبك واكسب</span><em>{REFERRAL_LABELS[draft.referralReward||"none"]}</em></button>
     <div className="more-row"><span>QR على الفاتورة</span><em>قريبًا</em></div>
    </div>
   </div>

   <div className="editor-fields">
    <div className="tab-strip" role="tablist" aria-label="أقسام الكارت">
     {TABS.map((item,index)=><button key={item.key} type="button" role="tab" aria-selected={tab===item.key} className={"tab-pill"+(tab===item.key?" active":"")} onClick={()=>setTab(item.key)}><i>{index+1}</i><span>{item.label}</span></button>)}
    </div>
  {tab==="card"&&<div className="tab-panel">
   <div className="place-row">
    <div>
     <h3>حدد مكان المحل</h3>
     <p>{draft.placeLabel?(draft.placeLabel+(draft.placeLat?" · الموقع متسجل":"")):"الكارت يظهر على شاشة قفل الزبون وهو قريب منك"}</p>
    </div>
    <button type="button" className="place-add" onClick={()=>setPlaceOpen(!placeOpen)}>{draft.placeLabel?"تغيير":"ضيف"}</button>
   </div>
   {placeOpen&&<div className="place-form">
    <Field label="اسم المكان" hint="الاسم اللي بيتعرض للزبون في الإشعار.">
     <input value={draft.placeLabel||""} maxLength={60} onChange={event=>set("placeLabel",event.target.value)} placeholder="مثال: جيوشي، المهندسين"/>
    </Field>
    <Field label="الرسالة على شاشة القفل" hint="تظهر تحت الكارت لما الزبون يقرّب من المحل.">
     <textarea rows={2} maxLength={120} value={draft.placeMessage||""} onChange={event=>set("placeMessage",event.target.value)} placeholder="مثال: نورك وصل، ختمك مستنيك"/>
    </Field>
    <div className="place-actions">
     <button type="button" className="chip-btn" onClick={useMyLocation}>{placeBusy?"بيتحدد…":"استخدم موقعي"}</button>
     <span className={draft.placeLat?"place-state on":"place-state"}>{draft.placeLat?"الموقع متسجل":"مفيش إحداثيات، الاسم لوحده كفاية"}</span>
    </div>
   </div>}
   <div className="tab-head"><h2>الهوية</h2><p>اسم المحل واللوجو اللي بيظهروا على الكارت.</p></div>
   <Field label="اسم المحل" hint="الاسم اللي العميل بيشوفه على الكارت وفي Google Wallet.">
    <input value={draft.shopName} maxLength={60} onChange={event=>set("shopName",event.target.value)}/>
   </Field>
   <Field label="اللوجو" hint="صورة مربعة بخلفية شفافة، الأفضل 660×660 بكسل، وأقل من ٣٠٠ كيلوبايت.">
    <div className="logo-row">
     {draft.logoUrl&&<img className="logo-thumb" src={draft.logoUrl} alt=""/>}
     <label className="logo-upload">
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>uploadLogo(event,"logoUrl",true)}/>
      {logoBusy?"بيترفع…":draft.logoUrl?"تغيير اللوجو":"ارفع اللوجو"}
     </label>
     {draft.logoUrl&&<button type="button" className="chip-btn" onClick={()=>set("logoUrl","")}>من غير لوجو</button>}
     {draft.id==="gioushy"&&<button type="button" className="chip-btn" onClick={()=>set("logoUrl",BRAND_SQUARE)}>لوجو جيوشي</button>}
    </div>
    {logoError&&<small className="logo-error">{logoError}</small>}
   </Field>
   <Field label="اللوجو العريض" hint="نسخة عريضة بتظهر في أعلى الكارت في Google Wallet، الأفضل 1032×336، وأقل من ٣٠٠ كيلوبايت.">
    <div className="logo-row">
     {draft.wideLogoUrl&&<img className="logo-thumb wide" src={draft.wideLogoUrl} alt=""/>}
     <label className="logo-upload">
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>uploadLogo(event,"wideLogoUrl",false)}/>
      {logoBusy?"بيترفع…":draft.wideLogoUrl?"تغيير اللوجو العريض":"ارفع اللوجو العريض"}
     </label>
     {draft.wideLogoUrl&&<button type="button" className="chip-btn" onClick={()=>set("wideLogoUrl","")}>من غير لوجو</button>}
     {draft.id==="gioushy"&&<button type="button" className="chip-btn" onClick={()=>set("wideLogoUrl",BRAND_WIDE)}>لوجو جيوشي العريض</button>}
    </div>
    {logoError&&<small className="logo-error">{logoError}</small>}
   </Field>
  </div>}

  {tab==="look"&&<div className="tab-panel"><div className="tab-head"><h2>الألوان</h2><p>لون الكارت ولون الكلام، والتغيير بيظهر في المعاينة على طول.</p></div>
   <Field label="لون الكارت" hint="خلفية الكارت في الموقع وفي Google Wallet.">
    <Swatches value={draft.color} options={COLOR_PRESETS} onPick={color=>set("color",color)}/>
    <input dir="ltr" value={draft.color} maxLength={7} onChange={event=>set("color",event.target.value)}/>
   </Field>
   <Field label="لون الكلام" hint="لون الأسماء والأرقام على الكارت. اختار لون يبان على خلفية الكارت.">
    <Swatches value={draft.textColor} options={TEXT_PRESETS} onPick={color=>set("textColor",color)}/>
    <input dir="ltr" value={draft.textColor} maxLength={7} onChange={event=>set("textColor",event.target.value)}/>
   </Field>
  </div>}

  {tab==="card"&&<div className="tab-panel"><div className="tab-head"><h2>نوع الكارت</h2><p>تغيير النوع بيغيّر شكل الكارت على تليفون العميل وطريقة جمع المكافأة.</p></div>
   <Field label="اختار النوع" hint="الأختام: زيارة = ختم. النقاط: كل زيارة بتضيف عدد نقاط. الخصم: العضو بياخد نسبة خصم من غير ما يجمع حاجة.">
    <div className="mode-options">{MODE_KEYS.map(key=>
     <button key={key} type="button" className={"mode-option"+((draft.mode||"stamps")===key?" active":"")} onClick={()=>set("mode",key)}>
      <span><b>{MODE_LABELS[key]}</b><small>{MODE_HINTS[key]}</small></span>
      <i className="mode-check" aria-hidden="true">{(draft.mode||"stamps")===key?"✓":""}</i>
     </button>)}
    </div>
   </Field>
   {(draft.mode||"stamps")==="points"&&<>
    <Field label="نقاط لكل زيارة" hint="عدد النقاط اللي بتتضاف في الزيارة الواحدة.">
     <div className="stepper">
      <button type="button" onClick={()=>set("pointsPerVisit",Math.max(1,(Number(draft.pointsPerVisit)||1)-1))}>−</button>
      <b>{Number(draft.pointsPerVisit)||1}</b>
      <button type="button" onClick={()=>set("pointsPerVisit",Math.min(100,(Number(draft.pointsPerVisit)||1)+1))}>+</button>
     </div>
    </Field>
    <Field label="النقاط المطلوبة للمكافأة" hint="لما العميل يوصل للنقاط دي بيستلم المكافأة.">
     <div className="stepper">
      <button type="button" onClick={()=>set("goal",Math.max(1,goal-5))}>−</button>
      <b>{goal}</b>
      <button type="button" onClick={()=>set("goal",Math.min(20,goal+5))}>+</button>
     </div>
    </Field>
   </>}
   {(draft.mode||"stamps")==="discount"&&<Field label="نسبة الخصم لكل الأعضاء" hint="كل من يفتح كارت بياخد النسبة دي على كل زيارة، ومفيش أختام تتجمع.">
    <input type="number" min="1" max="100" value={draft.discount} onChange={event=>set("discount",Number(event.target.value))}/>
   </Field>}
  </div>}

  {tab==="card"&&<div className="tab-panel"><div className="tab-head"><h2>الأختام والمكافأة</h2><p>عدد الأختام وشكلها واسم المكافأة اللي العميل بياخدها.</p></div>
   <Field label="عدد الأختام" hint="عدد الزيارات اللي بتكمل الكارت. من 1 لـ 20.">
    <div className="stepper">
     <button type="button" onClick={()=>set("goal",Math.max(1,goal-1))}>−</button>
     <b>{goal}</b>
     <button type="button" onClick={()=>set("goal",Math.min(20,goal+1))}>+</button>
    </div>
   </Field>
   <Field label="شكل الختم" hint="الشكل اللي بيظهر للختم المكتمل والفاضي.">
    <div className="chips-row">{STAMP_PRESETS.map(([filled,empty])=>
     <button key={filled} type="button" className={"chip-btn"+(draft.stampFilled===filled&&draft.stampEmpty===empty?" active":"")} onClick={()=>{set("stampFilled",filled);set("stampEmpty",empty)}}>{filled} {empty}</button>)}
    </div>
    <div className="pair-row">
     <input value={draft.stampFilled} maxLength={4} onChange={event=>set("stampFilled",event.target.value)} aria-label="الختم المكتمل"/>
     <input value={draft.stampEmpty} maxLength={4} onChange={event=>set("stampEmpty",event.target.value)} aria-label="الختم الفاضي"/>
    </div>
   </Field>
   <Field label="عنوان عدد الأختام" hint="العنوان الصغير جنب العدد على الكارت، زي «الأختام».">
    <input value={draft.stampsLabel} maxLength={24} onChange={event=>set("stampsLabel",event.target.value)}/>
   </Field>
   <Field label="عنوان المكافأة" hint="العنوان الصغير فوق اسم المكافأة، زي «المكافأة».">
    <input value={draft.rewardLabel} maxLength={24} onChange={event=>set("rewardLabel",event.target.value)}/>
   </Field>
   <Field label="اسم المكافأة" hint="اللي العميل بياخده لما يكمل الأختام.">
    <input value={draft.rewardText} maxLength={80} onChange={event=>set("rewardText",event.target.value)} placeholder="مثال: مانيكير مجاني"/>
   </Field>
   <Field label="شكل صف الأختام" hint="صف واحد، أو صفّين لو عدد الأختام كبير.">
    <div className="chips-row">
     <button type="button" className={"chip-btn"+(draft.cardLayout!=="two-rows"?" active":"")} onClick={()=>set("cardLayout","row")}>مجموعة واحدة</button>
     <button type="button" className={"chip-btn"+(draft.cardLayout==="two-rows"?" active":"")} onClick={()=>set("cardLayout","two-rows")}>مجموعتان</button>
    </div>
   </Field>
   <Field label="عدد الأختام في الصف" hint="سيبها تلقائي، أو حدد من ٢ لـ ٦ أختام في الصف عشان تتقسم على صفوف.">
    <div className="chips-row">
     {[0,2,3,4,5,6].map(count=>
      <button key={count} type="button" className={"chip-btn"+((Number(draft.stampsPerRow)||0)===count?" active":"")} onClick={()=>set("stampsPerRow",count)}>{count?count:"تلقائي"}</button>)}
    </div>
   </Field>
  </div>}

  {tab==="rules"&&<div className="tab-panel"><div className="tab-head"><h2>القواعد والنصوص</h2><p>المدة بين الزيارات، صلاحية الكارت، والنصوص اللي بتظهر على الكارت.</p></div>
   <Field label="المدة بين الزيارات" hint={cooldownLine+" — الكاشير مش هيقدر يضيف ختم قبل ما المدة تخلص."}>
    <div className="stepper">
     <button type="button" onClick={()=>set("cooldownHours",Math.max(1,(Number(draft.cooldownHours)||24)-1))}>−</button>
     <b>{draft.cooldownHours} ساعة</b>
     <button type="button" onClick={()=>set("cooldownHours",Math.min(720,(Number(draft.cooldownHours)||24)+1))}>+</button>
    </div>
    <div className="chips-row">{COOLDOWN_PRESETS.map(hours=>
     <button key={hours} type="button" className={"chip-btn"+(Number(draft.cooldownHours)===hours?" active":"")} onClick={()=>set("cooldownHours",hours)}>{hours} ساعة</button>)}
    </div>
   </Field>
   <Field label="صلاحية الكارت" hint="عدد أيام صلاحية الكارت من أول زيارة. سيبها 0 لو الكارت مالوش صلاحية.">
    <input type="number" min="0" max="3650" value={draft.validityDays} onChange={event=>set("validityDays",Number(event.target.value))}/>
   </Field>
   <Field label="نص العرض الحالي" hint="سطر العرض اللي بيظهر تحت الأختام على الكارت. سيبه فاضي لو مفيش عرض.">
    <textarea rows={2} maxLength={200} value={draft.offerText} onChange={event=>set("offerText",event.target.value)}/>
   </Field>
   <Field label="نص المسح" hint="النص اللي تحت الأختام جنب أيقونة المسح.">
    <input value={draft.scanCaption} maxLength={24} onChange={event=>set("scanCaption",event.target.value)}/>
   </Field>
   <Field label="عنوان العداد في Wallet" hint="عنوان عدد الأختام في Google Wallet، زي «Visits · الزيارات».">
    <input value={draft.pointsLabel} maxLength={24} onChange={event=>set("pointsLabel",event.target.value)}/>
   </Field>
   <Field label="عنوان سطر العرض في Wallet" hint="عنوان سطر العرض في Google Wallet.">
    <input value={draft.offerLabel} maxLength={24} onChange={event=>set("offerLabel",event.target.value)}/>
   </Field>
  </div>}

  {tab==="rewards"&&<div className="tab-panel"><div className="tab-head"><h2>الخدمات</h2><p>كل خدمة بتاخد أختامها لوحدها، وعميل واحد ممكن يجمع في أكتر من خدمة.</p></div>
   {services.length===0&&<p className="editor-note">مفيش خدمات متسجلة. الكارت شغال بالأختام العادية لحد ما تضيف خدمة.</p>}
   {services.map(item=><div key={item.id} className={"svc-row"+(item.active?"":" off")}>
    <div className="svc-row-main"><b>{item.name}</b><small>{item.goal||goal} ختم · {item.rewardText||draft.rewardText||"بدون مكافأة"}{item.active?"":" · مقفولة"}</small></div>
    <div className="svc-row-actions">
     <button type="button" className="chip-btn" onClick={()=>setSvc({id:item.id,name:item.name,goal:item.goal||0,rewardText:item.rewardText||"",active:item.active})}>تعديل</button>
     <button type="button" className="chip-btn" disabled={busy} onClick={()=>saveServiceActive(item)}>{item.active?"قفل":"تفعيل"}</button>
     <button type="button" className="chip-btn danger" disabled={busy} onClick={()=>removeService(item)}>مسح</button>
    </div>
   </div>)}
   <Field label={svc.id?"تعديل خدمة":"خدمة جديدة"} hint="اسم الخدمة زي «براشينج» أو «باديكير»، وعدد الأختام اللي بتكملها.">
    <input value={svc.name} maxLength={40} onChange={event=>setSvc(current=>({...current,name:event.target.value}))} placeholder="مثال: براشينج للشعر"/>
   </Field>
   <Field label="عدد الأختام" hint="سيبه 0 عشان يستخدم عدد أختام الكارت.">
    <input type="number" min="0" max="20" value={svc.goal} onChange={event=>setSvc(current=>({...current,goal:Number(event.target.value)}))}/>
   </Field>
   <Field label="مكافأة الخدمة" hint="سيبه فاضي عشان يستخدم مكافأة الكارت.">
    <input value={svc.rewardText} maxLength={80} onChange={event=>setSvc(current=>({...current,rewardText:event.target.value}))} placeholder={draft.rewardText||"مثال: براشينج مجاني"}/>
   </Field>
   <div className="svc-form-actions">
    {svc.id&&<button type="button" className="link" onClick={()=>setSvc({id:"",name:"",goal:0,rewardText:"",active:true})}>خدمة جديدة بدل التعديل</button>}
    <button type="button" className="primary" disabled={busy} onClick={saveService}>{svc.id?"حفظ الخدمة":"إضافة الخدمة"}</button>
   </div>
   {svcStatus&&<aside role="status" className="save-status">{MESSAGES[svcStatus]||svcStatus}</aside>}
  </div>}

  {tab==="rewards"&&<div className="tab-panel"><div className="tab-head"><h2>مستويات العملاء</h2><p>كل مستوى بيتفتح بعد عدد زيارات، وبيبان على كارت العميل وفي قايمة العملاء.</p></div>
   {tiers.length===0&&<p className="editor-note">مفيش مستويات لسه. ضيف أول مستوى من تحت.</p>}
   {tiers.map(item=><div key={item.id} className="svc-row">
    <div className="svc-row-main"><b>{item.name}</b><small>بعد {item.threshold} زيارة{item.perk?" · "+item.perk:""}</small></div>
    <div className="svc-row-actions">
     <button type="button" className="chip-btn" onClick={()=>setTier({id:item.id,name:item.name,threshold:item.threshold,perk:item.perk})}>تعديل</button>
     <button type="button" className="chip-btn danger" disabled={busy} onClick={()=>removeTierRow(item)}>مسح</button>
    </div>
   </div>)}
   <Field label={tier.id?"تعديل مستوى":"مستوى جديد"} hint="اسم المستوى اللي العميل بيشوفه على كارت.">
    <input value={tier.name} maxLength={40} onChange={event=>setTier(current=>({...current,name:event.target.value}))} placeholder="مثال: عميل دهبي"/>
   </Field>
   <Field label="عدد الزيارات" hint="لما العميل يوصل للعدد ده بيدخل المستوى.">
    <input type="number" min="0" max="10000" value={tier.threshold} onChange={event=>setTier(current=>({...current,threshold:Number(event.target.value)}))}/>
   </Field>
   <Field label="ميزة المستوى" hint="سطر صغير بيظهر مع اسم المستوى، زي «خصم ١٠٪». اختياري.">
    <input value={tier.perk} maxLength={80} onChange={event=>setTier(current=>({...current,perk:event.target.value}))}/>
   </Field>
   <div className="svc-form-actions">
    {tier.id&&<button type="button" className="link" onClick={()=>setTier({id:"",name:"",threshold:0,perk:""})}>مستوى جديد بدل التعديل</button>}
    <button type="button" className="primary" disabled={busy} onClick={saveTierRow}>{tier.id?"حفظ المستوى":"إضافة المستوى"}</button>
   </div>
   {tierStatus&&<aside role="status" className="save-status">{MESSAGES[tierStatus]||tierStatus}</aside>}
   <p className="editor-note">المستويات بعدد الزيارات. مفيش مستويات بالمبلغ لأن الاستقبال مش بيسجل قيمة الفاتورة.</p>
  </div>}

  {tab==="referral"&&<div className="tab-panel"><div className="tab-head"><h2>الإحالات</h2><p>كل عميل بياخد كود دعوة من كارت. اللي ينضم بالكود بيتسجل تحت اسمه، وهو بياخد المكافأة اللي تحددها.</p></div>
   <Field label="مكافأة الدعوة" hint="اللي العميل بياخده لما صاحب جديد ينضم بكوده.">
    <div className="chips-row">{Object.entries(REFERRAL_LABELS).map(([key,label])=>
     <button key={key} type="button" className={"chip-btn"+((draft.referralReward||"none")===key?" active":"")} onClick={()=>set("referralReward",key)}>{label}</button>)}
    </div>
   </Field>
   {["stamp","points"].includes(draft.referralReward||"none")&&<Field label="عدد الأختام أو النقاط" hint="بتتضاف لكارت اللي جاب صاحبه.">
    <div className="stepper">
     <button type="button" onClick={()=>set("referralValue",Math.max(1,(Number(draft.referralValue)||1)-1))}>−</button>
     <b>{Number(draft.referralValue)||1}</b>
     <button type="button" onClick={()=>set("referralValue",Math.min(20,(Number(draft.referralValue)||1)+1))}>+</button>
    </div>
   </Field>}
   {(draft.referralReward||"none")==="coupon"&&<Field label="الكوبون" hint="العميل بياخد كوبون من الكوبونات اللي عملتها.">
    <select value={draft.referralCoupon||""} onChange={event=>set("referralCoupon",event.target.value)}>
     <option value="">اختار كوبون</option>
     {coupons.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    {coupons.length===0&&<span className="field-hint">مفيش كوبونات لسه. اعمل كوبون من شاشة الكوبونات الأول.</span>}
   </Field>}
  </div>}

  {tab==="rewards"&&<div className="tab-panel"><div className="tab-head"><h2>الكوبونات</h2><p>الكوبون بيظهر على كارت العميل، يستلمه بكود، والاستقبال بيستخدمه مرة واحدة.</p></div>
   {coupons.length===0&&<p className="editor-note">مفيش كوبونات لسه. ضيف أول كوبون من تحت.</p>}
   {coupons.map(item=><div key={item.id} className={"svc-row"+(item.active?"":" off")}>
    <div className="svc-row-main"><b>{item.name}</b><small>{couponLine(item)} · {item.claimed} استلموه · {item.redeemed} استخدموه</small></div>
    <div className="svc-row-actions">
     <button type="button" className="chip-btn" onClick={()=>setCp({id:item.id,name:item.name,kind:item.kind,value:item.value,itemText:item.itemText,terms:item.terms,days:item.days,maxClaims:item.maxClaims})}>تعديل</button>
     <button type="button" className="chip-btn danger" disabled={busy} onClick={()=>removeCoupon(item)}>مسح</button>
    </div>
   </div>)}
   <Field label={cp.id?"تعديل كوبون":"كوبون جديد"} hint="العنوان اللي العميل بيشوفه على كارت.">
    <input value={cp.name} maxLength={60} onChange={event=>setCp(current=>({...current,name:event.target.value}))} placeholder="مثال: خصم ٢٠٪ على المانيكير"/>
   </Field>
   <Field label="النوع" hint="منتج مجاني، نسبة خصم، أو مبلغ ثابت.">
    <div className="chips-row">{Object.entries(COUPON_KINDS).map(([key,label])=>
     <button key={key} type="button" className={"chip-btn"+(cp.kind===key?" active":"")} onClick={()=>setCp(current=>({...current,kind:key}))}>{label}</button>)}
    </div>
   </Field>
   {cp.kind==="item"?<Field label="الهدية" hint="اللي العميل بياخده، زي «مانيكير مجاني».">
    <input value={cp.itemText} maxLength={80} onChange={event=>setCp(current=>({...current,itemText:event.target.value}))}/>
   </Field>:<Field label={cp.kind==="percent"?"نسبة الخصم ٪":"قيمة الخصم بالجنيه"} hint="الرقم اللي الاستقبال بيطبّقه.">
    <input type="number" min="1" max="1000" value={cp.value} onChange={event=>setCp(current=>({...current,value:Number(event.target.value)}))}/>
   </Field>}
   <Field label="صلاحية الكوبون" hint="عدد الأيام بعد ما العميل يستلمه. 0 يعني من غير صلاحية.">
    <input type="number" min="0" max="365" value={cp.days} onChange={event=>setCp(current=>({...current,days:Number(event.target.value)}))}/>
   </Field>
   <Field label="أقصى عدد استلام" hint="0 يعني من غير حد.">
    <input type="number" min="0" max="10000" value={cp.maxClaims} onChange={event=>setCp(current=>({...current,maxClaims:Number(event.target.value)}))}/>
   </Field>
   <Field label="الشروط" hint="سطر صغير بيظهر تحت الكوبون، اختياري.">
    <input value={cp.terms} maxLength={200} onChange={event=>setCp(current=>({...current,terms:event.target.value}))}/>
   </Field>
   <div className="svc-form-actions">
    {cp.id&&<button type="button" className="link" onClick={()=>setCp({id:"",name:"",kind:"item",value:0,itemText:"",terms:"",days:0,maxClaims:0})}>كوبون جديد بدل التعديل</button>}
    <button type="button" className="primary" disabled={busy} onClick={saveCoupon}>{cp.id?"حفظ الكوبون":"إضافة الكوبون"}</button>
   </div>
   {cpStatus&&<aside role="status" className="save-status">{MESSAGES[cpStatus]||cpStatus}</aside>}
  </div>}

  {tab==="notify"&&<div className="tab-panel"><div className="tab-head"><h2>الإشعارات</h2><p>ابعت عرض مؤقت لكل حاملي الكارت على Google Wallet.</p></div>
   {onNotify?<button className="primary" type="button" onClick={()=>onNotify()}>افتح شاشة إرسال العرض</button>:<p>الإشعارات بتتبعت من شاشة الاستقبال.</p>}
  </div>}
    {dirty&&<div className="save-hint"><span>فيه تعديلات مش متحفظة</span><button className="link" type="button" onClick={()=>{setDraft({...saved});setServices([...savedServices]);setDeletedIds([]);setStaged(0);setStatus("");setSvcStatus("")}}>تجاهل</button></div>}
    {status&&<aside role="status" className="save-status">{MESSAGES[status]||status}</aside>}
    <div className="editor-bottom">
     <button className="link" type="button" disabled={tabIndex===0} onClick={()=>setTab(TABS[Math.max(0,tabIndex-1)].key)}>السابق</button>
     <button className="primary" type="button" disabled={busy||!dirty} onClick={save}>{busy?"جاري الحفظ…":"حفظ التعديلات"}</button>
     <button className="link" type="button" disabled={tabIndex===TABS.length-1} onClick={()=>setTab(TABS[Math.min(TABS.length-1,tabIndex+1)].key)}>التالي</button>
    </div>
    <p className="editor-note">التعديل بيخص البيزنس ده لوحده، ومش بيغيّر كروت أي بيزنس تاني.</p>
   </div>
  </div>

 </div>;
}
