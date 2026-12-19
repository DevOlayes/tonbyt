import { Hono } from "hono";
import { verifyAdminSession } from "./admin-auth";

type Env={DB:D1Database;SESSION_SECRET:string;RESEND_API_KEY?:string;RESEND_WEBHOOK_SECRET?:string;EMAIL_BROADCAST_QUEUE:Queue<{campaignId:string}>};
type Contact={id:string;email:string;first_name:string|null;status:string};
type Recipient={id:string;email:string;first_name:string|null;resend_email_id:string|null;campaign_id:string;subject:string;html:string};
export const emailBroadcast=new Hono<{Bindings:Env}>();
function parseCsv(input:string):string[][] {
 const rows:string[][]=[];
 let row:string[]=[];
 let field="";
 let quoted=false;
 for(let i=0;i<input.length;i++){
  const ch=input[i];
  if(quoted){
   if(ch==='"'&&input[i+1]==='"'){field+='"';i++;}
   else if(ch==='"')quoted=false;
   else field+=ch;
  }else if(ch==='"'&&field.length===0){quoted=true;}
  else if(ch===","){row.push(field);field="";}
  else if(ch==="\n"||ch==="\r"){
   if(ch==="\r"&&input[i+1]==="\n")i++;
   row.push(field);field="";
   if(row.some(value=>value.trim()!==""))rows.push(row);
   row=[];
  }else field+=ch;
 }
 if(quoted)throw new Error("CSV contains an unclosed quoted field.");
 row.push(field);
 if(row.some(value=>value.trim()!==""))rows.push(row);
 return rows;
}
const uid=()=>crypto.randomUUID();
const clean=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
const fail=(c:any,message:string,status=400)=>c.json({error:message},status);
async function owner(c:any){
 if(!c.env.SESSION_SECRET)return null;
 const m=/^Bearer ([A-Za-z0-9._-]+)$/.exec(c.req.header("Authorization")??"");if(!m)return null;
 const claims=await verifyAdminSession(m[1],c.env.SESSION_SECRET);if(!claims||claims.role!=="owner")return null;
 const row=await c.env.DB.prepare("SELECT role,is_active FROM admin_users WHERE id=?").bind(claims.sub).first() as {role:string;is_active:number}|null;
 return row?.role==="owner"&&row.is_active===1?claims:null;
}
async function auth(c:any){const a=await owner(c);return a?{admin:a}:{response:fail(c,"Owner access required.",401)};}
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
async function unsubscribeToken(secret:string,value:string){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value)));}
async function sendResend(env:Env,to:string,subject:string,html:string,recipientId:string){
 if(!env.RESEND_API_KEY)throw new Error("RESEND_API_KEY is not configured on this Worker.");
 const token=await unsubscribeToken(env.SESSION_SECRET,recipientId+"."+to.toLowerCase());
 const link="https://tonbyt.xyz/api/email-broadcast/unsubscribe/"+recipientId+"?token="+token;
 const footer='<hr style="border:0;border-top:1px solid #ddd;margin:28px 0"><p style="font:12px Arial;color:#666">You are receiving this email because you opted in to TONBYT updates. <a href="'+link+'">Unsubscribe</a></p>';
 const body=/<\/body>/i.test(html)?html.replace(/<\/body>/i,footer+"</body>"):(/<\/html>/i.test(html)?html.replace(/<\/html>/i,footer+"</html>"):html+footer);
 let response:Response|undefined;let data:any;
 for(let attempt=0;attempt<3;attempt++){
  response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":recipientId},body:JSON.stringify({from:"TONBYT <updates@tonbyt.xyz>",to:[to],subject,html:body,headers:{"List-Unsubscribe":"<"+link+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}})});
  data=await response.json().catch(()=>({}));
  if(response.ok)break;
  if(![429,500,502,503,504].includes(response.status)||attempt===2)throw Object.assign(new Error(data.message??data.name??"Resend send failed."),{status:response.status});
  await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
 }
 if(!response?.ok)throw new Error(data?.message??"Resend send failed.");
 return String(data?.id);
}
emailBroadcast.get("/overview",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const [contacts,campaigns,active,queued,sent,delivered,failed,opens,clicks]=await Promise.all([
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_contacts").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaigns").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_contacts WHERE status='active'").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE status='queued'").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE status IN ('sent','delivered','opened','clicked','bounced','complained')").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE delivered_at IS NOT NULL").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE status='failed'").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE opened_at IS NOT NULL").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE clicked_at IS NOT NULL").first<any>()
 ]);
 return c.json({contacts:contacts?.count??0,activeContacts:active?.count??0,campaigns:campaigns?.count??0,queued:queued?.count??0,sent:sent?.count??0,delivered:delivered?.count??0,failed:failed?.count??0,opened:opens?.count??0,clicked:clicks?.count??0,configured:Boolean(c.env.RESEND_API_KEY)});
});
emailBroadcast.get("/contacts",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const rows=await c.env.DB.prepare("SELECT id,email,first_name,status,consent_source,consent_at,created_at FROM email_contacts ORDER BY created_at DESC LIMIT 500").all();
 return c.json({contacts:rows.results??[]});
});
emailBroadcast.post("/contacts",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const b=await c.req.json<any>().catch(()=>null);const email=clean(b?.email,254).toLowerCase();const source=clean(b?.consentSource,120);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail(c,"Enter a valid email address.");
 if(!source||b?.confirmedConsent!==true)return fail(c,"Confirm explicit opt-in and record where it was collected.");
 try{await c.env.DB.prepare("INSERT INTO email_contacts(id,email,first_name,consent_source) VALUES(?,?,?,?)").bind(uid(),email,clean(b?.firstName,80)||null,source).run();}
 catch{return fail(c,"That email address is already in the contact list.",409);}
 return c.json({created:true},201);
});

