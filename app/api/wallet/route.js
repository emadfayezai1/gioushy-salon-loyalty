import forge from "node-forge";
import {zipSync,strToU8} from "fflate";
import {env} from "cloudflare:workers";
import images from "./images.json";
import {member,walletReady} from "../loyalty/route";
import {database} from "../../../lib/db.mjs";
import {appleUpdatesReady, appleOffer, passToken} from "../../../lib/apple-wallet.mjs";
export async function signedApplePass(m,origin){
 const url=origin;
 const shopRow=await database(env).prepare("SELECT p.shop_name,p.name FROM members m JOIN programs p ON p.id=m.program_id WHERE m.id=?").bind(m.id).first().catch(()=>null);
 const shopName=String(shopRow?.shop_name||shopRow?.name||"EF Stamp").slice(0,60);
 const offer=appleUpdatesReady(env)?await appleOffer(env):null;
 const pass={formatVersion:1,passTypeIdentifier:env.APPLE_PASS_ID,teamIdentifier:env.APPLE_TEAM_ID,serialNumber:m.id,organizationName:shopName,description:shopName+" Loyalty Card",logoText:shopName,backgroundColor:"rgb(236,227,213)",foregroundColor:"rgb(23,22,20)",barcodes:[{format:"PKBarcodeFormatQR",message:m.id,messageEncoding:"iso-8859-1",altText:m.id}],storeCard:{primaryFields:[{key:"member",label:"MEMBER · العضو",value:m.name}],backFields:[{key:"card",label:"Live balance · رصيد الزيارات",value:url}]}};
 if(appleUpdatesReady(env)){
  pass.webServiceURL=url+"/api/wallet";
  pass.authenticationToken=await passToken(env,m.id);
  pass.storeCard.secondaryFields=[{key:"temporaryOffer",label:"عرض مؤقت · Special offer",value:offer?.message||"",changeMessage:"%@"}];
 }
 const files={"pass.json":strToU8(JSON.stringify(pass))};
 for(const [name,b64] of Object.entries(images))files[name]=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 const manifest={};
 for(const [name,data] of Object.entries(files))manifest[name]=forge.md.sha1.create().update(String.fromCharCode(...data)).digest().toHex();
 const raw=JSON.stringify(manifest);files["manifest.json"]=strToU8(raw);
 const pem=k=>env[k].replace(/\\n/g,"\n");
 const cert=forge.pki.certificateFromPem(pem("APPLE_CERT")), msg=forge.pkcs7.createSignedData(),oids=forge.pki.oids;
 msg.content=forge.util.createBuffer(raw);
 msg.addCertificate(cert);msg.addCertificate(forge.pki.certificateFromPem(pem("APPLE_WWDR")));
 msg.addSigner({key:forge.pki.privateKeyFromPem(pem("APPLE_KEY")),certificate:cert,digestAlgorithm:oids.sha256,authenticatedAttributes:[{type:oids.contentType,value:oids.data},{type:oids.messageDigest},{type:oids.signingTime,value:new Date()}]});
 msg.sign({detached:true});files.signature=Uint8Array.from(forge.asn1.toDer(msg.toAsn1()).getBytes(),c=>c.charCodeAt(0));
 return new Response(zipSync(files),{headers:{"Content-Type":"application/vnd.apple.pkpass","Content-Disposition":"attachment; filename="+(shopName.replace(/[^A-Za-z0-9._-]/g,"")||"card")+".pkpass","Cache-Control":"no-store",...(offer?{"Last-Modified":new Date(offer.revision).toUTCString()}: {})}});
}

export async function GET(request){
 const m=await member(request);
 if(!m||!walletReady())return new Response(null,{status:m?503:401});
 return signedApplePass(m,new URL(request.url).origin);
}
