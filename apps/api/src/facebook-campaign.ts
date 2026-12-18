import { Hono } from "hono";
import { verifyAdminSession, type AdminClaims } from "./admin-auth";

type Env = {
  DB: D1Database;
  SESSION_SECRET: string;
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  META_APP_ID?: string;
  META_APP_SECRET?: string;
  META_REDIRECT_URI?: string;
  META_GRAPH_VERSION?: string;
};
type Asset = { id: string; filename: string; mime_type: string; byte_size: number; alt_text: string | null; content: ArrayBuffer };
export const facebookCampaign = new Hono<{ Bindings: Env }>();
const graphVersion = (env: Env) => env.META_GRAPH_VERSION || "v27.0";
const uid = () => crypto.randomUUID();
const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const fail = (c: any, message: string, status = 400) => c.json({ error: message }, status);

async function getOwner(c: any): Promise<AdminClaims | null> {
  if (!c.env.SESSION_SECRET) return null;
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(c.req.header("Authorization") ?? "");
  if (!match) return null;
  const claims = await verifyAdminSession(match[1], c.env.SESSION_SECRET);
  if (!claims || claims.role !== "owner") return null;
  const row = await c.env.DB.prepare("SELECT role,is_active FROM admin_users WHERE id=?").bind(claims.sub).first() as {role:string;is_active:number}|null;
  return row?.role === "owner" && row.is_active === 1 ? claims : null;
}
async function auth(c: any) {
  const admin = await getOwner(c);
  return admin ? { admin } : { response: fail(c, "Owner access required.", 401) };
}
export function normalizeFacebookGroupUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (!["facebook.com","www.facebook.com","m.facebook.com"].includes(u.hostname.toLowerCase())) return null;
    const m = u.pathname.match(/^\/groups\/([A-Za-z0-9._-]+)\/?$/);
    return m ? "https://www.facebook.com/groups/" + m[1] + "/" : null;
  } catch { return null; }
}
export function normalizeCampaignLink(raw: string): string | null {
  try { const u = new URL(raw.trim()); return ["http:","https:"].includes(u.protocol) && !u.username && !u.password ? u.toString() : null; }
  catch { return null; }
}
function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i=0;i<bytes.length;i+=0x8000) binary += String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(binary);
}
async function seal(secret: string, value: string) {
  const raw = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(value));
  const hex = (v:Uint8Array) => Array.from(v,b=>b.toString(16).padStart(2,"0")).join("");
  return { ciphertext:hex(new Uint8Array(encrypted)), iv:hex(iv) };
}
async function unseal(secret:string,ciphertext:string,ivHex:string) {
  const fromHex=(v:string)=>new Uint8Array(v.match(/.{2}/g)?.map(x=>parseInt(x,16))??[]);
  const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
  const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromHex(ivHex)},key,fromHex(ciphertext));
  return new TextDecoder().decode(plain);
}
async function graph(url:string,init?:RequestInit):Promise<any>{
  const response=await fetch(url,init);const data=await response.json().catch(()=>({})) as any;
  if(!response.ok||data.error)throw new Error(data.error?.message||"Facebook Graph API request failed ("+response.status+").");
  return data;
}
function tracking(variantId:string){return "https://tonbyt.xyz/api/facebook-campaign/track/"+encodeURIComponent(variantId);}
function parseVariants(raw:string){
  const match=raw.match(/\{[\s\S]*\}/);if(!match)throw new Error("AI did not return structured content.");
  const parsed=JSON.parse(match[0]) as {variants?:any[]};
  if(!Array.isArray(parsed.variants)||parsed.variants.length!==10)throw new Error("AI must return exactly 10 versions.");
  return parsed.variants.map((v,i)=>({title:text(v?.title,120)||"Version "+(i+1),body:text(v?.body,1800),cta:text(v?.cta,180),angle:text(v?.angle,80)||"Community introduction"}));
}
async function publishPage(env:Env,item:any){
  const token=await unseal(env.SESSION_SECRET,item.encrypted_access_token,item.token_iv);
  const message=item.body+(item.link_url?"\n\n"+tracking(item.variant_id):"");
  if(item.asset_id){
    const asset=await env.DB.prepare("SELECT filename,mime_type,content FROM facebook_campaign_assets WHERE id=?").bind(item.asset_id).first<Asset>();
    if(!asset)throw new Error("Campaign image is missing.");
    const form=new FormData();form.set("access_token",token);form.set("caption",message);form.set("published","true");
    form.set("source",new Blob([new Uint8Array(asset.content)],{type:asset.mime_type}),asset.filename);
    return graph("https://graph.facebook.com/"+graphVersion(env)+"/"+encodeURIComponent(item.page_id)+"/photos",{method:"POST",body:form});
  }
  const params=new URLSearchParams({message,access_token:token});
  return graph("https://graph.facebook.com/"+graphVersion(env)+"/"+encodeURIComponent(item.page_id)+"/feed",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:params});
}

