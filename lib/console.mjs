// The platform console: his own identity, his own session, nothing shared with
// any business account. Setup is open only while no console account exists, so
// he picks his own email and password and the door closes behind him.
import {database} from "./db.mjs";

export const CONSOLE_COOKIE = "ef_console";

const CREATE_OWNER = `CREATE TABLE IF NOT EXISTS console_owner (
 id INTEGER PRIMARY KEY NOT NULL,
 email TEXT NOT NULL DEFAULT '',
 salt TEXT NOT NULL DEFAULT '',
 hash TEXT NOT NULL DEFAULT '',
 created INTEGER NOT NULL DEFAULT 0,
 last_login INTEGER NOT NULL DEFAULT 0
)`;

const CREATE_LOG = `CREATE TABLE IF NOT EXISTS platform_log (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL DEFAULT '',
 target TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '',
 time INTEGER NOT NULL DEFAULT 0
)`;

let ready;
export function ensureConsoleSchema(env){
 if(!ready){
  ready=(async()=>{
   const db=database(env);
   await db.exec(CREATE_OWNER);
   await db.exec(CREATE_LOG);
  })().catch(error=>{ready=undefined;throw error});
 }
 return ready;
}

async function digest(text){
 const buffer=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
 return Array.from(new Uint8Array(buffer)).map(byte=>byte.toString(16).padStart(2,"0")).join("");
}

export async function consoleConfigured(env){
 await ensureConsoleSchema(env);
 const row=await database(env).prepare("SELECT id FROM console_owner WHERE id=1").first();
 return Boolean(row);
}

export async function createConsoleOwner(env,email,password){
 await ensureConsoleSchema(env);
 if(await consoleConfigured(env))return {error:"closed"};
 const salt=crypto.randomUUID().replaceAll("-","").slice(0,16);
 const hash=await digest(salt+":"+password);
 await database(env).prepare("INSERT INTO console_owner(id,email,salt,hash,created) VALUES(1,?,?,?,?)").bind(email,salt,hash,Date.now()).run();
 return {ok:true};
}

// One-time: replace the console password with a value the owner typed into the
// vault, so it never passes through anyone's hands.
export async function setConsolePassword(env,password){
 await ensureConsoleSchema(env);
 const row=await database(env).prepare("SELECT id FROM console_owner WHERE id=1").first();
 if(!row)return {error:"noAccount"};
 const salt=crypto.randomUUID().replaceAll("-","").slice(0,16);
 const hash=await digest(salt+":"+password);
 await database(env).prepare("UPDATE console_owner SET salt=?,hash=? WHERE id=1").bind(salt,hash).run();
 return {ok:true};
}

export async function verifyConsoleOwner(env,email,password){
 await ensureConsoleSchema(env);
 const row=await database(env).prepare("SELECT email,salt,hash FROM console_owner WHERE id=1").first();
 if(!row||String(row.email)!==String(email))return {error:"auth"};
 if((await digest(row.salt+":"+password))!==row.hash)return {error:"auth"};
 await database(env).prepare("UPDATE console_owner SET last_login=? WHERE id=1").bind(Date.now()).run().catch(()=>{});
 return {ok:true,email:row.email};
}

export async function consoleToken(env){
 const secret=String(env.STAFF_KEY||"console");
 return "1."+await digest("console:"+secret);
}

export async function isConsole(req,env){
 const value=cookieValue(req,CONSOLE_COOKIE);
 if(!value)return false;
 return value===await consoleToken(env);
}

export function cookieValue(req,name){
 const header=req.headers.get("cookie")||"";
 for(const part of header.split(";")){
  const [key,...rest]=part.trim().split("=");
  if(key===name)return rest.join("=");
 }
 return "";
}

export async function logPlatform(env,{kind,target,note}){
 await ensureConsoleSchema(env);
 await database(env).prepare("INSERT INTO platform_log(id,kind,target,note,time) VALUES(?,?,?,?,?)")
  .bind(crypto.randomUUID().replaceAll("-","").slice(0,20),kind||"",String(target||""),String(note||"").slice(0,200),Date.now())
  .run().catch(()=>{});
}

export async function platformLog(env,limit=40){
 await ensureConsoleSchema(env);
 const {results}=await database(env).prepare("SELECT kind,target,note,time FROM platform_log ORDER BY time DESC LIMIT ?").bind(Math.min(Number(limit)||40,100)).all().catch(()=>({results:[]}));
 return results||[];
}
