import React, { useEffect, useMemo, useState } from "react";
import ReactDOM from "react-dom/client";
import { Activity, ArrowUpRight, BarChart3, Check, ChevronRight, CircleAlert, Clock3, FileImage, FolderOpen, ImagePlus, Layers3, Link2, LogOut, MessageSquareText, Plus, RefreshCw, Send, Settings2, ShieldCheck, Sparkles, Users, WandSparkles, X } from "lucide-react";
import "./style.css";

const API = "";
const SESSION_KEY = "tonbyt_admin_session";
type Group = {id:string;name:string;url:string;category:string;member_count:number|null;promotion_status:string;posting_identity:string;notes:string|null};
type Template = {id:string;title:string;body:string;links_json:string;tone:string};
type Asset = {id:string;filename:string;mime_type:string;byte_size:number;alt_text:string|null;previewUrl?:string};
type Campaign = {id:string;title:string;objective:string;status:string;variant_count:number;destination_count:number;created_at:string};
type Variant = {id:string;variant_number:number;title:string;body:string;cta:string|null;link_url:string|null;asset_id:string|null;angle:string};
type Destination = {id:string;destination_type:string;group_id:string|null;page_id:string|null;variant_id:string;status:string;scheduled_for:string|null;group_name:string|null;group_url:string|null;page_name:string|null;variant_number:number;title:string;body:string;link_url:string|null;asset_id:string|null;last_error:string|null};
type Page = {page_id:string;page_name:string;category:string|null};
type Detail = {campaign:any;variants:Variant[];destinations:Destination[]};
const nav = [{id:"overview",label:"Overview",icon:BarChart3},{id:"groups",label:"Group library",icon:Users},{id:"content",label:"Content studio",icon:WandSparkles},{id:"campaigns",label:"Campaigns",icon:Layers3},{id:"analytics",label:"Analytics",icon:BarChart3},{id:"assets",label:"Media library",icon:ImagePlus},{id:"connections",label:"Connections",icon:Link2}];

