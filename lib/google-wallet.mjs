import { database } from "./db.mjs";
import {stampRows} from "./policy.mjs";

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}

export function googleWalletReady(env) {
  return Boolean(/^\d+\.[\w.-]+$/.test(env.GOOGLE_WALLET_CLASS_ID || "") &&
    env.GOOGLE_WALLET_CLIENT_EMAIL && env.GOOGLE_WALLET_PRIVATE_KEY);
}

// The class id and the object prefix both come from the program row. For the
// gioushy program classSuffix stays "gioushy", so every object id is exactly
// what it was before programs existed and passes already saved keep resolving.
function classIdOf(env, program) {
  return (program && program.googleClassId) || env.GOOGLE_WALLET_CLASS_ID || "";
}

function objectPrefix(env, program) {
  const classId = classIdOf(env, program);
  const issuer = classId.split(".")[0] || "";
  const suffix = (program && program.classSuffix) || "gioushy";
  return issuer + "." + suffix + "_";
}

// Exported so the object id can be asserted in tests: a saved pass only keeps
// resolving if this string never changes for the gioushy program.
export function walletObjectId(env, program, memberId) {
  return objectPrefix(env, program) + memberId;
}

function objectId(env, program, member) {
  return walletObjectId(env, program, member.id);
}

function stampMarks(member, policy) {
  const goal = Math.max(1, Math.min(20, Math.round(Number(policy.goal) || 5)));
  const done = Math.max(0, Math.min(goal, Math.round(Number(member.stamps) || 0)));
  const filled = policy.stampFilled || "●";
  const empty = policy.stampEmpty || "○";
  const lines = [];
  let index = 0;
  for (const count of stampRows({...policy, goal})) {
    const marks = [];
    for (let i = 0; i < count; i += 1, index += 1) marks.push(index < done ? filled : empty);
    lines.push(marks.join(" "));
  }
  return {
    id:"gioushy_stamps", header:policy.stampsLabel || "الأختام",
    body: lines.join("\n")
  };
}

function balanceFields(member, policy) {
  const modules = [stampMarks(member, policy)];
  if (policy.offerText) modules.push({id:"gioushy_offer",header:policy.offerLabel || "Current offer · العرض الحالي",body:policy.offerText});
  return {
    loyaltyPoints: {label:policy.pointsLabel || "Visits · الزيارات", balance:{string:member.stamps + "/" + policy.goal}},
    textModulesData: modules
  };
}

export async function googleSaveUrl(env, member, origin, policy, program) {
  const card = {
    id:objectId(env,program,member), classId:classIdOf(env,program), state:"ACTIVE",
    accountId:member.id, accountName:member.name,
    barcode:{type:"QR_CODE",value:member.id,alternateText:member.id},
    ...balanceFields(member,policy),
    linksModuleData:{uris:[{uri:origin+"/",description:"Live visit balance · رصيد الزيارات",id:"balance"}]}
  };
  const jwt=await sign(env,{iss:env.GOOGLE_WALLET_CLIENT_EMAIL,aud:"google",typ:"savetowallet",
    iat:Math.floor(Date.now()/1000),origins:[new URL(origin).host],payload:{loyaltyObjects:[card]}});
  return "https://pay.google.com/gp/v/save/"+jwt;
}

async function sign(env, claims) {
  const encoder = new TextEncoder();
  const encode = value => base64url(encoder.encode(JSON.stringify(value)));
  const unsigned = encode({alg:"RS256",typ:"JWT"}) + "." + encode(claims);
  const pem = env.GOOGLE_WALLET_PRIVATE_KEY.replace(/\\n/g,"\n")
    .replace(/-----[\w ]+-----/g,"").replace(/\s/g,"");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c=>c.charCodeAt(0)),
    {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned));
  return unsigned + "." + base64url(new Uint8Array(signature));
}


const tokenUrl="https://oauth2.googleapis.com/token";
const walletApi="https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject";
const walletClassApi="https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass";
let cachedToken;

