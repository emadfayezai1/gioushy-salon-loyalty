import { database } from "./db.mjs";
import {walletFields} from "./policy.mjs";
import {memberServiceState} from "./services.mjs";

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
//
// A second business must never inherit gioushy's class, so the environment
// class id is only a fallback for the default business. Everyone else gets a
// class id built from their own immutable suffix.
function issuerId(env) {
  return (
    String(env.GOOGLE_WALLET_ISSUER_ID || "").trim() ||
    String(env.GOOGLE_WALLET_CLASS_ID || "").split(".")[0] ||
    ""
  );
}

export function googleClassId(env, program) {
  return classIdOf(env, program);
}

function classIdOf(env, program) {
  if (program && program.googleClassId) return program.googleClassId;
  const suffix = (program && program.classSuffix) || "gioushy";
  const issuer = issuerId(env);
  if (!issuer) return env.GOOGLE_WALLET_CLASS_ID || "";
  if (suffix === "gioushy" && env.GOOGLE_WALLET_CLASS_ID) return env.GOOGLE_WALLET_CLASS_ID;
  return issuer + "." + suffix;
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

// Where Google fetches the stamp-row picture. Overridable by env for other hosts.
function stampImageBase(env, origin) {
  return String(env.WALLET_IMAGE_BASE || origin || "https://app.efstamp.workers.dev").replace(/\/$/, "");
}

// The shop's place as Google wants it: latitude and longitude in degrees. A
// business that typed a name but never shared its location simply has no point,
// and the pass carries no location rather than a wrong one.
function walletLocation(program) {
  const lat = Number(program && program.placeLat);
  const lng = Number(program && program.placeLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!lat && !lng) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}

function objectId(env, program, member) {
  return walletObjectId(env, program, member.id);
}


export async function googleSaveUrl(env, member, origin, policy, program) {
  // Keep the class carrying this shop's own name before the pass is handed out.
  await patchGoogleClass(env, program).catch(()=>{});
  const services = await memberServiceState(env, program.id, member.id);
  const card = {
    id:objectId(env,program,member), classId:classIdOf(env,program), state:"ACTIVE",
    accountId:member.id, accountName:member.name,
    barcode:{type:"QR_CODE",value:member.id,alternateText:member.id},
    ...walletFields(policy,member,services,stampImageBase(env,origin)+"/api/wallet/stamp?n="+member.stamps+"&of="+policy.goal),
    linksModuleData:{uris:[{uri:origin+"/",description:"Live visit balance · رصيد الزيارات",id:"balance"}]}
  };
  const place=walletLocation(program);
  if(place)card.locations=[place];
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
    if(member){
      const services=await memberServiceState(env,program.id,member.id);
      return await patch(objectId(env,program,member),walletFields(policy,member,services,stampImageBase(env)+"/api/wallet/stamp?n="+member.stamps+"&of="+policy.goal));
    }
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
        const memberId=card.id.slice(prefix.length);
        const current=await database(env).prepare("SELECT id,stamps FROM members WHERE id=?").bind(memberId).first();
        if(current){
          const services=await memberServiceState(env,program.id,memberId);
          ok=await patch(card.id,walletFields(policy,current,services,stampImageBase(env)+"/api/wallet/stamp?n="+current.stamps+"&of="+policy.goal)) && ok;
        }
      }
      pageToken=page.pagination?.nextPageToken;
    }while(pageToken);
    return ok;
  }catch{
    return false;
  }
}

