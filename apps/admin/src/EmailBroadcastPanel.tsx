import React,{useCallback,useEffect,useMemo,useState} from "react";
import "./email.css";
const API=import.meta.env.VITE_API_BASE_URL??"";
const TONBYT_WELCOME_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Welcome to TONBYT</title></head>
<body style="margin:0;padding:0;background:#151E27;font-family:Arial,Helvetica,sans-serif;color:#F8F8F8;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#151E27;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#1D2733;border-radius:18px;overflow:hidden;">
<tr><td align="center" style="padding:28px 24px 20px;"><div style="font-size:28px;font-weight:800;letter-spacing:3px;color:#F8F8F8;">TONBYT</div><div style="font-size:11px;letter-spacing:2px;color:#6AAAD8;margin-top:8px;">WELCOME TO THE JOURNEY</div></td></tr>
<tr><td><img src="https://tonbyt-api-dev.kyledicks2002.workers.dev/welcome.gif" width="560" alt="TONBYT welcome animation" style="display:block;width:100%;max-width:560px;height:auto;border:0;"></td></tr>
<tr><td style="padding:30px 28px 12px;">
<h1 style="margin:0 0 16px;font-size:29px;line-height:1.25;color:#F8F8F8;">👀 Well, well, well...</h1>
<h2 style="margin:0 0 22px;font-size:20px;line-height:1.45;color:#6AAAD8;font-weight:600;">Something new is happening on Telegram.</h2>
<p style="font-size:17px;line-height:1.6;color:#F8F8F8;margin:0 0 18px;">Say hello to TONBYT. 💙</p>
<p style="font-size:16px;line-height:1.75;color:#D5DEE8;margin:0 0 18px;">Ever wondered what your Telegram history says about you?</p>
<p style="font-size:16px;line-height:1.75;color:#D5DEE8;margin:0 0 22px;">It’s time to discover your identity.</p>
<p style="font-size:15px;line-height:1.7;color:#AAB8C7;margin:0 0 8px;">No long speeches. No big promises.</p>
<p style="font-size:15px;line-height:1.7;color:#AAB8C7;margin:0 0 26px;">Just a new journey, and we’d love to have you along for it.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#3298F0" style="border-radius:10px;"><a href="https://t.me/Tonbytbot?start=ref_840031222" style="display:block;padding:16px 20px;color:#FFFFFF;text-decoration:none;font-size:16px;font-weight:bold;">Discover your TONBYT identity →</a></td></tr></table>
<p style="font-size:17px;font-weight:bold;color:#6AAAD8;text-align:center;margin:28px 0 12px;">Welcome aboard! 🚀</p>
</td></tr><tr><td align="center" style="padding:20px 24px;border-top:1px solid #344454;"><p style="font-size:12px;color:#8795A4;margin:0;">TONBYT · Your Telegram journey, your identity.</p></td></tr>
</table></td></tr></table></body></html>`;
const EMAIL_TEMPLATES = [{id:"tonbyt-welcome",label:"TONBYT — Welcome",name:"TONBYT Welcome",subject:"👀 Well, well, well... Something new is happening on Telegram.",html:TONBYT_WELCOME_HTML}];

function detectCsvDelimiter(input:string):string {
 const sample=input.split(/\r?\n/).filter(line=>line.trim()).slice(0,8),candidates=[",",";","\t","|"];
 const score=(delimiter:string)=>sample.reduce((total,line)=>{let quoted=false,count=0;for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'){if(quoted&&line[i+1]==='"')i++;else quoted=!quoted;}else if(ch===delimiter&&!quoted)count++;}return total+count;},0);
 const ranked=candidates.map(delimiter=>({delimiter,value:score(delimiter)})).sort((a,b)=>b.value-a.value);
 return ranked[0]?.value?ranked[0].delimiter:",";
}
function parseUploadCsv(input:string):string[][] {
 const delimiter=detectCsvDelimiter(input),rows:string[][]=[];let row:string[]=[];let field="";let quoted=false;
 for(let i=0;i<input.length;i++){const ch=input[i];
  if(quoted){if(ch==='"'&&input[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}
  else if(ch==='"'&&field.length===0)quoted=true;
  else if(ch===delimiter){row.push(field);field="";}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&input[i+1]==="\n")i++;row.push(field);field="";if(row.some(v=>v.trim()))rows.push(row);row=[];}
  else field+=ch;
 }
 if(quoted)throw new Error("CSV contains an unclosed quoted field.");
 row.push(field);if(row.some(v=>v.trim()))rows.push(row);return rows;
}
const EMAIL_PATTERN=/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/i;
function normaliseColumn(value:string):string{return value.trim().toLowerCase().replace(/[\uFEFF]/g,"").replace(/[\s_-]+/g," ").replace(/[^a-z0-9 ]/g,"").trim();}
function extractCsvContacts(rows:string[][]):{email:string;firstName:string}[] {
 if(!rows.length)return [];
 const first=rows[0].map(normaliseColumn);
 const emailColumn=first.findIndex(value=>value.includes("email")||["mail","e mail"].includes(value));
 const nameColumn=first.findIndex(value=>["first name","firstname","name","full name","contact name","subscriber name"].includes(value));
 const firstRowHasEmail=rows[0].some(value=>EMAIL_PATTERN.test(value.trim()));
 const headerWords=["name","phone","wallet","username","date","status","verified","first name","last name","email"];
 const hasHeader=emailColumn>=0||nameColumn>=0||(!firstRowHasEmail&&first.some(value=>headerWords.includes(value)));
 return (hasHeader?rows.slice(1):rows).map(values=>{
  let email=emailColumn>=0?(values[emailColumn]??"").trim():"";
  if(!EMAIL_PATTERN.test(email))email=(values.find(value=>EMAIL_PATTERN.test(value.trim()))??"").trim();
  return {email,firstName:nameColumn>=0?(values[nameColumn]??"").trim():""};
 });
}


type Contact={id:string;email:string;first_name:string|null;status:string;consent_source:string;consent_at:string};
type Campaign={id:string;name:string;subject:string;status:string;total_count:number;sent_count:number;sent_live_count?:number;processed_count?:number;delivered_count:number;actual_delivered_count:number;failed_count:number;failed_live_count?:number;open_count:number;unique_open_count:number;click_count:number;unique_click_count:number;queued_count:number;created_at:string};
export function EmailBroadcastPanel({token}:{token:string}){
 const headers=useMemo(()=>({Authorization:"Bearer "+token,"Content-Type":"application/json"}),[token]);
 const [overview,setOverview]=useState<any>(null),[contacts,setContacts]=useState<Contact[]>([]),[campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [contact,setContact]=useState({email:"",firstName:"",consentSource:"TONBYT website signup",confirmedConsent:false});
 const [selectedTemplate,setSelectedTemplate]=useState("tonbyt-welcome");
 const [previewOpen,setPreviewOpen]=useState(false),[previewViewport,setPreviewViewport]=useState<"desktop"|"mobile">("desktop");
 const [draft,setDraft]=useState({name:EMAIL_TEMPLATES[0].name,subject:EMAIL_TEMPLATES[0].subject,html:EMAIL_TEMPLATES[0].html});
 const previewHtml=useMemo(()=>{const footer='<hr style="border:0;border-top:1px solid #ddd;margin:28px 0"><p style="font:12px Arial;color:#666">You are receiving this email because you opted in to TONBYT updates. <a href="https://tonbyt.xyz/unsubscribe-preview">Unsubscribe</a></p>';return /<\/body>/i.test(draft.html)?draft.html.replace(/<\/body>/i,footer+"</body>"):draft.html+footer;},[draft.html]);
 const chooseTemplate=(id:string)=>{const template=EMAIL_TEMPLATES.find(item=>item.id===id);setSelectedTemplate(id);if(template)setDraft({name:template.name,subject:template.subject,html:template.html});};
 const [lastRate,setLastRate]=useState(0),[csvFile,setCsvFile]=useState<File|null>(null),[importConsent,setImportConsent]=useState(false),[importSource,setImportSource]=useState("TONBYT opted-in mailing list"),[importSummary,setImportSummary]=useState(""),[importProgress,setImportProgress]=useState({done:0,total:0}),[resumeAvailable,setResumeAvailable]=useState(false);
 const call=useCallback(async(path:string,method="GET",body?:any)=>{const r=await fetch(API+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error??"Request failed.");return d;},[headers]);
 const load=useCallback(async()=>{setLoading(true);try{const [o,c,p]=await Promise.all([call("/api/email-broadcast/overview"),call("/api/email-broadcast/contacts"),call("/api/email-broadcast/campaigns")]);setOverview(o);setContacts(c.contacts??[]);setCampaigns(p.campaigns??[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load Email Centre.");}finally{setLoading(false);}},[call]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(!campaigns.some(c=>c.status==="sending"))return;const timer=window.setInterval(()=>{void load();},5000);return()=>window.clearInterval(timer);},[campaigns,load]);
 const run=async(key:string,fn:()=>Promise<any>,message:string|((result:any)=>string))=>{setBusy(key);setError("");setNotice("");try{const result=await fn();setNotice(typeof message==="function"?message(result):message);await load();return result;}catch(e){setError(e instanceof Error?e.message:"Action failed.");return null;}finally{setBusy("");}};
 const addContact=(e:React.FormEvent)=>{e.preventDefault();void run("contact",()=>call("/api/email-broadcast/contacts","POST",contact),"Contact added with consent record.");};
 const importContacts=async(e:React.FormEvent)=>{
 e.preventDefault();if(!csvFile||!importConsent)return;
 const completed=await run("import",async()=>{
  if(csvFile.size>10_000_000)throw new Error("CSV files must be smaller than 10 MB.");
  const rows=parseUploadCsv((await csvFile.text()).replace(/^\uFEFF/,""));
  if(!rows.length)throw new Error("This CSV file appears to be empty. Please choose a file containing contact data.");
  const records=extractCsvContacts(rows);
  if(!records.length||!records.some(record=>record.email))throw new Error("I couldn't find any email addresses in this file. The importer accepts different headers and column layouts, but the CSV still needs to contain email addresses.");
  if(records.length>100_000)throw new Error("A single import can contain up to 100,000 data rows.");
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await csvFile.arrayBuffer()))).map(value=>value.toString(16).padStart(2,"0")).join("");const key="tonbyt-email-import-session";let session:any=null;
  try{session=JSON.parse(localStorage.getItem(key)??"null");}catch{session=null;}
  const canResume=session&&session.fileName===csvFile.name&&session.fileSize===csvFile.size&&session.totalRows===records.length&&session.consentSource===importSource&&session.fingerprint===fingerprint;
  if(!canResume){
   const started=await call("/api/email-broadcast/contacts/import/start","POST",{fileName:csvFile.name,fileSize:csvFile.size,totalRows:records.length,consentSource:importSource,confirmedConsent:importConsent});
   session={importId:started.importId,fileName:csvFile.name,fileSize:csvFile.size,totalRows:records.length,consentSource:importSource,fingerprint};
   localStorage.setItem(key,JSON.stringify(session));
  }
  const state=await call("/api/email-broadcast/contacts/import/"+session.importId+"/batches");
  const completed=new Set<number>(state.batches??[]);const chunkSize=250;const total=Math.ceil(records.length/chunkSize);
  setImportProgress({done:completed.size,total});
  for(let batchIndex=0;batchIndex<total;batchIndex++){
   if(completed.has(batchIndex))continue;
   const contacts=records.slice(batchIndex*chunkSize,(batchIndex+1)*chunkSize);
   let lastError:any=null;
   for(let attempt=0;attempt<3;attempt++){
    try{await call("/api/email-broadcast/contacts/import/"+session.importId+"/chunk","POST",{batchIndex,contacts});lastError=null;break;}
    catch(error){lastError=error;if(attempt<2)await new Promise(resolve=>window.setTimeout(resolve,800*(attempt+1)));}
   }
   if(lastError)throw new Error("Upload paused at batch "+(batchIndex+1)+" of "+total+". Select the same file again and resume. "+(lastError instanceof Error?lastError.message:""));
   completed.add(batchIndex);setImportProgress({done:completed.size,total});
  }
  const result=await call("/api/email-broadcast/contacts/import/"+session.importId+"/complete","POST",{});
  localStorage.removeItem(key);return result;
 },(r:any)=>`Import complete: ${Number(r.imported??0).toLocaleString()} added, ${Number(r.duplicates??0).toLocaleString()} duplicates skipped, ${Number(r.invalid??0).toLocaleString()} invalid.`);
 if(completed){setCsvFile(null);setImportConsent(false);setResumeAvailable(false);}
};
 const createCampaign=(e:React.FormEvent)=>{e.preventDefault();void run("campaign",()=>call("/api/email-broadcast/campaigns","POST",draft),"Campaign draft created and audience snapshot saved.");};
 const sendBatch=(campaign:Campaign)=>void run("send-"+campaign.id,()=>call("/api/email-broadcast/campaigns/"+campaign.id+"/send-batch","POST",{}),(r:any)=>"Campaign started automatically: "+Number(r.remaining??0).toLocaleString()+" recipients queued. TONBYT will continue until completion.");
 const pause=(campaign:Campaign)=>void run("pause-"+campaign.id,()=>call("/api/email-broadcast/campaigns/"+campaign.id+"/pause","POST",{}),"Campaign paused.");
 const resume=(campaign:Campaign)=>void run("resume-"+campaign.id,()=>call("/api/email-broadcast/campaigns/"+campaign.id+"/resume","POST",{}),"Campaign resumed.");
 const pct=(c:Campaign)=>c.total_count?Math.min(100,Math.round(((c.processed_count??(c.sent_count+c.failed_count))/c.total_count)*100)):0;
 if(loading&&!overview)return <section data-admin-section="email" className="email-panel"><p>Loading Email Centre…</p></section>;
 return <section data-admin-section="email" className="email-panel">
  <div className="email-hero"><div><p className="eyebrow">OWNER ONLY · RESEND</p><h2>Email Centre</h2><p>Manage opted-in contacts, campaigns and delivery health.</p></div><span className={"email-live "+(overview?.configured?"on":"")}>{overview?.configured?"SENDING API CONNECTED":"API KEY MISSING"}</span></div>
  {error&&<p className="email-alert error">{error}</p>}{notice&&<p className="email-alert">{notice}</p>}
  <div className="email-stats">
   {[["Contacts",overview?.contacts??0],["Active subscribers",overview?.activeContacts??0],["Campaigns",overview?.campaigns??0],["Queued",overview?.queued??0],["Sent",overview?.sent??0],["Delivered",overview?.delivered??0],["Failed",overview?.failed??0],["Unique opens",overview?.opened??0],["Unique clicks",overview?.clicked??0]].map(([label,value])=><article key={String(label)}><span>{label}</span><strong>{Number(value).toLocaleString()}</strong></article>)}
  </div>
  {lastRate>0&&<p className="email-note">Most recent batch speed: approximately {lastRate} emails/minute. Batch size is capped at 10 recipients.</p>}
  <div className="email-grid">
   <section className="email-card"><header><div><p className="eyebrow">AUDIENCE IMPORT</p><h3>Import email addresses</h3><p>Upload a CSV file in almost any column layout. We’ll scan its contents to find email addresses, with or without a header row.</p></div></header>
    <form onSubmit={importContacts} className="email-form"><label>CSV file<input type="file" accept=".csv,text/csv" onChange={e=>{const file=e.target.files?.[0]??null;setCsvFile(file);setImportSummary("");let saved:any=null;try{saved=JSON.parse(localStorage.getItem("tonbyt-email-import-session")??"null");}catch{}setResumeAvailable(Boolean(file&&saved&&saved.fileName===file.name&&saved.fileSize===file.size));}}/></label><label>Consent source<input required value={importSource} onChange={e=>setImportSource(e.target.value)}/></label><label className="email-consent"><input type="checkbox" checked={importConsent} onChange={e=>setImportConsent(e.target.checked)}/> I confirm every address in this file explicitly opted in to TONBYT email updates.</label><button disabled={busy==="import"||!csvFile||!importConsent||!importSource.trim()}>{busy==="import"?"Importing…":"Import contacts"}</button></form>
    <p className="email-note">{csvFile&&<span className="email-upload-meta">{csvFile.name} · {(csvFile.size/1024/1024).toFixed(2)} MB</span>}{resumeAvailable&&<strong className="email-upload-resume">An unfinished import for this file was found. It will resume from the last completed batch.</strong>}{busy==="import"&&<div className="email-upload-progress"><div><span>Uploading contacts</span><strong>{importProgress.total?Math.round(importProgress.done/importProgress.total*100):0}%</strong></div><i><b style={{width:(importProgress.total?importProgress.done/importProgress.total*100:0)+"%"}}/></i><small>{importProgress.done.toLocaleString()} of {importProgress.total.toLocaleString()} batches completed</small></div>}Maximum 10 MB and 100,000 contacts per file. Uploads in resumable batches of 250. Duplicate addresses are skipped. Importing never sends an email.</p>
   </section>

   <section className="email-card"><header><div><p className="eyebrow">AUDIENCE</p><h3>Add opted-in contact</h3><p>Only add people who have explicitly agreed to receive TONBYT email updates.</p></div></header>
    <form onSubmit={addContact} className="email-form"><label>Email address<input type="email" required value={contact.email} onChange={e=>setContact(x=>({...x,email:e.target.value}))}/></label><label>First name (optional)<input value={contact.firstName} onChange={e=>setContact(x=>({...x,firstName:e.target.value}))}/></label><label>Consent source<input required value={contact.consentSource} onChange={e=>setContact(x=>({...x,consentSource:e.target.value}))}/></label><label className="email-consent"><input type="checkbox" checked={contact.confirmedConsent} onChange={e=>setContact(x=>({...x,confirmedConsent:e.target.checked}))}/> I confirm this person explicitly opted in to TONBYT email updates.</label><button disabled={busy==="contact"||!contact.email.includes("@")||!contact.consentSource.trim()||!contact.confirmedConsent}>{busy==="contact"?"Adding…":"Add contact"}</button></form>
    <p className="email-note">Unsubscribed, bounced and complained addresses are excluded from future campaigns.</p>
   </section>
   <section className="email-card"><header><div><p className="eyebrow">CAMPAIGN BUILDER</p><h3>Create broadcast</h3><p>New campaigns start as drafts. Audience is captured when the draft is created.</p></div></header>
    <form onSubmit={createCampaign} className="email-form"><label>Saved email template<select value={selectedTemplate} onChange={e=>chooseTemplate(e.target.value)}>{EMAIL_TEMPLATES.map(template=><option key={template.id} value={template.id}>{template.label}</option>)}</select></label><label>Campaign name<input required minLength={3} maxLength={120} value={draft.name} onChange={e=>setDraft(x=>({...x,name:e.target.value}))}/></label><label>Email subject<input required minLength={3} maxLength={180} value={draft.subject} onChange={e=>setDraft(x=>({...x,subject:e.target.value}))}/></label><label>Email HTML<textarea required rows={8} value={draft.html} onChange={e=>setDraft(x=>({...x,html:e.target.value}))}/></label><div className="email-form-actions"><button type="button" className="email-secondary" onClick={()=>{setPreviewViewport("desktop");setPreviewOpen(true);}}>Preview email</button><button disabled={busy==="campaign"||!draft.name.trim()||!draft.subject.trim()||draft.html.trim().length<20}>{busy==="campaign"?"Saving…":"Save campaign draft"}</button></div></form>
    <p className="email-note">Sender: TONBYT &lt;updates@tonbyt.xyz&gt;. Start once. The queue processes recipients automatically and recovers temporary failures.</p>
   </section>
  </div>
  <section className="email-card"><header><div><p className="eyebrow">CAMPAIGN ACTIVITY</p><h3>Broadcasts</h3><p>Automatic sending continues in the background. Progress updates as each batch is processed.</p></div><button className="email-secondary" type="button" onClick={()=>void load()}>Refresh</button></header>
   <div className="email-campaign-list">{campaigns.map(c=><article className="email-campaign" key={c.id}>
    <div className="email-campaign-head"><div><strong>{c.name}</strong><small>{c.subject} · {new Date(c.created_at.includes("T")?c.created_at:c.created_at.replace(" ","T")+"Z").toLocaleString()}</small></div><span className={"email-status "+c.status}>{c.status}</span></div>
    <div className="email-progress"><i style={{width:pct(c)+"%"}}/></div>
    <div className="email-counts"><span>{c.sent_live_count??c.sent_count??0} sent</span><span>{c.actual_delivered_count??0} delivered</span><span>{c.failed_live_count??c.failed_count??0} failed</span><span>{c.queued_count??0} remaining</span><span>{c.unique_open_count??0} opens</span><span>{c.unique_click_count??0} clicks</span></div>
    <div className="email-actions">{c.status==="draft"&&<button disabled={Boolean(busy)} onClick={()=>sendBatch(c)}>{busy==="send-"+c.id?"Sending batch…":"Send campaign automatically"}</button>}{c.status==="sending"&&<button className="email-secondary" disabled={Boolean(busy)} onClick={()=>pause(c)}>Pause</button>}{c.status==="paused"&&<button className="email-secondary" disabled={Boolean(busy)} onClick={()=>resume(c)}>Resume</button>}</div>
   </article>)}{!campaigns.length&&<p className="email-empty">No campaigns yet. Create your first draft above.</p>}</div>
  </section>
  <section className="email-card"><header><div><p className="eyebrow">CONTACTS</p><h3>Recent subscribers</h3></div><span className="email-count">{contacts.length} shown</span></header>
   <div className="email-table-wrap"><table><thead><tr><th>EMAIL</th><th>NAME</th><th>STATUS</th><th>CONSENT SOURCE</th></tr></thead><tbody>{contacts.slice(0,100).map(c=><tr key={c.id}><td>{c.email}</td><td>{c.first_name??"—"}</td><td><span className={"email-status "+c.status}>{c.status}</span></td><td>{c.consent_source}</td></tr>)}{!contacts.length&&<tr><td colSpan={4} className="email-empty">No contacts added yet.</td></tr>}</tbody></table></div>
  </section>
  <p className="email-note">Open tracking is approximate because some email providers prefetch or block tracking pixels. Delivered means the recipient's mail server accepted the message, not that it reached the inbox.</p>
  {previewOpen&&<div className="email-preview-backdrop"><section className="email-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="email-preview-title"><header><div><p className="eyebrow">LIVE CAMPAIGN PREVIEW</p><h3 id="email-preview-title">{draft.name||"Untitled campaign"}</h3><p><strong>From:</strong> TONBYT &lt;updates@tonbyt.xyz&gt;</p><p><strong>Subject:</strong> {draft.subject||"No subject yet"}</p></div><button type="button" className="email-secondary" onClick={()=>setPreviewOpen(false)}>Close preview</button></header><div className="email-preview-toolbar"><span>Preview width</span><button type="button" className={previewViewport==="desktop"?"active":""} onClick={()=>setPreviewViewport("desktop")}>Desktop</button><button type="button" className={previewViewport==="mobile"?"active":""} onClick={()=>setPreviewViewport("mobile")}>Mobile</button></div><div className={"email-preview-frame "+previewViewport}><iframe title="Rendered TONBYT campaign email" srcDoc={previewHtml} sandbox="" /></div><p className="email-note">This preview includes the unsubscribe footer added when sending. External images may need an internet connection to display.</p></section></div>}
 </section>;
}