emailBroadcast.post("/contacts/import/start",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const b=await c.req.json<any>().catch(()=>null);const source=clean(b?.consentSource,120);
 const fileName=clean(b?.fileName,180);const fileSize=Number(b?.fileSize??0);const totalRows=Number(b?.totalRows??0);
 if(b?.confirmedConsent!==true||!source)return fail(c,"Confirm that every imported contact opted in and provide the consent source.");
 if(!fileName||!Number.isFinite(fileSize)||fileSize<1||fileSize>10_000_000)return fail(c,"CSV files must be smaller than 10 MB.");
 if(!Number.isInteger(totalRows)||totalRows<1||totalRows>100_000)return fail(c,"The import must contain between 1 and 100,000 data rows.");
 const id=uid();
 await c.env.DB.prepare("INSERT INTO email_import_jobs(id,file_name,consent_source,total_rows,status,created_by) VALUES(?,?,?,?,'uploading',?)").bind(id,fileName,source,totalRows,a.admin!.sub).run();
 return c.json({importId:id,chunkSize:250});
});
emailBroadcast.post("/contacts/import/:id/chunk",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const id=c.req.param("id");const b=await c.req.json<any>().catch(()=>null);
 const batchIndex=Number(b?.batchIndex);const contacts=Array.isArray(b?.contacts)?b.contacts:[];
 if(!Number.isInteger(batchIndex)||batchIndex<0||contacts.length<1||contacts.length>250)return fail(c,"Invalid import batch.");
 const job=await c.env.DB.prepare("SELECT id,consent_source,status FROM email_import_jobs WHERE id=?").bind(id).first<any>();
 if(!job)return fail(c,"Import session not found.",404);
 if(job.status!=="uploading")return fail(c,"This import is no longer accepting batches.",409);
 const previous=await c.env.DB.prepare("SELECT imported,duplicates,invalid FROM email_import_batches WHERE import_id=? AND batch_index=?").bind(id,batchIndex).first<any>();
 if(previous)return c.json({duplicateBatch:true,...previous});
 let imported=0,duplicates=0,invalid=0;const statements:any[]=[];
 for(const item of contacts){
  const email=clean(item?.email,254).toLowerCase();
  if(!email){invalid++;continue;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){invalid++;continue;}
  statements.push(c.env.DB.prepare("INSERT OR IGNORE INTO email_contacts(id,email,first_name,consent_source) VALUES(?,?,?,?)").bind(uid(),email,clean(item?.firstName,80)||null,job.consent_source));
 }
 for(let i=0;i<statements.length;i+=100){
  const result=await c.env.DB.batch(statements.slice(i,i+100));
  for(const item of result){if(Number((item as any)?.meta?.changes??0)>0)imported++;else duplicates++;}
 }
 await c.env.DB.batch([
  c.env.DB.prepare("INSERT INTO email_import_batches(import_id,batch_index,imported,duplicates,invalid) VALUES(?,?,?,?,?)").bind(id,batchIndex,imported,duplicates,invalid),
  c.env.DB.prepare("UPDATE email_import_jobs SET imported=imported+?,duplicates=duplicates+?,invalid=invalid+?,processed=processed+?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(imported,duplicates,invalid,contacts.length,id)
 ]);
 return c.json({imported,duplicates,invalid,processed:contacts.length});
});
emailBroadcast.get("/contacts/import/:id/batches",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const rows=await c.env.DB.prepare("SELECT batch_index FROM email_import_batches WHERE import_id=? ORDER BY batch_index").bind(c.req.param("id")).all<any>();
 return c.json({batches:(rows.results??[]).map((row:any)=>Number(row.batch_index))});
});
emailBroadcast.get("/contacts/import/:id",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const row=await c.env.DB.prepare("SELECT id,file_name,total_rows,processed,imported,duplicates,invalid,status,created_at,updated_at FROM email_import_jobs WHERE id=?").bind(c.req.param("id")).first<any>();
 return row?c.json({job:row}):fail(c,"Import session not found.",404);
});
emailBroadcast.post("/contacts/import/:id/complete",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const id=c.req.param("id");const row=await c.env.DB.prepare("SELECT total_rows,processed,status FROM email_import_jobs WHERE id=?").bind(id).first<any>();
 if(!row)return fail(c,"Import session not found.",404);
 if(row.status==="completed")return c.json({completed:true});
 if(Number(row.processed)<Number(row.total_rows))return fail(c,"Some batches have not arrived yet. Resume the upload to finish.",409);
 await c.env.DB.prepare("UPDATE email_import_jobs SET status='completed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
 const totals=await c.env.DB.prepare("SELECT imported,duplicates,invalid,processed FROM email_import_jobs WHERE id=?").bind(id).first<any>();
 return c.json({completed:true,...totals});
});

