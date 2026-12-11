import { database } from "./db.mjs";

export function appleUpdatesReady(env){
 return Boolean(env.APPLE_APNS && ["APPLE_PASS_ID","APPLE_TEAM_ID","APPLE_CERT","APPLE_KEY","APPLE_WWDR"].every(key=>env[key]));
}

export function appleOffer(env){
 return database(env).prepare("SELECT message,revision FROM apple_wallet_offer WHERE id=1").first();
}

export async function passToken(env,id){
 const member=await database(env).prepare("SELECT secret FROM members WHERE id=?").bind(id).first();
 if(!member)return null;
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("apple-wallet:"+member.secret));
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
}

export async function publishAppleOffer(env,message){
 return database(env).prepare(
  "INSERT INTO apple_wallet_offer(id,message,revision) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET message=excluded.message,revision=max(apple_wallet_offer.revision+1,excluded.revision) RETURNING revision"
 ).bind(message,Date.now()).first();
}

export async function pushAppleBatch(env,revision,cursor){
 const offer=await appleOffer(env);
 if(!offer || offer.revision!==revision)return {superseded:true};
 const {results}=await database(env).prepare(
  "SELECT push_token, MIN(rowid) AS position FROM apple_wallet_registrations GROUP BY push_token HAVING MIN(rowid)>? ORDER BY position LIMIT 21"
 ).bind(cursor).all();
 const batch=results.slice(0,20);
 const outcomes=await Promise.all(batch.map(async({push_token})=>{
  try{
   const response=await env.APPLE_APNS.fetch("https://api.push.apple.com/3/device/"+encodeURIComponent(push_token),{
    method:"POST",headers:{"apns-topic":env.APPLE_PASS_ID,"apns-push-type":"background","apns-priority":"5","content-type":"application/json"},
    body:"{}",signal:AbortSignal.timeout(8000)
   });
   if(response.ok)return "accepted";
   if(response.status===410)return "expired";
  }catch{}
  return "failed";
 }));
 const expired=batch.filter((_,index)=>outcomes[index]==="expired");
 if(expired.length){
  const placeholders=expired.map(()=>"?").join(",");
  await database(env).prepare("DELETE FROM apple_wallet_registrations WHERE push_token IN ("+placeholders+")")
   .bind(...expired.map(row=>row.push_token)).run();
 }
 return {accepted:outcomes.filter(value=>value==="accepted").length,failed:outcomes.filter(value=>value==="failed").length,
  next:results.length>20?batch.at(-1).position:null};
}
