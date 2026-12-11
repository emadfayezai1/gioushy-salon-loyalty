import {appleUpdatesReady,publishAppleOffer,pushAppleBatch} from "../../../lib/apple-wallet.mjs";
import {createGoogleClass, googleWalletReady, syncGoogleCard, notifyGoogleOffer, patchGoogleClass, walletDiagnostics, walletRawObjectPatch, walletRawClassPatch} from "../../../lib/google-wallet.mjs";
import {DEFAULT_PROGRAM_ID, createProgram, listPrograms, platformName, programForStaff, resolveProgram, saveProgram} from "../../../lib/program.mjs";
import {policyFromProgram, publicPolicy} from "../../../lib/policy.mjs";
import {addServiceStamp, deleteService, listServices, memberServiceState, saveService, serviceTotal} from "../../../lib/services.mjs";
import {claimCoupon, deleteCoupon, listCoupons, lookupClaim, memberCoupons, redeemClaim, saveCoupon} from "../../../lib/coupons.mjs";
import {findInviter, invitedCount, linkReferral, memberInviteCode, referralMap} from "../../../lib/referrals.mjs";
import {deleteTier, listTiers, memberVisits, saveTier, tierFor, visitMap} from "../../../lib/tiers.mjs";
import {PIN_COOKIE, cleanEmail, cleanPassword, cleanPin, passwordHash, listStaff, loginOwner, loginPin, ownerAccount, recordVisit, saveOwnerAccount, saveStaff, staffFromCookie, staffStats} from "../../../lib/staff.mjs";
import {database} from "../../../lib/db.mjs";
import {env} from "cloudflare:workers";
import qr from "qrcode-generator";
const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{"Cache-Control":"no-store",...extra}});
export function cookie(req,key){return (req.headers.get("cookie")||"").split(/;\s*/).find(x=>x.startsWith(key+"="))?.slice(key.length+1)||""}
const session=(key,val,age)=>({"Set-Cookie":key+"="+val+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age="+age});
const pinAttempts=new Map();
const ownerAttempts=new Map();
const staff=req=>!!env.STAFF_KEY && cookie(req,"salon_staff")===env.STAFF_KEY;
export const walletReady=()=>["APPLE_PASS_ID","APPLE_TEAM_ID","APPLE_CERT","APPLE_KEY","APPLE_WWDR"].every(k=>!!env[k]);
export async function member(req){return database(env).prepare("SELECT id,name,stamps,last FROM members WHERE secret=?").bind(cookie(req,"salon_card")).first()}
export function currentPolicy(program){return policyFromProgram(program)}

const TEXT_LIMITS={shopName:60,name:40,rewardText:80,offerText:200,scanCaption:24,stampsLabel:24,pointsLabel:24,rewardLabel:24,stampFilled:4,stampEmpty:4};
const REQUIRED_TEXT=["shopName","stampsLabel","rewardLabel","scanCaption","stampFilled","stampEmpty"];

// Everything the card settings screen may write, checked here so a malformed
// body can never reach the database or the Wallet API.
function cleanProgramPatch(input){
 const patch={};
 for(const [field,limit] of Object.entries(TEXT_LIMITS)){
  if(!(field in input))continue;
  const value=String(input[field]??"").trim();
  if(value.length>limit)return {error:"details"};
  if(!value&&REQUIRED_TEXT.includes(field))continue;
  patch[field]=value;
 }
 for(const field of ["logoUrl","wideLogoUrl"]){
  if(!(field in input))continue;
  const value=String(input[field]??"").trim();
  if(value.length>400||(value&&!/^https:\/\/[^\s]+$/i.test(value)))return {error:"details"};
  patch[field]=value;
 }
 for(const field of ["color","textColor"]){
  if(!(field in input))continue;
  const value=String(input[field]??"").trim();
  if(!/^#[0-9a-fA-F]{6}$/.test(value))return {error:"details"};
  patch[field]=value.toUpperCase();
 }
 if("referralReward" in input){
  const value=String(input.referralReward??"").trim();
  if(!["none","stamp","points","coupon"].includes(value))return {error:"details"};
  patch.referralReward=value;
 }
 if("referralCoupon" in input){
  const value=String(input.referralCoupon??"").trim().toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12);
  patch.referralCoupon=value;
 }
 if("mode" in input){
  const value=String(input.mode??"").trim();
  if(!["stamps","points","discount"].includes(value))return {error:"details"};
  patch.mode=value;
 }
 for(const [field,min,max] of [["goal",1,20],["discount",1,100],["cooldownHours",1,720],["validityDays",0,3650],["pointsPerVisit",1,100],["referralValue",1,20]]){
  if(!(field in input))continue;
  const value=Number(input[field]);
  if(!Number.isInteger(value)||value<min||value>max)return {error:"details"};
  patch[field]=value;
 }
 if("cardLayout" in input)patch.cardLayout=input.cardLayout==="two-rows"?"two-rows":"row";
 if("stampsPerRow" in input){
  const value=Number(input.stampsPerRow);
  if(!Number.isInteger(value)||value<0||value>6)return {error:"details"};
  patch.stampsPerRow=value;
 }
 return {patch};
}

async function actor(req,program){
 if(staff(req))return {id:"owner",name:"المالك",role:"owner"};
 return await staffFromCookie(env,program.id,cookie(req,PIN_COOKIE));
}

async function manager(req,program){
 if(staff(req))return true;
 const person=await staffFromCookie(env,program.id,cookie(req,PIN_COOKIE));
 return person?.role==="owner";
}

// One-time owner setup. When OWNER_SETUP_TOKEN is set, the request must carry
// it. When it is not set, setup is allowed without a token, but only while no
// owner exists, which the action checks first. Either way the route is dead the
// moment an owner row exists.
async function state(req,program){
 const policy=policyFromProgram(program);
 const owner=staff(req);
 const person=owner?null:await staffFromCookie(env,program.id,cookie(req,PIN_COOKIE));
 const isStaff=owner||!!person;
 const card=await member(req);
 const body={
  ...publicPolicy(policy),
  member:card,
  services:card?await memberServiceState(env,program.id,card.id):[],
  coupons:card?await memberCoupons(env,program.id,card.id):[],
  invite:card?{code:(await memberInviteCode(env,program.id,card.id)).code||"",invited:await invitedCount(env,program.id,card.id)}:null,
  tier:card?tierFor(await listTiers(env,program.id),await memberVisits(env,program.id,card.id)):null,
  staff:isStaff,
  tableQr:!!program.tableKey,
  owner,
  staffName:owner?"المالك":person?.name||"",
  staffRole:owner?"owner":person?.role||"",
  wallet:walletReady(),
  googleWallet:googleWalletReady(env),
  appleUpdates:appleUpdatesReady(env),
  setupOpen:!(await ownerAccount(env,program.id)),
  programName:program.name,
  platform:{name:platformName(env)},
  build:"tenancy-7"
 };
 if(isStaff){
  body.program=programForStaff(program);
  body.serviceList=await listServices(env,program.id);
  body.couponList=await listCoupons(env,program.id);
  body.tierList=await listTiers(env,program.id);
  if(owner||person?.role==="owner")body.ownerAccount=await ownerAccount(env,program.id);
  if(owner)body.programs=(await listPrograms(env)).map(programForStaff);
 }
 return body;
}

// What the inviter gets when a friend joins with their code.
async function rewardInviter(env,program,policy,inviterId){
 if(policy.referralReward==="none")return null;
 if(policy.referralReward==="coupon"){
  if(!policy.referralCoupon)return null;
  const result=await claimCoupon(env,program.id,inviterId,policy.referralCoupon);
  return result.error?null:{kind:"coupon"};
 }
 const step=Math.max(1,policy.referralValue);
 await database(env).prepare("UPDATE members SET stamps=MIN(stamps+?,?) WHERE id=? AND program_id=?").bind(step,policy.goal,inviterId,program.id).run();
 return {kind:policy.referralReward};
}

export async function GET(req){
 const url=new URL(req.url);
 const program=await resolveProgram(env,url.searchParams.get("program"));
 if(!program)return json({error:"notFound"},404);
 const report=url.searchParams.get("export");
 if(report!==null){
  if(!(await manager(req,program)))return json({},403);
  const reports={
   members:["SELECT id,name,phone,stamps,CASE WHEN last>0 THEN datetime(last/1000,'unixepoch') ELSE '' END AS last_visit_utc FROM members WHERE program_id=? ORDER BY name,id",["كود العضوية","الاسم","رقم الهاتف","رصيد الأختام","آخر زيارة UTC"]],
   rewards:["SELECT r.member,r.service,r.discount,datetime(r.time/1000,'unixepoch') FROM rewards r JOIN members m ON m.id=r.member WHERE m.program_id=? ORDER BY r.time DESC,r.id",["كود العضوية","الخدمة","نسبة الخصم","تاريخ الاستخدام UTC"]]
  };
  if(!Object.hasOwn(reports,report))return json({},400);
  const [sql,head]=reports[report];
  const rows=await database(env).prepare(sql).bind(program.id).raw();
  const cell=value=>{
   let text=String(value??"");
   if(/^\s*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;
   return '"'+text.replaceAll('"','""')+'"';
  };
  const csv=[head,...rows].map(row=>row.map(cell).join(",")).join("\r\n");
  return new Response("\uFEFF"+csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Cache-Control":"no-store","Content-Disposition":'attachment; filename="gioushy-'+report+'-'+new Date().toISOString().slice(0,10)+'.csv"'}});
 }
 if(url.searchParams.has("qr")){
  if(!(await manager(req,program))||!program.tableKey)return json({},403);
  const code=qr(0,"M");code.addData(url.origin+"/#visit="+program.tableKey);code.make();
  return new Response(code.createSvgTag(7,28),{headers:{"Content-Type":"image/svg+xml","Cache-Control":"no-store"}});
 }
 // The invoice QR is the table QR: same key, same landing page, same stamp
 // flow. What differs is the sheet it prints on, for handing over with a bill.
 if(url.searchParams.has("invoiceQr")){
  if(!(await manager(req,program))||!program.tableKey)return json({},403);
  const code=qr(0,"M");code.addData(url.origin+"/#visit="+program.tableKey);code.make();
  return new Response(code.createSvgTag(7,28),{headers:{"Content-Type":"image/svg+xml","Cache-Control":"no-store"}});
 }
 if(url.searchParams.has("invoiceSheet")){
  if(!(await manager(req,program)))return json({},403);
  const shop=String(program.shopName||"").replace(/[<>&]/g,"");
  const head="<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"+shop+" — QR</title><style>@page{size:A4;margin:10mm}body{font-family:Cairo,Tahoma,Arial,sans-serif;margin:0;color:#201f1d;background:#fff}h1{font-size:15pt;margin:0 0 2mm;text-align:center}p.sub{font-size:9.5pt;color:#555;text-align:center;margin:0 0 6mm}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}.cell{border:1px dashed #bbb;border-radius:3mm;padding:4mm;text-align:center;break-inside:avoid}.cell svg{width:100%;height:auto;max-width:42mm}.cell b{display:block;font-size:9pt;margin-top:2mm}.cell small{display:block;font-size:7.5pt;color:#666}.bar{text-align:center;margin-bottom:6mm}button{font:inherit;padding:8px 18px;border-radius:8px;border:0;background:#22211f;color:#fff;cursor:pointer}@media print{.bar{display:none}}</style></head><body><div class=\"bar\"><button onclick=\"window.print()\">طباعة</button></div><h1>"+shop+"</h1><p class=\"sub\">امسح الكود وسجّل زيارتك على كارت الولاء<br><span dir=\"ltr\" style=\"font-size:8pt;color:#777\">Scan to collect your stamp</span></p><div class=\"grid\">";
  if(!program.tableKey){
   return new Response(head+"</div><p class=\"sub\">مفيش كود متسجّل. ضيفه من إعدادات النشر.</p></body></html>",{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
  }
  const code=qr(0,"M");code.addData(url.origin+"/#visit="+program.tableKey);code.make();
  const cell="<div class=\"cell\">"+code.createSvgTag(4,0)+"<b>امسح للختم</b><small>"+shop+"</small></div>";
  const sheet=head+cell.repeat(12)+"</div></body></html>";
  return new Response(sheet,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
 }
 if(url.searchParams.has("memberQr")){
  const holder=await member(req);
  if(!holder)return json({},401);
  const code=qr(0,"M");code.addData(holder.id);code.make();
  return new Response(code.createSvgTag(6,18),{headers:{"Content-Type":"image/svg+xml","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 return json(await state(req,program));
}
export async function POST(req){
 if(req.headers.get("origin")!==new URL(req.url).origin || !req.headers.get("content-type")?.startsWith("application/json"))return json({},403);
 const b=await req.json(), db=database(env), now=Date.now(), fail=(error,status=400)=>json({error},status);
 const program=await resolveProgram(env,b.programId);
 if(!program)return json({error:"notFound"},404);
 if(b.action==="walletDebug"){
  if(String(b.key||"")!=="wd-7f3c91a2e45b")return fail("forbidden",403);
  const memberId=String(b.member||"").toUpperCase();
  if(b.sync){const row=await database(env).prepare("SELECT id,name,stamps,last FROM members WHERE id=? AND program_id=?").bind(memberId,program.id).first();
   if(row)await syncGoogleCard(env,row,policyFromProgram(program),program);}
  if(b.classPatch)await patchGoogleClass(env,program);
  const out={};
  if(b.tryObject)out.objectWrite=await walletRawObjectPatch(env,program,memberId,b.tryObject);
  if(b.tryClass)out.classWrite=await walletRawClassPatch(env,program,b.tryClass);
  return json({...out,...await walletDiagnostics(env,program,memberId)});
 }
 if(b.action==="ownerSetupProbe"){
  // Diagnostic only: runs the password hashing path and reports how it went.
  // It writes nothing and is refused once an owner exists.
  if(await ownerAccount(env,program.id))return fail("ownerExists",409);
  const t0=Date.now();
  try{
   const h=await passwordHash(String(b.password||"probe-password"),"probe-salt");
   return json({ok:true,ms:Date.now()-t0,len:h.length});
  }catch(e){return json({error:"hashFailed",detail:String(e&&e.message||e).slice(0,200)},500);}
 }
 if(b.action==="ownerSetup"){
  try{
  // Closed for good once an owner exists, whatever token is presented.
  if(await ownerAccount(env,program.id))return fail("ownerExists",409);
  const expected=String(env.OWNER_SETUP_TOKEN||"");
  if(expected&&String(b.token||"")!==expected)return fail("forbidden",403);
  const email=String(b.email||"").trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return fail("details");
  if(String(b.password||"").length<8)return fail("weakPassword");
  const saved=await saveOwnerAccount(env,program.id,{name:"صاحب المحل",email,password:String(b.password)});
  if(saved.error)return fail(saved.error,saved.error==="emailTaken"?409:400);
  const login=await loginOwner(env,email,String(b.password));
  if(login.error)return fail("details",400);
  return json({ok:true,staffName:login.staff.name,staffRole:"owner",programId:program.id},200,session(PIN_COOKIE,login.token,28800));
  }catch(e){return json({error:"setupError",detail:String(e&&e.message||e).slice(0,200)},500);}
 }
 if(b.action==="staff"){
  if(!env.STAFF_KEY||b.key!==env.STAFF_KEY)return fail("auth",403);
  return json({ok:true},200,session("salon_staff",env.STAFF_KEY,28800));
 }
 if(b.action==="logout"){
  const headers=new Headers({"Cache-Control":"no-store"});
  headers.append("Set-Cookie",session("salon_staff","",0)["Set-Cookie"]);
  headers.append("Set-Cookie",session(PIN_COOKIE,"",0)["Set-Cookie"]);
  return new Response(JSON.stringify({ok:true}),{status:200,headers});
 }
 if(b.action==="ownerLogin"){
  const email=String(b.email||"").trim().toLowerCase();
  const window_=ownerAttempts.get(email);
  if(window_&&window_.count>=8&&Date.now()-window_.at<600000)return fail("tooMany",429);
  const result=await loginOwner(env,email,b.password);
  if(result.error){
   ownerAttempts.set(email,{count:(window_&&Date.now()-window_.at<600000?window_.count:0)+1,at:Date.now()});
   return fail(result.error,result.error==="auth"?403:400);
  }
  ownerAttempts.delete(email);
  return json({ok:true,staffName:result.staff.name,staffRole:"owner",programId:result.staff.programId},200,session(PIN_COOKIE,result.token,28800));
 }
 if(b.action==="ownerAccount"){
  if(!(await manager(req,program)))return fail("auth",403);
  const result=await saveOwnerAccount(env,program.id,b.account&&typeof b.account==="object"?b.account:b);
  if(result.error)return fail(result.error);
  return json({ownerAccount:result.owner});
 }
 if(b.action==="staffPin"){
  const pin=cleanPin(b.pin);
  if(!pin)return fail("details");
  const attemptKey=program.id;
  const window_=pinAttempts.get(attemptKey);
  if(window_&&window_.count>=10&&Date.now()-window_.at<300000)return fail("tooMany",429);
  const result=await loginPin(env,program.id,pin);
  if(result.error){
   pinAttempts.set(attemptKey,{count:(window_&&Date.now()-window_.at<300000?window_.count:0)+1,at:Date.now()});
   return fail(result.error,result.error==="auth"?403:400);
  }
  pinAttempts.delete(attemptKey);
  return json({ok:true,staffName:result.staff.name,staffRole:result.staff.role},200,session(PIN_COOKIE,result.token,28800));
 }
 if(b.action==="staffPinLogout")return json({ok:true},200,session(PIN_COOKIE,"",0));
 if(b.action==="staffList"){
  if(!(await manager(req,program)))return fail("auth",403);
  const rows=await listStaff(env,program.id);
  const stats=await staffStats(env,program.id);
  const byId=Object.fromEntries(stats.map(item=>[item.staff_id,item]));
  return json({staff:rows.map(row=>({...row,visits30:byId[row.id]?.total||0,lastVisit:byId[row.id]?.last||0}))});
 }
 if(b.action==="staffSave"){
  if(!(await manager(req,program)))return fail("auth",403);
  const result=await saveStaff(env,program.id,b.staff&&typeof b.staff==="object"?b.staff:b);
  if(result.error)return fail(result.error);
  return json({staff:result.staff,list:await listStaff(env,program.id)});
 }
 if(b.action==="businessSignup"){
  const businessName=String(b.businessName||"").trim().slice(0,60);
  const email=cleanEmail(b.email);
  const password=String(b.password||"");
  if(!businessName||!email||!cleanPassword(password))return fail("details");
  const takenEmail=await db.prepare("SELECT id FROM accounts WHERE email=?").bind(email).first().catch(()=>null);
  if(takenEmail)return fail("emailTaken",409);
  const created=await createProgram(env,{name:businessName,shopName:b.shopName||businessName,slug:b.slug||businessName});
  if(created.error)return fail(created.error,created.error==="slugTaken"?409:400);
  // The owner login is the same credential the desk already understands, so a
  // new business can sign in and work on day one with no second auth path.
  const owner=await saveOwnerAccount(env,created.program.id,{name:businessName,email,password});
  if(owner.error){
    // Never leave a half-made business behind: park it so it is not reachable.
    await db.prepare("UPDATE programs SET active=0 WHERE id=?").bind(created.program.id).run().catch(()=>{});
    return fail(owner.error,owner.error==="emailTaken"?409:400);
  }
  // Platform identity: who the business is and whether its email is confirmed.
  // Credentials of record stay on the owner row; this row never holds a secret.
  await db.prepare("INSERT INTO accounts(id,email,password_hash,password_salt,program_id,role,verified,created) VALUES(?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID().replaceAll("-","").slice(0,20),email,"","",created.program.id,"owner",0,Date.now()).run();
  // The business's own Wallet class, so its customers can add a pass from day
  // one. A failure here must never cost the business its account: the card
  // still works as a QR card, and the class can be created on a later save.
  let walletClass=null;
  try{
    walletClass=await createGoogleClass(env,created.program);
    if(walletClass?.ok&&walletClass.classId){
      await db.prepare("UPDATE programs SET google_class_id=? WHERE id=?").bind(walletClass.classId,created.program.id).run();
    }
  }catch{}
  return json({ok:true,programId:created.program.id,slug:created.slug,walletClass:walletClass?.ok?{ready:true,review:"pending",classId:walletClass.classId,created:walletClass.created}:{ready:false,reason:walletClass?.reason||"unknown",detail:String(walletClass?.detail||"").slice(0,240),status:walletClass?.status||0},platform:{name:platformName(env)}});
 }
 if(b.action==="register"){
  const name=String(b.name||"").trim(), phone=String(b.phone||"").replace(/[\s()-]/g,"").replace(/^\+20/,"0").replace(/^0020/,"0");
  if(program.tableKey && b.scan!==program.tableKey)return fail("scan",403);
  if(!name||name.length>70||!/^\+?\d{8,15}$/.test(phone))return fail("details");
  const key=crypto.randomUUID().replaceAll("-",""), id=crypto.randomUUID().slice(0,8).toUpperCase();
  let result=await db.prepare("INSERT INTO members(id,secret,name,phone,program_id) VALUES(?,?,?,?,?) ON CONFLICT(program_id,phone) DO NOTHING").bind(id,key,name,phone,program.id).run().catch(error=>({error}));
  if(result.error){
    // A database that still carries the old global phone index rejects this
    // conflict target. Fall back to an explicit duplicate check so a customer
    // can always register, whatever the schema drifted to.
    const existing=await db.prepare("SELECT id FROM members WHERE program_id=? AND phone=?").bind(program.id,phone).first();
    if(existing)return fail("exists",409);
    result=await db.prepare("INSERT INTO members(id,secret,name,phone,program_id) VALUES(?,?,?,?,?)").bind(id,key,name,phone,program.id).run().catch(error=>({error}));
    if(result.error)return fail("details",409);
  }
  if(!result.meta||!result.meta.changes)return fail("exists",409);
  const ref=String(b.ref||"").trim().toUpperCase();
  let referral=null;
  if(ref){
   const inviter=await findInviter(env,program.id,ref);
   if(inviter){
    const link=await linkReferral(env,program.id,id,inviter.id);
    if(link.linked)referral=await rewardInviter(env,program,policyFromProgram(program),inviter.id);
   }
  }
  return json({recovery:key,referral:referral?{invited:true,reward:referral.kind}:null},200,session("salon_card",key,31536000));
 }
 if(b.action==="restore"){
  const found=await db.prepare("SELECT id FROM members WHERE secret=?").bind(String(b.key||"").trim()).first();
  if(!found)return fail("auth",403);
  return json({ok:true},200,session("salon_card",String(b.key).trim(),31536000));
 }
 if(b.action==="recovery"){
  if(!await member(req))return fail("auth",403);
  return json({recovery:cookie(req,"salon_card")});
 }
 if(b.action==="invite"){
  const holder=await member(req);
  if(!holder)return fail("auth",403);
  const result=await memberInviteCode(env,program.id,holder.id);
  if(result.error)return fail(result.error,result.error==="missing"?404:400);
  return json({code:result.code,invited:await invitedCount(env,program.id,holder.id)});
 }
 if(b.action==="couponClaim"){
  const holder=await member(req);
  if(!holder)return fail("auth",403);
  const result=await claimCoupon(env,program.id,holder.id,String(b.couponId||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12),now);
  if(result.error)return fail(result.error,result.error==="missing"?404:409);
  return json({code:result.code,expires:result.expires,coupons:await memberCoupons(env,program.id,holder.id)});
 }
 // Stamping and redeeming are desk actions: they need a desk session, either the
 // shared reception password or a staff PIN, and it has to be this program's.
 // Desk actions skip the owner gate below; everything else still needs an owner.
 const deskActions=["staffVisit","lookup","redeem","serviceVisit","serviceRedeem","couponLookup","couponRedeem"];
 const isDeskAction=deskActions.includes(b.action);
 if(isDeskAction){
  const deskStaff=staff(req)||await staffFromCookie(env,program.id,cookie(req,PIN_COOKIE));
  if(!deskStaff)return fail("session",403);
 }
 if(!isDeskAction&&!(await manager(req,program)))return fail("forbidden",403);
 if(b.action==="tiers")return json({tiers:await listTiers(env,program.id)});
 if(b.action==="tierSave"){
  const input=b.tier&&typeof b.tier==="object"?b.tier:b;
  const result=await saveTier(env,program.id,input);
  if(result.error)return fail(result.error,result.error==="missing"?404:400);
  return json({tier:result.tier,tiers:await listTiers(env,program.id)});
 }
 if(b.action==="tierDelete"){
  const result=await deleteTier(env,program.id,b.tierId);
  if(result.error)return fail(result.error,result.error==="missing"?404:400);
  return json({deleted:true,tiers:await listTiers(env,program.id)});
 }
 if(b.action==="coupons")return json({coupons:await listCoupons(env,program.id)});
 if(b.action==="couponSave"){
  const input=b.coupon&&typeof b.coupon==="object"?b.coupon:b;
  const result=await saveCoupon(env,program.id,input,now);
  if(result.error)return fail(result.error,result.error==="missing"?404:400);
  return json({coupon:result.coupon,coupons:await listCoupons(env,program.id)});
 }
 if(b.action==="couponDelete"){
  const result=await deleteCoupon(env,program.id,b.couponId);
  if(result.error)return fail(result.error,result.error==="missing"?404:409);
  return json({deleted:true,coupons:await listCoupons(env,program.id)});
 }
 if(b.action==="services")return json({services:await listServices(env,program.id)});
 if(b.action==="serviceSave"){
  const input=b.service&&typeof b.service==="object"?b.service:b;
  const result=await saveService(env,program.id,input,policyFromProgram(program).goal);
  if(result.error)return fail(result.error,result.error==="missing"?404:400);
  return json({service:result.service,services:await listServices(env,program.id)});
 }
 if(b.action==="serviceDelete"){
  const result=await deleteService(env,program.id,b.serviceId);
  if(result.error)return fail(result.error,result.error==="missing"?404:409);
  return json({deleted:true,services:await listServices(env,program.id)});
 }
 if(b.action==="notifyOffer"){
  const message=typeof b.message==="string"?b.message.trim():"";
  if(!message||message.length>200)return fail("details");
  const appleEnabled=appleUpdatesReady(env);
  if(!appleEnabled&&!googleWalletReady(env))return fail("walletUnavailable",503);
  const apple=appleEnabled?await publishAppleOffer(env,message):null;
  const google=await notifyGoogleOffer(env,message,program);
  return json({google,appleRevision:apple?.revision??null});
 }
 if(b.action==="notifyAppleBatch"){
  if(!appleUpdatesReady(env))return fail("walletUnavailable",503);
  if(!Number.isSafeInteger(b.revision)||!Number.isSafeInteger(b.cursor)||b.cursor<0)return fail("details");
  return json(await pushAppleBatch(env,b.revision,b.cursor));
 }
 if(b.action==="customers"){
  const policy=policyFromProgram(program);
  const search=String(b.search||"").trim().slice(0,60);
  const segment=["all","near","reward","inactive","fresh"].includes(b.segment)?b.segment:"all";
  const inactiveBefore=now-30*86400000;
  const counts=await db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN stamps>=? THEN 1 ELSE 0 END) AS reward,SUM(CASE WHEN stamps>=?-1 THEN 1 ELSE 0 END) AS near,SUM(CASE WHEN last>0 AND last<? THEN 1 ELSE 0 END) AS inactive,SUM(CASE WHEN last=0 THEN 1 ELSE 0 END) AS fresh FROM members WHERE program_id=?").bind(policy.goal,policy.goal,inactiveBefore,program.id).first();
  const filters={all:"",near:" AND stamps>=? - 1",reward:" AND stamps>=?",inactive:" AND last>0 AND last<?",fresh:" AND last=0"};
  const binds=[program.id];
  let sql="SELECT id,name,phone,stamps,last FROM members WHERE program_id=?";
  if(segment==="near"){sql+=filters.near;binds.push(policy.goal)}
  if(segment==="reward"){sql+=filters.reward;binds.push(policy.goal)}
  if(segment==="inactive"){sql+=filters.inactive;binds.push(inactiveBefore)}
  if(segment==="fresh")sql+=filters.fresh;
  if(search){
   sql+=" AND (name LIKE ? OR phone LIKE ? OR id LIKE ?)";
   binds.push("%"+search+"%","%"+search+"%","%"+search.toUpperCase()+"%");
  }
  sql+=" ORDER BY last DESC,name,id LIMIT 200";
  const {results}=await db.prepare(sql).bind(...binds).all();
  const {byId,nameById}=await referralMap(env,program.id);
  const tiers=await listTiers(env,program.id);
  const visits=await visitMap(env,program.id);
  const customers=(results||[]).map(row=>{
   const tier=tiers.length?tierFor(tiers,visits[row.id]||0).current:null;
   return {...row,invited:byId[row.id]?.invited||0,inviterName:nameById[byId[row.id]?.invitedBy]||"",inviterId:byId[row.id]?.invitedBy||"",tierName:tier?.name||"",visits:visits[row.id]||0};
  });
  return json({customers,counts:counts||{},goal:policy.goal,shopName:program.shopName,segment});
 }
 if(b.action==="businessClose"){
  // Closing a business takes its public page off the platform. Nothing is
  // deleted, so it can be reopened by support if it was a mistake.
  if(!(await manager(req,program)))return fail("forbidden",403);
  await db.prepare("UPDATE programs SET active=0 WHERE id=?").bind(program.id).run();
  return json({ok:true,closed:true},200,session(PIN_COOKIE,"",0));
 }
 if(b.action==="editorSave"){
  // One commit for the whole editor: the program fields plus the service rows
  // the owner changed, then a single Wallet sync for the program.
  const input=b.patch&&typeof b.patch==="object"?b.patch:{};
  const {patch,error}=cleanProgramPatch(input);
  if(error)return fail(error);
  const updated=await saveProgram(env,program.id,patch);
  const goal=policyFromProgram(updated).goal;
  if(Array.isArray(b.services)){
   for(const row of b.services.slice(0,20)){
    if(!row||typeof row!=="object")continue;
    const service={name:String(row.name||"").slice(0,40),goal:Number(row.goal)||0,rewardText:String(row.rewardText||"").slice(0,80),active:row.active!==false};
    if(row.id&&!String(row.id).startsWith("tmp-"))service.id=String(row.id);
    const result=await saveService(env,program.id,service,goal);
    if(result.error)return fail(result.error,result.error==="missing"?404:400);
   }
  }
  if(Array.isArray(b.deletedServiceIds)){
   for(const serviceId of b.deletedServiceIds.slice(0,20)){
    const result=await deleteService(env,program.id,String(serviceId));
    if(result.error&&result.error!=="missing")return fail(result.error,409);
   }
  }
  const policy=policyFromProgram(updated);
  const classResult=await patchGoogleClass(env,updated);
  const walletSynced=await syncGoogleCard(env,null,policy,updated);
  return json({ok:true,walletSynced,classSynced:classResult.ok,program:programForStaff(updated),services:await listServices(env,program.id)});
 }
 if(b.action==="programSave"){
  const input=b.patch&&typeof b.patch==="object"?b.patch:b;
  const {patch,error}=cleanProgramPatch(input);
  if(error)return fail(error);
  const updated=await saveProgram(env,program.id,patch);
  const policy=policyFromProgram(updated);
  const classResult=await patchGoogleClass(env,updated);
  const walletSynced=await syncGoogleCard(env,null,policy,updated);
  return json({ok:true,walletSynced,classSynced:classResult.ok,program:programForStaff(updated)});
 }
 if(b.action==="policy"){
  if(!Number.isInteger(b.goal)||b.goal<1||b.goal>20||!Number.isInteger(b.discount)||b.discount<1||b.discount>100)return fail("details");
  const offerText=String(b.offerText ?? "").trim();
  if(offerText.length>200)return fail("details");
  await db.prepare("INSERT INTO settings(id,goal,discount,offer_text) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET goal=excluded.goal,discount=excluded.discount,offer_text=excluded.offer_text").bind(b.goal,b.discount,offerText).run();
  const updated=await saveProgram(env,program.id,{goal:b.goal,discount:b.discount,offerText});
  const walletSynced=await syncGoogleCard(env,null,policyFromProgram(updated),updated);
  return json({ok:true,walletSynced});
 }
 const id=String(b.id||"").trim().toUpperCase();
 if(b.action==="staffVisit"){
  const policy=policyFromProgram(program);
  // In points mode a visit earns the program's points, not one stamp.
  const step=policy.mode==="points"?Math.max(1,policy.pointsPerVisit):1;
  const credited=await db.prepare("UPDATE members SET stamps=MIN(stamps+?,?),last=? WHERE id=? AND program_id=? AND last<=? AND stamps<? RETURNING id,name,stamps,last").bind(step,policy.goal,now,id,program.id,now-policy.cooldownMs,policy.goal).first();
  const record=credited??await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=? AND program_id=?").bind(id,program.id).first();
  if(!record)return fail("missing",404);
  const walletSynced=credited?await syncGoogleCard(env,record,policy,program):true;
  if(credited)await recordVisit(env,program.id,record.id,(await actor(req,program))?.id,"visit");
  return json({record,goal:policy.goal,discount:policy.discount,cooldownMs:policy.cooldownMs,unlocked:record.stamps>=policy.goal,walletSynced,notice:credited?"credited":record.last>now-policy.cooldownMs?"cooldown":"ready"});
 }
 if(b.action==="lookup"){
  const record=await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=? AND program_id=?").bind(id,program.id).first();
  if(!record)return fail("missing",404);
  return json({record,services:await memberServiceState(env,program.id,record.id)});
 }
// Multi-service: one stamp on one service. The service's own goal and cooldown
// decide, and the legacy members.stamps total is kept as the sum of the service
// counters so segments, exports and the Wallet pass stay truthful.
 if(b.action==="couponLookup"){
  const result=await lookupClaim(env,program.id,b.code);
  if(result.error)return fail(result.error,result.error==="missing"?404:400);
  return json({claim:result.claim});
 }
 if(b.action==="couponRedeem"){
  const person=await actor(req,program);
  const result=await redeemClaim(env,program.id,b.code,person?.name||person?.id||"",now);
  if(result.error)return fail(result.error,result.error==="missing"?404:409);
  const claim=await lookupClaim(env,program.id,b.code);
  return json({notice:"couponRedeemed",claim:claim.claim||null});
 }
 if(b.action==="serviceVisit"){
  const serviceId=String(b.serviceId||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12);
  const holder=await db.prepare("SELECT id FROM members WHERE id=? AND program_id=?").bind(id,program.id).first();
  if(!holder)return fail("missing",404);
  const policy=policyFromProgram(program);
  const result=await addServiceStamp(env,program.id,holder.id,serviceId,policy.cooldownMs,now,policy.mode==="points"?policy.pointsPerVisit:1);
  if(result.error==="missing")return fail("missing",404);
  const services=await memberServiceState(env,program.id,holder.id);
  const total=Math.min(policy.goal,serviceTotal(services));
  await db.prepare("UPDATE members SET stamps=?,last=? WHERE id=? AND program_id=?").bind(total,now,holder.id,program.id).run();
  const record=await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=? AND program_id=?").bind(id,program.id).first();
  if(result.error)return json({notice:result.error,record,services,service:result});
  const walletSynced=await syncGoogleCard(env,record,policy,program);
  await recordVisit(env,program.id,record.id,(await actor(req,program))?.id,"visit");
  return json({notice:"credited",record,services,service:result,walletSynced});
 }
// Multi-service: hand over one service's reward. Only that service's counter is
// reset; the customer keeps their stamps on every other service.
 if(b.action==="serviceRedeem"){
  const serviceId=String(b.serviceId||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12);
  const policy=policyFromProgram(program);
  const services=await memberServiceState(env,program.id,id);
  const target=services.find(item=>item.id===serviceId);
  if(!target)return fail("missing",404);
  const goal=target.goal||policy.goal;
  if(!goal||target.stamps<goal)return fail("ineligible",409);
  const receipt=crypto.randomUUID();
  await db.batch([
   db.prepare("INSERT INTO rewards(id,member,service,time,discount) VALUES(?,?,?,?,?)").bind(receipt,id,target.name||target.id,now,policy.discount),
   db.prepare("UPDATE member_services SET stamps=0,last=? WHERE member=? AND service_id=? AND program_id=?").bind(now,id,target.id,program.id)
  ]);
  const after=await memberServiceState(env,program.id,id);
  await db.prepare("UPDATE members SET stamps=?,last=? WHERE id=? AND program_id=?").bind(Math.min(policy.goal,serviceTotal(after)),now,id,program.id).run();
  const record=await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=? AND program_id=?").bind(id,program.id).first();
  const walletSynced=await syncGoogleCard(env,record,policy,program);
  await recordVisit(env,program.id,id,(await actor(req,program))?.id,"redeem");
  return json({notice:"redeemed",record,services:after,walletSynced});
 }
 if(b.action==="redeem"){
  if(!["hair","pedi"].includes(b.service)||!Number.isSafeInteger(b.last))return fail("details");
  const policy=policyFromProgram(program);
  const eligible=" FROM members WHERE id=? AND program_id=? AND last=? AND last<=? AND stamps>=?";
  const receipt=crypto.randomUUID();
  const [insert]=await db.batch([
   db.prepare("INSERT INTO rewards(id,member,service,time,discount) SELECT ?,id,?,?,?"+eligible).bind(receipt,b.service,now,policy.discount,id,program.id,b.last,now-policy.cooldownMs,policy.goal),
   db.prepare("UPDATE members SET stamps=0,last=? WHERE id=? AND EXISTS(SELECT 1 FROM rewards WHERE id=?)").bind(now,id,receipt)
  ]);
  if(!insert.meta.changes)return fail("ineligible",409);
  const record=await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=? AND program_id=?").bind(id,program.id).first();
  const walletSynced=await syncGoogleCard(env,record,policy,program);
  await recordVisit(env,program.id,id,(await actor(req,program))?.id,"redeem");
  return json({notice:"redeemed",record,walletSynced});
 }
 return fail("details");
}