// A new business needs its own class before any of its customers can add a
// pass. The class carries the business's own name, colour and logo, and it is
// reviewed by Google once, which can take up to a day for a brand new class.
export async function createGoogleClass(env, program, options = {}) {
  if (!googleWalletReady(env)) return { ok: false, reason: "walletUnavailable" };
  const classId = classIdOf(env, program);
  if (!classId || !classId.includes(".")) return { ok: false, reason: "noIssuer" };
  const body = {
    id: classId,
    issuerName: String(program.shopName || program.name || "EF Stamp").slice(0, 60),
    programName: String(program.name || program.shopName || "Loyalty").slice(0, 60),
    reviewStatus: "UNDER_REVIEW",
  };
  if (/^#[0-9a-fA-F]{6}$/.test(program.color || "")) body.hexBackgroundColor = program.color;
  // Google will not create a class without a logo. Until the business sets its
  // own, the platform mark stands in, and the next class patch replaces it.
  const logo = program.logoUrl || options.fallbackLogo || "";
  if (logo) body.programLogo = { sourceUri: { uri: logo } };
  if (program.wideLogoUrl) body.wideProgramLogo = { sourceUri: { uri: program.wideLogoUrl } };
  const place = walletLocation(program);
  if (place) body.locations = [place];
  try {
    const headers = {
      Authorization: "Bearer " + (await accessToken(env)),
      "Content-Type": "application/json",
    };
    const res = await fetch(walletClassApi, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { ok: true, classId, created: true };
    // 409 means the class already exists, which is fine on a retry.
    if (res.status === 409) return { ok: true, classId, created: false };
    const text = await res.text().catch(() => "");
    return { ok: false, reason: "rejected", status: res.status, detail: text.slice(0, 300) };
  } catch (error) {
    return { ok: false, reason: "network", detail: String(error?.message || error).slice(0, 200) };
  }
}

// Class-level fields: the ones Google renders once for the whole program.
export async function patchGoogleClass(env, program) {
  if(!googleWalletReady(env))return {ok:false,reason:"walletUnavailable"};
  const body={};
  body.issuerName=String(program.shopName||program.name||"EF Stamp").slice(0,60);
  if(program.shopName)body.programName=program.shopName;
  if(/^#[0-9a-fA-F]{6}$/.test(program.color||""))body.hexBackgroundColor=program.color;
  if(program.logoUrl)body.programLogo={sourceUri:{uri:program.logoUrl}};
  if(program.wideLogoUrl)body.wideProgramLogo={sourceUri:{uri:program.wideLogoUrl}};
  const place=walletLocation(program);
  body.locations=place?[place]:[];
  // Row order on the pass face. Only image and text modules can be placed;
  // Google fixes where the hero image and the barcode land.
  body.reviewStatus="UNDER_REVIEW";
  body.classTemplateInfo={
    cardTemplateOverride:{
      cardRowTemplateInfos:[
        {oneItem:{item:{firstValue:{fields:[{fieldPath:"object.textModulesData['gioushy_reward']"}]}}}}
      ]
    }
  };
  if(!Object.keys(body).length)return {ok:true};
  try{
    const classId=classIdOf(env,program);
    // If the live class carries a template that hides our text modules, clear it
    // so the modules we send are drawn. Reading it first means we never write a
    // template blind.
    try{
      const current=await fetch(walletClassApi+"/"+encodeURIComponent(classId),{
        headers:{Authorization:"Bearer "+await accessToken(env)},signal:AbortSignal.timeout(5000)});
      if(current.ok){
        const data=await current.json();
        const template=data&&data.classTemplateInfo;
        const hasRows=template&&template.cardTemplateOverride&&(template.cardTemplateOverride.cardRowTemplateInfos||[]).length;
        if(hasRows){
          await fetch(walletClassApi+"/"+encodeURIComponent(classId)+"?updateMask=classTemplateInfo",{
            method:"PATCH",
            headers:{Authorization:"Bearer "+await accessToken(env),"Content-Type":"application/json"},
            body:JSON.stringify({classTemplateInfo:{}}),
            signal:AbortSignal.timeout(8000)});
        }
      }
    }catch{}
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

// Diagnostic: create, read and delete one throwaway object in a business's
// class, so a pass field can be proven on the live issuer without touching a
// real customer's card. Never touches the class.
export async function walletTestObject(env, program, suffix, options = {}) {
  const headers = {Authorization: "Bearer " + (await accessToken(env)), "Content-Type": "application/json"};
  const op = String(options.op || "insert");
  if (op === "classGet") {
    const res = await fetch(walletClassApi + "/" + encodeURIComponent(classIdOf(env, program)), {headers, signal: AbortSignal.timeout(8000)});
    const text = await res.text();
    return {status: res.status, classId: classIdOf(env, program), body: text.slice(0, 20000)};
  }
  const id = objectPrefix(env, program) + suffix;
  if (op === "get") {
    // Read only: Google's loyalty object resource has no delete method, so a
    // test object is retired by expiring it, not by removing it.
    const res = await fetch(walletApi + "/" + encodeURIComponent(id), {headers, signal: AbortSignal.timeout(8000)});
    const object = res.ok ? await res.json().catch(() => null) : null;
    return {
      status: res.status,
      id,
      object: object ? {id: object.id, classId: object.classId, state: object.state, locations: object.locations || null} : null,
    };
  }
  const body = {
    id,
    classId: classIdOf(env, program),
    state: "ACTIVE",
    accountId: "efstamp-test",
    accountName: "EF Stamp test",
    barcode: {type: "QR_CODE", value: id},
    ...(options.body && typeof options.body === "object" ? options.body : {}),
  };
  const res = await fetch(walletApi, {method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000)});
  const text = res.ok ? "" : (await res.text()).slice(0, 600);
  return {status: res.status, id, error: text || null};
}

// Diagnostic: read the live object and class back as Google sees them.
export async function walletDiagnostics(env, program, memberId) {
  const headers = {Authorization: "Bearer " + await accessToken(env)};
  const out = {};
  try {
    const objectRes = await fetch(walletApi + "/" + encodeURIComponent(objectPrefix(env, program) + memberId), {headers, signal: AbortSignal.timeout(6000)});
    const object = objectRes.ok ? await objectRes.json() : null;
    out.objectStatus = objectRes.status;
    out.object = object ? {
      id: object.id,
      heroImage: object.heroImage || null,
      subheader: object.subheader || null,
      loyaltyPoints: object.loyaltyPoints || null,
      textModulesData: object.textModulesData || null,
      barcode: object.barcode ? {type: object.barcode.type} : null
    } : null;
  } catch (e) { out.objectError = String(e && e.message || e).slice(0, 120); }
  try {
    const classRes = await fetch(walletClassApi + "/" + encodeURIComponent(classIdOf(env, program)), {headers, signal: AbortSignal.timeout(6000)});
    const klass = classRes.ok ? await classRes.json() : null;
    out.classStatus = classRes.status;
    out.class = klass ? {
      id: klass.id,
      heroImage: klass.heroImage || null,
      classTemplateInfo: klass.classTemplateInfo || null,
      textModulesData: klass.textModulesData || null
    } : null;
  } catch (e) { out.classError = String(e && e.message || e).slice(0, 120); }
  return out;
}

// Diagnostic: try a candidate field set against the live object and report what stuck.
export async function walletProbe(env, program, memberId, fields) {
  const headers = {Authorization: "Bearer " + await accessToken(env), "Content-Type": "application/json"};
  const id = encodeURIComponent(objectPrefix(env, program) + memberId);
  const res = await fetch(walletApi + "/" + id, {method: "PATCH", headers, body: JSON.stringify(fields), signal: AbortSignal.timeout(8000)});
  const text = res.ok ? "" : (await res.text()).slice(0, 300);
  return {patchStatus: res.status, patchError: text || null};
}

// Raw writes that report what Google said, instead of a boolean.
export async function walletRawObjectPatch(env, program, memberId, fields) {
  const headers = {Authorization: "Bearer " + await accessToken(env), "Content-Type": "application/json"};
  const mask = Object.keys(fields).join(",");
  const res = await fetch(walletApi + "/" + encodeURIComponent(objectPrefix(env, program) + memberId) + "?updateMask=" + mask,
    {method: "PATCH", headers, body: JSON.stringify(fields), signal: AbortSignal.timeout(8000)});
  const body = res.ok ? "" : (await res.text()).slice(0, 700);
  return {status: res.status, body};
}

export async function walletRawClassPatch(env, program, body) {
  const headers = {Authorization: "Bearer " + await accessToken(env), "Content-Type": "application/json"};
  if (body.classTemplateInfo) body.reviewStatus = "UNDER_REVIEW";
  const mask = Object.keys(body).join(",");
  const res = await fetch(walletClassApi + "/" + encodeURIComponent(classIdOf(env, program)) + "?updateMask=" + mask,
    {method: "PATCH", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(8000)});
  const text = res.ok ? "" : (await res.text()).slice(0, 700);
  return {status: res.status, body: text};
}

// --- issuer-wide class maintenance: list every class, delete the orphans ---
export async function listLoyaltyClasses(env) {
  if (!googleWalletReady(env)) return { ok: false, reason: "walletUnavailable", classes: [] };
  const issuer = issuerId(env);
  if (!issuer) return { ok: false, reason: "noIssuer", classes: [] };
  const out = [];
  let token = "";
  try {
    for (let page = 0; page < 20; page++) {
      const url = walletClassApi + "?issuerId=" + encodeURIComponent(issuer) + "&maxResults=100" + (token ? "&token=" + encodeURIComponent(token) : "");
      const res = await fetch(url, { headers: { Authorization: "Bearer " + (await accessToken(env)) }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) return { ok: false, reason: "rejected", status: res.status, classes: out };
      const body = await res.json();
      for (const item of (body.resources || [])) out.push({ id: item.id, issuerName: item.issuerName || "", programName: item.programName || "" });
      token = (body.pagination && body.pagination.nextPageToken) || "";
      if (!token) break;
    }
    return { ok: true, classes: out };
  } catch (error) {
    return { ok: false, reason: "network", detail: String(error?.message || error).slice(0, 200), classes: out };
  }
}

async function deleteObjectsOfClass(env, classId, token) {
  const base = "https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject";
  let pageToken = "";
  let removed = 0;
  let failed = 0;
  try {
    for (let page = 0; page < 10; page++) {
      const url = base + "?classId=" + encodeURIComponent(classId) + "&maxResults=100" + (pageToken ? "&token=" + encodeURIComponent(pageToken) : "");
      const res = await fetch(url, { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) { failed++; break; }
      const body = await res.json();
      for (const item of (body.resources || [])) {
        const del = await fetch(base + "/" + encodeURIComponent(item.id), { method: "DELETE", headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (del && del.ok) removed++; else failed++;
      }
      pageToken = (body.pagination && body.pagination.nextPageToken) || "";
      if (!pageToken) break;
    }
  } catch (error) {}
  return { removed, failed };
}

export async function deleteLoyaltyClass(env, classId) {
  if (!googleWalletReady(env)) return { ok: false, reason: "walletUnavailable" };
  const token = await accessToken(env);
  let readStatus = 0;
  try {
    const read = await fetch(walletClassApi + "/" + encodeURIComponent(classId), { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000) });
    readStatus = read.status;
  } catch (error) {}
  const forms = [encodeURIComponent(classId), encodeURIComponent(classId).replace(/\./g, "%2E")];
  const tried = [];
  let body = "";
  for (const form of forms) {
    try {
      const res = await fetch(walletClassApi + "/" + form, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8000),
      });
      tried.push(res.status);
      if (!res.ok) body = String(await res.text()).slice(0, 600);
      if (res.ok) return { ok: true, status: res.status, form };
      if (res.status !== 404) return { ok: false, status: res.status, form };
    } catch (error) {
      tried.push("net");
    }
  }
  // A class that still carries objects will not delete. Clear them, then retry once.
  const objects = await deleteObjectsOfClass(env, classId, token);
  const retry = await fetch(walletClassApi + "/" + encodeURIComponent(classId), {
    method: "DELETE",
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  let retryBody = "";
  if (retry && !retry.ok) { try { retryBody = String(await retry.text()).slice(0, 600); } catch (error) {} }
  return { ok: !!(retry && retry.ok), status: retry ? retry.status : 0, tried, readStatus, objects, body, retryBody };
}
