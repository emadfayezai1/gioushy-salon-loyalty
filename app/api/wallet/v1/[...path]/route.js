import {env} from "cloudflare:workers";
import {signedApplePass} from "../../route";
import {appleUpdatesReady,appleOffer,passToken} from "../../../../../lib/apple-wallet.mjs";

const empty=(status)=>new Response(null,{status});
const valid=value=>typeof value==="string" && /^[A-Za-z0-9_-]{1,256}$/.test(value);

async function handle(request,path){
 if(!appleUpdatesReady(env))return empty(503);
 const method=request.method, db=env.DB;
 const [resource,a,b,type,id]=path;
 if(resource==="log" && path.length===1 && method==="POST")return empty(200);
 if(resource==="devices" && b==="registrations" && type===env.APPLE_PASS_ID && valid(a)){
  if(path.length===4 && method==="GET"){
   const revision=(await appleOffer(env))?.revision??0;
   const since=new URL(request.url).searchParams.get("passesUpdatedSince");
   if(since!==null && /^\d+$/.test(since) && Number(since)>=revision)return empty(204);
   const {results}=await db.prepare("SELECT member_id FROM apple_wallet_registrations WHERE device=?").bind(a).all();
   if(!results.length)return empty(204);
   return Response.json({lastUpdated:String(revision),serialNumbers:results.map(row=>row.member_id)},{headers:{"Cache-Control":"no-store"}});
  }
  if(path.length===5 && (method==="POST"||method==="DELETE")){
   const token=await passToken(env,id);
   if(!token || request.headers.get("authorization")!=="ApplePass "+token)return empty(401);
   if(method==="DELETE"){
    await db.prepare("DELETE FROM apple_wallet_registrations WHERE device=? AND member_id=?").bind(a,id).run();
    return empty(200);
   }
   const body=await request.json().catch(()=>null);
   if(!valid(body?.pushToken))return empty(400);
   const inserted=await db.prepare("INSERT INTO apple_wallet_registrations(device,member_id,push_token) VALUES(?,?,?) ON CONFLICT(device,member_id) DO NOTHING RETURNING member_id").bind(a,id,body.pushToken).first();
   if(!inserted)await db.prepare("UPDATE apple_wallet_registrations SET push_token=? WHERE device=? AND member_id=?").bind(body.pushToken,a,id).run();
   return empty(inserted?201:200);
  }
 }
 if(resource==="passes" && a===env.APPLE_PASS_ID && path.length===3 && method==="GET"){
  const token=await passToken(env,b);
  if(!token||request.headers.get("authorization")!=="ApplePass "+token)return empty(401);
  const member=await db.prepare("SELECT id,name FROM members WHERE id=?").bind(b).first();
  if(!member)return empty(404);
  return signedApplePass(member,new URL(request.url).origin);
 }
 return empty(404);
}

export async function GET(request,{params}){return handle(request,(await params).path);}
export const POST=GET;
export const DELETE=GET;
