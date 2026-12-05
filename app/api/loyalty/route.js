import {appleUpdatesReady,publishAppleOffer,pushAppleBatch} from "../../../lib/apple-wallet.mjs";
import {googleWalletReady, syncGoogleCard, notifyGoogleOffer} from "../../../lib/google-wallet.mjs";
import {env} from "cloudflare:workers";
import qr from "qrcode-generator";
const day=86400000;
const goal="COALESCE((SELECT goal FROM settings WHERE id=1),5)";
const discount="COALESCE((SELECT discount FROM settings WHERE id=1),100)";
const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{"Cache-Control":"no-store",...extra}});
export function cookie(req,key){return (req.headers.get("cookie")||"").split(/;\s*/).find(x=>x.startsWith(key+"="))?.slice(key.length+1)||""}
const session=(key,val,age)=>({"Set-Cookie":key+"="+val+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age="+age});
const staff=req=>!!env.STAFF_KEY && cookie(req,"salon_staff")===env.STAFF_KEY;
export const walletReady=()=>["APPLE_PASS_ID","APPLE_TEAM_ID","APPLE_CERT","APPLE_KEY","APPLE_WWDR"].every(k=>!!env[k]);
export async function member(req){return env.DB.prepare("SELECT id,name,stamps,last FROM members WHERE secret=?").bind(cookie(req,"salon_card")).first()}
export function currentPolicy(){
 return env.DB.prepare("SELECT "+goal+" AS goal,"+discount+" AS discount,COALESCE((SELECT offer_text FROM settings WHERE id=1),'') AS offerText").first();
}
async function state(req){
 const policy=await currentPolicy();
 return {...policy,member:await member(req),staff:staff(req),wallet:walletReady(),googleWallet:googleWalletReady(env),appleUpdates:appleUpdatesReady(env)};
}
export async function GET(req){
 const report = new URL(req.url).searchParams.get("export");
 if (report !== null) {
  if (!staff(req)) return json({},403);
  const reports = {
   members: ["SELECT id,name,phone,stamps,CASE WHEN last>0 THEN datetime(last/1000,'unixepoch') ELSE '' END AS last_visit_utc FROM members ORDER BY name,id", ["كود العضوية","الاسم","رقم الهاتف","رصيد الأختام","آخر زيارة UTC"]],
   rewards: ["SELECT member,service,discount,datetime(time/1000,'unixepoch') FROM rewards ORDER BY time DESC,id", ["كود العضوية","الخدمة","نسبة الخصم","تاريخ الاستخدام UTC"]]
  };
  if (!Object.hasOwn(reports,report)) return json({},400);
  const [sql,head] = reports[report];
  const rows = await env.DB.prepare(sql).raw();
  const cell = value => {
   let text = String(value ?? "");
   if (/^\s*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
   return '"' + text.replaceAll('"','""') + '"';
  };
  const csv = [head,...rows].map(row=>row.map(cell).join(",")).join("\r\n");
  return new Response("\uFEFF"+csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Cache-Control":"no-store","Content-Disposition":'attachment; filename="gioushy-'+report+'-'+new Date().toISOString().slice(0,10)+'.csv"'}});
 }
 if(new URL(req.url).searchParams.has("qr")){
  if(!staff(req)||!env.TABLE_KEY)return json({},403);
  const code=qr(0,"M");code.addData(new URL(req.url).origin+"/#visit="+env.TABLE_KEY);code.make();
  return new Response(code.createSvgTag(7,28),{headers:{"Content-Type":"image/svg+xml","Cache-Control":"no-store"}});
 }
 if(new URL(req.url).searchParams.has("memberQr")){
  const holder=await member(req);
  if(!holder)return json({},401);
  const code=qr(0,"M");code.addData(holder.id);code.make();
  return new Response(code.createSvgTag(6,18),{headers:{"Content-Type":"image/svg+xml","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 return json(await state(req));
}
export async function POST(req){
 if(req.headers.get("origin")!==new URL(req.url).origin || !req.headers.get("content-type")?.startsWith("application/json"))return json({},403);
 const b=await req.json(), db=env.DB, now=Date.now(), fail=(error,status=400)=>json({error},status);
 if(b.action==="staff"){
  if(!env.STAFF_KEY||b.key!==env.STAFF_KEY)return fail("auth",403);
  return json({ok:true},200,session("salon_staff",env.STAFF_KEY,28800));
 }
 if(b.action==="logout")return json({ok:true},200,session("salon_staff","",0));
 if(b.action==="register"){
  const name=String(b.name||"").trim(), phone=String(b.phone||"").replace(/[\s()-]/g,"").replace(/^\+20/,"0").replace(/^0020/,"0");
  if(env.TABLE_KEY && b.scan!==env.TABLE_KEY)return fail("scan",403);
  if(!name||name.length>70||!/^\+?\d{8,15}$/.test(phone))return fail("details");
  const key=crypto.randomUUID().replaceAll("-",""), id=crypto.randomUUID().slice(0,8).toUpperCase();
  const result=await db.prepare("INSERT INTO members(id,secret,name,phone) VALUES(?,?,?,?) ON CONFLICT(phone) DO NOTHING").bind(id,key,name,phone).run();
  if(!result.meta.changes)return fail("exists",409);
  return json({recovery:key},200,session("salon_card",key,31536000));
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
 if(!staff(req))return fail("auth",403);
 if(b.action==="notifyOffer"){
  const message=typeof b.message==="string"?b.message.trim():"";
  if(!message||message.length>200)return fail("details");
  const appleEnabled=appleUpdatesReady(env);
  if(!appleEnabled&&!googleWalletReady(env))return fail("walletUnavailable",503);
  const apple=appleEnabled?await publishAppleOffer(env,message):null;
  const google=await notifyGoogleOffer(env,message);
  return json({google,appleRevision:apple?.revision??null});
 }
 if(b.action==="notifyAppleBatch"){
  if(!appleUpdatesReady(env))return fail("walletUnavailable",503);
  if(!Number.isSafeInteger(b.revision)||!Number.isSafeInteger(b.cursor)||b.cursor<0)return fail("details");
  return json(await pushAppleBatch(env,b.revision,b.cursor));
 }
 if(b.action==="policy"){
  if(!Number.isInteger(b.goal)||b.goal<1||b.goal>20||!Number.isInteger(b.discount)||b.discount<1||b.discount>100)return fail("details");
  const offerText=String(b.offerText ?? "").trim();
  if(offerText.length>200)return fail("details");
  await db.prepare("INSERT INTO settings(id,goal,discount,offer_text) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET goal=excluded.goal,discount=excluded.discount,offer_text=excluded.offer_text").bind(b.goal,b.discount,offerText).run();
  const walletSynced=await syncGoogleCard(env,null,await currentPolicy());
  return json({ok:true,walletSynced});
 }
 const id=String(b.id||"").trim().toUpperCase();
 if(b.action==="staffVisit"){
  const credited=await db.prepare("UPDATE members SET stamps=stamps+1,last=? WHERE id=? AND last<=? AND stamps<"+goal+" RETURNING id,name,stamps,last").bind(now,id,now-day).first();
  const record=credited??await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=?").bind(id).first();
  if(!record)return fail("missing",404);
  const policy=await currentPolicy();
  const walletSynced=credited?await syncGoogleCard(env,record,policy):true;
  return json({record,goal:policy.goal,discount:policy.discount,unlocked:record.stamps>=policy.goal,walletSynced,notice:credited?"credited":record.last>now-day?"cooldown":"ready"});
 }
 if(b.action==="lookup"){
  const record=await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=?").bind(id).first();
  return record?json({record}):fail("missing",404);
 }
 if(b.action==="redeem"){
  if(!["hair","pedi"].includes(b.service)||!Number.isSafeInteger(b.last))return fail("details");
  const eligible=" FROM members WHERE id=? AND last=? AND last<=? AND stamps>="+goal+" AND "+discount+"=? AND "+goal+"=?";
  const receipt=crypto.randomUUID();
  const [insert]=await db.batch([
   db.prepare("INSERT INTO rewards(id,member,service,time,discount) SELECT ?,id,?,?,"+discount+eligible).bind(receipt,b.service,now,id,b.last,now-day,b.discount,b.goal),
   db.prepare("UPDATE members SET stamps=0,last=? WHERE id=? AND EXISTS(SELECT 1 FROM rewards WHERE id=?)").bind(now,id,receipt)
  ]);
  if(!insert.meta.changes)return fail("ineligible",409);
  const record=await db.prepare("SELECT id,name,stamps,last FROM members WHERE id=?").bind(id).first();
  const walletSynced=await syncGoogleCard(env,record,await currentPolicy());
  return json({notice:"redeemed",record,walletSynced});
 }
 return fail("details");
}
