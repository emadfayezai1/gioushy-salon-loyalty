"use client";
import {useEffect,useState} from "react";

const RANGES=[
 {id:7,label:"7 أيام"},
 {id:30,label:"30 يوماً"},
 {id:90,label:"90 يوماً"},
 {id:365,label:"سنة"},
 {id:0,label:"الكل"}
];

function dayLabel(iso){
 if(!iso)return "—";
 const parts=String(iso).split("-");
 if(parts.length!==3)return iso;
 return parts[2]+"/"+parts[1];
}

export default function Analytics({program,onGo}){
 const [range,setRange]=useState(30);
 const [data,setData]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");

 async function load(){
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/loyalty",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"analytics",programId:program?.id,range})});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||"network");
   setData(body);
  }catch(failure){setError(failure.message==="auth"||failure.message==="forbidden"?"سجّل دخول المحل تاني.":"تعذّر تحميل التحليلات.")}
  finally{setBusy(false)}
 }

 useEffect(()=>{load()},[range,program?.id]);

 const loyalty=data?.loyalty||{newcomers:0,returning:0,active:0,repeaters:0,repeatRate:0};
 const totals=data?.totals||{members:0,rewardReady:0};
 const visits=data?.visits||{inRange:0,avgPerDay:0,busiestDay:"",busiestCount:0,series:[]};
 const idle=data?.idle||{early:0,mid:0,gone:0};
 const top=data?.top||[];
 const goal=data?.goal||program?.goal||5;
 const newcomers=loyalty.newcomers||0;
 const returning=loyalty.returning||0;
 const all=newcomers+returning;
 const newShare=all?Math.round(newcomers*100/all):0;
 const oldShare=all?100-newShare:0;
 const series=visits.series||[];
 const peak=series.reduce((max,point)=>Math.max(max,point.visits||0),0)||1;
 const recent=series.slice(-14);

 return <div className="editor analytics">
  <div className="editor-head">
   <div>
    <h1>رؤى وتحليلات العملاء <span className="an-badge">تحليل تفاعلي</span></h1>
    <p>افهم سلوك زوار محلك بدقة: تردد الزيارات، دورة العودة، والعملاء المعرضين للغياب مع إمكانية استهدافهم بنقرة واحدة.</p>
   </div>
   <div className="editor-head-actions">
    <button className="link" type="button" onClick={load} disabled={busy}>{busy?"بيحدّث…":"تحديث"}</button>
   </div>
  </div>

  <div className="an-ranges">
   {RANGES.map(item=>
    <button key={item.id} type="button" className={"chip-btn"+(range===item.id?" active":"")} onClick={()=>setRange(item.id)}>{item.label}</button>)}
  </div>
  {error&&<aside role="status">{error}</aside>}

  <section className="an-health">
   <header>
    <h2>صحة ولاء العملاء <small>(المتكررون VS الجدد)</small></h2>
    <span className="an-pill">تركيز على الاستقطاب</span>
   </header>
   <div className="an-bar" aria-label={"عملاء جدد "+newcomers+"، عملاء متكررون "+returning}>
    <i className="an-bar-old" style={{width:oldShare+"%"}}/>
    <i className="an-bar-new" style={{width:newShare+"%"}}/>
   </div>
   <div className="an-bar-legend">
    <span><b className="an-dot old"/>{returning} ({oldShare}%)</span>
    <span>عملاء متكررون</span>
    <span>عملاء جدد {newcomers} ({newShare}%)<b className="an-dot new"/></span>
   </div>
   <div className="an-health-figs">
    <div><small>زوار فعليين</small><b>{loyalty.active||0}</b></div>
    <div><small>إجمالي المسجلين (كلياً)</small><b>{totals.members||0}</b></div>
   </div>
  </section>

  <div className="an-cards">
   <section className="an-card reward">
    <header><h3>مستحقون للمكافأة الآن</h3><span className="an-tag">فرصة حقيقية</span></header>
    <b className="an-figure">{totals.rewardReady||0}</b>
    <small>عميل مؤهل</small>
    <p>عملاء أكملوا أختامهم أو نقاطهم وجاهزون لاستلام هديتهم. شجعهم على الحضور لاستلامها!</p>
    <button type="button" className="an-cta" onClick={()=>onGo&&onGo("messages")}>تذكير المستحقين بالمكافأة</button>
   </section>

   <section className="an-card cycle">
    <header><h3>دورة عودة العميل</h3><span className="an-tag soft">معدل التردد</span></header>
    <b className="an-figure">{visits.avgPerDay?"~"+Math.max(1,Math.round(1/visits.avgPerDay))+" يوم":"N/A"}</b>
    <p>يعود عملاؤك المنتظمون كل ~{visits.avgPerDay?Math.max(1,Math.round(1/visits.avgPerDay)):"5"} أيام تقريباً. الانقطاع لأكثر من ضعف هذه المدة مؤشر لخطر فقدان العميل.</p>
    <div className="an-meter"><span>نسبة الزيارات المتكررة:</span><b>{loyalty.repeatRate||0}%</b></div>
   </section>

   <section className="an-card traffic">
    <header><h3>متوسط الزيارات</h3><span className="an-tag soft">يومي</span></header>
    <b className="an-figure">{visits.avgPerDay||0} <small>عميل / يومياً</small></b>
    <p>أكثر الأيام ازدحاماً: {visits.busiestDay?dayLabel(visits.busiestDay)+" ("+visits.busiestCount+" زيارة)":"لا يوجد"}</p>
    <div className="an-chart" aria-label="آخر 14 يوماً">
     {recent.length===0&&<span className="an-chart-empty">مفيش زيارات في الفترة دي لسه.</span>}
     {recent.map(point=>
      <i key={point.day} style={{height:Math.max(4,Math.round((point.visits/peak)*100))+"%"}} title={dayLabel(point.day)+": "+point.visits}>
       <em>{point.visits}</em>
      </i>)}
    </div>
    <small className="an-chart-note">المس أو مرر على أي عمود للتفاصيل · آخر 14 يوماً</small>
   </section>
  </div>

  <section className="an-idle">
   <header><h2>العملاء المعرّضون للانقطاع <small>(مكافحة الفقد)</small></h2></header>
   <p>بادر بمراسلة العملاء الذين انقطعت زياراتهم قبل أن يتوقفوا تماماً عن المجيء.</p>
   <div className="an-bands">
    <article className="an-band early">
     <header><h4>انقطاع مبكر (تذكير لطيف)</h4></header>
     <small>لم يزوروا منذ 7 إلى 13 يوماً</small>
     <b>{idle.early||0} عميل</b>
     <p>عملاء في بداية الابتعاد عن وتيرة زياراتهم المعتادة. تذكير ودي يعيدهم سريعاً.</p>
     <button type="button" className="an-cta soft" onClick={()=>onGo&&onGo("messages")}>إرسال تذكير ودي (7-13 يوم)</button>
    </article>
    <article className="an-band mid">
     <header><h4>معرّضون للانقطاع (عرض جذاب)</h4></header>
     <small>لم يزوروا منذ 14 إلى 29 يوماً</small>
     <b>{idle.mid||0} عميل</b>
     <p>مر أسبوعان على آخر زيارة. هذه هي اللحظة المناسبة لعرض مشتاقين لك لإعادتهم.</p>
     <button type="button" className="an-cta soft" onClick={()=>onGo&&onGo("messages")}>إرسال عرض مشتاقين لك (14-29 يوم)</button>
    </article>
    <article className="an-band gone">
     <header><h4>منقطعون تماماً (استعادة العميل)</h4></header>
     <small>لم يزوروا منذ 30 يوماً أو أكثر</small>
     <b>{idle.gone||0} عميل</b>
     <p>انقطعوا لشهر أو أكثر. عرض استعادة قوي يذكّرهم بمكافأتهم ويحوّلهم لزيارة جديدة.</p>
     <button type="button" className="an-cta soft" onClick={()=>onGo&&onGo("messages")}>إرسال عرض استعادة (30 يوم)</button>
    </article>
   </div>
  </section>

  <section className="an-top">
   <header><h2>أكثر العملاء زيارة <small>(قائمة الشرف)</small></h2></header>
   {top.length===0?<p className="empty">لسه مفيش زيارات مسجلة.</p>:
    <ol>
     {top.map((row,index)=>
      <li key={row.id}>
       <span className="an-rank">{index+1}</span>
       <b>{row.name||row.id}</b>
       <code>{row.id}</code>
       <span className="an-visits">{row.visits} زيارة</span>
      </li>)}
    </ol>}
   <small className="an-goal">المكافأة عند {goal} أختام.</small>
  </section>
 </div>;
}
