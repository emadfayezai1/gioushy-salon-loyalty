function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}

export function googleWalletReady(env) {
  return Boolean(/^\d+\.[\w.-]+$/.test(env.GOOGLE_WALLET_CLASS_ID || "") &&
    env.GOOGLE_WALLET_CLIENT_EMAIL && env.GOOGLE_WALLET_PRIVATE_KEY);
}

function objectId(env, member) {
  return env.GOOGLE_WALLET_CLASS_ID.split(".")[0] + ".gioushy_" + member.id;
}

function stampMarks(member, policy) {
  const goal = Math.max(1, Math.min(20, Math.round(Number(policy.goal) || 5)));
  const done = Math.max(0, Math.min(goal, Math.round(Number(member.stamps) || 0)));
  return {
    id:"gioushy_stamps", header:"الأختام",
    body: ("● ".repeat(done) + "○ ".repeat(goal - done)).trim()
  };
}

function balanceFields(member, policy) {
  const modules = [stampMarks(member, policy)];
  if (policy.offerText) modules.push({id:"gioushy_offer",header:"Current offer · العرض الحالي",body:policy.offerText});
  return {
    loyaltyPoints: {label:"Visits · الزيارات", balance:{string:member.stamps + "/" + policy.goal}},
    textModulesData: modules
  };
}

export async function googleSaveUrl(env, member, origin, policy) {
  const card = {
    id:objectId(env,member), classId:env.GOOGLE_WALLET_CLASS_ID, state:"ACTIVE",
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

export async function syncGoogleCard(env, member, policy) {
  if(!googleWalletReady(env))return true;
  try {
    const headers={Authorization:"Bearer "+await accessToken(env),"Content-Type":"application/json"};
    async function patch(card, fields) {
      const response=await fetch(walletApi+"/"+encodeURIComponent(card),{method:"PATCH",headers,
        body:JSON.stringify(fields),signal:AbortSignal.timeout(5000)});
      return response.ok || response.status===404;
    }
    if(member)return await patch(objectId(env,member),balanceFields(member,policy));
    let pageToken;
    let ok=true;
    do {
      const query=new URLSearchParams({classId:env.GOOGLE_WALLET_CLASS_ID,maxResults:"100"});
      if(pageToken)query.set("token",pageToken);
      const response=await fetch(walletApi+"?"+query,{headers,signal:AbortSignal.timeout(5000)});
      if(!response.ok)return false;
      const page=await response.json();
      const prefix=env.GOOGLE_WALLET_CLASS_ID.split(".")[0]+".gioushy_";
      for(const card of page.resources??[]){
        if(!card.id.startsWith(prefix))continue;
        const current=await env.DB.prepare("SELECT stamps FROM members WHERE id=?").bind(card.id.slice(prefix.length)).first();
        if(current)ok=await patch(card.id,balanceFields(current,policy)) && ok;
      }
      pageToken=page.pagination?.nextPageToken;
    }while(pageToken);
    return ok;
  }catch{
    return false;
  }
}

export async function notifyGoogleOffer(env, body) {
  if (!googleWalletReady(env)) return "walletUnavailable";
  try {
    const classId = encodeURIComponent(env.GOOGLE_WALLET_CLASS_ID);
    const response = await fetch(
      "https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass/" + classId + "/addMessage",
      {
        method: "POST",
        headers: {Authorization: "Bearer " + await accessToken(env), "Content-Type": "application/json"},
        body: JSON.stringify({message: {header: "Gioushy Salon", body, messageType: "TEXT_AND_NOTIFY"}}),
        signal: AbortSignal.timeout(10000)
      }
    );
    if (response.ok) return "offerSent";
    return response.status === 429 ? "offerLimit" : "offerFailed";
  } catch {
    return "offerUnconfirmed";
  }
}