async function api(path:string,token:string,init:RequestInit={}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization","Bearer "+token);
  if(init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type","application/json");
  const response = await fetch(API+"/api/facebook-campaign"+path,{...init,headers});
  const data = await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error || "Request failed ("+response.status+").");
  return data;
}
function App(){
  const [token,setToken]=useState(sessionStorage.getItem(SESSION_KEY)||"");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [admin,setAdmin]=useState<{email:string;role:string}|null>(null);
  const [section,setSection]=useState("overview");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [overview,setOverview]=useState<any>({});
  const [groups,setGroups]=useState<Group[]>([]);
  const [templates,setTemplates]=useState<Template[]>([]);
  const [assets,setAssets]=useState<Asset[]>([]);
  const [campaigns,setCampaigns]=useState<Campaign[]>([]);
  const [meta,setMeta]=useState<{configured:boolean;connected:boolean;account?:any;pages:Page[]}>({configured:false,connected:false,pages:[]});
  const [query,setQuery]=useState("");
  const [groupDraft,setGroupDraft]=useState({name:"",url:"",category:"Crypto & Web3",promotionStatus:"unknown",postingIdentity:"profile",notes:""});
  const [groupImport,setGroupImport]=useState("");
  const [templateDraft,setTemplateDraft]=useState({title:"",body:"",links:"",tone:"Natural"});
  const [campaignDraft,setCampaignDraft]=useState({title:"TONBYT community introduction",objective:"Introduce TONBYT to relevant communities and invite interested people to explore the project.",sourceText:"",links:""});
  const [selectedTemplates,setSelectedTemplates]=useState<string[]>([]);
  const [selectedAssets,setSelectedAssets]=useState<string[]>([]);
  const [campaignAssets,setCampaignAssets]=useState<Asset[]>([]);
  const [campaignTemplates,setCampaignTemplates]=useState<Template[]>([]);
  const [selectedCampaign,setSelectedCampaign]=useState("");
  const [detail,setDetail]=useState<Detail|null>(null);
  const [analyticsCampaign,setAnalyticsCampaign]=useState("");
  const [analyticsData,setAnalyticsData]=useState<any|null>(null);
  const [editingVariant,setEditingVariant]=useState("");
  const [variantDraft,setVariantDraft]=useState({title:"",body:"",cta:"",linkUrl:""});
  const [selectedGroups,setSelectedGroups]=useState<string[]>([]);
  const [selectedPage,setSelectedPage]=useState("");
  const [scheduleAt,setScheduleAt]=useState("");
  const [imagePrompt,setImagePrompt]=useState("");
  const [prepared,setPrepared]=useState<{destinationId:string;groupUrl:string;message:string;postingIdentity:string}|null>(null);
  const [postUrl,setPostUrl]=useState("");
  const [queueIds,setQueueIds]=useState<string[]>([]);
  const [queueIndex,setQueueIndex]=useState(0);
  const [queueActive,setQueueActive]=useState(false);
  const [mobileNav,setMobileNav]=useState(false);

  const refresh=async(session=token)=>{
    const [o,g,t,a,c,m]=await Promise.all([
      api("/overview",session),api("/groups",session),api("/templates",session),api("/assets",session),api("/campaigns",session),api("/meta/status",session)
    ]);
    setOverview(o);setGroups(g.groups||[]);setTemplates(t.templates||[]);setCampaigns(c.campaigns||[]);setMeta(m);
    const list:Asset[]=[];
    for(const item of a.assets||[]){
      const response=await fetch(API+"/api/facebook-campaign/assets/"+item.id+"/file",{headers:{Authorization:"Bearer "+session}});
      if(response.ok){const blob=await response.blob();list.push({...item,previewUrl:URL.createObjectURL(blob)});}
      else list.push(item);
    }
    setAssets(list);
  };
  const loadDetail=async(id:string,session=token)=>{
    const d=await api("/campaigns/"+id,session);setDetail(d);setSelectedCampaign(id);
  };
  const loadAnalytics=async(id:string)=>{
    if(!id)throw new Error("Choose a campaign first.");
    const result=await api("/campaigns/"+id+"/analytics",token);setAnalyticsData(result);setAnalyticsCampaign(id);
  };
  useEffect(()=>{
    if(!token)return;
    let active=true;
    (async()=>{
      try{
        const me=await fetch(API+"/api/admin/me",{headers:{Authorization:"Bearer "+token}});
        const data=await me.json();
        if(!me.ok||data.admin?.role!=="owner")throw new Error("Sign in with the TONBYT owner account to access this workspace.");
        if(!active)return;setAdmin(data.admin);await refresh(token);
      }catch(e){if(!active)return;sessionStorage.removeItem(SESSION_KEY);setToken("");setAdmin(null);setError(e instanceof Error?e.message:"Unable to verify session.");}
    })();
    return()=>{active=false;};
  },[token]);
  useEffect(()=>()=>{assets.forEach(a=>a.previewUrl&&URL.revokeObjectURL(a.previewUrl));},[assets]);

  const filteredGroups=useMemo(()=>groups.filter(g=>(g.name+" "+g.category).toLowerCase().includes(query.toLowerCase())),[groups,query]);
  const permittedGroups=groups.filter(g=>g.promotion_status==="permitted");
  const activeNav=nav.find(n=>n.id===section)?.label||"Overview";
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(e instanceof Error?e.message:"Something went wrong.");}finally{setBusy(false);}};
  const editVariant=(variant:Variant)=>{
    setEditingVariant(variant.id);
    setVariantDraft({title:variant.title,body:variant.body,cta:variant.cta||"",linkUrl:variant.link_url||""});
  };
  const saveVariant=(variant:Variant)=>run(async()=>{
    if(!detail)throw new Error("Select a campaign first.");
    await api("/campaigns/"+detail.campaign.id+"/variants/"+variant.id,token,{method:"PATCH",body:JSON.stringify(variantDraft)});
    await loadDetail(detail.campaign.id);setEditingVariant("");setNotice("Campaign version updated.");
  });
  const login=async(e:React.FormEvent)=>{
    e.preventDefault();await run(async()=>{
      const response=await fetch(API+"/api/admin/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to sign in.");
      if(data.admin?.role!=="owner")throw new Error("This workspace is restricted to the TONBYT owner account.");
      sessionStorage.setItem(SESSION_KEY,data.token);setToken(data.token);setAdmin(data.admin);setPassword("");
    });
  };
  const logout=()=>{sessionStorage.removeItem(SESSION_KEY);setToken("");setAdmin(null);setDetail(null);};
  const addGroup=()=>run(async()=>{
    await api("/groups",token,{method:"POST",body:JSON.stringify(groupDraft)});setGroupDraft({name:"",url:"",category:"Crypto & Web3",promotionStatus:"unknown",postingIdentity:"profile",notes:""});await refresh();setNotice("Group added to your library.");
  });
  const importGroups=()=>run(async()=>{
    const rows=groupImport.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{
      const [name,url,category,promotionStatus]=line.split(",").map(x=>x.trim());
      return {name,url,category,promotionStatus:promotionStatus||"unknown"};
    });
    const result=await api("/groups/import",token,{method:"POST",body:JSON.stringify({groups:rows})});setGroupImport("");await refresh();setNotice(result.imported+" groups imported; "+result.skipped+" skipped.");
  });
  const updateGroup=async(group:Group,status:string)=>run(async()=>{
    await api("/groups/"+group.id,token,{method:"PATCH",body:JSON.stringify({promotionStatus:status,verified:true})});await refresh();setNotice("Group eligibility updated.");
  });
  const updateGroupIdentity=async(group:Group,identity:string)=>run(async()=>{
    await api("/groups/"+group.id,token,{method:"PATCH",body:JSON.stringify({postingIdentity:identity})});await refresh();setNotice("Group posting identity updated.");
  });
  const addTemplate=()=>run(async()=>{
    await api("/templates",token,{method:"POST",body:JSON.stringify({title:templateDraft.title,body:templateDraft.body,links:templateDraft.links.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),tone:templateDraft.tone})});
    setTemplateDraft({title:"",body:"",links:"",tone:"Natural"});await refresh();setNotice("Source template saved.");
  });
  const uploadAsset=(file?:File)=>run(async()=>{
    if(!file)return;const form=new FormData();form.set("file",file);const result=await api("/assets",token,{method:"POST",body:form});await refresh();setNotice("Image uploaded to your TONBYT media library.");
  });
  const analyzeAsset=(asset:Asset)=>run(async()=>{
    const result=await api("/assets/"+asset.id+"/analyze",token,{method:"POST"});await refresh();setNotice("Image analyzed: "+result.description.slice(0,160));
  });
  const generateImage=()=>run(async()=>{
    await api("/assets/generate",token,{method:"POST",body:JSON.stringify({prompt:imagePrompt})});setImagePrompt("");await refresh();setNotice("New visual generated and saved to your media library.");
  });
  const createCampaign=()=>run(async()=>{
    const created=await api("/campaigns",token,{method:"POST",body:JSON.stringify({title:campaignDraft.title,objective:campaignDraft.objective,sourceText:campaignDraft.sourceText,links:campaignDraft.links.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),templateIds:selectedTemplates,assetIds:selectedAssets})});
    const result=await api("/campaigns/"+created.id+"/generate",token,{method:"POST"});await refresh();await loadDetail(created.id);setSection("campaigns");setNotice("Campaign created with "+result.variants.length+" content versions.");
  });
  const assignGroups=()=>run(async()=>{
    if(!detail||!selectedGroups.length)throw new Error("Select at least one group.");
    const variants=detail.variants;if(!variants.length)throw new Error("Generate content versions first.");
    const destinations=selectedGroups.map((groupId,i)=>({type:"group",id:groupId,variantId:variants[i%variants.length].id}));
    const result=await api("/campaigns/"+detail.campaign.id+"/destinations",token,{method:"POST",body:JSON.stringify({destinations})});
    await loadDetail(detail.campaign.id);await refresh();setSelectedGroups([]);setNotice(result.added+" group destinations added; "+result.skipped+" skipped.");
  });
  const assignPage=()=>run(async()=>{
    if(!detail||!selectedPage)throw new Error("Choose a Facebook Page.");
    const variant=detail.variants[0];if(!variant)throw new Error("Generate content versions first.");
    const destinations=[{type:"page",id:selectedPage,variantId:variant.id,scheduledFor:scheduleAt?new Date(scheduleAt).toISOString():undefined}];
    const result=await api("/campaigns/"+detail.campaign.id+"/destinations",token,{method:"POST",body:JSON.stringify({destinations})});await loadDetail(detail.campaign.id);await refresh();setNotice(result.added?"Page destination added.":"Page destination already exists or was skipped.");
  });
  const prepareDestination=(destination:Destination)=>run(async()=>{
    const result=await api("/destinations/"+destination.id+"/publish",token,{method:"POST"});
    if(result.mode==="assisted"){setPrepared({destinationId:destination.id,groupUrl:result.groupUrl,message:result.message,postingIdentity:result.postingIdentity||"profile"});setPostUrl("");}
    else{await loadDetail(detail!.campaign.id);await refresh();setNotice("Facebook Page post published.");}
  });
  const prepareQueueItem=async(destinationId:string)=>{
    const result=await api("/destinations/"+destinationId+"/publish",token,{method:"POST"});
    if(result.mode!=="assisted")throw new Error("This queue only supports assisted Facebook group posts.");
    setPrepared({destinationId,groupUrl:result.groupUrl,message:result.message,postingIdentity:result.postingIdentity||"profile"});
    setPostUrl("");
  };
  const startGroupQueue=()=>run(async()=>{
    if(!detail)throw new Error("Select a campaign first.");
    const pending=detail.destinations.filter(d=>d.destination_type==="group"&&d.status!=="published").map(d=>d.id);
    if(!pending.length)throw new Error("There are no unpublished group posts in this campaign.");
    setQueueIds(pending);setQueueIndex(0);setQueueActive(true);
    sessionStorage.setItem("tonbyt_campaign_queue_"+detail.campaign.id,JSON.stringify({ids:pending,index:0}));
    await prepareQueueItem(pending[0]);
  });
  const confirmGroupPost=()=>run(async()=>{
    if(!prepared||!detail)return;
    await api("/destinations/"+prepared.destinationId+"/confirm",token,{method:"POST",body:JSON.stringify({postUrl})});
    await loadDetail(detail.campaign.id);await refresh();
    if(queueActive){
      const nextIndex=queueIndex+1;
      const nextId=queueIds[nextIndex];
      if(nextId){
        setQueueIndex(nextIndex);
        sessionStorage.setItem("tonbyt_campaign_queue_"+detail.campaign.id,JSON.stringify({ids:queueIds,index:nextIndex}));
        await prepareQueueItem(nextId);
        setNotice("Post confirmed. The next group is ready.");
      }else{
        setPrepared(null);setQueueActive(false);setQueueIds([]);setQueueIndex(0);
        sessionStorage.removeItem("tonbyt_campaign_queue_"+detail.campaign.id);
        setNotice("Campaign group queue completed.");
      }
    }else{
      setPrepared(null);setNotice("Group post marked as published.");
    }
  });
  const openPreparedGroup=()=>{
    if(!prepared)return;
    if(prepared.groupUrl)window.open(prepared.groupUrl,"_blank","noopener,noreferrer");
    navigator.clipboard?.writeText(prepared.message).then(()=>setNotice("Post copied. Facebook group opened in a new tab."),()=>setNotice("Facebook group opened. Use Copy post if clipboard access is unavailable."));
  };
  const scheduleDestination=(destination:Destination)=>run(async()=>{
    if(!scheduleAt)throw new Error("Choose a publishing time.");await api("/destinations/"+destination.id+"/schedule",token,{method:"POST",body:JSON.stringify({scheduledFor:new Date(scheduleAt).toISOString()})});await loadDetail(detail!.campaign.id);setNotice("Page post scheduled.");
  });
  const connectMeta=()=>window.location.href=API+"/api/facebook-campaign/meta/connect";

  if(!token||!admin)return <div className="login-shell"><div className="login-glow"/><form className="login-card" onSubmit={login}>
    <div className="brand-mark">T</div><p className="eyebrow">TONBYT MARKETING WORKSPACE</p><h1>Facebook Campaigns</h1><p className="muted">Sign in with your existing TONBYT owner credentials.</p>
    <label>Email address</label><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/>
    <label>Password</label><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/>
    <button className="primary wide" disabled={busy}>{busy?"Signing in…":"Continue"} <ChevronRight size={17}/></button>
    {error&&<p className="error">{error}</p>}<p className="footnote"><ShieldCheck size={14}/> Private owner-only workspace</p>
  </form></div>;

  return <div className="app-shell">
    <aside className={"sidebar "+(mobileNav?"open":"")}>
      <div className="brand-row"><div className="brand-mark small">T</div><div><strong>TONBYT</strong><small>CAMPAIGN STUDIO</small></div><button className="icon-btn close-nav" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
      <p className="nav-label">WORKSPACE</p>
      {nav.map(item=><button key={item.id} className={"nav-link "+(section===item.id?"active":"")} onClick={()=>{setSection(item.id);setMobileNav(false);}}><item.icon size={17}/>{item.label}{section===item.id&&<i/>}</button>)}
      <div className="sidebar-foot"><div className="avatar">{admin.email.slice(0,1).toUpperCase()}</div><div className="profile-copy"><strong>{admin.email}</strong><small>OWNER ACCESS</small></div><button className="icon-btn" title="Sign out" onClick={logout}><LogOut size={17}/></button></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setMobileNav(true)}>☰</button><div><p className="eyebrow">TONBYT <span>/</span> FACEBOOK CAMPAIGNS</p><h1>{activeNav}</h1></div><div className="top-actions"><span className="live-dot">PRIVATE WORKSPACE</span><button className="icon-btn" onClick={()=>run(async()=>{await refresh();if(selectedCampaign)await loadDetail(selectedCampaign);})} title="Refresh"><RefreshCw size={17}/></button></div></header>
      {error&&<div className="alert error-alert"><CircleAlert size={17}/>{error}<button onClick={()=>setError("")}><X size={15}/></button></div>}
      {notice&&<div className="alert success-alert"><Check size={17}/>{notice}<button onClick={()=>setNotice("")}><X size={15}/></button></div>}
      {section==="overview"&&<section className="view">
        <div className="hero-panel"><div><p className="eyebrow">CAMPAIGN CONTROL CENTRE</p><h2>Build reach with content worth sharing.</h2><p>Organize your communities, work from approved source material, create distinct posts and measure the results.</p><button className="primary" onClick={()=>setSection("content")}>Create campaign <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><Sparkles size={54}/></div></div>
        <div className="metric-grid">{[{label:"Groups in library",value:overview.groups||0,icon:Users},{label:"Media assets",value:overview.assets||0,icon:FileImage},{label:"Campaigns",value:overview.campaigns||0,icon:Layers3},{label:"Published posts",value:overview.published||0,icon:Send}].map(x=><div className="metric-card" key={x.label}><div className="metric-icon"><x.icon size={18}/></div><span>{x.label}</span><strong>{x.value}</strong></div>)}</div>
        <div className="two-col"><div className="panel"><div className="panel-head"><div><p className="eyebrow">GET STARTED</p><h3>Campaign workflow</h3></div><span className="muted">6 stages</span></div><div className="steps">{["Add groups where promotion is allowed","Save your source text, links and images","Generate 10 distinct content versions","Match posts to relevant communities","Publish Page posts or confirm group posts","Review clicks and campaign outcomes"].map((s,i)=><div className="step" key={s}><span>{String(i+1).padStart(2,"0")}</span>{s}</div>)}</div></div><div className="panel"><div className="panel-head"><div><p className="eyebrow">FACEBOOK CONNECTION</p><h3>Account status</h3></div><span className={meta.connected?"status good":"status"}>{meta.connected?"Connected":"Not connected"}</span></div><p className="muted">{meta.account?.name||"Connect the Facebook account that manages your Page."}</p><div className="mini-stat"><strong>{meta.pages.length}</strong><span>Pages available for official publishing</span></div><button className="secondary wide" onClick={()=>setSection("connections")}>Manage connections <ChevronRight size={16}/></button></div></div>
        <div className="panel"><div className="panel-head"><div><p className="eyebrow">RECENT CAMPAIGNS</p><h3>Your campaigns</h3></div><button className="text-btn" onClick={()=>setSection("campaigns")}>View all <ArrowUpRight size={15}/></button></div>{campaigns.length?campaigns.slice(0,4).map(c=><button className="list-row" key={c.id} onClick={()=>run(async()=>{await loadDetail(c.id);setSection("campaigns");})}><div className="list-icon"><Layers3 size={17}/></div><div className="list-copy"><strong>{c.title}</strong><small>{c.variant_count} versions · {c.destination_count} destinations</small></div><ChevronRight size={17}/></button>):<p className="empty">Your first campaign will appear here.</p>}</div>
      </section>}

      {section==="groups"&&<section className="view">
        <div className="section-intro"><div><p className="eyebrow">COMMUNITY DIRECTORY</p><h2>Group library</h2><p className="muted">Keep a record of communities you belong to and verify their promotional rules before assigning a post.</p></div><span className="count-pill">{groups.length} groups</span></div>
        <div className="two-col align-start"><div className="panel"><h3>Add a group</h3><div className="form-grid"><label>Group name<input value={groupDraft.name} onChange={e=>setGroupDraft({...groupDraft,name:e.target.value})} placeholder="e.g. Web3 Builders"/></label><label>Facebook group URL<input value={groupDraft.url} onChange={e=>setGroupDraft({...groupDraft,url:e.target.value})} placeholder="https://facebook.com/groups/..."/></label><label>Category<input value={groupDraft.category} onChange={e=>setGroupDraft({...groupDraft,category:e.target.value})}/></label><label>Promotion permission<select value={groupDraft.promotionStatus} onChange={e=>setGroupDraft({...groupDraft,promotionStatus:e.target.value})}><option value="unknown">Not checked</option><option value="permitted">Promotion permitted</option><option value="approval_required">Admin approval required</option><option value="prohibited">Promotion prohibited</option></select></label><label>Post as<select value={groupDraft.postingIdentity} onChange={e=>setGroupDraft({...groupDraft,postingIdentity:e.target.value})}><option value="profile">Personal profile</option><option value="page">Facebook Page</option></select></label><label className="full">Notes<textarea value={groupDraft.notes} onChange={e=>setGroupDraft({...groupDraft,notes:e.target.value})} placeholder="Group rules, approval details…"/></label><button className="primary" disabled={busy||!groupDraft.name||!groupDraft.url} onClick={addGroup}><Plus size={16}/> Add group</button></div></div>
        <div className="panel"><h3>Import group list</h3><p className="muted">Paste one group per line: name, URL, category, permission. Import up to 100 at once.</p><textarea className="import-area" value={groupImport} onChange={e=>setGroupImport(e.target.value)} placeholder={"Web3 Builders,https://facebook.com/groups/123,Web3,permitted\nStartup Founders,https://facebook.com/groups/456,Startups,unknown"}/><button className="secondary" disabled={busy||!groupImport.trim()} onClick={importGroups}>Import groups <ArrowUpRight size={15}/></button></div></div>
        <div className="panel"><div className="toolbar"><input className="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search groups…"/><span className="muted">{filteredGroups.length} shown</span></div>{filteredGroups.length?filteredGroups.map(g=><div className="group-row" key={g.id}><div className="group-avatar"><Users size={17}/></div><div className="list-copy"><strong>{g.name}</strong><small>{g.category} · {g.member_count?g.member_count.toLocaleString()+" members":"Member count not recorded"}</small><a href={g.url} target="_blank" rel="noreferrer">Open group <ArrowUpRight size={12}/></a></div><select value={g.promotion_status} onChange={e=>updateGroup(g,e.target.value)}><option value="unknown">Not checked</option><option value="permitted">Permitted</option><option value="approval_required">Approval needed</option><option value="prohibited">Not allowed</option></select><select aria-label="Posting identity" value={g.posting_identity||"profile"} onChange={e=>updateGroupIdentity(g,e.target.value)}><option value="profile">Profile</option><option value="page">Page</option></select></div>):<p className="empty">No groups yet. Add a group or import your list.</p>}</div>
        <p className="notice-line"><ShieldCheck size={15}/> Membership alone does not mean promotion is allowed. Only groups marked “Permitted” can be assigned to campaigns.</p>
      </section>}

      {section==="content"&&<section className="view">
        <div className="section-intro"><div><p className="eyebrow">AI CONTENT WORKSHOP</p><h2>Content studio</h2><p className="muted">Your source material stays the authority. Add your words, links and visuals, then generate 10 genuinely different campaign angles.</p></div><span className="count-pill"><Sparkles size={14}/> AI assisted</span></div>
        <div className="two-col align-start"><div className="panel"><h3>Campaign brief</h3><div className="form-grid"><label className="full">Campaign title<input value={campaignDraft.title} onChange={e=>setCampaignDraft({...campaignDraft,title:e.target.value})}/></label><label className="full">What should this campaign achieve?<textarea value={campaignDraft.objective} onChange={e=>setCampaignDraft({...campaignDraft,objective:e.target.value})}/></label><label className="full">Your original text / facts / instructions<textarea className="large-area" value={campaignDraft.sourceText} onChange={e=>setCampaignDraft({...campaignDraft,sourceText:e.target.value})} placeholder="Paste your approved TONBYT introduction, product details, claims, style guidance or existing post copy…"/></label><label className="full">Links to include (one per line)<textarea value={campaignDraft.links} onChange={e=>setCampaignDraft({...campaignDraft,links:e.target.value})} placeholder="https://tonbyt.xyz&#10;https://t.me/tonbytoffcial"/></label></div></div>
        <div className="panel"><h3>Approved source templates</h3><p className="muted">Select examples you want AI to learn from and reuse as source material.</p>{templates.length?templates.map(t=><label className="check-row" key={t.id}><input type="checkbox" checked={selectedTemplates.includes(t.id)} onChange={e=>setSelectedTemplates(e.target.checked?[...selectedTemplates,t.id]:selectedTemplates.filter(x=>x!==t.id))}/><span><strong>{t.title}</strong><small>{t.tone} · {t.body.slice(0,100)}</small></span></label>):<p className="empty">Save examples in the template section below.</p>}<div className="divider"/><h3>Reference images</h3><p className="muted">Select images for AI to analyze and use as campaign references.</p>{assets.length?assets.map(a=><label className="check-row" key={a.id}><input type="checkbox" checked={selectedAssets.includes(a.id)} onChange={e=>setSelectedAssets(e.target.checked?[...selectedAssets,a.id]:selectedAssets.filter(x=>x!==a.id))}/>{a.previewUrl&&<img className="tiny-thumb" src={a.previewUrl}/>}<span><strong>{a.filename}</strong><small>{a.alt_text||"Not analyzed yet"}</small></span></label>):<p className="empty">Upload images in Media Library first.</p>}<button className="primary wide" disabled={busy||!campaignDraft.title} onClick={createCampaign}><Sparkles size={16}/> Create campaign + generate 10 versions</button><p className="micro">AI generation uses Cloudflare Workers AI and may incur usage charges.</p></div></div>
        <div className="panel"><div className="panel-head"><div><p className="eyebrow">SOURCE LIBRARY</p><h3>Save a template</h3></div></div><div className="form-grid"><label>Template name<input value={templateDraft.title} onChange={e=>setTemplateDraft({...templateDraft,title:e.target.value})} placeholder="Official project introduction"/></label><label>Tone<select value={templateDraft.tone} onChange={e=>setTemplateDraft({...templateDraft,tone:e.target.value})}><option>Natural</option><option>Educational</option><option>Friendly</option><option>Professional</option><option>Founder story</option></select></label><label className="full">Original text<textarea value={templateDraft.body} onChange={e=>setTemplateDraft({...templateDraft,body:e.target.value})} placeholder="Paste your existing post or approved project information…"/></label><label className="full">Links (one per line)<textarea value={templateDraft.links} onChange={e=>setTemplateDraft({...templateDraft,links:e.target.value})}/></label><button className="secondary" disabled={busy||!templateDraft.title||!templateDraft.body} onClick={addTemplate}><Plus size={15}/> Save source template</button></div></div>
      </section>}

      {section==="campaigns"&&<section className="view">
        <div className="section-intro"><div><p className="eyebrow">CAMPAIGN MANAGEMENT</p><h2>Your campaigns</h2><p className="muted">Assign one version to each destination. Group posts require your confirmation; authorized Page posts can publish automatically.</p></div><button className="primary" onClick={()=>setSection("content")}><Plus size={16}/> New campaign</button></div>
        {campaigns.length===0?<div className="panel empty-state"><Layers3 size={30}/><h3>No campaigns created</h3><p className="muted">Create your first campaign in the Content Studio.</p><button className="primary" onClick={()=>setSection("content")}>Open Content Studio</button></div>:<div className="campaign-layout"><div className="panel campaign-list"><h3>Campaign list</h3>{campaigns.map(c=><button key={c.id} className={"campaign-pick "+(selectedCampaign===c.id?"selected":"")} onClick={()=>run(()=>loadDetail(c.id))}><span className="list-icon"><Layers3 size={16}/></span><span className="list-copy"><strong>{c.title}</strong><small>{c.variant_count} versions · {c.destination_count} destinations</small></span><ChevronRight size={16}/></button>)}</div>
        <div className="campaign-detail">{detail&&selectedCampaign===detail.campaign.id?<><div className="panel"><div className="panel-head"><div><p className="eyebrow">SELECTED CAMPAIGN</p><h3>{detail.campaign.title}</h3><p className="muted">{detail.campaign.objective}</p></div><span className="status good">{detail.variants.length} versions</span></div><div className="variant-grid">{detail.variants.map(v=><div className="variant-card" key={v.id}><div className="variant-top"><span>VERSION {String(v.variant_number).padStart(2,"0")}</span><small>{v.angle}</small></div>{editingVariant===v.id?<div className="variant-edit"><label>Version title<input value={variantDraft.title} onChange={e=>setVariantDraft({...variantDraft,title:e.target.value})}/></label><label>Post text<textarea value={variantDraft.body} onChange={e=>setVariantDraft({...variantDraft,body:e.target.value})}/></label><label>Call to action<input value={variantDraft.cta} onChange={e=>setVariantDraft({...variantDraft,cta:e.target.value})}/></label><label>Link<input value={variantDraft.linkUrl} onChange={e=>setVariantDraft({...variantDraft,linkUrl:e.target.value})} placeholder="https://tonbyt.xyz"/></label><div className="variant-actions"><button className="primary small-btn" disabled={busy} onClick={()=>saveVariant(v)}>Save version</button><button className="secondary small-btn" onClick={()=>setEditingVariant("")}>Cancel</button></div></div>:<><div className="variant-title-row"><h4>{v.title}</h4><button className="text-btn" onClick={()=>editVariant(v)}>Edit</button></div><p>{v.body}</p>{v.link_url&&<small className="link-note"><Link2 size={12}/> Tracked link attached</small>}</>}</div>)}</div></div>
        <div className="panel"><div className="panel-head"><div><p className="eyebrow">GROUP DISTRIBUTION</p><h3>Assign versions to permitted groups</h3></div><span className="count-pill">{permittedGroups.length} eligible</span></div><p className="muted">Each selected group receives one version. The assignment cycles through your 10 versions if you select more than 10 groups.</p><div className="select-list">{permittedGroups.map(g=><label className="check-row" key={g.id}><input type="checkbox" checked={selectedGroups.includes(g.id)} onChange={e=>setSelectedGroups(e.target.checked?[...selectedGroups,g.id]:selectedGroups.filter(x=>x!==g.id))}/><span><strong>{g.name}</strong><small>{g.category}</small></span></label>)}</div><button className="secondary" disabled={busy||!selectedGroups.length||!detail.variants.length} onClick={assignGroups}>Assign {selectedGroups.length||""} groups <ArrowUpRight size={15}/></button></div>
        <div className="panel"><div className="panel-head"><div><p className="eyebrow">FACEBOOK PAGE</p><h3>Assign a Page post</h3></div></div><div className="form-grid"><label>Facebook Page<select value={selectedPage} onChange={e=>setSelectedPage(e.target.value)}><option value="">Choose a Page</option>{meta.pages.map(p=><option key={p.page_id} value={p.page_id}>{p.page_name}</option>)}</select></label><label>Optional schedule time<input type="datetime-local" value={scheduleAt} onChange={e=>setScheduleAt(e.target.value)}/></label><button className="secondary" disabled={busy||!selectedPage||!detail.variants.length} onClick={assignPage}>Add Page destination</button></div></div>
        <div className="panel"><div className="panel-head"><div><p className="eyebrow">PUBLISHING QUEUE</p><h3>Destination status</h3><p className="muted">Prepare once, then work through each group with Next Group.</p></div><div className="variant-actions"><button className="primary small-btn" disabled={busy||!detail.destinations.some(d=>d.destination_type==="group"&&d.status!=="published")} onClick={startGroupQueue}><Send size={14}/> Start group queue</button><button className="text-btn" onClick={()=>run(()=>loadDetail(detail.campaign.id))}>Refresh <RefreshCw size={14}/></button></div></div>{detail.destinations.length?detail.destinations.map(d=><div className="destination-row" key={d.id}><div className="destination-type">{d.destination_type==="group"?<Users size={17}/>:<Send size={17}/>}</div><div className="list-copy"><strong>{d.group_name||d.page_name||"Facebook destination"}</strong><small>Version {d.variant_number} · {d.destination_type==="group"?"Group post":"Page post"} {d.scheduled_for?"· "+new Date(d.scheduled_for).toLocaleString():""}</small>{d.last_error&&<small className="error">{d.last_error}</small>}</div><span className={"status "+(d.status==="published"?"good":d.status==="failed"?"bad":"")}>{d.status}</span>{d.status!=="published"&&d.status!=="scheduled"&&<button className="small-btn" disabled={busy} onClick={()=>prepareDestination(d)}>{d.destination_type==="group"?"Prepare":"Publish"}</button>}{d.status==="scheduled"&&<span className="muted small">Auto Page publish</span>}</div>):<p className="empty">Assign groups or a Page to add destinations to this campaign.</p>}</div></>:<div className="panel empty-state"><Layers3 size={28}/><h3>Select a campaign</h3><p className="muted">Choose a campaign to assign destinations and review its publishing queue.</p></div>}</div></div>}
      </section>}

      {section==="analytics"&&<section className="view">
        <div className="section-intro"><div><p className="eyebrow">CAMPAIGN PERFORMANCE</p><h2>Analytics</h2><p className="muted">See which campaign versions attract clicks and how many destinations have published.</p></div></div>
        <div className="panel"><div className="form-grid"><label>Campaign<select value={analyticsCampaign} onChange={e=>{setAnalyticsCampaign(e.target.value);setAnalyticsData(null);}}><option value="">Choose a campaign</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><button className="primary" disabled={busy||!analyticsCampaign} onClick={()=>run(()=>loadAnalytics(analyticsCampaign))}><BarChart3 size={15}/> Load performance</button></div></div>
        {analyticsData?<><div className="metric-grid">{[{label:"Tracked link clicks",value:analyticsData.clicks||0},{label:"Published destinations",value:analyticsData.statuses?.find((x:any)=>x.status==="published")?.count||0},{label:"Pending destinations",value:analyticsData.statuses?.find((x:any)=>x.status==="pending"||x.status==="ready")?.count||0},{label:"Failed destinations",value:analyticsData.statuses?.find((x:any)=>x.status==="failed")?.count||0}].map(x=><div className="metric-card" key={x.label}><span>{x.label}</span><strong>{x.value}</strong></div>)}</div><div className="panel"><h3>Campaign activity</h3>{analyticsData.events?.length?analyticsData.events.map((event:any)=><div className="permission-row" key={event.event_type}><strong>{event.event_type.replaceAll("_"," ")}</strong><span className="count-pill">{event.count}</span></div>):<p className="empty">No tracked activity yet. Clicks and publishing confirmations will appear here.</p>}</div></>:<div className="panel empty-state"><BarChart3 size={28}/><h3>Select a campaign</h3><p className="muted">Choose a campaign and load its performance data.</p></div>}
      </section>}
      {section==="assets"&&<section className="view">
        <div className="section-intro"><div><p className="eyebrow">CREATIVE ASSETS</p><h2>Media library</h2><p className="muted">Upload your existing visuals, let AI analyze them, or generate new TONBYT campaign artwork.</p></div><span className="count-pill">{assets.length} images</span></div>
        <div className="two-col align-start"><div className="panel"><div className="panel-head"><h3>Upload your images</h3><FileImage size={19}/></div><label className="upload-drop"><ImagePlus size={30}/><strong>Choose an image</strong><span>JPG, PNG, WebP or GIF · Max 1.5 MB each</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>uploadAsset(e.target.files?.[0])}/></label><p className="micro">Images are stored in TONBYT's private campaign library and are available on your other devices.</p></div><div className="panel"><div className="panel-head"><h3>Generate a visual</h3><Sparkles size={19}/></div><textarea className="large-area" value={imagePrompt} onChange={e=>setImagePrompt(e.target.value)} placeholder="Describe the artwork: subject, visual style, colours, composition and intended Facebook audience…"/><button className="primary" disabled={busy||imagePrompt.trim().length<12} onClick={generateImage}><WandSparkles size={16}/> Generate image</button><p className="micro">AI image generation uses Cloudflare Workers AI and may incur usage charges.</p></div></div>
        <div className="panel"><div className="panel-head"><div><p className="eyebrow">YOUR CREATIVE ASSETS</p><h3>Saved images</h3></div><span className="muted">{assets.length} files</span></div>{assets.length?<div className="asset-grid">{assets.map(a=><div className="asset-card" key={a.id}>{a.previewUrl?<img src={a.previewUrl} alt={a.alt_text||a.filename}/>:<div className="asset-placeholder"><FileImage size={26}/></div>}<div className="asset-info"><strong>{a.filename}</strong><small>{(a.byte_size/1024).toFixed(0)} KB · {a.mime_type.replace("image/","").toUpperCase()}</small>{a.alt_text&&<small>{a.alt_text.slice(0,100)}</small>}<button className="text-btn" disabled={busy} onClick={()=>analyzeAsset(a)}><Sparkles size={13}/> Analyze image</button></div></div>)}</div>:<p className="empty">Your uploaded and generated images will appear here.</p>}</div>
      </section>}

      {section==="connections"&&<section className="view">
        <div className="section-intro"><div><p className="eyebrow">META ACCOUNT ACCESS</p><h2>Connections</h2><p className="muted">Connect your Facebook identity to discover Pages available for official publishing.</p></div><span className={meta.connected?"status good":"status"}>{meta.connected?"Connected":"Not connected"}</span></div>
        <div className="panel"><div className="connect-card"><div className="facebook-mark">f</div><div className="list-copy"><strong>Facebook account</strong><small>{meta.account?meta.account.name+" · Connected": "Connect your own Facebook account through Meta's authorization page."}</small></div><button className="primary" disabled={!meta.configured} onClick={connectMeta}>{meta.connected?"Reconnect":"Connect Facebook"} <ArrowUpRight size={15}/></button></div>{!meta.configured&&<div className="alert warning-alert"><CircleAlert size={17}/><span>Meta OAuth credentials have not been configured yet. Add META_APP_ID and META_APP_SECRET to the Cloudflare Worker secrets, then set the callback URL to <code>https://tonbyt.xyz/api/facebook-campaign/meta/callback</code>.</span></div>}</div>
        <div className="panel"><div className="panel-head"><h3>Facebook Pages</h3><span className="count-pill">{meta.pages.length} available</span></div>{meta.pages.length?meta.pages.map(p=><div className="group-row" key={p.page_id}><div className="facebook-mark small-f">f</div><div className="list-copy"><strong>{p.page_name}</strong><small>{p.category||"Facebook Page"} · ID {p.page_id}</small></div><span className="status good">Connected</span></div>):<p className="empty">No Pages connected. Authorize your Facebook account to load Pages you manage.</p>}</div>
        <div className="panel"><div className="panel-head"><h3>Publishing permissions</h3><ShieldCheck size={18}/></div><div className="permission-row"><strong>Facebook Pages</strong><span className="status good">Official API publishing</span></div><div className="permission-row"><strong>Personal profile groups</strong><span className="status">Assisted publishing</span></div><p className="micro">Meta does not provide an official API for publishing to arbitrary groups or personal profile feeds. Group posts are prepared for your review and confirmation in Facebook.</p></div>
      </section>}
    </main>
    {prepared&&<div className="modal-backdrop" onClick={()=>setPrepared(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">GROUP POST READY</p><h3>Review and publish in Facebook</h3></div><button className="icon-btn" onClick={()=>setPrepared(null)}><X size={18}/></button></div><p className="muted">{queueActive?"Campaign queue · "+(queueIndex+1)+" of "+queueIds.length+" groups.":"The post is prepared for your "+(prepared.postingIdentity==="page"?"Facebook Page":"personal profile")+"."} Check the Facebook identity selector before publishing, then confirm here.</p><textarea className="large-area" readOnly value={prepared.message}/><div className="modal-actions"><button className="secondary" onClick={()=>navigator.clipboard.writeText(prepared.message).then(()=>setNotice("Post copied to clipboard."))}>Copy post</button><button className="primary link-button" onClick={openPreparedGroup}>Open group + copy post <ArrowUpRight size={15}/></button></div><label>Optional Facebook post URL<input value={postUrl} onChange={e=>setPostUrl(e.target.value)} placeholder="Paste the published post URL"/></label><button className="primary wide" disabled={busy} onClick={confirmGroupPost}><Check size={16}/> {queueActive&&queueIndex<queueIds.length-1?"Confirm posted · Next group":"Confirm posted"}</button></div></div>}
  </div>;
}
ReactDOM.createRoot(document.getElementById("root")!).render(<App/>);