facebookCampaign.get("/overview",async c=>{
  const a=await auth(c);if(a.response)return a.response;const id=a.admin!.sub;
  const q=async(sql:string)=>((await c.env.DB.prepare(sql).bind(id).first<any>())?.count??0);
  const [groups,assets,templates,campaigns,published,pages]=await Promise.all([
    q("SELECT COUNT(*) count FROM facebook_campaign_groups WHERE owner_admin_id=?"),
    q("SELECT COUNT(*) count FROM facebook_campaign_assets WHERE owner_admin_id=?"),
    q("SELECT COUNT(*) count FROM facebook_campaign_templates WHERE owner_admin_id=?"),
    q("SELECT COUNT(*) count FROM facebook_campaigns WHERE owner_admin_id=?"),
    q("SELECT COUNT(*) count FROM facebook_campaign_destinations d JOIN facebook_campaigns c ON c.id=d.campaign_id WHERE c.owner_admin_id=? AND d.status='published'"),
    q("SELECT COUNT(*) count FROM facebook_campaign_pages p JOIN facebook_campaign_accounts a ON a.id=p.account_id WHERE a.owner_admin_id=?")
  ]);return c.json({groups,assets,templates,campaigns,published,pages});
});

facebookCampaign.get("/groups",async c=>{
  const a=await auth(c);if(a.response)return a.response;const q=text(c.req.query("q"),100),status=text(c.req.query("status"),40);
  const rows=await c.env.DB.prepare("SELECT id,name,url,category,member_count,promotion_status,posting_identity,notes,last_verified_at,created_at FROM facebook_campaign_groups WHERE owner_admin_id=? AND (?='' OR name LIKE '%'||?||'%' OR category LIKE '%'||?||'%') AND (?='' OR promotion_status=?) ORDER BY name COLLATE NOCASE LIMIT 500").bind(a.admin!.sub,q,q,q,status,status).all();
  return c.json({groups:rows.results??[]});
});
facebookCampaign.post("/groups",async c=>{
  const a=await auth(c);if(a.response)return a.response;const b=await c.req.json<any>().catch(()=>null);
  const name=text(b?.name,140),url=normalizeFacebookGroupUrl(String(b?.url??""));if(!name||!url)return fail(c,"Enter a group name and valid Facebook group URL.");
  const status=["permitted","approval_required","unknown","prohibited"].includes(b?.promotionStatus)?b.promotionStatus:"unknown";
  try{await c.env.DB.prepare("INSERT INTO facebook_campaign_groups(id,owner_admin_id,name,url,category,member_count,promotion_status,posting_identity,notes) VALUES(?,?,?,?,?,?,?,?,?)")
    .bind(uid(),a.admin!.sub,name,url,text(b?.category,80)||"Uncategorized",Number.isSafeInteger(b?.memberCount)?Math.max(0,b.memberCount):null,status,b?.postingIdentity==="page"?"page":"profile",text(b?.notes,1000)||null).run();}
  catch{return fail(c,"This group is already in your library.",409);}return c.json({created:true},201);
});
facebookCampaign.post("/groups/import",async c=>{
  const a=await auth(c);if(a.response)return a.response;const b=await c.req.json<{groups?:any[]}>().catch(()=>null);
  if(!Array.isArray(b?.groups)||b.groups.length<1||b.groups.length>100)return fail(c,"Import 1–100 groups at a time.");
  let imported=0,skipped=0;for(const g of b.groups){const name=text(g?.name,140),url=normalizeFacebookGroupUrl(String(g?.url??""));if(!name||!url){skipped++;continue;}
    try{await c.env.DB.prepare("INSERT INTO facebook_campaign_groups(id,owner_admin_id,name,url,category,member_count,promotion_status,notes) VALUES(?,?,?,?,?,?,?,?)").bind(uid(),a.admin!.sub,name,url,text(g?.category,80)||"Imported",Number.isSafeInteger(g?.memberCount)?g.memberCount:null,["permitted","approval_required","unknown","prohibited"].includes(g?.promotionStatus)?g.promotionStatus:"unknown",text(g?.notes,1000)||null).run();imported++;}catch{skipped++;}}
  return c.json({imported,skipped});
});
facebookCampaign.patch("/groups/:id",async c=>{
  const a=await auth(c);if(a.response)return a.response;const b=await c.req.json<any>().catch(()=>null);
  const group=await c.env.DB.prepare("SELECT id FROM facebook_campaign_groups WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first();if(!group)return fail(c,"Group not found.",404);
  const status=["permitted","approval_required","unknown","prohibited"].includes(b?.promotionStatus)?b.promotionStatus:null;
  await c.env.DB.prepare("UPDATE facebook_campaign_groups SET category=COALESCE(?,category),promotion_status=COALESCE(?,promotion_status),posting_identity=COALESCE(?,posting_identity),notes=COALESCE(?,notes),last_verified_at=CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE last_verified_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner_admin_id=?")
    .bind(b?.category!==undefined?text(b.category,80):null,status,b?.postingIdentity==="page"?"page":b?.postingIdentity==="profile"?"profile":null,b?.notes!==undefined?text(b.notes,1000):null,b?.verified===true?1:0,c.req.param("id"),a.admin!.sub).run();return c.json({updated:true});
});
facebookCampaign.delete("/groups/:id",async c=>{
  const a=await auth(c);if(a.response)return a.response;const used=await c.env.DB.prepare("SELECT COUNT(*) count FROM facebook_campaign_destinations WHERE group_id=?").bind(c.req.param("id")).first<any>();
  if(used?.count)return fail(c,"This group is used by a campaign. Keep it in your library or remove its campaign destination first.",409);
  await c.env.DB.prepare("DELETE FROM facebook_campaign_groups WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).run();return c.json({deleted:true});
});

facebookCampaign.get("/templates",async c=>{
  const a=await auth(c);if(a.response)return a.response;const rows=await c.env.DB.prepare("SELECT id,title,body,links_json,tone,created_at,updated_at FROM facebook_campaign_templates WHERE owner_admin_id=? ORDER BY updated_at DESC").bind(a.admin!.sub).all();return c.json({templates:rows.results??[]});
});
facebookCampaign.post("/templates",async c=>{
  const a=await auth(c);if(a.response)return a.response;const b=await c.req.json<any>().catch(()=>null);
  const title=text(b?.title,120),body=text(b?.body,5000);const links=Array.isArray(b?.links)?b.links.map((x:unknown)=>normalizeCampaignLink(String(x))).filter(Boolean).slice(0,10):[];
  if(!title||!body)return fail(c,"Template title and source text are required.");
  await c.env.DB.prepare("INSERT INTO facebook_campaign_templates(id,owner_admin_id,title,body,links_json,tone) VALUES(?,?,?,?,?,?)").bind(uid(),a.admin!.sub,title,body,JSON.stringify(links),text(b?.tone,60)||"Natural").run();return c.json({created:true},201);
});
facebookCampaign.delete("/templates/:id",async c=>{
  const a=await auth(c);if(a.response)return a.response;await c.env.DB.prepare("DELETE FROM facebook_campaign_templates WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).run();return c.json({deleted:true});
});

facebookCampaign.get("/assets",async c=>{
  const a=await auth(c);if(a.response)return a.response;const rows=await c.env.DB.prepare("SELECT id,filename,mime_type,byte_size,alt_text,created_at FROM facebook_campaign_assets WHERE owner_admin_id=? ORDER BY created_at DESC LIMIT 100").bind(a.admin!.sub).all();return c.json({assets:rows.results??[]});
});
facebookCampaign.post("/assets",async c=>{
  const a=await auth(c);if(a.response)return a.response;const form=await c.req.formData(),file=form.get("file");
  if(!(file instanceof File))return fail(c,"Choose an image file.");if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type))return fail(c,"Use JPG, PNG, WebP or GIF.");
  if(file.size<1||file.size>1500000)return fail(c,"Images must be smaller than 1.5 MB.");
  const bytes=new Uint8Array(await file.arrayBuffer());await c.env.DB.prepare("INSERT INTO facebook_campaign_assets(id,owner_admin_id,filename,mime_type,byte_size,alt_text,content) VALUES(?,?,?,?,?,?,?)").bind(uid(),a.admin!.sub,text(file.name,180)||"campaign-image",file.type,bytes.length,text(form.get("altText"),300)||null,bytes).run();return c.json({uploaded:true},201);
});
facebookCampaign.get("/assets/:id/file",async c=>{
  const a=await auth(c);if(a.response)return a.response;const row=await c.env.DB.prepare("SELECT filename,mime_type,content FROM facebook_campaign_assets WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first<Asset>();
  if(!row)return fail(c,"Image not found.",404);return new Response(new Uint8Array(row.content),{headers:{"Content-Type":row.mime_type,"Cache-Control":"private, max-age=300","Content-Disposition":"inline; filename="+row.filename.replace(/[^A-Za-z0-9._-]/g,"_")}});
});
facebookCampaign.post("/assets/:id/analyze",async c=>{
  const a=await auth(c);if(a.response)return a.response;if(!c.env.AI)return fail(c,"AI image analysis is not configured.",503);
  const row=await c.env.DB.prepare("SELECT id,mime_type,content FROM facebook_campaign_assets WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first<Asset>();if(!row)return fail(c,"Image not found.",404);
  const result=await c.env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct",{messages:[{role:"user",content:"Analyze this image for a TONBYT social marketing campaign. Describe visible details, strongest visual hook, suitable caption angle and any unreadable text. Do not invent facts or token promises."}],image:"data:"+row.mime_type+";base64,"+base64(new Uint8Array(row.content))}) as any;
  const description=text(result?.response??result?.description,2200);if(!description)return fail(c,"AI returned no image description.",502);
  await c.env.DB.prepare("UPDATE facebook_campaign_assets SET alt_text=?,analysis_text=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(description.slice(0,300),description,row.id).run();return c.json({description});
});
facebookCampaign.post("/assets/generate",async c=>{
  const a=await auth(c);if(a.response)return a.response;if(!c.env.AI)return fail(c,"AI image generation is not configured.",503);
  const b=await c.req.json<{prompt?:string}>().catch(()=>null),prompt=text(b?.prompt,1200);if(prompt.length<12)return fail(c,"Describe the visual you want to generate.");
  const generated=await c.env.AI.run("@cf/black-forest-labs/flux-1-schnell",{prompt:prompt+". High-quality social campaign artwork, polished composition, no watermark, no fake logos, no embedded text.",steps:8});
  const bytes=new Uint8Array(await new Response(generated as BodyInit).arrayBuffer());if(!bytes.length||bytes.length>1500000)return fail(c,"Generated image was empty or exceeded the 1.5 MB limit.",502);
  await c.env.DB.prepare("INSERT INTO facebook_campaign_assets(id,owner_admin_id,filename,mime_type,byte_size,alt_text,analysis_text,content) VALUES(?,?,?,?,?,?,?,?)").bind(uid(),a.admin!.sub,"tonbyt-ai-visual.png","image/png",bytes.length,prompt.slice(0,300),prompt,bytes).run();return c.json({generated:true},201);
});

facebookCampaign.get("/campaigns",async c=>{
  const a=await auth(c);if(a.response)return a.response;const rows=await c.env.DB.prepare("SELECT id,title,objective,status,created_at,updated_at,(SELECT COUNT(*) FROM facebook_campaign_variants v WHERE v.campaign_id=facebook_campaigns.id) variant_count,(SELECT COUNT(*) FROM facebook_campaign_destinations d WHERE d.campaign_id=facebook_campaigns.id) destination_count FROM facebook_campaigns WHERE owner_admin_id=? ORDER BY updated_at DESC").bind(a.admin!.sub).all();return c.json({campaigns:rows.results??[]});
});
facebookCampaign.post("/campaigns",async c=>{
  const a=await auth(c);if(a.response)return a.response;const b=await c.req.json<any>().catch(()=>null);
  const title=text(b?.title,140);if(!title)return fail(c,"Give your campaign a title.");
  const templates=Array.isArray(b?.templateIds)?b.templateIds.filter((x:unknown)=>typeof x==="string").slice(0,20):[];
  const assets=Array.isArray(b?.assetIds)?b.assetIds.filter((x:unknown)=>typeof x==="string").slice(0,20):[];
  const links=Array.isArray(b?.links)?b.links.map((x:unknown)=>normalizeCampaignLink(String(x))).filter(Boolean).slice(0,10):[];
  const campaignId=uid();
  await c.env.DB.prepare("INSERT INTO facebook_campaigns(id,owner_admin_id,title,objective,source_text,template_ids_json,asset_ids_json,source_links_json,status) VALUES(?,?,?,?,?,?,?,?, 'draft')")
    .bind(campaignId,a.admin!.sub,title,text(b?.objective,500),text(b?.sourceText,8000),JSON.stringify(templates),JSON.stringify(assets),JSON.stringify(links)).run();
  return c.json({id:campaignId,created:true},201);
});
facebookCampaign.get("/campaigns/:id",async c=>{
  const a=await auth(c);if(a.response)return a.response;const campaign=await c.env.DB.prepare("SELECT * FROM facebook_campaigns WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first<any>();if(!campaign)return fail(c,"Campaign not found.",404);
  const [variants,destinations]=await Promise.all([
    c.env.DB.prepare("SELECT id,variant_number,title,body,cta,link_url,asset_id,angle FROM facebook_campaign_variants WHERE campaign_id=? ORDER BY variant_number").bind(campaign.id).all(),
    c.env.DB.prepare("SELECT d.id,d.destination_type,d.group_id,d.page_id,d.variant_id,d.status,d.scheduled_for,d.published_at,d.external_post_id,d.last_error,g.name group_name,g.url group_url,g.posting_identity,p.page_name,v.variant_number,v.title variant_title,v.body,v.cta,v.link_url,v.asset_id FROM facebook_campaign_destinations d LEFT JOIN facebook_campaign_groups g ON g.id=d.group_id LEFT JOIN facebook_campaign_pages p ON p.page_id=d.page_id LEFT JOIN facebook_campaign_variants v ON v.id=d.variant_id WHERE d.campaign_id=? ORDER BY d.created_at").bind(campaign.id).all()
  ]);return c.json({campaign,variants:variants.results??[],destinations:destinations.results??[]});
});
facebookCampaign.post("/campaigns/:id/generate",async c=>{
  const a=await auth(c);if(a.response)return a.response;if(!c.env.AI)return fail(c,"AI content generation is not configured.",503);
  const campaign=await c.env.DB.prepare("SELECT * FROM facebook_campaigns WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first<any>();if(!campaign)return fail(c,"Campaign not found.",404);
  const templateIds=JSON.parse(campaign.template_ids_json||"[]") as string[],assetIds=JSON.parse(campaign.asset_ids_json||"[]") as string[];
  const templates=templateIds.length?await c.env.DB.prepare("SELECT title,body,links_json,tone FROM facebook_campaign_templates WHERE owner_admin_id=? AND id IN ("+templateIds.map(()=>"?").join(",")+")").bind(a.admin!.sub,...templateIds).all<any>():{results:[]};
  const assets=assetIds.length?await c.env.DB.prepare("SELECT filename,alt_text,analysis_text FROM facebook_campaign_assets WHERE owner_admin_id=? AND id IN ("+assetIds.map(()=>"?").join(",")+")").bind(a.admin!.sub,...assetIds).all<any>():{results:[]};
  const links=JSON.parse(campaign.source_links_json||"[]") as string[];for(const t of templates.results??[]){try{links.push(...JSON.parse(t.links_json||"[]"));}catch{}}
  const approvedLinks=[...new Set(links.map(normalizeCampaignLink).filter(Boolean) as string[])].slice(0,10);
  const source=(templates.results??[]).map((t:any)=>"SOURCE TEMPLATE: "+t.title+" | TONE: "+t.tone+"\n"+t.body+"\nLINKS: "+t.links_json).join("\n\n");
  const visuals=(assets.results??[]).map((x:any)=>x.filename+": "+(x.analysis_text||x.alt_text||"Image available")).join("\n");
  const prompt=["Create exactly 10 distinct, truthful Facebook campaign post versions for TONBYT.","Use supplied material as factual authority. Do not invent features, guarantees, earnings, token prices, partnerships, user counts or deadlines.","Write natural, useful, community-appropriate posts with genuinely different angles. Avoid keyword stuffing, repetitive promotion, false urgency and guaranteed-virality claims.","Each post must be self-contained, respectful and clear. Return only a JSON object with a variants array containing exactly 10 objects. Every object must have title, angle, body and cta string fields.","Campaign: "+campaign.title,"Objective: "+campaign.objective,"User source text: "+campaign.source_text,"Approved templates: "+source,"Approved links: "+JSON.stringify(approvedLinks),"Image descriptions: "+visuals].join("\n\n");
  const result=await c.env.AI.run("@cf/google/gemma-4-26b-a4b-it",{messages:[{role:"user",content:prompt}],max_tokens:5000,temperature:0.8}) as any;
  const raw=text(result?.response??result?.output_text,24000);if(!raw)return fail(c,"AI returned an empty response.",502);
  let variants:any[];try{variants=parseVariants(raw);}catch(e){return fail(c,e instanceof Error?e.message:"Unable to parse AI content.",502);}
  await c.env.DB.prepare("DELETE FROM facebook_campaign_variants WHERE campaign_id=?").bind(campaign.id).run();
  for(let i=0;i<variants.length;i++){const v=variants[i];await c.env.DB.prepare("INSERT INTO facebook_campaign_variants(id,campaign_id,variant_number,title,body,cta,link_url,asset_id,angle) VALUES(?,?,?,?,?,?,?,?,?)").bind(uid(),campaign.id,i+1,v.title,v.body,v.cta||null,approvedLinks.length?approvedLinks[i%approvedLinks.length]:null,assetIds.length?assetIds[i%assetIds.length]:null,v.angle).run();}
  await c.env.DB.prepare("UPDATE facebook_campaigns SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(campaign.id).run();
  const rows=await c.env.DB.prepare("SELECT id,variant_number,title,body,cta,link_url,asset_id,angle FROM facebook_campaign_variants WHERE campaign_id=? ORDER BY variant_number").bind(campaign.id).all();return c.json({variants:rows.results??[]});
});
facebookCampaign.patch("/campaigns/:id/variants/:variantId",async c=>{
  const a=await auth(c);if(a.response)return a.response;
  const campaign=await c.env.DB.prepare("SELECT id FROM facebook_campaigns WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first();
  if(!campaign)return fail(c,"Campaign not found.",404);
  const b=await c.req.json<any>().catch(()=>null);
  const title=text(b?.title,120),body=text(b?.body,1800);
  const link=b?.linkUrl?normalizeCampaignLink(String(b.linkUrl)):null;
  if(!title||!body||(b?.linkUrl&&!link))return fail(c,"A valid title, post text and optional HTTP(S) link are required.");
  const variant=await c.env.DB.prepare("SELECT id FROM facebook_campaign_variants WHERE id=? AND campaign_id=?").bind(c.req.param("variantId"),campaign.id).first();
  if(!variant)return fail(c,"Campaign version not found.",404);
  await c.env.DB.prepare("UPDATE facebook_campaign_variants SET title=?,body=?,cta=?,link_url=? WHERE id=? AND campaign_id=?")
    .bind(title,body,text(b?.cta,180)||null,link,c.req.param("variantId"),campaign.id).run();
  await c.env.DB.prepare("UPDATE facebook_campaigns SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(campaign.id).run();
  return c.json({updated:true});
});
facebookCampaign.post("/campaigns/:id/destinations",async c=>{
  const a=await auth(c);if(a.response)return a.response;const campaign=await c.env.DB.prepare("SELECT id FROM facebook_campaigns WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first();if(!campaign)return fail(c,"Campaign not found.",404);
  const b=await c.req.json<{destinations?:any[]}>().catch(()=>null);if(!Array.isArray(b?.destinations)||b.destinations.length<1||b.destinations.length>100)return fail(c,"Select 1–100 destinations.");
  let added=0,skipped=0;for(const d of b.destinations){const type=d?.type==="page"?"page":d?.type==="group"?"group":null,target=text(d?.id,160),variant=text(d?.variantId,160);if(!type||!target||!variant){skipped++;continue;}
    const v=await c.env.DB.prepare("SELECT id FROM facebook_campaign_variants WHERE id=? AND campaign_id=?").bind(variant,campaign.id).first();if(!v){skipped++;continue;}
    if(type==="group"){const g=await c.env.DB.prepare("SELECT id,promotion_status FROM facebook_campaign_groups WHERE id=? AND owner_admin_id=?").bind(target,a.admin!.sub).first<any>();if(!g||g.promotion_status!=="permitted"){skipped++;continue;}
      const r=await c.env.DB.prepare("INSERT OR IGNORE INTO facebook_campaign_destinations(id,campaign_id,destination_type,group_id,variant_id,status) VALUES(?,?,'group',?,?,'pending')").bind(uid(),campaign.id,target,variant).run();if(r.meta.changes)added++;else skipped++;
    }else{const p=await c.env.DB.prepare("SELECT p.page_id,p.tasks_json FROM facebook_campaign_pages p JOIN facebook_campaign_accounts a ON a.id=p.account_id WHERE p.page_id=? AND a.owner_admin_id=?").bind(target,a.admin!.sub).first<any>();if(!p||!JSON.parse(p.tasks_json||"[]").includes("CREATE_CONTENT")){skipped++;continue;}
      const when=typeof d.scheduledFor==="string"&&Number.isFinite(Date.parse(d.scheduledFor))?new Date(d.scheduledFor).toISOString():null;
      const r=await c.env.DB.prepare("INSERT OR IGNORE INTO facebook_campaign_destinations(id,campaign_id,destination_type,page_id,variant_id,status,scheduled_for) VALUES(?,?,'page',?,?,?,?)").bind(uid(),campaign.id,target,variant,when?"scheduled":"pending",when).run();if(r.meta.changes)added++;else skipped++;
    }}
  await c.env.DB.prepare("UPDATE facebook_campaigns SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(campaign.id).run();return c.json({added,skipped});
});

facebookCampaign.post("/destinations/:id/publish",async c=>{
  const a=await auth(c);if(a.response)return a.response;
  const d=await c.env.DB.prepare("SELECT d.*,c.owner_admin_id,v.body,v.link_url,v.asset_id,p.page_id,p.encrypted_access_token,p.token_iv FROM facebook_campaign_destinations d JOIN facebook_campaigns c ON c.id=d.campaign_id JOIN facebook_campaign_variants v ON v.id=d.variant_id LEFT JOIN facebook_campaign_pages p ON p.page_id=d.page_id WHERE d.id=? AND c.owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first<any>();
  if(!d)return fail(c,"Destination not found.",404);
  if(d.destination_type==="group"){await c.env.DB.prepare("UPDATE facebook_campaign_destinations SET status='ready' WHERE id=?").bind(d.id).run();const g=await c.env.DB.prepare("SELECT url,posting_identity FROM facebook_campaign_groups WHERE id=?").bind(d.group_id).first<any>();return c.json({mode:"assisted",groupUrl:g?.url,postingIdentity:g?.posting_identity||"profile",message:d.body+(d.link_url?"\n\n"+tracking(d.variant_id):""),status:"ready"});}
  if(!d.encrypted_access_token)return fail(c,"Reconnect the Facebook Page before publishing.",409);
  try{const result=await publishPage(c.env,d);await c.env.DB.prepare("UPDATE facebook_campaign_destinations SET status='published',published_at=CURRENT_TIMESTAMP,external_post_id=?,last_error=NULL WHERE id=?").bind(String(result.post_id||result.id||""),d.id).run();await c.env.DB.prepare("INSERT INTO facebook_campaign_events(id,campaign_id,destination_id,event_type,payload_json) VALUES(?,?,?,'page_published',?)").bind(uid(),d.campaign_id,d.id,JSON.stringify({postId:result.post_id||result.id||null})).run();return c.json({published:true,postId:result.post_id||result.id||null});}
  catch(e){const msg=e instanceof Error?e.message:"Facebook publishing failed.";await c.env.DB.prepare("UPDATE facebook_campaign_destinations SET status='failed',last_error=? WHERE id=?").bind(msg.slice(0,500),d.id).run();return fail(c,msg,502);}
});
facebookCampaign.post("/destinations/:id/confirm",async c=>{
  const a=await auth(c);if(a.response)return a.response;const d=await c.env.DB.prepare("SELECT d.id,d.campaign_id,d.destination_type FROM facebook_campaign_destinations d JOIN facebook_campaigns c ON c.id=d.campaign_id WHERE d.id=? AND c.owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first<any>();
  if(!d||d.destination_type!=="group")return fail(c,"Group destination not found.",404);const b=await c.req.json<{postUrl?:string}>().catch(()=>null),postUrl=b?.postUrl?normalizeCampaignLink(b.postUrl):null;
  await c.env.DB.prepare("UPDATE facebook_campaign_destinations SET status='published',published_at=CURRENT_TIMESTAMP,external_post_id=?,last_error=NULL WHERE id=?").bind(postUrl,d.id).run();await c.env.DB.prepare("INSERT INTO facebook_campaign_events(id,campaign_id,destination_id,event_type,payload_json) VALUES(?,?,?,'group_post_confirmed',?)").bind(uid(),d.campaign_id,d.id,JSON.stringify({postUrl})).run();return c.json({confirmed:true});
});
facebookCampaign.post("/destinations/:id/schedule",async c=>{
  const a=await auth(c);if(a.response)return a.response;const b=await c.req.json<{scheduledFor?:string}>().catch(()=>null),time=b?.scheduledFor?Date.parse(b.scheduledFor):NaN;if(!Number.isFinite(time)||time<Date.now()+60000)return fail(c,"Choose a future time at least one minute from now.");
  const r=await c.env.DB.prepare("UPDATE facebook_campaign_destinations SET status='scheduled',scheduled_for=?,last_error=NULL WHERE id=? AND destination_type='page' AND campaign_id IN (SELECT id FROM facebook_campaigns WHERE owner_admin_id=?)").bind(new Date(time).toISOString(),c.req.param("id"),a.admin!.sub).run();if(!r.meta.changes)return fail(c,"Page destination not found.",404);return c.json({scheduled:true});
});

facebookCampaign.get("/meta/status",async c=>{
  const a=await auth(c);if(a.response)return a.response;const [account,pages]=await Promise.all([
    c.env.DB.prepare("SELECT external_id,display_name,token_expires_at FROM facebook_campaign_accounts WHERE owner_admin_id=? AND account_type='personal' ORDER BY connected_at DESC LIMIT 1").bind(a.admin!.sub).first<any>(),
    c.env.DB.prepare("SELECT p.page_id,p.page_name,p.category,p.tasks_json FROM facebook_campaign_pages p JOIN facebook_campaign_accounts a ON a.id=p.account_id WHERE a.owner_admin_id=? ORDER BY p.page_name").bind(a.admin!.sub).all<any>()
  ]);return c.json({configured:!!(c.env.META_APP_ID&&c.env.META_APP_SECRET),connected:!!account,account:account?{id:account.external_id,name:account.display_name,expiresAt:account.token_expires_at}:null,pages:pages.results??[]});
});
facebookCampaign.get("/meta/connect",async c=>{
  const a=await auth(c);if(a.response)return a.response;if(!c.env.META_APP_ID||!c.env.META_APP_SECRET)return fail(c,"Meta OAuth is not configured. Add META_APP_ID and META_APP_SECRET as Worker secrets.",503);
  const state=base64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"");await c.env.DB.prepare("INSERT INTO facebook_campaign_oauth_states(state,owner_admin_id,expires_at) VALUES(?,?,datetime('now','+10 minutes'))").bind(state,a.admin!.sub).run();
  const redirect=c.env.META_REDIRECT_URI||new URL(c.req.url).origin+"/api/facebook-campaign/meta/callback",url=new URL("https://www.facebook.com/"+graphVersion(c.env)+"/dialog/oauth");url.searchParams.set("client_id",c.env.META_APP_ID);url.searchParams.set("redirect_uri",redirect);url.searchParams.set("state",state);url.searchParams.set("response_type","code");url.searchParams.set("scope","pages_show_list,pages_read_engagement,pages_manage_posts");return c.redirect(url.toString(),302);
});
facebookCampaign.get("/meta/callback",async c=>{
  const state=text(c.req.query("state"),200),code=text(c.req.query("code"),4000);if(!state||!code||!c.env.META_APP_ID||!c.env.META_APP_SECRET||!c.env.SESSION_SECRET)return c.text("Facebook connection could not be completed.",400);
  const pending=await c.env.DB.prepare("SELECT owner_admin_id FROM facebook_campaign_oauth_states WHERE state=? AND expires_at>CURRENT_TIMESTAMP").bind(state).first<{owner_admin_id:string}>();await c.env.DB.prepare("DELETE FROM facebook_campaign_oauth_states WHERE state=?").bind(state).run();if(!pending)return c.text("Connection link expired. Return to TONBYT and try again.",400);
  const admin=await c.env.DB.prepare("SELECT id FROM admin_users WHERE id=? AND role='owner' AND is_active=1").bind(pending.owner_admin_id).first();if(!admin)return c.text("Owner account is no longer active.",403);
  try{
    const endpoint="https://graph.facebook.com/"+graphVersion(c.env)+"/oauth/access_token",redirect=c.env.META_REDIRECT_URI||new URL(c.req.url).origin+"/api/facebook-campaign/meta/callback";
    const shortUrl=new URL(endpoint);shortUrl.searchParams.set("client_id",c.env.META_APP_ID);shortUrl.searchParams.set("client_secret",c.env.META_APP_SECRET);shortUrl.searchParams.set("redirect_uri",redirect);shortUrl.searchParams.set("code",code);const short=await graph(shortUrl.toString());
    const longUrl=new URL(endpoint);longUrl.searchParams.set("grant_type","fb_exchange_token");longUrl.searchParams.set("client_id",c.env.META_APP_ID);longUrl.searchParams.set("client_secret",c.env.META_APP_SECRET);longUrl.searchParams.set("fb_exchange_token",short.access_token);const long=await graph(longUrl.toString());const token=String(long.access_token||short.access_token);
    const me=await graph("https://graph.facebook.com/"+graphVersion(c.env)+"/me?fields=id,name&access_token="+encodeURIComponent(token)),sealed=await seal(c.env.SESSION_SECRET,token),expires=new Date(Date.now()+Number(long.expires_in||short.expires_in||5184000)*1000).toISOString();
    await c.env.DB.prepare("INSERT INTO facebook_campaign_accounts(id,owner_admin_id,account_type,external_id,display_name,encrypted_access_token,token_iv,token_expires_at) VALUES(?,?,'personal',?,?,?,?,?) ON CONFLICT(owner_admin_id,account_type,external_id) DO UPDATE SET display_name=excluded.display_name,encrypted_access_token=excluded.encrypted_access_token,token_iv=excluded.token_iv,token_expires_at=excluded.token_expires_at,connected_at=CURRENT_TIMESTAMP").bind(uid(),pending.owner_admin_id,String(me.id),text(me.name,160),sealed.ciphertext,sealed.iv,expires).run();
    const account=await c.env.DB.prepare("SELECT id FROM facebook_campaign_accounts WHERE owner_admin_id=? AND account_type='personal' AND external_id=?").bind(pending.owner_admin_id,String(me.id)).first<any>();
    const pageData=await graph("https://graph.facebook.com/"+graphVersion(c.env)+"/me/accounts?fields=id,name,access_token,category,tasks&access_token="+encodeURIComponent(token));
    for(const page of pageData.data||[]){if(!page.id||!page.access_token)continue;const encrypted=await seal(c.env.SESSION_SECRET,String(page.access_token));await c.env.DB.prepare("INSERT INTO facebook_campaign_pages(id,account_id,page_id,page_name,category,tasks_json,encrypted_access_token,token_iv) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(account_id,page_id) DO UPDATE SET page_name=excluded.page_name,category=excluded.category,tasks_json=excluded.tasks_json,encrypted_access_token=excluded.encrypted_access_token,token_iv=excluded.token_iv,updated_at=CURRENT_TIMESTAMP").bind(uid(),account.id,String(page.id),text(page.name,160),text(page.category,120)||null,JSON.stringify(page.tasks||[]),encrypted.ciphertext,encrypted.iv).run();}
    return c.redirect(new URL("/facebook-campaign/?connected=1",new URL(c.req.url).origin).toString(),302);
  }catch(e){console.error("Facebook OAuth callback failed",e);return c.redirect(new URL("/facebook-campaign/?connection_error=1",new URL(c.req.url).origin).toString(),302);}
});

facebookCampaign.get("/campaigns/:id/analytics",async c=>{
  const a=await auth(c);if(a.response)return a.response;const campaign=await c.env.DB.prepare("SELECT id FROM facebook_campaigns WHERE id=? AND owner_admin_id=?").bind(c.req.param("id"),a.admin!.sub).first();if(!campaign)return fail(c,"Campaign not found.",404);
  const [statuses,clicks,events]=await Promise.all([
    c.env.DB.prepare("SELECT status,COUNT(*) count FROM facebook_campaign_destinations WHERE campaign_id=? GROUP BY status").bind(campaign.id).all(),
    c.env.DB.prepare("SELECT COUNT(*) count FROM facebook_campaign_events WHERE campaign_id=? AND event_type='link_click'").bind(campaign.id).first<any>(),
    c.env.DB.prepare("SELECT event_type,COUNT(*) count FROM facebook_campaign_events WHERE campaign_id=? GROUP BY event_type").bind(campaign.id).all()
  ]);return c.json({statuses:statuses.results??[],clicks:clicks?.count??0,events:events.results??[]});
});
facebookCampaign.get("/track/:variantId",async c=>{
  const v=await c.env.DB.prepare("SELECT v.id,v.link_url,v.campaign_id FROM facebook_campaign_variants v WHERE v.id=?").bind(c.req.param("variantId")).first<any>();if(!v||!v.link_url)return c.text("Campaign link not found.",404);const target=normalizeCampaignLink(v.link_url);if(!target)return c.text("Invalid campaign link.",400);
  await c.env.DB.prepare("INSERT INTO facebook_campaign_events(id,campaign_id,event_type,payload_json) VALUES(?,?,'link_click',?)").bind(uid(),v.campaign_id,JSON.stringify({variantId:v.id,referer:text(c.req.header("Referer"),300)})).run();const url=new URL(target);url.searchParams.set("utm_source","facebook");url.searchParams.set("utm_medium","community");url.searchParams.set("utm_campaign",v.campaign_id);url.searchParams.set("utm_content",v.id);return c.redirect(url.toString(),302);
});

export async function processScheduledFacebookPagePosts(env:Env){
  if(!env.SESSION_SECRET||!env.META_APP_ID)return {processed:0,skipped:true};
  const due=await env.DB.prepare("SELECT d.id,d.campaign_id,d.page_id,d.variant_id,v.body,v.link_url,v.asset_id,p.encrypted_access_token,p.token_iv FROM facebook_campaign_destinations d JOIN facebook_campaign_variants v ON v.id=d.variant_id JOIN facebook_campaign_pages p ON p.page_id=d.page_id JOIN facebook_campaign_accounts a ON a.id=p.account_id WHERE d.destination_type='page' AND d.status='scheduled' AND d.scheduled_for<=CURRENT_TIMESTAMP ORDER BY d.scheduled_for LIMIT 5").all<any>();let processed=0;
  for(const item of due.results??[]){try{const result=await publishPage(env,item);await env.DB.prepare("UPDATE facebook_campaign_destinations SET status='published',published_at=CURRENT_TIMESTAMP,external_post_id=?,last_error=NULL WHERE id=? AND status='scheduled'").bind(String(result.post_id||result.id||""),item.id).run();await env.DB.prepare("INSERT INTO facebook_campaign_events(id,campaign_id,destination_id,event_type,payload_json) VALUES(?,?,?,'page_published',?)").bind(uid(),item.campaign_id,item.id,JSON.stringify({scheduled:true})).run();}
    catch(e){await env.DB.prepare("UPDATE facebook_campaign_destinations SET status='failed',last_error=? WHERE id=? AND status='scheduled'").bind((e instanceof Error?e.message:"Scheduled publishing failed.").slice(0,500),item.id).run();}processed++;}
  return {processed,skipped:false};
}
