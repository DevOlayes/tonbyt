import React,{useCallback,useEffect,useMemo,useState} from "react";
import "./email.css";
const API=import.meta.env.VITE_API_BASE_URL??"";
type Contact={id:string;email:string;first_name:string|null;status:string;consent_source:string;consent_at:string};
type Campaign={id:string;name:string;subject:string;status:string;total_count:number;sent_count:number;delivered_count:number;actual_delivered_count:number;failed_count:number;open_count:number;unique_open_count:number;click_count:number;unique_click_count:number;queued_count:number;created_at:string};
export function EmailBroadcastPanel({token}:{token:string}){
 const headers=useMemo(()=>({Authorization:"Bearer "+token,"Content-Type":"application/json"}),[token]);
 const [overview,setOverview]=useState<any>(null),[contacts,setContacts]=useState<Contact[]>([]),[campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [contact,setContact]=useState({email:"",firstName:"",consentSource:"TONBYT website signup",confirmedConsent:false});
 const [draft,setDraft]=useState({name:"",subject:"",html:"<h1>Hello from TONBYT</h1><p>Write your update here.</p>"});
 const [lastRate,setLastRate]=useState(0),[csvFile,setCsvFile]=useState<File|null>(null),[importConsent,setImportConsent]=useState(false),[importSource,setImportSource]=useState("TONBYT opted-in mailing list"),[importSummary,setImportSummary]=useState("");
 const call=useCallback(async(path:string,method="GET",body?:any)=>{const r=await fetch(API+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error??"Request failed.");return d;},[headers]);
 const load=useCallback(async()=>{setLoading(true);try{const [o,c,p]=await Promise.all([call("/api/email-broadcast/overview"),call("/api/email-broadcast/contacts"),call("/api/email-broadcast/campaigns")]);setOverview(o);setContacts(c.contacts??[]);setCampaigns(p.campaigns??[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load Email Centre.");}finally{setLoading(false);}},[call]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(!campaigns.some(c=>c.status==="sending"))return;const timer=window.setInterval(()=>{void load();},5000);return()=>window.clearInterval(timer);},[campaigns,load]);
 const run=async(key:string,fn:()=>Promise<any>,message:string|((result:any)=>string))=>{setBusy(key);setError("");setNotice("");try{const result=await fn();setNotice(typeof message==="function"?message(result):message);await load();return result;}catch(e){setError(e instanceof Error?e.message:"Action failed.");return null;}finally{setBusy("");}};
 const addContact=(e:React.FormEvent)=>{e.preventDefault();void run("contact",()=>call("/api/email-broadcast/contacts","POST",contact),"Contact added with consent record.");};
 const importContacts=async(e:React.FormEvent)=>{e.preventDefault();if(!csvFile||!importConsent)return;await run("import",async()=>{const csv=await csvFile.text();return call("/api/email-broadcast/contacts/import","POST",{csv,consentSource:importSource,confirmedConsent:importConsent});},(r:any)=>`Import complete: ${r.imported} added, ${r.duplicates} duplicates skipped, ${r.invalid} invalid.`);setCsvFile(null);setImportConsent(false);setImportSummary("");};
 const createCampaign=(e:React.FormEvent)=>{e.preventDefault();void run("campaign",()=>call("/api/email-broadcast/campaigns","POST",draft),"Campaign draft created and audience snapshot saved.");};
 const sendBatch=(campaign:Campaign)=>void run("send-"+campaign.id,()=>call("/api/email-broadcast/campaigns/"+campaign.id+"/send-batch","POST",{}),(r:any)=>"Campaign started automatically: "+Number(r.remaining??0).toLocaleString()+" recipients queued. TONBYT will continue until completion.");
 const pause=(campaign:Campaign)=>void run("pause-"+campaign.id,()=>call("/api/email-broadcast/campaigns/"+campaign.id+"/pause","POST",{}),"Campaign paused.");
 const resume=(campaign:Campaign)=>void run("resume-"+campaign.id,()=>call("/api/email-broadcast/campaigns/"+campaign.id+"/resume","POST",{}),"Campaign resumed.");
 const pct=(c:Campaign)=>c.total_count?Math.min(100,Math.round(((c.sent_count+c.failed_count)/c.total_count)*100)):0;
 if(loading&&!overview)return <section data-admin-section="email" className="email-panel"><p>Loading Email Centre…</p></section>;
 return <section data-admin-section="email" className="email-panel">
  <div className="email-hero"><div><p className="eyebrow">OWNER ONLY · RESEND</p><h2>Email Centre</h2><p>Manage opted-in contacts, campaigns and delivery health.</p></div><span className={"email-live "+(overview?.configured?"on":"")}>{overview?.configured?"SENDING API CONNECTED":"API KEY MISSING"}</span></div>
  {error&&<p className="email-alert error">{error}</p>}{notice&&<p className="email-alert">{notice}</p>}
  <div className="email-stats">
   {[["Contacts",overview?.contacts??0],["Active subscribers",overview?.activeContacts??0],["Campaigns",overview?.campaigns??0],["Queued",overview?.queued??0],["Sent",overview?.sent??0],["Delivered",overview?.delivered??0],["Failed",overview?.failed??0],["Unique opens",overview?.opened??0],["Unique clicks",overview?.clicked??0]].map(([label,value])=><article key={String(label)}><span>{label}</span><strong>{Number(value).toLocaleString()}</strong></article>)}
  </div>
  {lastRate>0&&<p className="email-note">Most recent batch speed: approximately {lastRate} emails/minute. Batch size is capped at 10 recipients.</p>}
  <div className="email-grid">
   <section className="email-card"><header><div><p className="eyebrow">AUDIENCE IMPORT</p><h3>Import email addresses</h3><p>Upload a CSV file. Use an <strong>email</strong> column and an optional <strong>first_name</strong> column.</p></div></header>
    <form onSubmit={importContacts} className="email-form"><label>CSV file<input type="file" accept=".csv,text/csv" onChange={e=>{setCsvFile(e.target.files?.[0]??null);setImportSummary("");}}/></label><label>Consent source<input required value={importSource} onChange={e=>setImportSource(e.target.value)}/></label><label className="email-consent"><input type="checkbox" checked={importConsent} onChange={e=>setImportConsent(e.target.checked)}/> I confirm every address in this file explicitly opted in to TONBYT email updates.</label><button disabled={busy==="import"||!csvFile||!importConsent||!importSource.trim()}>{busy==="import"?"Importing…":"Import contacts"}</button></form>
    <p className="email-note">Maximum 5,000 contacts and 2 MB per file. Duplicate addresses are skipped. Invalid addresses are reported. Importing never sends an email.</p>
   </section>

   <section className="email-card"><header><div><p className="eyebrow">AUDIENCE</p><h3>Add opted-in contact</h3><p>Only add people who have explicitly agreed to receive TONBYT email updates.</p></div></header>
    <form onSubmit={addContact} className="email-form"><label>Email address<input type="email" required value={contact.email} onChange={e=>setContact(x=>({...x,email:e.target.value}))}/></label><label>First name (optional)<input value={contact.firstName} onChange={e=>setContact(x=>({...x,firstName:e.target.value}))}/></label><label>Consent source<input required value={contact.consentSource} onChange={e=>setContact(x=>({...x,consentSource:e.target.value}))}/></label><label className="email-consent"><input type="checkbox" checked={contact.confirmedConsent} onChange={e=>setContact(x=>({...x,confirmedConsent:e.target.checked}))}/> I confirm this person explicitly opted in to TONBYT email updates.</label><button disabled={busy==="contact"||!contact.email.includes("@")||!contact.consentSource.trim()||!contact.confirmedConsent}>{busy==="contact"?"Adding…":"Add contact"}</button></form>
    <p className="email-note">Unsubscribed, bounced and complained addresses are excluded from future campaigns.</p>
   </section>
   <section className="email-card"><header><div><p className="eyebrow">CAMPAIGN BUILDER</p><h3>Create broadcast</h3><p>New campaigns start as drafts. Audience is captured when the draft is created.</p></div></header>
    <form onSubmit={createCampaign} className="email-form"><label>Campaign name<input required minLength={3} maxLength={120} value={draft.name} onChange={e=>setDraft(x=>({...x,name:e.target.value}))}/></label><label>Email subject<input required minLength={3} maxLength={180} value={draft.subject} onChange={e=>setDraft(x=>({...x,subject:e.target.value}))}/></label><label>Email HTML<textarea required rows={8} value={draft.html} onChange={e=>setDraft(x=>({...x,html:e.target.value}))}/></label><button disabled={busy==="campaign"||!draft.name.trim()||!draft.subject.trim()||draft.html.trim().length<20}>{busy==="campaign"?"Saving…":"Save campaign draft"}</button></form>
    <p className="email-note">Sender: TONBYT &lt;updates@tonbyt.xyz&gt;. Start once. The queue processes recipients automatically and recovers temporary failures.</p>
   </section>
  </div>
  <section className="email-card"><header><div><p className="eyebrow">CAMPAIGN ACTIVITY</p><h3>Broadcasts</h3><p>Automatic sending continues in the background. Progress updates as each batch is processed.</p></div><button className="email-secondary" type="button" onClick={()=>void load()}>Refresh</button></header>
   <div className="email-campaign-list">{campaigns.map(c=><article className="email-campaign" key={c.id}>
    <div className="email-campaign-head"><div><strong>{c.name}</strong><small>{c.subject} · {new Date(c.created_at.includes("T")?c.created_at:c.created_at.replace(" ","T")+"Z").toLocaleString()}</small></div><span className={"email-status "+c.status}>{c.status}</span></div>
    <div className="email-progress"><i style={{width:pct(c)+"%"}}/></div>
    <div className="email-counts"><span>{c.sent_count??0} sent</span><span>{c.actual_delivered_count??0} delivered</span><span>{c.failed_count??0} failed</span><span>{c.queued_count??0} remaining</span><span>{c.unique_open_count??0} opens</span><span>{c.unique_click_count??0} clicks</span></div>
    <div className="email-actions">{(c.status==="draft"||c.status==="sending")&&<button disabled={Boolean(busy)} onClick={()=>sendBatch(c)}>{busy==="send-"+c.id?"Sending batch…":"Send campaign automatically"}</button>}{c.status==="sending"&&<button className="email-secondary" disabled={Boolean(busy)} onClick={()=>pause(c)}>Pause</button>}{c.status==="paused"&&<button className="email-secondary" disabled={Boolean(busy)} onClick={()=>resume(c)}>Resume</button>}</div>
   </article>)}{!campaigns.length&&<p className="email-empty">No campaigns yet. Create your first draft above.</p>}</div>
  </section>
  <section className="email-card"><header><div><p className="eyebrow">CONTACTS</p><h3>Recent subscribers</h3></div><span className="email-count">{contacts.length} shown</span></header>
   <div className="email-table-wrap"><table><thead><tr><th>EMAIL</th><th>NAME</th><th>STATUS</th><th>CONSENT SOURCE</th></tr></thead><tbody>{contacts.slice(0,100).map(c=><tr key={c.id}><td>{c.email}</td><td>{c.first_name??"—"}</td><td><span className={"email-status "+c.status}>{c.status}</span></td><td>{c.consent_source}</td></tr>)}{!contacts.length&&<tr><td colSpan={4} className="email-empty">No contacts added yet.</td></tr>}</tbody></table></div>
  </section>
  <p className="email-note">Open tracking is approximate because some email providers prefetch or block tracking pixels. Delivered means the recipient's mail server accepted the message, not that it reached the inbox.</p>
 </section>;
}