emailBroadcast.post("/campaigns",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const b=await c.req.json<any>().catch(()=>null);const name=clean(b?.name,120),subject=clean(b?.subject,180),html=clean(b?.html,50000);
 if(name.length<3||subject.length<3||html.length<20)return fail(c,"Campaign name, subject and email content are required.");
 if(/<script|javascript:|onerror\s*=|onload\s*=/i.test(html))return fail(c,"Email HTML contains unsupported active content.");
 const id=uid();
 await c.env.DB.prepare("INSERT INTO email_campaigns(id,name,subject,html,created_by) VALUES(?,?,?,?,?)").bind(id,name,subject,html,a.admin!.sub).run();
 await c.env.DB.prepare("INSERT INTO email_campaign_recipients(id,campaign_id,contact_id) SELECT lower(hex(randomblob(16))),?,id FROM email_contacts WHERE status='active'").bind(id).run();
 await c.env.DB.prepare("UPDATE email_campaigns SET total_count=(SELECT COUNT(*) FROM email_campaign_recipients WHERE campaign_id=?) WHERE id=?").bind(id,id).run();
 return c.json({created:true,id},201);
});
emailBroadcast.get("/campaigns",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const rows=await c.env.DB.prepare("SELECT c.*,SUM(CASE WHEN r.status='queued' THEN 1 ELSE 0 END) queued_count,SUM(CASE WHEN r.status IN ('sent','delivered','opened','clicked','bounced','complained','failed','suppressed') THEN 1 ELSE 0 END) processed_count,SUM(CASE WHEN r.status IN ('sent','delivered','opened','clicked','bounced','complained') THEN 1 ELSE 0 END) sent_live_count,SUM(CASE WHEN r.status='failed' THEN 1 ELSE 0 END) failed_live_count,SUM(CASE WHEN r.delivered_at IS NOT NULL THEN 1 ELSE 0 END) actual_delivered_count,SUM(CASE WHEN r.opened_at IS NOT NULL THEN 1 ELSE 0 END) unique_open_count,SUM(CASE WHEN r.clicked_at IS NOT NULL THEN 1 ELSE 0 END) unique_click_count FROM email_campaigns c LEFT JOIN email_campaign_recipients r ON r.campaign_id=c.id GROUP BY c.id ORDER BY c.created_at DESC LIMIT 100").all();
 return c.json({campaigns:rows.results??[]});
});
emailBroadcast.post("/campaigns/:id/send-batch",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 if(!c.env.RESEND_API_KEY)return fail(c,"Resend API key is not configured.",503);
 const id=c.req.param("id");
 const campaign=await c.env.DB.prepare("SELECT id,status,total_count FROM email_campaigns WHERE id=?").bind(id).first<any>();
 if(!campaign)return fail(c,"Campaign not found.",404);
 if(campaign.status==="paused"||campaign.status==="sent"||campaign.status==="sending")return fail(c,"This campaign is already active, paused or complete.",409);
 const pending=await c.env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE campaign_id=? AND status='queued'").bind(id).first<any>();
 if(!(pending?.count??0))return fail(c,"There are no queued recipients for this campaign.",409);
 await c.env.DB.prepare("UPDATE email_campaigns SET status='sending',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
 await c.env.EMAIL_BROADCAST_QUEUE.send({campaignId:id});
 return c.json({queued:true,remaining:pending.count,status:"sending",automatic:true});
});
emailBroadcast.post("/campaigns/:id/pause",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 await c.env.DB.prepare("UPDATE email_campaigns SET status='paused',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'").bind(c.req.param("id")).run();
 return c.json({paused:true});
});
emailBroadcast.post("/campaigns/:id/resume",async c=>{
 const a=await auth(c);if(a.response)return a.response;
 const id=c.req.param("id");
 const result=await c.env.DB.prepare("UPDATE email_campaigns SET status='sending',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='paused'").bind(id).run();
 if(!Number(result.meta?.changes??0))return fail(c,"Campaign is not paused.",409);
 await c.env.EMAIL_BROADCAST_QUEUE.send({campaignId:id});
 return c.json({resumed:true,automatic:true});
});
emailBroadcast.get("/unsubscribe/:id",async c=>{
 const id=c.req.param("id");const row=await c.env.DB.prepare("SELECT r.id,c.email FROM email_campaign_recipients r JOIN email_contacts c ON c.id=r.contact_id WHERE r.id=?").bind(id).first<any>();
 if(!row)return c.text("This unsubscribe link is no longer valid.",404);
 const expected=await unsubscribeToken(c.env.SESSION_SECRET,id+"."+row.email.toLowerCase());
 if(c.req.query("token")!==expected)return c.text("Invalid unsubscribe link.",403);
 return c.html('<!doctype html><meta name="viewport" content="width=device-width"><title>TONBYT unsubscribe</title><main style="font:16px Arial;max-width:520px;margin:60px auto;padding:24px;color:#243447"><h1>Unsubscribe from TONBYT emails</h1><p>Confirm that you no longer want to receive email updates.</p><form method="post"><input type="hidden" name="token" value="'+expected+'"><button style="padding:12px 18px">Unsubscribe</button></form></main>');
});
emailBroadcast.post("/unsubscribe/:id",async c=>{
 const id=c.req.param("id");const row=await c.env.DB.prepare("SELECT r.id,c.id contact_id,c.email FROM email_campaign_recipients r JOIN email_contacts c ON c.id=r.contact_id WHERE r.id=?").bind(id).first<any>();
 if(!row)return c.text("Invalid link.",404);
 const body=await c.req.parseBody();const expected=await unsubscribeToken(c.env.SESSION_SECRET,id+"."+row.email.toLowerCase());
 if((body.token??c.req.query("token"))!==expected)return c.text("Invalid unsubscribe link.",403);
 await c.env.DB.prepare("UPDATE email_contacts SET status='unsubscribed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(row.contact_id).run();
 return c.html('<main style="font:16px Arial;max-width:520px;margin:60px auto;padding:24px"><h1>You are unsubscribed</h1><p>You will no longer receive TONBYT marketing emails.</p></main>');
});
emailBroadcast.post("/webhook",async c=>{
 if(!c.env.RESEND_WEBHOOK_SECRET)return fail(c,"Webhook secret is not configured.",503);
 const raw=await c.req.text();const eventId=c.req.header("svix-id")??"";const timestamp=c.req.header("svix-timestamp")??"";const signature=c.req.header("svix-signature")??"";
 if(!eventId||!timestamp||!signature||Math.abs(Date.now()/1000-Number(timestamp))>300)return fail(c,"Invalid webhook signature headers.",401);
 const secret=c.env.RESEND_WEBHOOK_SECRET.replace(/^whsec_/,"");
 let keyBytes:Uint8Array;try{keyBytes=Uint8Array.from(atob(secret),x=>x.charCodeAt(0));}catch{return fail(c,"Invalid webhook secret.",503);}
 const key=await crypto.subtle.importKey("raw",new Uint8Array(keyBytes).buffer,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(eventId+"."+timestamp+"."+raw)))));
 const valid=signature.split(" ").some(part=>{const [version,value]=part.split(",");return version==="v1"&&value===digest;});
 if(!valid)return fail(c,"Invalid webhook signature.",401);
 const event=JSON.parse(raw) as any;const type=clean(event.type,80);const emailId=clean(event.data?.email_id,120);
 try{await c.env.DB.prepare("INSERT INTO email_events(id,event_type,resend_email_id,payload) VALUES(?,?,?,?)").bind(eventId,type,emailId,raw).run();}catch{return c.json({received:true,duplicate:true});}
 if(emailId){
  const rec=await c.env.DB.prepare("SELECT id,contact_id FROM email_campaign_recipients WHERE resend_email_id=?").bind(emailId).first<any>();
  if(rec){
   if(type==="email.delivered"){await c.env.DB.prepare("UPDATE email_campaign_recipients SET status='delivered',delivered_at=COALESCE(delivered_at,CURRENT_TIMESTAMP) WHERE id=?").bind(rec.id).run();}
   if(type==="email.opened"){await c.env.DB.prepare("UPDATE email_campaign_recipients SET status=CASE WHEN status IN ('clicked','opened') THEN status ELSE 'opened' END,opened_at=COALESCE(opened_at,CURRENT_TIMESTAMP) WHERE id=?").bind(rec.id).run();}
   if(type==="email.clicked"){await c.env.DB.prepare("UPDATE email_campaign_recipients SET status='clicked',clicked_at=COALESCE(clicked_at,CURRENT_TIMESTAMP) WHERE id=?").bind(rec.id).run();}
   if(type==="email.failed"){await c.env.DB.prepare("UPDATE email_campaign_recipients SET status='failed' WHERE id=?").bind(rec.id).run();}
   if(type==="email.suppressed"){await c.env.DB.prepare("UPDATE email_contacts SET status='bounced',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(rec.contact_id).run();await c.env.DB.prepare("UPDATE email_campaign_recipients SET status='suppressed' WHERE id=?").bind(rec.id).run();}
   if(type==="email.bounced"||type==="email.complained"){const status=type==="email.bounced"?"bounced":"complained";await c.env.DB.prepare("UPDATE email_contacts SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,rec.contact_id).run();await c.env.DB.prepare("UPDATE email_campaign_recipients SET status=? WHERE id=?").bind(status,rec.id).run();}
  }
 }
 return c.json({received:true});
});

export async function processEmailBroadcastQueue(batch:MessageBatch<{campaignId:string}>,env:Env):Promise<void>{
 for(const message of batch.messages){
  const campaignId=message.body?.campaignId;
  if(batch.queue==="tonbyt-email-broadcast-dlq"){
   if(typeof campaignId==="string"&&campaignId){
    await env.DB.prepare("UPDATE email_campaigns SET status='paused',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'").bind(campaignId).run();
    console.error(JSON.stringify({level:"error",event:"email_broadcast_dead_lettered",campaignId}));
   }
   message.ack();
   continue;
  }
  if(typeof campaignId!=="string"||!campaignId){message.ack();continue;}
  const campaign=await env.DB.prepare("SELECT id,subject,html,status FROM email_campaigns WHERE id=?").bind(campaignId).first<any>();
  if(!campaign||campaign.status!=="sending"){message.ack();continue;}
  await env.DB.prepare("UPDATE email_campaign_recipients SET status='suppressed' WHERE campaign_id=? AND status='queued' AND contact_id IN (SELECT id FROM email_contacts WHERE status<>'active')").bind(campaignId).run();
  const row=await env.DB.prepare("SELECT r.id,c.email FROM email_campaign_recipients r JOIN email_contacts c ON c.id=r.contact_id WHERE r.campaign_id=? AND r.status='queued' AND c.status='active' ORDER BY r.rowid LIMIT 1").bind(campaignId).first<any>();
  if(!row){
   await env.DB.prepare("UPDATE email_campaigns SET status='sent',sent_count=(SELECT COUNT(*) FROM email_campaign_recipients WHERE campaign_id=? AND status IN ('sent','delivered','opened','clicked','bounced','complained')),failed_count=(SELECT COUNT(*) FROM email_campaign_recipients WHERE campaign_id=? AND status='failed'),updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'").bind(campaignId,campaignId,campaignId).run();
   message.ack();continue;
  }
  try{
   const resendId=await sendResend(env,row.email,campaign.subject,campaign.html,row.id);
   await env.DB.prepare("UPDATE email_campaign_recipients SET status='sent',resend_email_id=?,sent_at=CURRENT_TIMESTAMP WHERE id=? AND status='queued'").bind(resendId,row.id).run();
  }catch(error){
   const status=Number((error as any)?.status??0);
   if(status===429||status>=500||status===0){message.retry({delaySeconds:Math.min(300,30*Math.max(1,message.attempts))});continue;}
   await env.DB.prepare("UPDATE email_campaign_recipients SET status='failed',error=? WHERE id=? AND status='queued'").bind(String(error).slice(0,500),row.id).run();
  }
  const remaining=await env.DB.prepare("SELECT COUNT(*) count FROM email_campaign_recipients WHERE campaign_id=? AND status='queued'").bind(campaignId).first<any>();
  if((remaining?.count??0)>0){
   await env.EMAIL_BROADCAST_QUEUE.send({campaignId},{delaySeconds:1});
  }else{
   await env.DB.prepare("UPDATE email_campaigns SET status='sent',sent_count=(SELECT COUNT(*) FROM email_campaign_recipients WHERE campaign_id=? AND status IN ('sent','delivered','opened','clicked','bounced','complained')),failed_count=(SELECT COUNT(*) FROM email_campaign_recipients WHERE campaign_id=? AND status='failed'),updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'").bind(campaignId,campaignId,campaignId).run();
  }
  message.ack();
 }
}