async function accessToken(env) {
  if(cachedToken?.email===env.GOOGLE_WALLET_CLIENT_EMAIL && cachedToken.until>Date.now())return cachedToken.value;
  const now=Math.floor(Date.now()/1000);
  const assertion=await sign(env,{iss:env.GOOGLE_WALLET_CLIENT_EMAIL,aud:tokenUrl,
    scope:"https://www.googleapis.com/auth/wallet_object.issuer",iat:now,exp:now+3600});
  const response=await fetch(tokenUrl,{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error("Wallet token request failed");
  const token=await response.json();
  cachedToken={email:env.GOOGLE_WALLET_CLIENT_EMAIL,value:token.access_token,until:Date.now()+Math.max(0,token.expires_in-60)*1000};
  return cachedToken.value;
}

// Per-object fields (stamps row, offer line, points label). Called with a
// member to patch one card, or with null to sync every card in the program.
export async function syncGoogleCard(env, member, policy, program) {
  if(!googleWalletReady(env))return true;
  try {
    const headers={Authorization:"Bearer "+await accessToken(env),"Content-Type":"application/json"};
    async function patch(card, fields) {
      const response=await fetch(walletApi+"/"+encodeURIComponent(card),{method:"PATCH",headers,
        body:JSON.stringify(fields),signal:AbortSignal.timeout(5000)});
      return response.ok || response.status===404;
    }
    if(member)return await patch(objectId(env,program,member),balanceFields(member,policy));
    let pageToken;
    let ok=true;
    const prefix=objectPrefix(env,program);
    do {
      const query=new URLSearchParams({classId:classIdOf(env,program),maxResults:"100"});
      if(pageToken)query.set("token",pageToken);
      const response=await fetch(walletApi+"?"+query,{headers,signal:AbortSignal.timeout(5000)});
      if(!response.ok)return false;
      const page=await response.json();
      for(const card of page.resources??[]){
        if(!card.id.startsWith(prefix))continue;
        const current=await database(env).prepare("SELECT stamps FROM members WHERE id=?").bind(card.id.slice(prefix.length)).first();
        if(current)ok=await patch(card.id,balanceFields(current,policy)) && ok;
      }
      pageToken=page.pagination?.nextPageToken;
    }while(pageToken);
    return ok;
  }catch{
    return false;
  }
}

// Class-level fields: the ones Google renders once for the whole program.
export async function patchGoogleClass(env, program) {
  if(!googleWalletReady(env))return {ok:false,reason:"walletUnavailable"};
  const body={};
  if(program.shopName)body.programName=program.shopName;
  if(/^#[0-9a-fA-F]{6}$/.test(program.color||""))body.hexBackgroundColor=program.color;
  if(program.logoUrl)body.programLogo={sourceUri:{uri:program.logoUrl}};
  if(program.wideLogoUrl)body.wideProgramLogo={sourceUri:{uri:program.wideLogoUrl}};
  if(!Object.keys(body).length)return {ok:true};
  try{
    const classId=classIdOf(env,program);
    const mask=Object.keys(body).join(",");
    const response=await fetch(walletClassApi+"/"+encodeURIComponent(classId)+"?updateMask="+mask,{
      method:"PATCH",
      headers:{Authorization:"Bearer "+await accessToken(env),"Content-Type":"application/json"},
      body:JSON.stringify(body),
      signal:AbortSignal.timeout(8000)
    });
    return {ok:response.ok,status:response.status};
  }catch{
    return {ok:false,reason:"network"};
  }
}

export async function notifyGoogleOffer(env, body, program) {
  if (!googleWalletReady(env)) return "walletUnavailable";
  try {
    const classId = encodeURIComponent(classIdOf(env,program));
    const response = await fetch(
      walletClassApi + "/" + classId + "/addMessage",
      {
        method: "POST",
        headers: {Authorization: "Bearer " + await accessToken(env), "Content-Type": "application/json"},
        body: JSON.stringify({message: {header: (program && program.shopName) || "Gioushy Salon", body, messageType: "TEXT_AND_NOTIFY"}}),
        signal: AbortSignal.timeout(10000)
      }
    );
    if (response.ok) return "offerSent";
    return response.status === 429 ? "offerLimit" : "offerFailed";
  } catch {
    return "offerUnconfirmed";
  }
}
