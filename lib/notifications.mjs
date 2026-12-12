import {database} from "./db.mjs";

// Every notification a business sends is logged, so the dashboard can show the
// balance the plan gives it and the operations log can list what went out.
const CREATE = `CREATE TABLE IF NOT EXISTS notification_log (
 id TEXT PRIMARY KEY,
 program_id TEXT NOT NULL DEFAULT '',
 kind TEXT NOT NULL DEFAULT 'instant',
 audience TEXT NOT NULL DEFAULT 'all',
 body TEXT NOT NULL DEFAULT '',
 recipients INTEGER NOT NULL DEFAULT 0,
 state TEXT NOT NULL DEFAULT 'sent',
 time INTEGER NOT NULL DEFAULT 0
)`;

let ready;
export function ensureNotificationSchema(env){
 if(!ready){
  ready=(async()=>{
   await database(env).exec(CREATE);
   await database(env).exec("CREATE INDEX IF NOT EXISTS notification_log_program ON notification_log(program_id,time)").catch(()=>{});
  })().catch(error=>{ready=undefined;throw error});
 }
 return ready;
}

// The billing cycle the balance renews on: the subscription's own end date when
// there is one, otherwise the start of the next calendar month.
export function cycleWindow(program,now=Date.now()){
 const until=Number(program?.subscriptionUntil)||0;
 if(until>now)return {start:until-30*86400000,end:until};
 const date=new Date(now);
 const end=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1);
 return {start:end-30*86400000,end};
}

export async function notificationUsage(env,programId,start){
 await ensureNotificationSchema(env);
 const row=await database(env).prepare("SELECT COUNT(*) AS used FROM notification_log WHERE program_id=? AND state='sent' AND time>=?").bind(programId,start).first().catch(()=>null);
 return Number(row?.used||0);
}

export async function logNotification(env,{programId,kind,audience,body,recipients,state}){
 await ensureNotificationSchema(env);
 const id=crypto.randomUUID().replaceAll("-","").slice(0,24);
 await database(env).prepare("INSERT INTO notification_log(id,program_id,kind,audience,body,recipients,state,time) VALUES(?,?,?,?,?,?,?,?)").bind(id,programId,kind||"instant",audience||"all",String(body||"").slice(0,300),Number(recipients||0),state||"sent",Date.now()).run().catch(()=>{});
 return id;
}

export async function listNotifications(env,programId,limit=20){
 await ensureNotificationSchema(env);
 const {results}=await database(env).prepare("SELECT id,kind,audience,body,recipients,state,time FROM notification_log WHERE program_id=? ORDER BY time DESC LIMIT ?").bind(programId,Math.min(Number(limit)||20,50)).all().catch(()=>({results:[]}));
 return results||[];
}
