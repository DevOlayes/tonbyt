import { Hono } from "hono";
import { facebookCampaign, processScheduledFacebookPagePosts } from "./facebook-campaign";
import { emailBroadcast, processEmailBroadcastQueue } from "./email-broadcast";
import { validateTelegramInitData } from "./telegram-auth";
import { recordActivityEvent } from "./activity";
import { grantInitialReward, getRewardSummary, createInitialRewardPolicyVersion } from "./rewards";
import { getCoreSummary, activateCore, collectCore, grantCoreBoost, getAutoClaimPricing, purchaseCoreAutoClaim, setCoreSetting, processCoreAutoClaims, revokeCoreBoost } from "./core";
import { getCheckinSummary, claimDailyCheckin } from "./checkins";
import { estimateTelegramAccountAgeFromId } from "./identity/telegram-id-estimator";
import { buildIdentitySnapshot } from "./identity/identity-engine";
import { recordEligibilityVerification } from "./identity/eligibility-records";
import { createSessionToken, verifySessionTokenClaims } from "./session";
import { createAdminSession, verifyAdminSession, verifyAdminPassword, hashAdminPassword, type AdminRole, type AdminClaims } from "./admin-auth";
import { listTasks, startTask, submitTask, reviewTask, completeAutomaticTask, applyGlobalReduction, hasTonbytNameSuffix } from "./tasks";
import { verifyTonProof, normalizeTonWalletAddress } from "./ton-proof";
import { buildCsv } from "./admin-export";
import { getRewardReconciliation, getMonthlyRewardBudgetStatus, setMonthlyRewardBudget } from "./reward-audit";
import { createReferralAttribution, attachPendingReferral, evaluateReferralForUser, creditReferralCommission, getReferralDashboard, reconcileReferralDashboard, getFoundersStatus, requestFoundersReview, reviewFoundersQualification } from "./referrals";
import { evaluateGramCampaignForUser, getGramCampaignUserStatus, joinGramReferralCampaign } from "./gram-campaign";
import { getMysteryBoxCatalogue, getMysteryBoxHistory, getMysteryBoxPurchases, purchaseMysteryBox, unwrapMysteryBox, configureMysteryBoxes, type MysteryBoxTierKey, type MysteryBoxOutcomeKey } from "./mystery-boxes";
type Bindings={DB:D1Database;EMAIL_BROADCAST_QUEUE:Queue<{campaignId:string}>;ASSETS:Fetcher;RESEND_API_KEY?:string;RESEND_WEBHOOK_SECRET?:string;TELEGRAM_BOT_TOKEN:string;MYSTERY_BOX_TEST_MODE?:string;TELEGRAM_WEBHOOK_SECRET?:string;MINI_APP_URL?:string;TON_NETWORK?:string;SESSION_SECRET:string;ADMIN_EMAIL?:string;ADMIN_PASSWORD?:string;FEATURE_ONBOARDING?:string;FEATURE_ADMIN?:string;AI?:{run(model:string,input:Record<string,unknown>):Promise<unknown>};META_APP_ID?:string;META_APP_SECRET?:string;META_REDIRECT_URI?:string;META_GRAPH_VERSION?:string};
type UserRow={id:string;first_name:string;last_name:string|null;username:string|null;language_code:string|null;photo_url:string|null;display_name:string|null;onboarding_completed_at:string|null;created_at:string};
type AdminRow={id:string;email:string;password_hash:string;role:AdminRole;is_active:number};
const permissions:Record<AdminRole,string[]>={owner:["dashboard.read","users.read","users.export","admins.manage","settings.manage","audit.read","support.manage","marketing.manage"],admin:["dashboard.read","users.read","users.export","support.manage"],support:["dashboard.read","users.read","support.manage"],viewer:["dashboard.read","users.read"]};
const hasPermission=(admin:AdminClaims,permission:string)=>permissions[admin.role]?.includes(permission)??false;
const app=new Hono<{Bindings:Bindings}>();
async function sealShareToken(secret:string,token:string):Promise<{ciphertext:string;iv:string}>{
 const keyBytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
 const key=await crypto.subtle.importKey("raw",keyBytes,{name:"AES-GCM"},false,["encrypt"]);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(token));
 const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
 return {ciphertext:hex(new Uint8Array(encrypted)),iv:hex(iv)};
}
async function openShareToken(secret:string,ciphertext:string,ivHex:string):Promise<string>{
 const fromHex=(value:string)=>new Uint8Array(value.match(/.{2}/g)?.map(byte=>parseInt(byte,16))??[]);
 const keyBytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
 const key=await crypto.subtle.importKey("raw",keyBytes,{name:"AES-GCM"},false,["decrypt"]);
 const decrypted=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromHex(ivHex)},key,fromHex(ciphertext));
 return new TextDecoder().decode(decrypted);
}

app.use("/api/*",async(c,next)=>{const origin=c.req.header("Origin");if(origin&&origin!==new URL(c.req.url).origin&&origin!=="http://localhost:5173"&&origin!=="http://localhost:5174")return c.json({error:"Origin not allowed"},403);await next();});
app.use("*",async(c,next)=>{await next();const headers=new Headers(c.res.headers);headers.set("X-Content-Type-Options","nosniff");headers.set("Referrer-Policy","strict-origin-when-cross-origin");headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");headers.set("Cross-Origin-Resource-Policy","same-origin");if(new URL(c.req.url).protocol==="https:")headers.set("Strict-Transport-Security","max-age=31536000");c.res=new Response(c.res.body,{status:c.res.status,statusText:c.res.statusText,headers});});
app.use("/api/*",async(c,next)=>{const start=Date.now();const requestId=crypto.randomUUID();await next();console.log(JSON.stringify({level:"info",event:"api_request",requestId,method:c.req.method,path:new URL(c.req.url).pathname,status:c.res.status,durationMs:Date.now()-start}));});
app.onError((err,c)=>{console.error(JSON.stringify({level:"error",event:"api_error",path:new URL(c.req.url).pathname,message:err.message}));return c.json({error:"Internal server error"},500);});
app.use("/api/*",async(c,next)=>{
 const path=new URL(c.req.url).pathname;
 if(path.startsWith("/api/admin/")&&(/\/tasks\/submissions\/[^/]+\/review$/.test(path)||/\/founders\/reviews\/[^/]+$/.test(path))){
  const paused=await c.env.DB.prepare("SELECT enabled FROM admin_platform_controls WHERE control_key='platform_paused'").first<{enabled:number}>();
  if(paused?.enabled===1)return c.json({error:"Reward approvals are paused by the platform owner.",code:"PLATFORM_PAUSED"},503);
 }
 if(c.req.method==="GET"||path.startsWith("/api/admin/")||path==="/api/telegram/webhook"){await next();return;}
 const feature=path.startsWith("/api/core/")?"core_enabled":path.startsWith("/api/checkins/")?"checkins_enabled":path.startsWith("/api/tasks/")?"tasks_enabled":path.startsWith("/api/referrals/")||path.startsWith("/api/founders/")?"referrals_enabled":path.startsWith("/api/mystery-boxes/")?"mystery_vaults_enabled":null;
 if(!feature){await next();return;}
 const rows=await c.env.DB.prepare("SELECT control_key,enabled FROM admin_platform_controls WHERE control_key IN ('platform_paused',?)").bind(feature).all<{control_key:string;enabled:number}>();
 const controls=new Map((rows.results??[]).map(row=>[row.control_key,row.enabled]));
 if(controls.get("platform_paused")===1)return c.json({error:"TONBYT actions are temporarily paused. Please try again later.",code:"PLATFORM_PAUSED"},503);
 if(controls.get(feature)===0)return c.json({error:"This TONBYT feature is temporarily unavailable.",code:"FEATURE_PAUSED"},503);
 await next();
});
app.post("/api/diagnostics/client-error",async c=>{
 const length=Number(c.req.header("Content-Length")??0);
 if(length>8192)return c.json({accepted:false},413);
 const body=await c.req.json<{kind?:unknown;message?:unknown;stack?:unknown;componentStack?:unknown;stage?:unknown;timestamp?:unknown;userAgent?:unknown}>().catch(()=>null);
 if(!body||typeof body.kind!=="string"||typeof body.message!=="string")return c.json({accepted:false},400);
 const safe=(value:unknown,max:number)=>String(value??"").replace(/Bearer\s+[^\s]+/gi,"Bearer [redacted]").replace(/(?:initData|token|authorization|session)=?[^&\s]*/gi,"[redacted]").slice(0,max);
 console.error(JSON.stringify({level:"error",event:"TONBYT_CLIENT_DIAGNOSTIC",kind:safe(body.kind,80),message:safe(body.message,1200),stack:safe(body.stack,1800),componentStack:safe(body.componentStack,1200),stage:safe(body.stage,100),clientTimestamp:safe(body.timestamp,40),userAgent:safe(body.userAgent,300)}));
 return c.json({accepted:true},202,{"Cache-Control":"no-store"});
});
app.get("/health",c=>c.json({service:"tonbyt-api",status:"ok"}));
app.post("/api/telegram/webhook",async c=>{
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot is not configured"},503);
 const expected=c.env.TELEGRAM_WEBHOOK_SECRET??"";
 const supplied=c.req.header("X-Telegram-Bot-Api-Secret-Token")??"";
 if(!expected||!constantTimeEqual(expected,supplied))return c.json({error:"Unauthorized webhook"},401);
 const length=Number(c.req.header("Content-Length")??0);
 if(length>65536)return c.json({error:"Payload too large"},413);
 const update=await c.req.json<{update_id?:number;message?:{text?:string;chat?:{id?:number|string;type?:string};from?:{id?:number}};my_chat_member?:{chat?:{id?:number|string;type?:string;username?:string;title?:string};new_chat_member?:{status?:string}};channel_post?:{chat?:{id?:number|string;type?:string;username?:string;title?:string}};chat_member?:{chat?:{id?:number|string;type?:string;username?:string;title?:string};date?:number;old_chat_member?:{status?:string;is_member?:boolean;user?:{id?:number}};new_chat_member?:{status?:string;is_member?:boolean;user?:{id?:number}}}}>().catch(()=>null);
 if(!Number.isSafeInteger(update?.update_id))return c.json({ok:true});
 const botMembership=update?.my_chat_member;
 if(botMembership?.chat?.type==="channel"&&botMembership.chat.id!==undefined&&botMembership.new_chat_member?.status){
  await c.env.DB.prepare("INSERT INTO telegram_channel_chats(chat_id,username,title,bot_status,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(chat_id) DO UPDATE SET username=excluded.username,title=excluded.title,bot_status=excluded.bot_status,updated_at=CURRENT_TIMESTAMP").bind(String(botMembership.chat.id),botMembership.chat.username??null,botMembership.chat.title??null,botMembership.new_chat_member.status).run();
 }
 const memberUpdate=update?.chat_member;
 if(memberUpdate?.chat?.type==="channel"&&memberUpdate.chat.id!==undefined&&memberUpdate.new_chat_member?.user?.id!==undefined){
  const chatId=String(memberUpdate.chat.id);
  await c.env.DB.prepare("INSERT INTO telegram_channel_chats(chat_id,username,title,bot_status,updated_at) VALUES(?,?,?,'administrator',CURRENT_TIMESTAMP) ON CONFLICT(chat_id) DO UPDATE SET username=excluded.username,title=excluded.title,updated_at=CURRENT_TIMESTAMP").bind(chatId,memberUpdate.chat.username??null,memberUpdate.chat.title??null).run();
  const oldStatus=memberUpdate.old_chat_member?.status??"left";
  const newStatus=memberUpdate.new_chat_member.status;
  const wasMember=["member","administrator","creator"].includes(oldStatus)||(oldStatus==="restricted"&&memberUpdate.old_chat_member?.is_member===true);
  const isMember=["member","administrator","creator"].includes(newStatus??"")||(newStatus==="restricted"&&memberUpdate.new_chat_member.is_member===true);
  if(isMember&&!wasMember){
   const task=await c.env.DB.prepare("SELECT destination_url,enabled FROM tasks WHERE task_key='join_official_channel' AND verification_method='automatic'").first<{destination_url:string|null;enabled:number}>();
   let matches=false;
   if(task?.enabled===1&&task.destination_url){
    try{
     const target=new URL(task.destination_url);const slug=target.pathname.split("/").filter(Boolean)[0]??"";
     if(/^[A-Za-z0-9_]{5,64}$/.test(slug)&&slug!=="c"&&slug!=="joinchat")matches=(memberUpdate.chat.username??"").toLowerCase()===slug.toLowerCase();
     else{
      const registered=await c.env.DB.prepare("SELECT COUNT(*) AS count FROM telegram_channel_chats WHERE bot_status IN ('administrator','creator')").first<{count:number}>();
      matches=(registered?.count??0)===1;
     }
    }catch{matches=false;}
   }
   if(matches){
    // Membership events are observed here, but rewards are never credited by the webhook. The member must verify and explicitly claim in the Mini App.
   }
  }
 }
 const channelPost=update?.channel_post;
 if(channelPost?.chat?.type==="channel"&&channelPost.chat.id!==undefined){
  await c.env.DB.prepare("INSERT INTO telegram_channel_chats(chat_id,username,title,bot_status,updated_at) VALUES(?,?,?,'administrator',CURRENT_TIMESTAMP) ON CONFLICT(chat_id) DO UPDATE SET username=excluded.username,title=excluded.title,updated_at=CURRENT_TIMESTAMP").bind(String(channelPost.chat.id),channelPost.chat.username??null,channelPost.chat.title??null).run();
 }
 const message=update?.message;
 const chatId=message?.chat?.id;
 const text=typeof message?.text==="string"?message.text.trim():"";
 if(chatId===undefined||message?.chat?.type!=="private"||!text.startsWith("/"))return c.json({ok:true});
 const parts=text.split(/\s+/);
 const command=parts[0].split("@")[0].toLowerCase();
 if(command!=="/start"&&command!=="/help")return c.json({ok:true});
 const startPayload=command==="/start"&&typeof parts[1]==="string"?parts[1]:"";
 if(startPayload.startsWith("ref_")&&message?.from?.id){
  const referralId=startPayload.slice(4);
  let link:{id:string;user_id:string;telegram_id:string}|null=null;
  if(/^[0-9]{1,20}$/.test(referralId)){
   link=await c.env.DB.prepare("SELECT l.id,l.user_id,u.telegram_id FROM referral_share_links l JOIN users u ON u.id=l.user_id WHERE u.telegram_id=? AND l.revoked_at IS NULL").bind(referralId).first<{id:string;user_id:string;telegram_id:string}>();
  }else if(/^[a-f0-9]{32}$/.test(referralId)){
   // Continue accepting previously issued random-token links during the transition.
   const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(referralId));
   const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
   link=await c.env.DB.prepare("SELECT l.id,l.user_id,u.telegram_id FROM referral_share_links l JOIN users u ON u.id=l.user_id WHERE l.token_hash=? AND l.revoked_at IS NULL").bind(tokenHash).first<{id:string;user_id:string;telegram_id:string}>();
  }
  const visitorTelegramId=String(message.from.id);
  if(link&&link.telegram_id!==visitorTelegramId){
   await c.env.DB.batch([
    c.env.DB.prepare("INSERT OR IGNORE INTO referral_share_clicks(share_link_id,visitor_telegram_id) VALUES(?,?)").bind(link.id,visitorTelegramId),
    c.env.DB.prepare("UPDATE referral_share_links SET click_count=click_count+1 WHERE id=? AND changes()=1").bind(link.id)
   ]);
   // Retry-safe: a previous delivery may have stored the click before the reward/event step failed.
   // Both downstream operations are independently idempotent, so retry them for every valid visit.
   await completeAutomaticTask(c.env.DB,link.user_id,"first_referral_share");
   await recordActivityEvent(c.env.DB,{userId:link.user_id,eventType:"task_completed",sourceType:"tracked_referral_share",sourceReference:link.id,idempotencyKey:"referral-share-click:"+link.id+":"+visitorTelegramId});
   const referred=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(visitorTelegramId).first<{id:string}>();
   await createReferralAttribution(c.env.DB,{referrerUserId:link.user_id,referredTelegramId:visitorTelegramId,referredUserId:referred?.id??null,shareLinkId:link.id});
  }
 }
 const miniAppUrl=c.env.MINI_APP_URL??"https://tonbyt-api-dev.kyledicks2002.workers.dev/";
 const welcome="👀 How OG are you on Telegram?\n\nDiscover your identity. Activate your Core. Earn rewards.\n\nYour TONBYT journey starts now. 🚀\n\nTap below to begin 👇";
 const replyMarkup={inline_keyboard:[[{text:"Open TONBYT",style:"primary",web_app:{url:miniAppUrl}}]]};
 let response:Response;
 if(command==="/help"){
  response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/sendMessage",{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({chat_id:chatId,text:"TONBYT helps you discover your Telegram identity and participate in the TONBYT community. Open the Mini App to continue.",reply_markup:replyMarkup})
  });
 }else{
  // Telegram fetches the public Worker GIF asset directly so the bot
  // welcome uses the approved animated TONBYT artwork.
  const animationUrl=new URL("welcome.gif",miniAppUrl).toString();
  response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/sendAnimation",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({chat_id:chatId,animation:animationUrl,caption:welcome,reply_markup:replyMarkup})
  });
 }
 const telegramBody=await response.clone().text();
 let telegramResult:{ok?:boolean;description?:string;error_code?:number}={};
 try{telegramResult=JSON.parse(telegramBody) as typeof telegramResult;}catch{}
 if(!response.ok||telegramResult.ok===false){
  console.error(JSON.stringify({level:"error",event:"telegram_bot_send_failed",status:response.status,errorCode:telegramResult.error_code,description:telegramResult.description,updateId:update?.update_id,command}));
  if(command==="/start"){
   const fallback=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/sendMessage",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({chat_id:chatId,text:welcome,reply_markup:replyMarkup})
   });
   const fallbackBody=await fallback.clone().text();
   let fallbackResult:{ok?:boolean;description?:string}={};
   try{fallbackResult=JSON.parse(fallbackBody) as typeof fallbackResult;}catch{}
   if(fallback.ok&&fallbackResult.ok!==false)return c.json({ok:true,photoFallback:true});
   console.error(JSON.stringify({level:"error",event:"telegram_welcome_fallback_failed",status:fallback.status,description:fallbackResult.description,updateId:update?.update_id}));
  }
  // Acknowledge permanent Bot API rejections so Telegram does not retry forever.
  return c.json({ok:true,deliveryError:true},200);
 }
 return c.json({ok:true});
});

app.get("/api/referrals/dashboard",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const dashboard=await getReferralDashboard(c.env.DB,user.id);
 c.executionCtx.waitUntil(reconcileReferralDashboard(c.env.DB,user.id).catch(error=>console.error("referral_dashboard_reconcile_failed",user.id,error)));
 return c.json({referrals:dashboard},200,{"Cache-Control":"no-store"});
});
app.get("/api/founders/status",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 return c.json({founders:await getFoundersStatus(c.env.DB,user.id)},200,{"Cache-Control":"no-store"});
});
app.post("/api/founders/request-review",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const result=await requestFoundersReview(c.env.DB,user.id);
 if(!result.ok)return c.json({error:result.reason},409);
 return c.json({review:result.review},201,{"Cache-Control":"no-store"});
});
app.get("/api/admin/referrals/overview",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const [totals,stages,commissions]=await Promise.all([
  c.env.DB.prepare("SELECT COUNT(*) AS invitations,COUNT(qualified_at) AS qualified,COUNT(first_core_activated_at) AS activated,COUNT(active_at) AS active FROM referral_attributions").first(),
  c.env.DB.prepare("SELECT stage,COUNT(*) AS total FROM referral_stage_events GROUP BY stage").all(),
  c.env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM reward_ledger WHERE reward_type='referral_commission' AND currency='TONBYT'").first()
 ]);
 return c.json({totals,stages:stages.results??[],commissionTonbyt:commissions?.total??0},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/founders/campaign",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const [campaign,tiers]=await Promise.all([c.env.DB.prepare("SELECT * FROM founders_campaign_settings WHERE id='default'").first(),c.env.DB.prepare("SELECT * FROM founders_tiers ORDER BY qualified_referrals_required").all()]);
 return c.json({campaign,tiers:tiers.results??[]},200,{"Cache-Control":"no-store"});
});
app.put("/api/admin/founders/campaign",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{enabled?:boolean;startsAt?:string|null;endsAt?:string|null;tiers?:Array<{key:string;required:number;tonbytReward:number;bytPointsReward:number;enabled?:boolean}>}>().catch(()=>null);
 if(!body||typeof body.enabled!=="boolean"||!(body.startsAt===null||typeof body.startsAt==="string")||!(body.endsAt===null||typeof body.endsAt==="string"))return c.json({error:"enabled, startsAt and endsAt are required"},400);
 if(body.startsAt&&!Number.isFinite(Date.parse(body.startsAt)))return c.json({error:"Invalid campaign start date"},400);
 if(body.endsAt&&!Number.isFinite(Date.parse(body.endsAt)))return c.json({error:"Invalid campaign end date"},400);
 if(body.startsAt&&body.endsAt&&Date.parse(body.endsAt)<=Date.parse(body.startsAt))return c.json({error:"Campaign end must be after start"},400);
 if(body.enabled&&(!body.startsAt||!body.endsAt))return c.json({error:"Set campaign start and end dates before opening it"},400);
 const startsAtMs=body.startsAt?Date.parse(body.startsAt):Number.NaN;const endsAtMs=body.endsAt?Date.parse(body.endsAt):Number.NaN;
 if((body.startsAt&&!Number.isFinite(startsAtMs))||(body.endsAt&&!Number.isFinite(endsAtMs))||Boolean(body.startsAt)!==Boolean(body.endsAt))return c.json({error:"Provide both valid Founders campaign dates"},400);
 if(body.startsAt&&body.endsAt&&endsAtMs<=startsAtMs)return c.json({error:"Founders campaign end date must be after its start date"},400);
 if(body.tiers)for(const t of body.tiers)if(!["early_supporter","growth_supporter","founding_ambassador"].includes(t.key)||![t.required,t.tonbytReward,t.bytPointsReward].every(Number.isSafeInteger)||t.required<=0||t.tonbytReward<=0||t.bytPointsReward<0)return c.json({error:"Invalid Founders tier configuration"},400);
 await c.env.DB.prepare("UPDATE founders_campaign_settings SET enabled=?,starts_at=?,ends_at=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id='default'").bind(body.enabled?1:0,body.startsAt?new Date(body.startsAt).toISOString():null,body.endsAt?new Date(body.endsAt).toISOString():null,admin.sub).run();
 for(const tier of body.tiers??[])await c.env.DB.prepare("UPDATE founders_tiers SET qualified_referrals_required=?,tonbyt_reward=?,byt_points_reward=?,enabled=?,updated_at=CURRENT_TIMESTAMP WHERE tier_key=?").bind(tier.required,tier.tonbytReward,tier.bytPointsReward,tier.enabled===false?0:1,tier.key).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'founders.campaign.update','founders_campaign')").bind(admin.sub).run();
 const [campaign,tiers]=await Promise.all([c.env.DB.prepare("SELECT * FROM founders_campaign_settings WHERE id='default'").first(),c.env.DB.prepare("SELECT * FROM founders_tiers ORDER BY qualified_referrals_required").all()]);
 return c.json({updated:true,campaign,tiers:tiers.results??[]},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/founders/reviews",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT r.id,r.user_id,r.tier_key,r.status,r.review_reason,r.created_at,u.telegram_id,u.username,u.display_name FROM founders_qualification_reviews r JOIN users u ON u.id=r.user_id ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 500").all();
 return c.json({reviews:rows.results??[]},200,{"Cache-Control":"no-store"});
});
app.post("/api/admin/founders/reviews/:reviewId",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{decision?:string;reason?:string}>().catch(()=>null);
 if(!body||!(body.decision==="approve"||body.decision==="reject"))return c.json({error:"decision must be approve or reject"},400);
 const result=await reviewFoundersQualification(c.env.DB,c.req.param("reviewId"),admin.sub,body.decision,body.reason);
 if(!result.ok)return c.json({error:result.reason},409);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,?, 'founders_review')").bind(admin.sub,"founders.review."+body.decision).run();
 return c.json({review:result},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/founders/eligible.csv",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("WITH qualified AS (SELECT referrer_user_id,COUNT(*) AS qualified_referrals FROM referral_attributions WHERE qualified_at IS NOT NULL GROUP BY referrer_user_id) SELECT u.telegram_id,u.username,u.display_name,q.qualified_referrals,(SELECT tier_key FROM founders_tiers WHERE enabled=1 AND qualified_referrals_required<=q.qualified_referrals ORDER BY qualified_referrals_required DESC LIMIT 1) AS tier_key,r.status AS review_status FROM qualified q JOIN users u ON u.id=q.referrer_user_id LEFT JOIN founders_qualification_reviews r ON r.user_id=u.id AND r.tier_key=(SELECT tier_key FROM founders_tiers WHERE enabled=1 AND qualified_referrals_required<=q.qualified_referrals ORDER BY qualified_referrals_required DESC LIMIT 1) WHERE q.qualified_referrals>=(SELECT MIN(qualified_referrals_required) FROM founders_tiers WHERE enabled=1) AND EXISTS(SELECT 1 FROM identity_results i WHERE i.user_id=u.id AND i.combined_title IS NOT NULL) AND EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=u.id AND t.task_key='join_official_channel') AND EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=u.id AND t.task_key='connect_ton_wallet') ORDER BY q.qualified_referrals DESC").all<any>();
 const quote=(v:unknown)=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const csv=["telegram_id,username,display_name,qualified_referrals,tier_key,review_status",...(rows.results??[]).map((r:any)=>[r.telegram_id,r.username,r.display_name,r.qualified_referrals,r.tier_key,r.review_status].map(quote).join(","))].join("\n");
 return new Response(csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=tonbyt-founders-eligible.csv","Cache-Control":"no-store"}});
});
app.get("/api/telegram/bot-info",async c=>{
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot is not configured"},503);
 const response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getMe");
 if(!response.ok)return c.json({error:"Unable to load Telegram bot information"},502);
 const result=await response.json<{ok?:boolean;result?:{username?:string}}>();
 const username=result.result?.username;
 if(!result.ok||!username)return c.json({error:"Telegram bot username is unavailable"},502);
 return c.json({username,url:"https://t.me/"+username},200,{"Cache-Control":"public, max-age=3600"});
});
app.post("/api/referrals/share-link",async c=>{
 const telegramId=await getTelegramId(c);
 if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot is not configured"},503);
 const botResponse=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getMe");
 if(!botResponse.ok)return c.json({error:"Unable to load Telegram bot information"},502);
 const botData=await botResponse.json<{ok?:boolean;result?:{username?:string}}>();
 const username=botData.result?.username;
 if(!botData.ok||!username)return c.json({error:"Telegram bot username is unavailable"},502);
 const token=String(telegramId);
 const tokenHashBytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("tonbyt-referral:"+token));
 const tokenHash=Array.from(new Uint8Array(tokenHashBytes),b=>b.toString(16).padStart(2,"0")).join("");
 let link=await c.env.DB.prepare("SELECT id FROM referral_share_links WHERE user_id=? AND revoked_at IS NULL LIMIT 1").bind(user.id).first<{id:string}>();
 if(!link){
  // Preserve existing random-token hashes and ciphertext so previously issued links keep working.
  link=await c.env.DB.prepare("INSERT INTO referral_share_links(user_id,token_hash,token_ciphertext,token_iv) VALUES(?,?,NULL,NULL) RETURNING id").bind(user.id,tokenHash).first<{id:string}>();
 }
 if(!link)return c.json({error:"Unable to create a tracked invitation"},500);
 return c.json({referralUrl:"https://t.me/"+username+"?start=ref_"+token,linkId:link.id,tracking:"Telegram ID attribution; unique Telegram opens; self-clicks excluded"},200,{"Cache-Control":"no-store"});
});
app.on(["GET","HEAD"],"/api/share/media/:token",async c=>{
 const token=c.req.param("token");
 if(!/^[a-f0-9]{64}$/.test(token))return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 // Read the BLOB as hex text. D1's HTTP and Worker bindings can expose BLOB
 // values differently; SQLite hex() gives us a stable, byte-exact value.
 const media=await c.env.DB.prepare("SELECT hex(media_blob) AS media_hex,content_type FROM share_card_media WHERE token_hash=? AND expires_at>CURRENT_TIMESTAMP").bind(tokenHash).first<{media_hex:string;content_type:string}>();
 if(!media)return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
 const mediaHex=media.media_hex,allowedType=media.content_type==="image/jpeg"||media.content_type==="video/mp4";
 if(typeof mediaHex!=="string"||mediaHex.length<6||mediaHex.length%2!==0||mediaHex.length>3_000_000||!allowedType||!/^[0-9a-f]+$/i.test(mediaHex))return new Response("Stored Story media is invalid.",{status:500,headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});
 const mediaBytes=new Uint8Array(mediaHex.length/2);for(let i=0;i<mediaBytes.length;i++)mediaBytes[i]=Number.parseInt(mediaHex.slice(i*2,i*2+2),16);
 const isJpeg=media.content_type==="image/jpeg"&&mediaBytes[0]===0xff&&mediaBytes[1]===0xd8&&mediaBytes[2]===0xff,isMp4=media.content_type==="video/mp4"&&String.fromCharCode(...mediaBytes.slice(4,8))==="ftyp";
 if(!isJpeg&&!isMp4)return new Response("Stored Story media signature is invalid.",{status:500,headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});
 const responseBytes=mediaBytes.slice(),headers={"Content-Type":media.content_type,"Content-Length":String(responseBytes.byteLength),"Cache-Control":"public, max-age=3600","X-Content-Type-Options":"nosniff"};
 return new Response(c.req.method==="HEAD"?null:responseBytes.buffer,{headers});
});
app.post("/api/share/story-media",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const body=await c.req.json<{mediaBase64?:string;contentType?:string;imageBase64?:string}>().catch(()=>null),mediaBase64=body?.mediaBase64??body?.imageBase64,contentType=body?.contentType??"image/jpeg";
 if(!body||typeof mediaBase64!=="string"||mediaBase64.length<100||mediaBase64.length>2_100_000||!(contentType==="image/jpeg"||contentType==="video/mp4"))return c.json({error:"A valid Story image or video is required (maximum 1.5 MB)."},400);
 let mediaBytes:Uint8Array;try{const binary=atob(mediaBase64);mediaBytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)mediaBytes[i]=binary.charCodeAt(i);}catch{return c.json({error:"The Story media could not be decoded."},400);}
 if(mediaBytes.length>1_500_000)return c.json({error:"The Story media exceeds the 1.5 MB limit."},413);
 const isJpeg=contentType==="image/jpeg"&&mediaBytes.length>=3&&mediaBytes[0]===0xff&&mediaBytes[1]===0xd8&&mediaBytes[2]===0xff,isMp4=contentType==="video/mp4"&&mediaBytes.length>=12&&String.fromCharCode(...mediaBytes.slice(4,8))==="ftyp";
 if(!isJpeg&&!isMp4)return c.json({error:"The Story media format or signature is invalid."},415);
 const mediaTokenBytes=new Uint8Array(32);crypto.getRandomValues(mediaTokenBytes);const mediaToken=Array.from(mediaTokenBytes,b=>b.toString(16).padStart(2,"0")).join(""),mediaDigest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(mediaToken)),mediaHash=Array.from(new Uint8Array(mediaDigest),b=>b.toString(16).padStart(2,"0")).join("");
 await c.env.DB.prepare("DELETE FROM share_card_media WHERE expires_at<=CURRENT_TIMESTAMP").run();await c.env.DB.prepare("INSERT INTO share_card_media(token_hash,media_blob,content_type,expires_at) VALUES(?,?,?,datetime('now','+1 day'))").bind(mediaHash,mediaBytes,contentType).run();
 const mediaUrl=new URL("/api/share/media/"+mediaToken,c.req.url).toString();return c.json({mediaUrl,contentType},200,{"Cache-Control":"no-store"});
});
app.post("/api/share/prepare",async c=>{
 const telegramId=await getTelegramId(c);
 if(!telegramId)return c.json({error:"Unauthorized"},401);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot is not configured"},503);
 const body=await c.req.json<{imageBase64?:string;caption?:string;buttonText?:string;buttonUrl?:string}>().catch(()=>null);
 if(!body||typeof body.imageBase64!=="string"||body.imageBase64.length<100||body.imageBase64.length>2_100_000)return c.json({error:"A valid share-card image is required (maximum 1.5 MB)."},400);
 if(typeof body.caption!=="string"||!body.caption.trim()||body.caption.length>900)return c.json({error:"A share caption is required."},400);
 if(typeof body.buttonText!=="string"||!body.buttonText.trim()||body.buttonText.length>64)return c.json({error:"A valid share button label is required."},400);
 if(typeof body.buttonUrl!=="string"||!/^https:\/\//i.test(body.buttonUrl))return c.json({error:"A secure invitation URL is required."},400);
 let buttonUrl:URL;
 try{buttonUrl=new URL(body.buttonUrl);}catch{return c.json({error:"A valid invitation URL is required."},400);}
 const miniAppOrigin=new URL(c.env.MINI_APP_URL??c.req.url).origin;
 if(buttonUrl.protocol!=="https:"||(buttonUrl.hostname!=="t.me"&&buttonUrl.origin!==miniAppOrigin&&buttonUrl.origin!==new URL(c.req.url).origin))return c.json({error:"The invitation button must link to TONBYT or Telegram."},400);
 let imageBytes:Uint8Array;
 try{const binary=atob(body.imageBase64);imageBytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)imageBytes[i]=binary.charCodeAt(i);}catch{return c.json({error:"The share-card image could not be decoded."},400);}
 if(imageBytes.length>1_500_000)return c.json({error:"The share-card image exceeds the 1.5 MB limit."},413);
 const fingerprintBytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body.imageBase64+"\\n"+body.caption.trim()+"\\n"+body.buttonText.trim()+"\\n"+body.buttonUrl));
 const fingerprint=Array.from(new Uint8Array(fingerprintBytes),b=>b.toString(16).padStart(2,"0")).join("");
 const existing=await c.env.DB.prepare("SELECT prepared_message_id,media_url,expires_at FROM share_preparations WHERE user_id=? AND fingerprint=? AND expires_at>?").bind((await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>())?.id??"",fingerprint,Math.floor(Date.now()/1000)+60).first<{prepared_message_id:string;media_url:string;expires_at:number}>();
 if(existing)return c.json({preparedMessageId:existing.prepared_message_id,mediaUrl:existing.media_url,expiresAt:existing.expires_at},200,{"Cache-Control":"no-store"});
 const mediaTokenBytes=new Uint8Array(32);crypto.getRandomValues(mediaTokenBytes);
 const mediaToken=Array.from(mediaTokenBytes,b=>b.toString(16).padStart(2,"0")).join("");
 const mediaDigest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(mediaToken));
 const mediaHash=Array.from(new Uint8Array(mediaDigest),b=>b.toString(16).padStart(2,"0")).join("");
 await c.env.DB.prepare("DELETE FROM share_card_media WHERE expires_at<=CURRENT_TIMESTAMP").run();
 await c.env.DB.prepare("INSERT INTO share_card_media(token_hash,media_blob,content_type,expires_at) VALUES(?,?,?,datetime('now','+1 day'))").bind(mediaHash,imageBytes,"image/jpeg").run();
 const bot="https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/";
 const form=new FormData();
 form.set("chat_id",telegramId);
 form.set("disable_notification","true");
 form.set("photo",new Blob([imageBytes.slice().buffer as ArrayBuffer],{type:"image/jpeg"}),"tonbyt-share-card.jpg");
 const upload=await fetch(bot+"sendPhoto",{method:"POST",body:form});
 const uploaded=await upload.json<{ok?:boolean;description?:string;result?:{message_id:number;photo?:Array<{file_id:string;file_size?:number}>}}>();
 const photo=[...(uploaded.result?.photo??[])].sort((a,b)=>(b.file_size??0)-(a.file_size??0))[0];
 if(!upload.ok||!uploaded.ok||!photo?.file_id)return c.json({error:"Telegram could not prepare the share image. Please try again."},502);
 const messageId=uploaded.result?.message_id;
 if(messageId!==undefined){
  void fetch(bot+"deleteMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:telegramId,message_id:messageId})}).catch(()=>{});
 }
 const prepared=await fetch(bot+"savePreparedInlineMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
  user_id:Number(telegramId),
  result:{type:"photo",id:crypto.randomUUID(),photo_file_id:photo.file_id,title:"TONBYT share card",caption:body.caption.trim(),reply_markup:{inline_keyboard:[[{text:body.buttonText.trim(),url:body.buttonUrl}]]}},
  allow_user_chats:true,allow_group_chats:true,allow_channel_chats:true
 })});
 const preparedResult=await prepared.json<{ok?:boolean;description?:string;result?:{id:string;expiration_date?:number}}>();
 if(!prepared.ok||!preparedResult.ok||!preparedResult.result?.id)return c.json({error:"Telegram could not prepare the share message. Please use the image-sharing fallback."},502);
 const mediaUrl=new URL("/api/share/media/"+mediaToken,c.req.url).toString();
 const expiresAt=preparedResult.result.expiration_date??Math.floor(Date.now()/1000)+3600;
 const owner=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(owner)await c.env.DB.prepare("INSERT INTO share_preparations(user_id,fingerprint,prepared_message_id,media_url,expires_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,fingerprint) DO UPDATE SET prepared_message_id=excluded.prepared_message_id,media_url=excluded.media_url,expires_at=excluded.expires_at,created_at=CURRENT_TIMESTAMP").bind(owner.id,fingerprint,preparedResult.result.id,mediaUrl,expiresAt).run();
 return c.json({preparedMessageId:preparedResult.result.id,expiresAt,mediaUrl},200,{"Cache-Control":"no-store"});
});
app.get("/api/config",c=>c.json({features:{onboarding:c.env.FEATURE_ONBOARDING!=="false",admin:c.env.FEATURE_ADMIN!=="false"}}));
app.post("/api/auth/telegram",async c=>{
 if(!c.env.TELEGRAM_BOT_TOKEN||!c.env.SESSION_SECRET)return c.json({error:"Authentication is not configured"},503);
 const body=await c.req.json<{initData?:string;startParam?:string}>().catch(()=>null);
 if(!body||typeof body.initData!=="string")return c.json({error:"Telegram initData is required"},400);
 const tg=await validateTelegramInitData(body.initData,c.env.TELEGRAM_BOT_TOKEN);
 if(!tg)return c.json({error:"Invalid or expired Telegram authentication"},401);
 const id=String(tg.id);
 const priorUser=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 await c.env.DB.prepare("INSERT INTO users (telegram_id,first_name,last_name,username,language_code,photo_url,updated_at) VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(telegram_id) DO UPDATE SET first_name=excluded.first_name,last_name=excluded.last_name,username=excluded.username,language_code=excluded.language_code,photo_url=excluded.photo_url,updated_at=CURRENT_TIMESTAMP").bind(id,tg.first_name,tg.last_name??null,tg.username??null,tg.language_code??null,tg.photo_url??null).run();
 const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at,session_version FROM users WHERE telegram_id=?").bind(id).first<UserRow & {session_version:number}>();
 if(!user)return c.json({error:"Unable to load user profile"},500);
 const userAgent=c.req.header("User-Agent")??"";
 const countryHeader=(c.req.header("CF-IPCountry")??"").toUpperCase();
 const countryCode=/^[A-Z]{2}$/.test(countryHeader)&&countryHeader!=="XX"?countryHeader:"ZZ";
 const deviceType=/ipad|tablet|kindle|silk/i.test(userAgent)?"tablet":/mobile|iphone|ipod|android/i.test(userAgent)?"mobile":userAgent?"desktop":"unknown";
 const operatingSystem=/Android/i.test(userAgent)?"Android":/iPhone|iPad|iPod/i.test(userAgent)?"iOS":/Windows/i.test(userAgent)?"Windows":/Mac OS X|Macintosh/i.test(userAgent)?"macOS":/CrOS/i.test(userAgent)?"ChromeOS":/Linux/i.test(userAgent)?"Linux":"Other";
 const browser=/Edg\//i.test(userAgent)?"Edge":/SamsungBrowser/i.test(userAgent)?"Samsung Internet":/OPR\//i.test(userAgent)?"Opera":/Firefox\//i.test(userAgent)?"Firefox":/CriOS\//i.test(userAgent)?"Chrome (iOS)":/Chrome\//i.test(userAgent)?"Chrome":/Safari\//i.test(userAgent)?"Safari":"Other";
 let referrerHost:string|null=null;try{const referer=c.req.header("Referer");if(referer)referrerHost=new URL(referer).hostname.slice(0,120);}catch{}
 const languageCode=(tg.language_code??c.req.header("Accept-Language")?.split(",")[0]?.split("-")[0]??"").toLowerCase().slice(0,12)||null;
 await c.env.DB.prepare("INSERT OR IGNORE INTO user_visit_analytics(user_id,country_code,device_type,operating_system,browser,language_code,referrer_host,visit_date) VALUES(?,?,?,?,?,?,?,date('now'))").bind(user.id,countryCode,deviceType,operatingSystem,browser,languageCode,referrerHost).run();
 await c.env.DB.prepare("DELETE FROM user_visit_analytics WHERE created_at<datetime('now','-12 months')").run();
 await recordActivityEvent(c.env.DB,{userId:user.id,eventType:"account_created",sourceType:"telegram_auth",sourceReference:user.id,idempotencyKey:"account_created:"+user.id,occurredAt:user.created_at});
 await attachPendingReferral(c.env.DB,id,user.id);
 if(!priorUser){
  const referralSource=await c.env.DB.prepare("SELECT id FROM referral_attributions WHERE referred_user_id=? AND attribution_status='attributed' LIMIT 1").bind(user.id).first<{id:string}>();
  if(referralSource){
   await c.env.DB.batch([
    c.env.DB.prepare("UPDATE user_acquisition_attributions SET first_source='referral',first_medium='user_invite',first_campaign='referral-engine',last_source='referral',last_medium='user_invite',last_campaign='referral-engine',updated_at=CURRENT_TIMESTAMP WHERE user_id=?").bind(user.id),
    c.env.DB.prepare("UPDATE acquisition_events SET source='referral',medium='user_invite',campaign='referral-engine' WHERE user_id=? AND event_type='account_registered'").bind(user.id)
   ]);
  }
 }
 const rawStartParam=typeof body.startParam==="string"?body.startParam.slice(0,128):"";
 let touch:{source:string;medium:string;campaign:string;content:string|null}|null=null;
 if(rawStartParam==="gram-contest")touch={source:"telegram",medium:"channel",campaign:"gram-contest",content:"join-button"};
 else{
  const sourceCampaign=/^source-([a-z0-9-]{2,30})-campaign-([a-z0-9-]{2,60})$/i.exec(rawStartParam);
  const campaignOnly=/^campaign-([a-z0-9-]{2,60})$/i.exec(rawStartParam);
  if(sourceCampaign)touch={source:sourceCampaign[1].toLowerCase(),medium:"telegram",campaign:sourceCampaign[2].toLowerCase(),content:null};
  else if(campaignOnly)touch={source:"telegram",medium:"mini-app",campaign:campaignOnly[1].toLowerCase(),content:null};
 }
 if(!priorUser){
  const source=touch?.source??"direct";
  await c.env.DB.batch([
   c.env.DB.prepare("INSERT OR IGNORE INTO user_acquisition_attributions(user_id,first_source,first_medium,first_campaign,first_content,first_touch_at,last_source,last_medium,last_campaign,last_content,last_touch_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP,?,?,?,?,CURRENT_TIMESTAMP)").bind(user.id,source,touch?.medium??"direct",touch?.campaign??null,touch?.content??null,source,touch?.medium??"direct",touch?.campaign??null,touch?.content??null),
   c.env.DB.prepare("INSERT OR IGNORE INTO acquisition_events(user_id,event_type,source,medium,campaign,content,event_key) VALUES(?,'account_registered',?,?,?,?,?)").bind(user.id,source,touch?.medium??"direct",touch?.campaign??null,touch?.content??null,"account_registered:"+user.id)
  ]);
 }
 if(touch){
  await c.env.DB.batch([
   c.env.DB.prepare("UPDATE user_acquisition_attributions SET last_source=?,last_medium=?,last_campaign=?,last_content=?,last_touch_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE user_id=?").bind(touch.source,touch.medium,touch.campaign,touch.content,user.id),
   c.env.DB.prepare("INSERT OR IGNORE INTO acquisition_events(user_id,event_type,source,medium,campaign,content,event_key) VALUES(?,'campaign_open',?,?,?,?,?)").bind(user.id,touch.source,touch.medium,touch.campaign,touch.content,"campaign_open:"+user.id+":"+touch.campaign)
  ]);
 }
 return c.json({token:await createSessionToken(id,c.env.SESSION_SECRET,user.session_version??0),user},200,{"Cache-Control":"no-store"});
});
function constantTimeEqual(a:string,b:string):boolean{const x=new TextEncoder().encode(a);const y=new TextEncoder().encode(b);if(x.length!==y.length)return false;let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;}
async function getTelegramId(c:any):Promise<string|null>{const m=/^Bearer ([A-Za-z0-9._-]+)$/.exec(c.req.header("Authorization")??"");if(!m||!c.env.SESSION_SECRET)return null;const claims=await verifySessionTokenClaims(m[1],c.env.SESSION_SECRET);if(!claims)return null;const user=await c.env.DB.prepare("SELECT session_version FROM users WHERE telegram_id=?").bind(claims.sub).first() as {session_version:number}|null;return user&&(user.session_version??0)===claims.ver?claims.sub:null;}
async function getAdmin(c:any):Promise<AdminClaims|null>{if(c.env.FEATURE_ADMIN==="false"||!c.env.SESSION_SECRET)return null;const m=/^Bearer ([A-Za-z0-9._-]+)$/.exec(c.req.header("Authorization")??"");if(!m)return null;const a=await verifyAdminSession(m[1],c.env.SESSION_SECRET);if(!a)return null;const row=await c.env.DB.prepare("SELECT is_active,role,email FROM admin_users WHERE id=?").bind(a.sub).first() as {is_active:number;role:AdminRole;email:string}|null;return row?.is_active===1?{...a,role:row.role,email:row.email}:null;}
app.get("/api/me",async c=>{const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at FROM users WHERE telegram_id=?").bind(id).first<UserRow>();return user?c.json({user},200,{"Cache-Control":"no-store"}):c.json({error:"User not found"},404);});
app.get("/api/me/avatar",async c=>{
 const telegramId=await getTelegramId(c);
 if(!telegramId)return c.json({error:"Unauthorized"},401);
 const token=c.env.TELEGRAM_BOT_TOKEN;
 const user=await c.env.DB.prepare("SELECT photo_url FROM users WHERE telegram_id=?").bind(telegramId).first<{photo_url:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 try{
  let bytes:Uint8Array|undefined;
  let contentType="";
  // Try the Bot API first. A transient Bot API/network failure must not prevent
  // the signed Mini App photo_url fallback from being attempted.
  if(token){
   try{
    const profileResponse=await fetch("https://api.telegram.org/bot"+token+"/getUserProfilePhotos?user_id="+encodeURIComponent(telegramId)+"&limit=1");
    if(profileResponse.ok){
     const profile=await profileResponse.json() as {ok:boolean;result?:{photos?:Array<Array<{file_id:string;file_size?:number}>>}};
     const sizes=profile.ok?profile.result?.photos?.[0]??[]:[];
     if(sizes.length){
      const photo=sizes.reduce((best,item)=>(item.file_size??0)>(best.file_size??0)?item:best);
      const fileResponse=await fetch("https://api.telegram.org/bot"+token+"/getFile?file_id="+encodeURIComponent(photo.file_id));
      if(fileResponse.ok){
       const fileResult=await fileResponse.json() as {ok:boolean;result?:{file_path?:string}};
       const filePath=fileResult.ok?fileResult.result?.file_path:undefined;
       if(filePath&&!filePath.includes("..")){
        const imageResponse=await fetch("https://api.telegram.org/file/bot"+token+"/"+filePath);
        if(imageResponse.ok){
         contentType=(imageResponse.headers.get("content-type")??"").split(";")[0].toLowerCase();
         const length=Number(imageResponse.headers.get("content-length")??0);
         if(["image/jpeg","image/png","image/webp"].includes(contentType)&&(!length||length<=1_500_000)){
          const candidate=new Uint8Array(await imageResponse.arrayBuffer());
          if(candidate.length>0&&candidate.length<=1_500_000)bytes=candidate;
         }
        }
       }
      }
     }
    }
   }catch{
    // Continue to the Mini App photo URL below.
   }
  }
  // Telegram only supplies photo_url in some Mini App launch contexts.
  // When present, proxy it server-side so canvas rendering is not blocked by CORS.
  if(!bytes?.length&&user.photo_url){
   try{
    const photoUrl=new URL(user.photo_url);
    const host=photoUrl.hostname.toLowerCase();
    const trustedHost=host==="t.me"||host==="telegram.org"||host.endsWith(".telegram.org")||host.endsWith(".telesco.pe")||host.endsWith(".telegram-cdn.org");
    if(photoUrl.protocol==="https:"&&trustedHost){
     const imageResponse=await fetch(photoUrl.toString());
     if(imageResponse.ok){
      const finalUrl=new URL(imageResponse.url||photoUrl.toString());
      const finalHost=finalUrl.hostname.toLowerCase();
      const finalTrusted=finalHost==="t.me"||finalHost==="telegram.org"||finalHost.endsWith(".telegram.org")||finalHost.endsWith(".telesco.pe")||finalHost.endsWith(".telegram-cdn.org");
      contentType=(imageResponse.headers.get("content-type")??"").split(";")[0].toLowerCase();
      const length=Number(imageResponse.headers.get("content-length")??0);
      if(finalUrl.protocol==="https:"&&finalTrusted&&["image/jpeg","image/png","image/webp"].includes(contentType)&&(!length||length<=1_500_000)){
       const candidate=new Uint8Array(await imageResponse.arrayBuffer());
       if(candidate.length>0&&candidate.length<=1_500_000)bytes=candidate;
      }
     }
    }
   }catch{
    // The profile image is optional; return a clear not-found response below.
   }
  }
  if(!bytes?.length)return c.json({error:"No Telegram profile photo could be retrieved"},404);
  let binary="";
  for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,Math.min(bytes.length,offset+0x8000)));
  return c.json({dataUrl:"data:"+contentType+";base64,"+btoa(binary)},200,{"Cache-Control":"private, max-age=300"});
 }catch{
  return c.json({error:"Unable to retrieve Telegram profile photo"},502);
 }
});
app.post("/api/support/cases",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{category:string;subject:string;description:string}>();
 if(!["account","reward","task","referral","vault","other"].includes(body.category)||typeof body.subject!=="string"||body.subject.trim().length<4||body.subject.trim().length>120||typeof body.description!=="string"||body.description.trim().length<10||body.description.trim().length>3000)return c.json({error:"Choose a category and provide a subject and description"},400);
 const id=crypto.randomUUID().replace(/-/g,"");
 await c.env.DB.prepare("INSERT INTO admin_support_cases(id,user_id,category,subject,description) VALUES(?,?,?,?,?)").bind(id,user.id,body.category,body.subject.trim(),body.description.trim()).run();
 return c.json({created:true,caseId:id,status:"open"},201,{ "Cache-Control":"no-store" });
});
app.get("/api/support/cases",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const rows=await c.env.DB.prepare("SELECT id,category,subject,description,status,resolution,created_at,updated_at FROM admin_support_cases WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all();
 return c.json({cases:rows.results??[]},200,{"Cache-Control":"no-store"});
});
app.get("/api/identity/summary",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,telegram_id,created_at,username,photo_url,language_code,onboarding_completed_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;telegram_id:string;created_at:string;username:string|null;photo_url:string|null;language_code:string|null;onboarding_completed_at:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 const estimate=estimateTelegramAccountAgeFromId(user.telegram_id);
 await recordEligibilityVerification(c.env.DB,user.id,user.telegram_id,estimate);
 const snapshot=buildIdentitySnapshot(estimate,{username:user.username,photoUrl:user.photo_url,languageCode:user.language_code});
 let saved=await c.env.DB.prepare("SELECT id,seniority_category,activity_category,combined_title,seniority_method,activity_method,seniority_confidence,activity_confidence,calculated_at FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL ORDER BY calculated_at DESC LIMIT 1").bind(user.id).first<any>();
 if(!saved && snapshot.combinedTitle){
  saved=await c.env.DB.prepare("INSERT INTO identity_results (user_id,seniority_category,activity_category,combined_title,seniority_method,activity_method,seniority_confidence,activity_confidence,calculated_at) VALUES (?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP) RETURNING id,seniority_category,activity_category,combined_title,seniority_method,activity_method,seniority_confidence,activity_confidence,calculated_at")
   .bind(user.id,snapshot.seniorityCategory,snapshot.activityCategory,snapshot.combinedTitle,snapshot.seniorityMethod,snapshot.activityMethod,snapshot.seniorityConfidence,snapshot.activityConfidence).first<any>();
 }
 if(user.onboarding_completed_at && saved?.combined_title) await completeAutomaticTask(c.env.DB,user.id,"identity_discovery",undefined,{suppressReward:true});
 if(user.onboarding_completed_at && saved?.combined_title) await evaluateReferralForUser(c.env.DB,user.id);
 const seniority=estimate.status==="estimated"
  ? {status:"estimated",category:snapshot.seniorityCategory,reason:"Estimated from public numeric Telegram ID reference points. This is an approximation, not Telegram-verified.",estimate}
  : {status:"unavailable",category:null,reason:"No reliable numeric-ID reference estimate is available for this account.",estimate};
 return c.json({identity:{
  seniority,
  eligibility:estimate.status==="estimated"?{status:estimate.eligibleByEstimate?"eligible_by_estimate":"not_yet_eligible_by_estimate",minimumAgeMonths:3,source:estimate.source,confidence:"low"}:{status:"unavailable",minimumAgeMonths:3},
  activity:{status:"estimated",category:snapshot.activityCategory,score:snapshot.activityScore,confidence:"low",method:snapshot.activityMethod,explanation:"A profile-footprint proxy based only on visible username, profile-photo presence and language metadata. It does not claim to measure private Telegram usage or message activity."},
  combinedTitle:{status:saved?.combined_title?"estimated":"awaiting_seniority_reference",value:saved?.combined_title??null},
  percentile:{status:"withheld",reason:"True population percentiles require a representative comparison cohort; no synthetic percentile is presented."},
  result:saved??null,
  platformTenure:{status:"tonbyt_observed",firstSeenAt:user.created_at}
 }},200,{"Cache-Control":"no-store"});
});
app.post("/api/identity/claim-initial-reward",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,onboarding_completed_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;onboarding_completed_at:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 if(!user.onboarding_completed_at)return c.json({error:"complete_onboarding_first"},409);
 const identity=await c.env.DB.prepare("SELECT id FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL ORDER BY calculated_at DESC LIMIT 1").bind(user.id).first<{id:string}>();
 if(!identity)return c.json({error:"complete_identity_discovery_first"},409);
 const onboardingGrant=await grantInitialReward(c.env.DB,user.id,"onboarding_completed");
 const identityGrant=await grantInitialReward(c.env.DB,user.id,"identity_discovery_completed");
 await completeAutomaticTask(c.env.DB,user.id,"identity_discovery",undefined,{suppressReward:true});
 await evaluateReferralForUser(c.env.DB,user.id);
 const [ledger,rewardSummary]=await Promise.all([
  c.env.DB.prepare("SELECT currency,SUM(amount) AS amount FROM reward_ledger WHERE user_id=? AND reward_type IN ('onboarding_completed','identity_discovery_completed') GROUP BY currency").bind(user.id).all<{currency:"TONBYT"|"BYT_POINTS";amount:number}>(),
  getRewardSummary(c.env.DB,user.id)
 ]);
 const amounts:{TONBYT:number;BYT_POINTS:number}={TONBYT:0,BYT_POINTS:0};
 for(const row of ledger.results??[])amounts[row.currency]=Number(row.amount??0);
 return c.json({welcomeReward:{amounts,balances:rewardSummary.balances,welcomeRewardGranted:onboardingGrant.granted||identityGrant.granted,identityRewardGranted:identityGrant.granted}},200,{"Cache-Control":"no-store"});
});
app.get("/api/identity/history",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const history=await c.env.DB.prepare("SELECT id,seniority_category,activity_category,combined_title,seniority_percentile,activity_percentile,seniority_method,activity_method,seniority_confidence,activity_confidence,activity_window_start,activity_window_end,calculated_at FROM identity_results WHERE user_id=? ORDER BY calculated_at DESC LIMIT 25").bind(user.id).all();
 return c.json({history:history.results??[]},200,{"Cache-Control":"no-store"});
});
app.get("/api/identity/share-consent",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const consent=await c.env.DB.prepare("SELECT id,policy_version,consented_at FROM identity_share_consents WHERE user_id=? AND revoked_at IS NULL ORDER BY consented_at DESC LIMIT 1").bind(user.id).first<{id:string;policy_version:string;consented_at:string}>();
 return c.json({consent:consent?{active:true,policyVersion:consent.policy_version,consentedAt:consent.consented_at}:{active:false}},200,{"Cache-Control":"no-store"});
});
app.post("/api/identity/share-consent",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{accepted?:boolean}>().catch(()=>null);
 if(body?.accepted!==true){
  await c.env.DB.prepare("UPDATE identity_share_links SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL").bind(user.id).run();
  await c.env.DB.prepare("UPDATE identity_share_consents SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL").bind(user.id).run();
  return c.json({consent:"revoked",linksRevoked:true});
 }
 const consent=await c.env.DB.prepare("INSERT INTO identity_share_consents (user_id,policy_version) VALUES (?,?) RETURNING id,consented_at").bind(user.id,"identity-sharing-v1").first<{id:string;consented_at:string}>();
 if(!consent)return c.json({error:"Unable to record sharing consent"},500);
 return c.json({consent:"active",consentId:consent.id,consentedAt:consent.consented_at});
});
app.post("/api/identity/shares",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{cardType?:string}>().catch(()=>null);
 if(body?.cardType!=="full"&&body?.cardType!=="simplified")return c.json({error:"cardType must be full or simplified"},400);
 const consent=await c.env.DB.prepare("SELECT id FROM identity_share_consents WHERE user_id=? AND revoked_at IS NULL ORDER BY consented_at DESC LIMIT 1").bind(user.id).first<{id:string}>();
 if(!consent)return c.json({error:"Identity-card sharing consent is required"},403);
 const identity=await c.env.DB.prepare("SELECT id,combined_title FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL ORDER BY calculated_at DESC LIMIT 1").bind(user.id).first<{id:string;combined_title:string}>();
 if(!identity)return c.json({error:"A completed identity result is required before creating a share link"},409);
 await c.env.DB.prepare("UPDATE identity_share_links SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND identity_result_id<>? AND revoked_at IS NULL").bind(user.id,identity.id).run();
 let share=await c.env.DB.prepare("SELECT id,card_type,created_at,token_ciphertext,token_iv FROM identity_share_links WHERE user_id=? AND identity_result_id=? AND card_type=? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(user.id,identity.id,body.cardType).first<{id:string;card_type:string;created_at:string;token_ciphertext:string|null;token_iv:string|null}>();
 let token="";
 if(share?.token_ciphertext&&share.token_iv){
  try{token=await openShareToken(c.env.SESSION_SECRET,share.token_ciphertext,share.token_iv);}catch{token="";}
 }
 if(!share||!token){
  if(share)await c.env.DB.prepare("UPDATE identity_share_links SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").bind(share.id,user.id).run();
  const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
  token=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  const sealed=await sealShareToken(c.env.SESSION_SECRET,token);
  share=await c.env.DB.prepare("INSERT INTO identity_share_links (user_id,identity_result_id,consent_id,card_type,token_hash,token_ciphertext,token_iv) VALUES (?,?,?,?,?,?,?) RETURNING id,card_type,created_at,token_ciphertext,token_iv").bind(user.id,identity.id,consent.id,body.cardType,tokenHash,sealed.ciphertext,sealed.iv).first<{id:string;card_type:string;created_at:string;token_ciphertext:string|null;token_iv:string|null}>();
 }
 if(!share)return c.json({error:"Unable to create identity share link"},500);
 const base=c.env.MINI_APP_URL??"https://tonbyt-api-dev.kyledicks2002.workers.dev/";
 const shareUrl=new URL("/",base).toString()+"#share="+token;
 return c.json({share:{id:share.id,cardType:share.card_type,createdAt:share.created_at,url:shareUrl},linkId:share.id},200,{"Cache-Control":"no-store"});
});
app.post("/api/tasks/share-complete",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{taskKey?:string;shareLinkId?:string;platform?:string;method?:string}>().catch(()=>null);
 const taskKey=body?.taskKey,shareLinkId=typeof body?.shareLinkId==="string"?body.shareLinkId:"",platform=body?.platform,method=body?.method;
 const allowedMethods=taskKey==="first_identity_share"?["status","contacts","groups","external"]:taskKey==="first_referral_share"?["contacts","groups","external"]:[];
 if((taskKey!=="first_identity_share"&&taskKey!=="first_referral_share")||!shareLinkId||!["telegram_story","telegram_chat","external"].includes(String(platform))||!allowedMethods.includes(String(method)))return c.json({error:"Invalid share completion details"},400);
 const link=taskKey==="first_identity_share"
  ?await c.env.DB.prepare("SELECT id FROM identity_share_links WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(shareLinkId,user.id).first<{id:string}>()
  :await c.env.DB.prepare("SELECT id FROM referral_share_links WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(shareLinkId,user.id).first<{id:string}>();
 if(!link)return c.json({error:"The share link is unavailable"},404);
 const task=await c.env.DB.prepare("SELECT id FROM tasks WHERE task_key=? AND enabled=1 AND archived_at IS NULL AND verification_method='automatic'").bind(taskKey).first<{id:string}>();
 if(!task)return c.json({error:"The share task is not available"},409);
 await c.env.DB.prepare("INSERT OR IGNORE INTO task_share_progress(user_id,task_key,share_method,share_link_id) VALUES(?,?,?,?)").bind(user.id,taskKey,method,shareLinkId).run();
 const required=taskKey==="first_identity_share"?4:3;
 const progress=await c.env.DB.prepare("SELECT COUNT(*) AS completed,GROUP_CONCAT(share_method,',') AS methods FROM task_share_progress WHERE user_id=? AND task_key=?").bind(user.id,taskKey).first<{completed:number;methods:string|null}>();
 const completed=Math.min(required,progress?.completed??0),methods=(progress?.methods??"").split(",").filter(Boolean);
 if(completed<required)return c.json({completed:false,progress:{completed,required,method,methods},amounts:null,status:"started"});
 const completion=await completeAutomaticTask(c.env.DB,user.id,taskKey);
 if(!completion.ok){const already=await c.env.DB.prepare("SELECT status FROM task_submissions WHERE user_id=? AND task_id=? AND status='reward_credited' ORDER BY created_at DESC LIMIT 1").bind(user.id,task.id).first<{status:string}>();if(!already)return c.json({error:"The share task reward could not be completed"},409);}
 return c.json({completed:true,progress:{completed:required,required,method,methods},amounts:completion.amounts??null,status:"reward_credited"});
});
app.delete("/api/identity/shares/:shareId",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const result=await c.env.DB.prepare("UPDATE identity_share_links SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(c.req.param("shareId"),user.id).run();
 return c.json({revoked:(result.meta.changes??0)>0});
});
app.post("/api/identity/shares/preview",async c=>{
 const body=await c.req.json<{token?:string}>().catch(()=>null);
 const token=typeof body?.token==="string"?body.token:"";
 if(!/^[a-f0-9]{64}$/.test(token))return c.json({error:"Invalid share link"},404);
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 const share=await c.env.DB.prepare("SELECT l.id,l.card_type,l.identity_result_id,r.seniority_category,r.activity_category,r.combined_title FROM identity_share_links l JOIN identity_share_consents s ON s.id=l.consent_id JOIN identity_results r ON r.id=l.identity_result_id WHERE l.token_hash=? AND l.revoked_at IS NULL AND s.revoked_at IS NULL AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)").bind(tokenHash).first<{id:string;card_type:string;identity_result_id:string;seniority_category:string;activity_category:string;combined_title:string}>();
 if(!share)return c.json({error:"This identity share link is no longer available"},404);
 await c.env.DB.batch([
  c.env.DB.prepare("UPDATE identity_share_links SET click_count=click_count+1,last_clicked_at=CURRENT_TIMESTAMP WHERE id=?").bind(share.id),
  c.env.DB.prepare("INSERT INTO identity_share_clicks (share_link_id) VALUES (?)").bind(share.id)
 ]);
 return c.json({preview:{cardType:share.card_type,seniorityCategory:share.seniority_category,activityCategory:share.activity_category,combinedTitle:share.combined_title,percentiles:"hidden_until_identity_discovery"}},200,{"Cache-Control":"no-store"});
});
app.get("/api/participation/summary",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,created_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;created_at:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const firstSeen=Date.parse(user.created_at.replace(" ","T")+"Z");
 const tenureDays=Number.isFinite(firstSeen)?Math.max(0,Math.floor((Date.now()-firstSeen)/86_400_000)):null;
 const engagementFilter="event_type IN ('checkin_completed','task_completed','referral_qualified','core_cycle_collected')";
 const [allTime,last7,last30,activeDays,lastActivity]=await Promise.all([
  c.env.DB.prepare("SELECT COUNT(*) AS total FROM activity_events WHERE user_id=? AND "+engagementFilter).bind(user.id).first<{total:number}>(),
  c.env.DB.prepare("SELECT COUNT(*) AS total FROM activity_events WHERE user_id=? AND "+engagementFilter+" AND datetime(occurred_at)>=datetime('now','-7 days')").bind(user.id).first<{total:number}>(),
  c.env.DB.prepare("SELECT COUNT(*) AS total FROM activity_events WHERE user_id=? AND "+engagementFilter+" AND datetime(occurred_at)>=datetime('now','-30 days')").bind(user.id).first<{total:number}>(),
  c.env.DB.prepare("SELECT COUNT(DISTINCT date(occurred_at)) AS total FROM activity_events WHERE user_id=? AND "+engagementFilter+" AND datetime(occurred_at)>=datetime('now','-30 days')").bind(user.id).first<{total:number}>(),
  c.env.DB.prepare("SELECT MAX(occurred_at) AS last FROM activity_events WHERE user_id=? AND "+engagementFilter).bind(user.id).first<{last:string|null}>()
 ]);
 return c.json({participation:{
  tonbytTenure:{status:"tonbyt_observed",firstSeenAt:user.created_at,days:tenureDays},
  status:(allTime?.total??0)>0?"participating":"awaiting_first_qualifying_action",
  totalEngagementEvents:allTime?.total??0,
  engagementEventsLast7Days:last7?.total??0,
  engagementEventsLast30Days:last30?.total??0,
  activeDaysLast30Days:activeDays?.total??0,
  lastEngagementAt:lastActivity?.last??null,
  windows:"Rolling 7-day and 30-day windows; active days are distinct UTC calendar dates."
 }},200,{"Cache-Control":"no-store"});
});
app.get("/api/participation/activity",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const limit=Math.min(50,Math.max(1,Number(c.req.query("limit")??20)||20));
 const rows=await c.env.DB.prepare("SELECT event_type,source_type,occurred_at FROM activity_events WHERE user_id=? ORDER BY occurred_at DESC,id DESC LIMIT ?").bind(user.id,limit).all<{event_type:string;source_type:string;occurred_at:string}>();
 return c.json({events:rows.results??[],limit,scope:"TONBYT-observed milestones and engagement events"},200,{"Cache-Control":"no-store"});
});
app.get("/api/checkins/calendar",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,onboarding_completed_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;onboarding_completed_at:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 if(!user.onboarding_completed_at)return c.json({error:"Complete onboarding first"},409);
 return c.json({checkins:await getCheckinSummary(c.env.DB,user.id)},200,{"Cache-Control":"no-store"});
});
app.post("/api/checkins/claim",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,onboarding_completed_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;onboarding_completed_at:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 if(!user.onboarding_completed_at)return c.json({error:"Complete onboarding first"},409);
 const result=await claimDailyCheckin(c.env.DB,user.id);
 if(!result.ok)return c.json({error:result.reason,checkins:await getCheckinSummary(c.env.DB,user.id)},409,{"Cache-Control":"no-store"});
 await evaluateReferralForUser(c.env.DB,user.id);
 await evaluateGramCampaignForUser(c.env.DB,user.id);
 return c.json({checkin:result.checkin,checkins:result.summary},201,{"Cache-Control":"no-store"});
});
app.get("/api/core/summary",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 return c.json({core:await getCoreSummary(c.env.DB,user.id)},200,{"Cache-Control":"no-store"});
});
app.post("/api/core/activate",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const result=await activateCore(c.env.DB,user.id);
 if(result.ok) { await completeAutomaticTask(c.env.DB,user.id,"activate_core_daily"); await evaluateReferralForUser(c.env.DB,user.id); }
 if(!result.ok)return c.json({error:result.reason,core:await getCoreSummary(c.env.DB,user.id)},result.reason==="complete_onboarding_and_identity"?409:409);
 return c.json({core:result.summary},201,{"Cache-Control":"no-store"});
});
app.post("/api/core/collect",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const result=await collectCore(c.env.DB,user.id);
 if(!result.ok)return c.json({error:result.reason,core:await getCoreSummary(c.env.DB,user.id)},409,{"Cache-Control":"no-store"});
 await completeAutomaticTask(c.env.DB,user.id,"collect_core_daily");
 await creditReferralCommission(c.env.DB,user.id,result.cycleId,result.amount);
 await evaluateReferralForUser(c.env.DB,user.id);
 // Collection immediately rolls the user's Core into its next standard cycle.
 const nextCycle=await activateCore(c.env.DB,user.id);
 if(nextCycle.ok) await completeAutomaticTask(c.env.DB,user.id,"activate_core_daily");
 const core=nextCycle.ok?nextCycle.summary:await getCoreSummary(c.env.DB,user.id);
 return c.json({collection:{amount:result.amount,currency:result.currency},core},200,{"Cache-Control":"no-store"});
});
app.get("/api/core/auto-claim/pricing",async c=>{
 const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const pricing=await getAutoClaimPricing(c.env.DB);
 const active=await c.env.DB.prepare("SELECT duration_days,starts_at,expires_at FROM core_auto_claims WHERE user_id=? AND status='active' AND datetime(expires_at)>CURRENT_TIMESTAMP ORDER BY created_at DESC LIMIT 1").bind(user.id).first();
 return c.json({pricing,active},200,{"Cache-Control":"no-store"});
});
app.post("/api/core/auto-claim/purchase",async c=>{
 const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{durationDays?:number;idempotencyKey?:string}>().catch(()=>null);
 if(!body||typeof body.idempotencyKey!=="string"||body.idempotencyKey.length<8||body.idempotencyKey.length>120)return c.json({error:"A valid idempotencyKey is required"},400);
 const eligible=await c.env.DB.prepare("SELECT u.onboarding_completed_at, r.id AS identity_id FROM users u LEFT JOIN identity_results r ON r.user_id=u.id AND r.combined_title IS NOT NULL WHERE u.id=? ORDER BY r.calculated_at DESC LIMIT 1").bind(user.id).first<{onboarding_completed_at:string|null;identity_id:string|null}>();
 if(!eligible?.onboarding_completed_at||!eligible.identity_id)return c.json({error:"complete_onboarding_and_identity"},409);
 const result=await purchaseCoreAutoClaim(c.env.DB,{userId:user.id,durationDays:Number(body.durationDays),idempotencyKey:"autoclaim:"+user.id+":"+body.idempotencyKey});
 if(!result.ok)return c.json({error:result.reason},409);
 return c.json({autoClaim:result.claim,pricing:await getAutoClaimPricing(c.env.DB)},201,{"Cache-Control":"no-store"});
});
app.get("/api/admin/rewards/policies",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT id,reward_type,currency,amount,effective_from,effective_until,created_at FROM reward_policy_versions ORDER BY reward_type,currency,datetime(effective_from) DESC").all();
 return c.json({policies:rows.results??[]},200,{"Cache-Control":"no-store"});
});
app.post("/api/admin/rewards/policies",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{rewardType?:string;currency?:string;amount?:number;effectiveFrom?:string;effectiveUntil?:string|null}>().catch(()=>null);
 if(!body||!["onboarding_completed","identity_discovery_completed"].includes(body.rewardType??"")||
   !["TONBYT","BYT_POINTS"].includes(body.currency??"")||typeof body.amount!=="number"||
   !Number.isSafeInteger(body.amount)||body.amount<=0||typeof body.effectiveFrom!=="string"||
   !Number.isFinite(Date.parse(body.effectiveFrom))||
   !(body.effectiveUntil===undefined||body.effectiveUntil===null||(typeof body.effectiveUntil==="string"&&Number.isFinite(Date.parse(body.effectiveUntil))&&Date.parse(body.effectiveUntil)>Date.parse(body.effectiveFrom))))
   return c.json({error:"Provide a supported reward type, currency, positive integer amount, effectiveFrom and optional later effectiveUntil"},400);
 const created=await createInitialRewardPolicyVersion(c.env.DB,{
  rewardType:body.rewardType as "onboarding_completed"|"identity_discovery_completed",
  currency:body.currency as "TONBYT"|"BYT_POINTS",amount:body.amount,
  effectiveFrom:body.effectiveFrom,effectiveUntil:body.effectiveUntil??null,adminId:a.sub
 });
 if(!created)return c.json({error:"Unable to create reward policy version"},409);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'reward.policy.create','reward_policy')").bind(a.sub).run();
 return c.json({created:true,policies:(await c.env.DB.prepare("SELECT id,reward_type,currency,amount,effective_from,effective_until,created_at FROM reward_policy_versions ORDER BY reward_type,currency,datetime(effective_from) DESC").all()).results??[]},201,{"Cache-Control":"no-store"});
});
app.get("/api/admin/rewards/reconciliation",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"audit.read"))return c.json({error:"Forbidden"},403);
 return c.json({reconciliation:await getRewardReconciliation(c.env.DB)},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/rewards/budgets",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 return c.json(await getMonthlyRewardBudgetStatus(c.env.DB),200,{"Cache-Control":"no-store"});
});
app.put("/api/admin/rewards/budgets",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{currency?:string;monthlyLimit?:number|null}>().catch(()=>null);
 if(!body||!["TONBYT","BYT_POINTS"].includes(body.currency??"")||
   !(body.monthlyLimit===null||(typeof body.monthlyLimit==="number"&&Number.isSafeInteger(body.monthlyLimit)&&body.monthlyLimit>0)))
   return c.json({error:"Provide TONBYT or BYT_POINTS and a positive integer monthlyLimit, or null to leave monitoring unconfigured"},400);
 const ok=await setMonthlyRewardBudget(c.env.DB,body.currency as "TONBYT"|"BYT_POINTS",body.monthlyLimit!,a.sub);
 if(!ok)return c.json({error:"Invalid monthly budget"},400);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'reward.budget.update','reward_budget')").bind(a.sub).run();
 return c.json({updated:true,...await getMonthlyRewardBudgetStatus(c.env.DB)},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/core/settings",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT setting_key,setting_value,updated_at FROM core_settings ORDER BY setting_key").all();
 return c.json({settings:rows.results??[]},200,{"Cache-Control":"no-store"});
});
app.put("/api/admin/core/settings",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{key?:string;value?:string|number}>().catch(()=>null);
 if(typeof body?.key!=="string"||(typeof body.value!=="string"&&typeof body.value!=="number"))return c.json({error:"key and numeric value are required"},400);
 if(!await setCoreSetting(c.env.DB,body.key,String(body.value)))return c.json({error:"Unsupported setting or invalid positive numeric value"},400);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'core.setting.update','core_setting')").bind(a.sub).run();
 return c.json({updated:true,key:body.key});
});
app.post("/api/admin/core/boosts",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{userId?:string;boostType?:string;sourceReference?:string;idempotencyKey?:string}>().catch(()=>null);
 if(!body||typeof body.userId!=="string"||!["standard","strong","special_event"].includes(body.boostType??"")||typeof body.idempotencyKey!=="string"||body.idempotencyKey.length<8||body.idempotencyKey.length>120)return c.json({error:"userId, valid boostType and idempotencyKey are required"},400);
 const exists=await c.env.DB.prepare("SELECT id FROM users WHERE id=?").bind(body.userId).first<{id:string}>();if(!exists)return c.json({error:"User not found"},404);
 const result=await grantCoreBoost(c.env.DB,{userId:body.userId,boostType:body.boostType as "standard"|"strong"|"special_event",sourceReference:body.sourceReference??"admin",idempotencyKey:"admin-boost:"+body.idempotencyKey});
 if(!result.ok)return c.json({error:result.reason},409);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'core.boost.grant','core_boost')").bind(a.sub).run();
 return c.json({boost:result.boost},201);
});
app.delete("/api/admin/core/boosts/:boostId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const revoked=await revokeCoreBoost(c.env.DB,c.req.param("boostId"));
 if(revoked)await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'core.boost.revoke','core_boost')").bind(a.sub).run();
 return c.json({revoked});
});
app.get("/api/rewards/summary",async c=>{ const id=await getTelegramId(c); if(!id)return c.json({error:"Unauthorized"},401); const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>(); if(!user)return c.json({error:"User not found"},404); return c.json({rewards:await getRewardSummary(c.env.DB,user.id)},200,{"Cache-Control":"no-store"}); });
app.get("/api/gram/balance",async c=>{ const id=await getTelegramId(c); if(!id)return c.json({error:"Unauthorized"},401); const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>(); if(!user)return c.json({error:"User not found"},404); const row=await c.env.DB.prepare("SELECT balance_nano FROM gram_user_balances WHERE user_id=?").bind(user.id).first<{balance_nano:number}>(); return c.json({balance:Number(((row?.balance_nano??0)/1_000_000_000).toFixed(9))},200,{"Cache-Control":"no-store"}); });
app.get("/api/gram/preview",async c=>{
 const telegramId=await getTelegramId(c);
 if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const [balance,pools]=await Promise.all([
  c.env.DB.prepare("SELECT balance_nano FROM gram_user_balances WHERE user_id=?").bind(user.id).first<{balance_nano:number}>(),
  c.env.DB.prepare("SELECT p.campaign_key,p.title,p.allocated_nano,p.status,COALESCE(SUM(l.amount_nano),0) AS claimed_nano FROM gram_campaign_pools p LEFT JOIN gram_reward_ledger l ON l.campaign_key=p.campaign_key WHERE p.campaign_key IN ('referral','milestones') GROUP BY p.campaign_key,p.title,p.allocated_nano,p.status ORDER BY CASE p.campaign_key WHEN 'referral' THEN 1 ELSE 2 END").all<{campaign_key:string;title:string;allocated_nano:number;status:string;claimed_nano:number}>()
 ]);
 const toGram=(nano:number)=>Number((nano/1_000_000_000).toFixed(9));
 const [userStatus,referralStats]=await Promise.all([
  getGramCampaignUserStatus(c.env.DB,user.id),
  c.env.DB.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN requirements_met>=3 THEN 1 ELSE 0 END),0) AS atLeastThree,COALESCE(SUM(CASE WHEN full_qualified_at IS NOT NULL THEN 1 ELSE 0 END),0) AS fullyQualified FROM gram_referral_qualifications WHERE referrer_user_id=?").bind(user.id).first<{total:number;atLeastThree:number;fullyQualified:number}>(),
 ]);
 return c.json({preview:{mode:"public_campaign",balance:toGram(balance?.balance_nano??0),myRequirements:userStatus.requirements,requirementsMet:userStatus.requirementsMet,referralCampaign:userStatus.referralCampaign,referralStats:referralStats??{total:0,atLeastThree:0,fullyQualified:0},pools:(pools.results??[]).map(pool=>({key:pool.campaign_key,title:pool.title,allocated:toGram(pool.allocated_nano),claimed:toGram(pool.claimed_nano),remaining:toGram(Math.max(0,pool.allocated_nano-pool.claimed_nano)),status:pool.status})),rules:{referral:{full:0.05,partial:0.025,partialRequirements:3,fullRequirements:4},milestones:[{count:3,reward:0},{count:10,reward:15},{count:25,reward:20},{count:50,reward:35},{count:100,reward:70},{count:250,reward:160},{count:500,reward:200},{count:1000,reward:400}]}}},200,{"Cache-Control":"no-store"});
});

app.post("/api/gram/referral/join",async c=>{
 const telegramId=await getTelegramId(c);
 if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const result=await joinGramReferralCampaign(c.env.DB,user.id);
 if(!result.ok){
  const status=result.reason==="five_qualified_referrals_required"?409:result.reason==="campaign_unavailable"?404:409;
  return c.json({error:result.reason,...result},status,{"Cache-Control":"no-store"});
 }
 return c.json({joined:true,...result,referralCampaign:await getGramCampaignUserStatus(c.env.DB,user.id).then(x=>x.referralCampaign)},200,{"Cache-Control":"no-store"});
});

app.post("/api/onboarding/complete",async c=>{
 if(c.env.FEATURE_ONBOARDING==="false")return c.json({error:"Onboarding unavailable"},503);
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const eligibilityUser=await c.env.DB.prepare("SELECT id,telegram_id FROM users WHERE telegram_id=?").bind(id).first<{id:string;telegram_id:string}>();
 if(!eligibilityUser)return c.json({error:"User not found"},404);
 const eligibilityEstimate=estimateTelegramAccountAgeFromId(eligibilityUser.telegram_id);
 await recordEligibilityVerification(c.env.DB,eligibilityUser.id,eligibilityUser.telegram_id,eligibilityEstimate);
 if(eligibilityEstimate.status==="estimated"&&!eligibilityEstimate.eligibleByEstimate)return c.json({error:"Your Telegram account is estimated to be younger than TONBYT's minimum three-month requirement. Please return when it qualifies.",eligibility:"not_yet_eligible_by_estimate"},403);
 const body=await c.req.json<{displayName?:string}>().catch(()=>null);
 const name=typeof body?.displayName==="string"?body.displayName.trim():"";
 if(name.length<2||name.length>40)return c.json({error:"Display name must be between 2 and 40 characters"},400);
 await c.env.DB.prepare("UPDATE users SET display_name=?,onboarding_completed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE telegram_id=?").bind(name,id).run();
 const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at FROM users WHERE telegram_id=?").bind(id).first<UserRow>();
 if(!user)return c.json({error:"User not found"},404);
 await recordActivityEvent(c.env.DB,{userId:user.id,eventType:"onboarding_completed",sourceType:"onboarding",sourceReference:user.id,idempotencyKey:"onboarding_completed:"+user.id,occurredAt:user.onboarding_completed_at??undefined});
 const identitySnapshot=buildIdentitySnapshot(eligibilityEstimate,{username:user.username,photoUrl:user.photo_url,languageCode:user.language_code});
 await completeAutomaticTask(c.env.DB,user.id,"complete_onboarding",undefined,{suppressReward:true});
 const rewardSummary=await getRewardSummary(c.env.DB,user.id);
 return c.json({user,identity:{status:identitySnapshot.combinedTitle?"estimated":"partial",...identitySnapshot},rewards:{balances:rewardSummary.balances}},200,{"Cache-Control":"no-store"});
});
app.patch("/api/profile",async c=>{
 const id=await getTelegramId(c);
 if(!id)return c.json({error:"Unauthorized"},401);
 const body=await c.req.json<{displayName?:string}>().catch(()=>null);
 const name=typeof body?.displayName==="string"?body.displayName.trim():"";
 if(name.length<2||name.length>40)return c.json({error:"Display name must be between 2 and 40 characters"},400);
 const result=await c.env.DB.prepare("UPDATE users SET display_name=?,updated_at=CURRENT_TIMESTAMP WHERE telegram_id=?").bind(name,id).run();
 if(!result.meta.changes)return c.json({error:"User profile not found"},404);
 const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at FROM users WHERE telegram_id=?").bind(id).first<UserRow>();
 return c.json({user},200,{"Cache-Control":"no-store"});
});
app.post("/api/admin/auth/login",async c=>{
 if(c.env.FEATURE_ADMIN==="false")return c.json({error:"Admin access disabled"},503);
 if(!c.env.SESSION_SECRET||!c.env.ADMIN_EMAIL||!c.env.ADMIN_PASSWORD)return c.json({error:"Admin login is not configured"},503);
 const body=await c.req.json<{email?:string;password?:string}>().catch(()=>null);const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";const password=typeof body?.password==="string"?body.password:"";
 if(!email||!password||password.length>256)return c.json({error:"Email and password are required"},400);
 let admin=await c.env.DB.prepare("SELECT id,email,password_hash,role,is_active FROM admin_users WHERE email=?").bind(email).first<AdminRow>();
 if(!admin&&email===c.env.ADMIN_EMAIL.trim().toLowerCase()&&constantTimeEqual(password,c.env.ADMIN_PASSWORD)){const passwordHash=await hashAdminPassword(password);await c.env.DB.prepare("INSERT OR IGNORE INTO admin_users(email,password_hash,role) VALUES(?,?,'owner')").bind(email,passwordHash).run();admin=await c.env.DB.prepare("SELECT id,email,password_hash,role,is_active FROM admin_users WHERE email=?").bind(email).first<AdminRow>();}
 if(!admin||admin.is_active!==1||!await verifyAdminPassword(password,admin.password_hash))return c.json({error:"Invalid email or password"},401);
 await c.env.DB.prepare("UPDATE admin_users SET last_login_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(admin.id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'admin.login','admin_session')").bind(admin.id).run();
 const token=await createAdminSession({sub:admin.id,email:admin.email,role:admin.role},c.env.SESSION_SECRET);
 return c.json({token,admin:{id:admin.id,email:admin.email,role:admin.role}},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/telegram/webhook",async c=>{
 const a=await getAdmin(c);
 if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot is not configured"},503);
 const response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getWebhookInfo");
 const result=await response.json<{ok?:boolean;result?:{url?:string;pending_update_count?:number;last_error_message?:string;last_error_date?:number;max_connections?:number;allowed_updates?:string[]}}>();
 if(!response.ok||!result.ok)return c.json({error:"Unable to read Telegram webhook status"},502);
 return c.json({webhook:{configured:Boolean(result.result?.url),url:result.result?.url??"",pendingUpdateCount:result.result?.pending_update_count??0,lastError:result.result?.last_error_message??null,lastErrorAt:result.result?.last_error_date??null,maxConnections:result.result?.max_connections??null,allowedUpdates:result.result?.allowed_updates??[]}},200,{"Cache-Control":"no-store"});
});
app.post("/api/admin/telegram/webhook/register",async c=>{
 const a=await getAdmin(c);
 if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 if(!c.env.TELEGRAM_BOT_TOKEN||!c.env.TELEGRAM_WEBHOOK_SECRET)return c.json({error:"Telegram webhook configuration is incomplete"},503);
 let webhookUrl:string;
 try{
  const appUrl=new URL(c.env.MINI_APP_URL??"https://tonbyt-api-dev.kyledicks2002.workers.dev/");
  if(appUrl.protocol!=="https:")return c.json({error:"Mini App URL must use HTTPS"},500);
  webhookUrl=new URL("/api/telegram/webhook",appUrl).toString();
 }catch{return c.json({error:"Mini App URL is invalid"},500);}
 const response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/setWebhook",{
  method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({url:webhookUrl,secret_token:c.env.TELEGRAM_WEBHOOK_SECRET,allowed_updates:["message","channel_post","my_chat_member","chat_member"],drop_pending_updates:false,max_connections:40})
 });
 const result=await response.json<{ok?:boolean;description?:string}>().catch((): {ok?:boolean;description?:string}=>({ok:false}));
 if(!response.ok||!result.ok)return c.json({error:"Telegram rejected webhook registration",description:result.description??"Unknown Telegram API error"},502);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'telegram.webhook.register','telegram_webhook')").bind(a.sub).run();
 return c.json({ok:true,url:webhookUrl});
});
app.get("/api/admin/me",async c=>{const a=await getAdmin(c);return a?c.json({admin:a,permissions:permissions[a.role]},200,{"Cache-Control":"no-store"}):c.json({error:"Unauthorized"},401);});
app.get("/api/admin/overview",async c=>{const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"dashboard.read"))return c.json({error:"Forbidden"},403);const [u,ad,n]=await Promise.all([c.env.DB.prepare("SELECT COUNT(*) count FROM users").first<{count:number}>(),c.env.DB.prepare("SELECT COUNT(*) count FROM admin_users WHERE is_active=1").first<{count:number}>(),c.env.DB.prepare("SELECT COUNT(*) count FROM users WHERE created_at>=datetime('now','-7 days')").first<{count:number}>()]);return c.json({admin:{email:a.email,role:a.role},metrics:{totalUsers:u?.count??0,activeAdmins:ad?.count??0,newUsersLast7Days:n?.count??0}});});

app.get("/api/admin/acquisition/overview",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"dashboard.read"))return c.json({error:"Forbidden"},403);
 const [users,referralTotals,waitlistSummary,waitlistUsers,topReferrers]=await Promise.all([
  c.env.DB.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN onboarding_completed_at IS NOT NULL THEN 1 ELSE 0 END),0) AS onboarded FROM users").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) AS invitations,COALESCE(SUM(CASE WHEN attribution_status='attributed' THEN 1 ELSE 0 END),0) AS joined,COALESCE(SUM(CASE WHEN qualified_at IS NOT NULL THEN 1 ELSE 0 END),0) AS qualified,COALESCE(SUM(CASE WHEN first_core_activated_at IS NOT NULL THEN 1 ELSE 0 END),0) AS activated,COALESCE(SUM(CASE WHEN active_at IS NOT NULL THEN 1 ELSE 0 END),0) AS active FROM referral_attributions").first<any>(),
   c.env.DB.prepare("WITH referral_counts AS (SELECT referrer_user_id,COUNT(*) AS qualified_referrals FROM referral_attributions WHERE qualified_at IS NOT NULL GROUP BY referrer_user_id), progress AS (SELECT u.id,u.telegram_id,u.first_name,u.last_name,u.username,u.display_name,u.created_at,u.onboarding_completed_at,COALESCE(rc.qualified_referrals,0) AS qualified_referrals,CASE WHEN EXISTS(SELECT 1 FROM identity_results i WHERE i.user_id=u.id AND i.combined_title IS NOT NULL) THEN 1 ELSE 0 END AS identity_complete,CASE WHEN EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks x ON x.id=l.task_id WHERE l.user_id=u.id AND x.task_key='join_official_channel') THEN 1 ELSE 0 END AS channel_complete,CASE WHEN EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks x ON x.id=l.task_id WHERE l.user_id=u.id AND x.task_key='connect_ton_wallet') THEN 1 ELSE 0 END AS wallet_complete FROM users u LEFT JOIN referral_counts rc ON rc.referrer_user_id=u.id), evaluated AS (SELECT p.*,t.tier_key,t.display_name AS tier_name,t.qualified_referrals_required,CASE WHEN p.identity_complete=1 AND p.channel_complete=1 AND p.wallet_complete=1 AND p.qualified_referrals>=COALESCE((SELECT MIN(qualified_referrals_required) FROM founders_tiers WHERE enabled=1),999999999) THEN 1 ELSE 0 END AS is_qualified FROM progress p LEFT JOIN founders_tiers t ON t.enabled=1 AND t.tier_key=(SELECT t2.tier_key FROM founders_tiers t2 WHERE t2.enabled=1 AND t2.qualified_referrals_required<=p.qualified_referrals ORDER BY t2.qualified_referrals_required DESC,t2.tier_key LIMIT 1)) SELECT e.*,r.status AS review_status,r.created_at AS application_submitted_at FROM evaluated e LEFT JOIN founders_qualification_reviews r ON r.user_id=e.id AND r.tier_key=e.tier_key ORDER BY e.is_qualified DESC,e.qualified_referrals DESC,e.created_at ASC LIMIT 500").all<any>(),
  c.env.DB.prepare("WITH referral_counts AS (SELECT referrer_user_id,COUNT(*) AS qualified_referrals FROM referral_attributions WHERE qualified_at IS NOT NULL GROUP BY referrer_user_id), eligible AS (SELECT u.id,u.telegram_id,u.first_name,u.last_name,u.username,u.display_name,u.created_at,u.onboarding_completed_at,COALESCE(rc.qualified_referrals,0) AS qualified_referrals,t.tier_key,t.display_name AS tier_name,CASE WHEN EXISTS(SELECT 1 FROM identity_results i WHERE i.user_id=u.id AND i.combined_title IS NOT NULL) THEN 1 ELSE 0 END AS identity_complete,CASE WHEN EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks x ON x.id=l.task_id WHERE l.user_id=u.id AND x.task_key='join_official_channel') THEN 1 ELSE 0 END AS channel_complete,CASE WHEN EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks x ON x.id=l.task_id WHERE l.user_id=u.id AND x.task_key='connect_ton_wallet') THEN 1 ELSE 0 END AS wallet_complete FROM users u LEFT JOIN referral_counts rc ON rc.referrer_user_id=u.id JOIN founders_tiers t ON t.enabled=1 AND t.tier_key=(SELECT t2.tier_key FROM founders_tiers t2 WHERE t2.enabled=1 AND t2.qualified_referrals_required<=COALESCE(rc.qualified_referrals,0) ORDER BY t2.qualified_referrals_required DESC,t2.tier_key LIMIT 1) WHERE EXISTS(SELECT 1 FROM identity_results i WHERE i.user_id=u.id AND i.combined_title IS NOT NULL) AND EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks x ON x.id=l.task_id WHERE l.user_id=u.id AND x.task_key='join_official_channel') AND EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks x ON x.id=l.task_id WHERE l.user_id=u.id AND x.task_key='connect_ton_wallet')) SELECT e.*,r.status AS review_status,r.created_at AS application_submitted_at FROM eligible e LEFT JOIN founders_qualification_reviews r ON r.user_id=e.id AND r.tier_key=e.tier_key ORDER BY e.qualified_referrals DESC,e.created_at ASC LIMIT 200").all<any>(),
  c.env.DB.prepare("SELECT u.id AS user_id,u.telegram_id,u.first_name,u.last_name,u.username,u.display_name,u.created_at,COUNT(r.id) AS invitations,COALESCE(SUM(CASE WHEN r.attribution_status='attributed' THEN 1 ELSE 0 END),0) AS joined,COALESCE(SUM(CASE WHEN r.qualified_at IS NOT NULL THEN 1 ELSE 0 END),0) AS qualified,COALESCE(SUM(CASE WHEN r.first_core_activated_at IS NOT NULL THEN 1 ELSE 0 END),0) AS activated,COALESCE(SUM(CASE WHEN r.active_at IS NOT NULL THEN 1 ELSE 0 END),0) AS active FROM users u JOIN referral_attributions r ON r.referrer_user_id=u.id GROUP BY u.id ORDER BY qualified DESC,joined DESC,invitations DESC,u.created_at ASC LIMIT 50").all<any>()
 ]);
 const eligible=waitlistSummary.results??[];
 const qualified=eligible.filter((item:any)=>item.is_qualified===1);
 return c.json({generatedAt:new Date().toISOString(),users:{total:users?.total??0,onboarded:users?.onboarded??0},waitlist:{qualified:qualified.length,approved:qualified.filter((item:any)=>item.review_status==="approved").length,pending:qualified.filter((item:any)=>item.review_status==="pending").length,applicants:qualified.filter((item:any)=>item.review_status!==null).length,users:eligible},referrals:{totals:referralTotals??{invitations:0,joined:0,qualified:0,activated:0,active:0},topReferrers:topReferrers.results??[]}},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/growth-intelligence",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"dashboard.read"))return c.json({error:"Forbidden"},403);
 const [sources,cohort,retention,rewardCost,gramRewardCost,campaignEvents]=await Promise.all([
  c.env.DB.prepare("SELECT a.first_source AS source,COALESCE(a.first_medium,'—') AS medium,COALESCE(a.first_campaign,'—') AS campaign,COUNT(*) AS registrations,SUM(CASE WHEN u.onboarding_completed_at IS NOT NULL THEN 1 ELSE 0 END) AS onboarded,SUM(CASE WHEN EXISTS(SELECT 1 FROM identity_results i WHERE i.user_id=u.id AND i.combined_title IS NOT NULL) THEN 1 ELSE 0 END) AS identity_discovered,SUM(CASE WHEN EXISTS(SELECT 1 FROM core_cycles cc WHERE cc.user_id=u.id) THEN 1 ELSE 0 END) AS core_activated,SUM(CASE WHEN datetime(u.created_at)<=datetime('now','-14 days') THEN 1 ELSE 0 END) AS mature_users,SUM(CASE WHEN datetime(u.created_at)<=datetime('now','-14 days') AND EXISTS(SELECT 1 FROM activity_events e WHERE e.user_id=u.id AND e.event_type IN ('checkin_completed','task_completed','referral_qualified','core_cycle_collected') AND datetime(e.occurred_at)>=datetime(u.created_at,'+7 days') AND datetime(e.occurred_at)<datetime(u.created_at,'+14 days')) THEN 1 ELSE 0 END) AS retained_day_7_to_14 FROM user_acquisition_attributions a JOIN users u ON u.id=a.user_id GROUP BY a.first_source,a.first_medium,a.first_campaign ORDER BY registrations DESC LIMIT 100").all<any>(),
  c.env.DB.prepare("SELECT COUNT(*) AS registered,SUM(CASE WHEN onboarding_completed_at IS NOT NULL THEN 1 ELSE 0 END) AS onboarded FROM users").first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) AS mature_users,SUM(CASE WHEN EXISTS(SELECT 1 FROM activity_events e WHERE e.user_id=u.id AND e.event_type IN ('checkin_completed','task_completed','referral_qualified','core_cycle_collected') AND datetime(e.occurred_at)>=datetime(u.created_at,'+7 days') AND datetime(e.occurred_at)<datetime(u.created_at,'+14 days')) THEN 1 ELSE 0 END) AS retained FROM users u WHERE datetime(u.created_at)<=datetime('now','-14 days')").first<any>(),
  c.env.DB.prepare("SELECT currency,COALESCE(SUM(amount),0) AS amount,COUNT(*) AS entries FROM reward_ledger WHERE reward_type IN ('referral_stage','referral_milestone','referral_commission') GROUP BY currency").all<any>(),
  c.env.DB.prepare("SELECT campaign_key,reward_type,COUNT(*) AS entries,SUM(amount_nano)/1000000000.0 AS amount FROM gram_reward_ledger GROUP BY campaign_key,reward_type ORDER BY campaign_key,reward_type").all<any>(),
  c.env.DB.prepare("SELECT source,medium,campaign,COUNT(*) AS opens,COUNT(DISTINCT user_id) AS unique_users FROM acquisition_events WHERE event_type='campaign_open' GROUP BY source,medium,campaign ORDER BY unique_users DESC LIMIT 50").all<any>()
 ]);
 const mature=Number(retention?.mature_users??0),retained=Number(retention?.retained??0);
 return c.json({generatedAt:new Date().toISOString(),funnel:{registered:Number(cohort?.registered??0),onboarded:Number(cohort?.onboarded??0)},retention:{window:"Qualifying activity between day 7 and before day 14 after registration",matureUsers:mature,retainedUsers:retained,rate:mature?Math.round(retained/mature*1000)/10:0},sources:sources.results??[],campaigns:campaignEvents.results??[],referralRewardCost:rewardCost.results??[],gramRewardCost:gramRewardCost.results??[]},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/analytics",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"dashboard.read"))return c.json({error:"Forbidden"},403);
 const from=c.req.query("from")??new Date(Date.now()-30*86400000).toISOString().slice(0,10);
 const to=c.req.query("to")??new Date().toISOString().slice(0,10);
 const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
 if(!validDate(from)||!validDate(to)||from>to)return c.json({error:"Provide a valid date range"},400);
 const startAt=from+" 00:00:00",endAt=to+" 23:59:59";
 const [users,rewards,tasks,referrals,vaults,checkins,core]=await Promise.all([
  c.env.DB.prepare("SELECT COUNT(*) total,SUM(CASE WHEN onboarding_completed_at IS NOT NULL THEN 1 ELSE 0 END) onboarded FROM users WHERE datetime(created_at)>=datetime(?) AND datetime(created_at)<=datetime(?)").bind(startAt,endAt).first<any>(),
  c.env.DB.prepare("SELECT currency,SUM(amount) amount,COUNT(*) entries FROM (SELECT currency,amount,created_at FROM reward_ledger UNION ALL SELECT currency,amount,created_at FROM task_reward_ledger) WHERE datetime(created_at)>=datetime(?) AND datetime(created_at)<=datetime(?) GROUP BY currency").bind(startAt,endAt).all<any>(),
  c.env.DB.prepare("SELECT COUNT(*) submissions,SUM(CASE WHEN status='reward_credited' THEN 1 ELSE 0 END) rewarded FROM task_submissions WHERE datetime(COALESCE(submitted_at,created_at))>=datetime(?) AND datetime(COALESCE(submitted_at,created_at))<=datetime(?)").bind(startAt,endAt).first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) total,SUM(CASE WHEN qualified_at IS NOT NULL THEN 1 ELSE 0 END) qualified FROM referral_attributions WHERE datetime(created_at)>=datetime(?) AND datetime(created_at)<=datetime(?)").bind(startAt,endAt).first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) openings,COALESCE(SUM(price_byt_points),0) points_spent,COALESCE(SUM(prize_tonbyt),0) tonbyt_awarded FROM mystery_box_openings WHERE datetime(created_at)>=datetime(?) AND datetime(created_at)<=datetime(?)").bind(startAt,endAt).first<any>(),
  c.env.DB.prepare("SELECT COUNT(*) claims FROM daily_checkins WHERE datetime(checkin_date)>=datetime(?) AND datetime(checkin_date)<=datetime(?)").bind(from,to).first<any>().catch(()=>({claims:0})),
  c.env.DB.prepare("SELECT COUNT(*) collections FROM core_cycles WHERE status='collected' AND datetime(created_at)>=datetime(?) AND datetime(created_at)<=datetime(?)").bind(startAt,endAt).first<any>().catch(()=>({collections:0}))
 ]);
 let traffic:any=null;
 if(a.role==="owner"||a.role==="admin"){
  const [summary,countries,devices,operatingSystems,browsers,languages,referrers]=await Promise.all([
   c.env.DB.prepare("SELECT COUNT(*) visits,COUNT(DISTINCT user_id) unique_users FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=?").bind(from,to).first<any>(),
   c.env.DB.prepare("SELECT country_code,COUNT(*) visits,COUNT(DISTINCT user_id) users FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=? GROUP BY country_code ORDER BY visits DESC LIMIT 100").bind(from,to).all<any>(),
   c.env.DB.prepare("SELECT device_type,COUNT(*) visits,COUNT(DISTINCT user_id) users FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=? GROUP BY device_type ORDER BY visits DESC").bind(from,to).all<any>(),
   c.env.DB.prepare("SELECT operating_system,COUNT(*) visits FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=? GROUP BY operating_system ORDER BY visits DESC LIMIT 20").bind(from,to).all<any>(),
   c.env.DB.prepare("SELECT browser,COUNT(*) visits FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=? GROUP BY browser ORDER BY visits DESC LIMIT 20").bind(from,to).all<any>(),
   c.env.DB.prepare("SELECT language_code,COUNT(*) visits FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=? AND language_code IS NOT NULL GROUP BY language_code ORDER BY visits DESC LIMIT 20").bind(from,to).all<any>(),
   c.env.DB.prepare("SELECT referrer_host,COUNT(*) visits FROM user_visit_analytics WHERE visit_date>=? AND visit_date<=? AND referrer_host IS NOT NULL GROUP BY referrer_host ORDER BY visits DESC LIMIT 20").bind(from,to).all<any>()
  ]);
  traffic={visits:summary?.visits??0,uniqueUsers:summary?.unique_users??0,countries:countries.results??[],devices:devices.results??[],operatingSystems:operatingSystems.results??[],browsers:browsers.results??[],languages:languages.results??[],referrers:referrers.results??[]};
 }
 return c.json({generatedAt:new Date().toISOString(),range:{from,to},users,rewards:rewards.results??[],tasks,referrals,vaults,checkins,core,traffic});
});
app.get("/api/admin/audit-log",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"audit.read"))return c.json({error:"Forbidden"},403);
 const limit=Math.min(100,Math.max(1,Number(c.req.query("limit")??50)||50)),offset=Math.max(0,Number(c.req.query("offset")??0)||0),action=(c.req.query("action")??"").slice(0,100);
 const rows=await c.env.DB.prepare("SELECT l.id,l.admin_id,u.email admin_email,l.action,l.resource_type,l.resource_id,l.created_at FROM admin_audit_log l LEFT JOIN admin_users u ON u.id=l.admin_id WHERE (?='' OR l.action LIKE ?) ORDER BY l.created_at DESC LIMIT ? OFFSET ?").bind(action, "%"+action+"%",limit,offset).all();
 return c.json({entries:rows.results??[],limit,offset});
});
app.get("/api/admin/users/export.csv",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"users.export"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT id,telegram_id,first_name,last_name,username,display_name,onboarding_completed_at,created_at FROM users ORDER BY created_at DESC LIMIT 10000").all<any>();
 const csv=buildCsv(["id","telegram_id","first_name","last_name","username","display_name","onboarding_completed_at","created_at"],(rows.results??[]).map((r:any)=>[r.id,r.telegram_id,r.first_name,r.last_name,r.username,r.display_name,r.onboarding_completed_at,r.created_at]));
 return new Response(csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=tonbyt-users.csv","Cache-Control":"no-store"}});
});
app.post("/api/admin/users/:userId/reset",async c=>{
 const admin=await getAdmin(c);
 if(!admin)return c.json({error:"Unauthorized"},401);
 if(admin.role!=="owner")return c.json({error:"Only the platform owner can reset a user profile"},403);
 const userId=c.req.param("userId");
 const target=await c.env.DB.prepare("SELECT id,telegram_id,username FROM users WHERE id=?").bind(userId).first<{id:string;telegram_id:string;username:string|null}>();
 if(!target)return c.json({error:"User not found"},404);

 // D1 Workers do not permit sqlite_master/PRAGMA schema introspection here.
 // Keep the deletion plan explicit, ordered by the live schema's foreign keys,
 // and transactional so a failed reset leaves the account intact.
 const statements=[
  c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'user.complete_reset','user',?)").bind(admin.sub,userId),
  c.env.DB.prepare("DELETE FROM identity_share_clicks WHERE viewer_user_id=? OR share_link_id IN (SELECT id FROM identity_share_links WHERE user_id=?)").bind(userId,userId),
  c.env.DB.prepare("DELETE FROM referral_share_clicks WHERE share_link_id IN (SELECT id FROM referral_share_links WHERE user_id=?)").bind(userId),
  c.env.DB.prepare("DELETE FROM referral_stage_events WHERE referral_id IN (SELECT id FROM referral_attributions WHERE referrer_user_id=? OR referred_user_id=?)").bind(userId,userId),
  c.env.DB.prepare("DELETE FROM share_card_media WHERE token_hash IN (SELECT token_hash FROM identity_share_links WHERE user_id=? UNION SELECT token_hash FROM referral_share_links WHERE user_id=?)").bind(userId,userId),
  c.env.DB.prepare("DELETE FROM admin_notification_deliveries WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM admin_risk_signals WHERE subject_type IN ('user','referrer') AND subject_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM admin_risk_reviews WHERE subject_type='user' AND subject_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM admin_support_cases WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_daily_claims WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_retry_grants WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_reward_reversals WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_reward_ledger WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_submissions WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_share_events WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM task_share_progress WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM challenge_claims WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM checkin_state WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM daily_checkins WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM core_auto_claims WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM core_boosts WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM core_cycles WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM core_user_progress WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM eligibility_verifications WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM founders_qualification_reviews WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM mystery_box_openings WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM mystery_box_purchases WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM referral_milestone_claims WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM referral_attributions WHERE referrer_user_id=? OR referred_user_id=?").bind(userId,userId),
  c.env.DB.prepare("DELETE FROM identity_share_links WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM referral_share_links WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM identity_results WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM identity_share_consents WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM reward_ledger WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM wallet_balances WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM ton_proof_nonces WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM ton_wallet_connections WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM share_preparations WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM activity_events WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM user_visit_analytics WHERE user_id=?").bind(userId),
  c.env.DB.prepare("DELETE FROM users WHERE id=?").bind(userId)
 ];
 await c.env.DB.batch(statements);
 const remaining=await c.env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE id=?").bind(userId).first<{count:number}>();
 if((remaining?.count??0)!==0)return c.json({error:"Reset verification failed"},500);
 return c.json({reset:true,telegramId:target.telegram_id,username:target.username,clearedTables:statements.length-2,sessionInvalidated:true});
});
app.get("/api/admin/users/:userId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"users.read"))return c.json({error:"Forbidden"},403);
 const id=c.req.param("userId");
 const [user,wallets,ledger,taskLedger]=await Promise.all([
  c.env.DB.prepare("SELECT id,telegram_id,first_name,last_name,username,display_name,onboarding_completed_at,created_at FROM users WHERE id=?").bind(id).first(),
  c.env.DB.prepare("SELECT currency,balance,updated_at FROM wallet_balances WHERE user_id=? ORDER BY currency").bind(id).all(),
  c.env.DB.prepare("SELECT currency,amount,reward_type,source_reference,created_at FROM reward_ledger WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(id).all(),
  c.env.DB.prepare("SELECT currency,amount,'task_reward' AS reward_type,task_id AS source_reference,created_at FROM task_reward_ledger WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(id).all()
 ]);
 if(!user)return c.json({error:"User not found"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'user.detail.read','user',?)").bind(a.sub,id).run();
 return c.json({user,wallets:wallets.results??[],recentRewards:[...(ledger.results??[]),...(taskLedger.results??[])].sort((x:any,y:any)=>String(y.created_at).localeCompare(String(x.created_at))).slice(0,100)});
});
app.get("/api/admin/platform-controls",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT control_key,enabled,description,updated_by,updated_at FROM admin_platform_controls ORDER BY control_key").all();
 return c.json({controls:rows.results??[]});
});
app.put("/api/admin/platform-controls/:key",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const key=c.req.param("key"),allowed=["platform_paused","core_enabled","checkins_enabled","tasks_enabled","referrals_enabled","mystery_vaults_enabled","notifications_enabled","telegram_profile_name_monitor_enabled"];
 if(!allowed.includes(key))return c.json({error:"Unknown platform control"},404);
 const body=await c.req.json<{enabled?:boolean;reason?:string}>();if(typeof body.enabled!=="boolean"||typeof body.reason!=="string"||body.reason.trim().length<5||body.reason.trim().length>500)return c.json({error:"Provide an enabled value and a reason between 5 and 500 characters"},400);
 const previous=await c.env.DB.prepare("SELECT enabled FROM admin_platform_controls WHERE control_key=?").bind(key).first<{enabled:number}>();
 if(!previous)return c.json({error:"Control not found"},404);
 if(previous.enabled===(body.enabled?1:0))return c.json({updated:false,unchanged:true});
 await c.env.DB.batch([
  c.env.DB.prepare("UPDATE admin_platform_controls SET enabled=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE control_key=?").bind(body.enabled?1:0,a.sub,key),
  c.env.DB.prepare("INSERT INTO admin_config_history(admin_id,config_key,previous_value,new_value,reason) VALUES(?,?,?,?,?)").bind(a.sub,key,String(previous.enabled),String(body.enabled?1:0),body.reason.trim()),
  c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"platform.control.update","platform_control",key)
 ]);
 return c.json({updated:true,control:{key,enabled:body.enabled}});
});
app.get("/api/admin/config-history",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"audit.read"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT h.id,h.config_key,h.previous_value,h.new_value,h.reason,h.created_at,u.email admin_email FROM admin_config_history h JOIN admin_users u ON u.id=h.admin_id ORDER BY h.created_at DESC LIMIT 200").all();
 return c.json({history:rows.results??[]});
});
app.get("/api/admin/risk-signals",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const status=c.req.query("status")??"open";
 const rows=await c.env.DB.prepare("SELECT s.*,u.first_name,u.username FROM admin_risk_signals s LEFT JOIN users u ON s.subject_type='user' AND u.id=s.subject_id WHERE (?='all' OR s.status=?) ORDER BY s.created_at DESC LIMIT 200").bind(status,status).all();
 return c.json({signals:rows.results??[]});
});
app.post("/api/admin/risk-signals/scan",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner"&&a.role!=="admin")return c.json({error:"Forbidden"},403);
 const [rejected,referrals]=await Promise.all([
  c.env.DB.prepare("SELECT user_id,COUNT(*) count FROM task_submissions WHERE status='rejected' AND datetime(COALESCE(submitted_at,created_at))>=datetime('now','-24 hours') GROUP BY user_id HAVING COUNT(*)>=5").all<{user_id:string;count:number}>(),
  c.env.DB.prepare("SELECT referrer_user_id,COUNT(*) count FROM referral_attributions WHERE datetime(created_at)>=datetime('now','-1 hour') GROUP BY referrer_user_id HAVING COUNT(*)>=10").all<{referrer_user_id:string;count:number}>()
 ]);
 let created=0;
 for(const row of rejected.results??[]){
  const key="repeated-rejected-tasks:"+row.user_id+":"+new Date().toISOString().slice(0,10);
  const result=await c.env.DB.prepare("INSERT OR IGNORE INTO admin_risk_signals(id,signal_key,signal_type,subject_type,subject_id,severity,details) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID().replace(/-/g,""),key,"repeated_rejected_tasks","user",row.user_id,row.count>=10?"high":"medium",row.count+" rejected task submissions in the last 24 hours. Review evidence and account context; this is not a fraud determination.").run();
  created+=result.meta.changes??0;
 }
 for(const row of referrals.results??[]){
  const key="referral-burst:"+row.referrer_user_id+":"+new Date().toISOString().slice(0,13);
  const result=await c.env.DB.prepare("INSERT OR IGNORE INTO admin_risk_signals(id,signal_key,signal_type,subject_type,subject_id,severity,details) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID().replace(/-/g,""),key,"referral_burst","referrer",row.referrer_user_id,row.count>=25?"high":"medium",row.count+" direct referrals attributed in the last hour. Review referral quality and attribution context; this is not a fraud determination.").run();
  created+=result.meta.changes??0;
 }
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'risk_signals.scan','risk_signals',?)").bind(a.sub,String(created)).run();
 return c.json({scanned:true,signalsCreated:created,patterns:{repeatedRejectedTasks:rejected.results?.length??0,referralBursts:referrals.results?.length??0}});
});
app.patch("/api/admin/risk-signals/:signalId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{status?:string;notes?:string}>().catch(()=>null);
 if(!body||!["reviewed","dismissed"].includes(body.status??"")||typeof body.notes!=="string"||body.notes.trim().length<5||body.notes.trim().length>1000)return c.json({error:"Choose reviewed or dismissed and provide review notes"},400);
 const result=await c.env.DB.prepare("UPDATE admin_risk_signals SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,review_notes=? WHERE id=? AND status='open'").bind(body.status,a.sub,body.notes.trim(),c.req.param("signalId")).run();
 if(!(result.meta.changes??0))return c.json({error:"Open risk signal not found"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"risk_signal."+body.status,"risk_signal",c.req.param("signalId")).run();
 return c.json({updated:true});
});
app.get("/api/admin/risk-reviews",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const status=c.req.query("status")??"open";
 const rows=await c.env.DB.prepare("SELECT r.*,u.email created_by_email FROM admin_risk_reviews r JOIN admin_users u ON u.id=r.created_by WHERE (?='all' OR r.status=?) ORDER BY r.created_at DESC LIMIT 200").bind(status,status).all();
 return c.json({reviews:rows.results??[]});
});
app.post("/api/admin/risk-reviews",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{subjectType:string;subjectId:string;reason:string}>();
 if(!["user","referral","task_submission","reward"].includes(body.subjectType)||typeof body.subjectId!=="string"||!body.subjectId.trim()||typeof body.reason!=="string"||body.reason.trim().length<5||body.reason.trim().length>500)return c.json({error:"Invalid risk review details"},400);
 const id=crypto.randomUUID().replace(/-/g,"");
 try{await c.env.DB.batch([c.env.DB.prepare("INSERT INTO admin_risk_reviews(id,subject_type,subject_id,reason,created_by) VALUES(?,?,?,?,?)").bind(id,body.subjectType,body.subjectId.trim(),body.reason.trim(),a.sub),c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'risk_review.create','risk_review',?)").bind(a.sub,id)]);}catch{return c.json({error:"An open review already exists for this subject, or the record could not be created"},409);}
 return c.json({created:true,id},201);
});
app.patch("/api/admin/risk-reviews/:reviewId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{status:string;resolution:string}>();if(!["cleared","actioned"].includes(body.status)||typeof body.resolution!=="string"||body.resolution.trim().length<5||body.resolution.trim().length>1000)return c.json({error:"Choose cleared or actioned and provide a resolution"},400);
 const r=await c.env.DB.prepare("UPDATE admin_risk_reviews SET status=?,resolution=?,resolved_by=?,resolved_at=CURRENT_TIMESTAMP WHERE id=? AND status='open'").bind(body.status,body.resolution.trim(),a.sub,c.req.param("reviewId")).run();
 if(!r.meta.changes)return c.json({error:"Open review not found"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"risk_review."+body.status,"risk_review",c.req.param("reviewId")).run();
 return c.json({updated:true});
});
app.get("/api/admin/support-cases",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const status=c.req.query("status")??"active";
 const rows=await c.env.DB.prepare("SELECT s.*,u.telegram_id,u.username,u.display_name FROM admin_support_cases s JOIN users u ON u.id=s.user_id WHERE (?='all' OR (?='active' AND s.status IN ('open','in_progress')) OR s.status=?) ORDER BY CASE s.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,s.created_at DESC LIMIT 200").bind(status,status,status).all();
 return c.json({cases:rows.results??[]});
});
app.patch("/api/admin/support-cases/:caseId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{status:string;resolution?:string}>();if(!["in_progress","resolved","closed"].includes(body.status)||((body.status==="resolved"||body.status==="closed")&&(typeof body.resolution!=="string"||body.resolution.trim().length<5)))return c.json({error:"Invalid case update or missing resolution"},400);
 const r=await c.env.DB.prepare("UPDATE admin_support_cases SET status=?,resolution=?,assigned_to=?,updated_at=CURRENT_TIMESTAMP,resolved_at=CASE WHEN ? IN ('resolved','closed') THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND status IN ('open','in_progress')").bind(body.status,body.resolution?.trim()??null,a.sub,body.status,c.req.param("caseId")).run();
 if(!r.meta.changes)return c.json({error:"Open support case not found"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"support_case."+body.status,"support_case",c.req.param("caseId")).run();
 return c.json({updated:true});
});
app.get("/api/admin/admins",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"admins.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT a.id,a.email,a.role,a.is_active,a.created_at,a.last_login_at,(SELECT MAX(reviewed_at) FROM admin_access_reviews r WHERE r.admin_id=a.id) last_access_review_at FROM admin_users a ORDER BY a.created_at").all();
 return c.json({admins:rows.results??[]});
});
app.post("/api/admin/admins",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{email:string;password:string;role:string}>();
 const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof body.password!=="string"||body.password.length<12||body.password.length>256||!["admin","support","viewer"].includes(body.role))return c.json({error:"Provide a valid email, a 12–256 character password and a non-owner role"},400);
 const id=crypto.randomUUID().replace(/-/g,""),hash=await hashAdminPassword(body.password);
 try{await c.env.DB.batch([c.env.DB.prepare("INSERT INTO admin_users(id,email,password_hash,role) VALUES(?,?,?,?)").bind(id,email,hash,body.role),c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'admin.create','admin_user',?)").bind(a.sub,id)]);}catch{return c.json({error:"An administrator with that email already exists"},409);}
 return c.json({created:true,id},201);
});
app.patch("/api/admin/admins/:adminId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const id=c.req.param("adminId");if(id===a.sub)return c.json({error:"You cannot deactivate your own account"},400);
 const body=await c.req.json<{active:boolean;role?:string}>();if(typeof body.active!=="boolean"||(body.role!==undefined&&!["admin","support","viewer"].includes(body.role)))return c.json({error:"Invalid administrator update"},400);
 const r=await c.env.DB.prepare("UPDATE admin_users SET is_active=?,role=COALESCE(?,role),updated_at=CURRENT_TIMESTAMP WHERE id=? AND role<>'owner'").bind(body.active?1:0,body.role??null,id).run();
 if(!r.meta.changes)return c.json({error:"Administrator not found or protected owner account"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,body.role!==undefined?"admin.role.update":body.active?"admin.activate":"admin.deactivate","admin_user",id).run();
 return c.json({updated:true});
});

app.post("/api/admin/admins/:adminId/access-review",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const adminId=c.req.param("adminId");
 const target=await c.env.DB.prepare("SELECT id,role FROM admin_users WHERE id=?").bind(adminId).first<{id:string;role:string}>();if(!target)return c.json({error:"Administrator not found"},404);
 const body=await c.req.json<{decision?:string;notes?:string}>().catch(()=>null);
 if(!body||!["retained","follow_up_required"].includes(body.decision??"")||typeof body.notes!=="string"||body.notes.trim().length<5||body.notes.trim().length>1000)return c.json({error:"Choose a review decision and provide notes (5–1000 characters)"},400);
 const id=crypto.randomUUID().replace(/-/g,"");
 await c.env.DB.batch([
  c.env.DB.prepare("INSERT INTO admin_access_reviews(id,admin_id,reviewed_by,decision,notes) VALUES(?,?,?,?,?)").bind(id,adminId,a.sub,body.decision,body.notes.trim()),
  c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"admin.access_review."+body.decision,"admin_user",adminId)
 ]);
 return c.json({reviewed:true,id,reviewedAt:new Date().toISOString()});
});

app.get("/api/admin/notification-campaigns",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT c.id,c.title,c.message,c.status,c.created_at,c.dispatched_at,c.completed_at,c.delivered_count,c.failed_count,u.email created_by_email,(SELECT COUNT(*) FROM users) recipient_count FROM admin_notification_campaigns c JOIN admin_users u ON u.id=c.created_by ORDER BY c.created_at DESC LIMIT 50").all();
 return c.json({campaigns:rows.results??[]});
});
app.post("/api/admin/notification-campaigns",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{title?:string;message?:string}>().catch(()=>null);
 if(!body||typeof body.title!=="string"||body.title.trim().length<4||body.title.trim().length>100||typeof body.message!=="string"||body.message.trim().length<10||body.message.trim().length>1000)return c.json({error:"Provide a 4–100 character title and 10–1000 character message"},400);
 const id=crypto.randomUUID().replace(/-/g,"");
 await c.env.DB.batch([
  c.env.DB.prepare("INSERT INTO admin_notification_campaigns(id,title,message,created_by) VALUES(?,?,?,?)").bind(id,body.title.trim(),body.message.trim(),a.sub),
  c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"notification_campaign.create","notification_campaign",id)
 ]);
 return c.json({created:true,id},201);
});
app.post("/api/admin/notification-campaigns/:campaignId/dispatch",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot delivery is not configured"},503);
 const controls=await c.env.DB.prepare("SELECT control_key,enabled FROM admin_platform_controls WHERE control_key IN ('platform_paused','notifications_enabled')").all<{control_key:string;enabled:number}>();
 const controlMap=new Map((controls.results??[]).map(x=>[x.control_key,x.enabled]));
 if(controlMap.get("platform_paused")===1||controlMap.get("notifications_enabled")!==1)return c.json({error:"Notification dispatch is paused by platform controls"},423);
 const campaignId=c.req.param("campaignId");
 const campaign=await c.env.DB.prepare("SELECT id,status FROM admin_notification_campaigns WHERE id=?").bind(campaignId).first<{id:string;status:string}>();
 if(!campaign||!["draft","sending"].includes(campaign.status))return c.json({error:"Campaign not found or already completed"},404);
 await c.env.DB.prepare("UPDATE admin_notification_campaigns SET status='sending',dispatched_at=COALESCE(dispatched_at,CURRENT_TIMESTAMP) WHERE id=?").bind(campaignId).run();
 const recipients=await c.env.DB.prepare("SELECT u.id,u.telegram_id FROM users u WHERE NOT EXISTS(SELECT 1 FROM admin_notification_deliveries d WHERE d.campaign_id=? AND d.user_id=u.id) ORDER BY u.created_at LIMIT 10").bind(campaignId).all<{id:string;telegram_id:string}>();
 const content=await c.env.DB.prepare("SELECT message FROM admin_notification_campaigns WHERE id=?").bind(campaignId).first<{message:string}>();
 let sent=0,failed=0;
 for(const recipient of recipients.results??[]){
  let status:"sent"|"failed"="failed",error:string|null=null;
  try{
   const response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:recipient.telegram_id,text:content?.message??"",disable_web_page_preview:true})});
   const result=await response.json() as {ok?:boolean;description?:string};
   if(response.ok&&result.ok===true){status="sent";sent++;}else{error=(result.description??"Telegram delivery failed").slice(0,500);failed++;}
  }catch(cause){error=(cause instanceof Error?cause.message:"Telegram delivery failed").slice(0,500);failed++;}
  await c.env.DB.prepare("INSERT OR IGNORE INTO admin_notification_deliveries(id,campaign_id,user_id,telegram_id,status,error) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID().replace(/-/g,""),campaignId,recipient.id,recipient.telegram_id,status,error).run();
 }
 const [counts,total]=await Promise.all([
  c.env.DB.prepare("SELECT SUM(CASE WHEN status='sent' THEN 1 ELSE 0 END) delivered,SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) failed FROM admin_notification_deliveries WHERE campaign_id=?").bind(campaignId).first<{delivered:number;failed:number}>(),
  c.env.DB.prepare("SELECT COUNT(*) total FROM users").first<{total:number}>()
 ]);
 const delivered=counts?.delivered??0,failedCount=counts?.failed??0;
 const remaining=Math.max(0,(total?.total??0)-delivered-failedCount);
 const status=remaining>0?"sending":failedCount>0?"completed_with_errors":"completed";
 await c.env.DB.prepare("UPDATE admin_notification_campaigns SET status=?,delivered_count=?,failed_count=?,completed_at=CASE WHEN ?<=0 THEN CURRENT_TIMESTAMP ELSE completed_at END WHERE id=?").bind(status,delivered,failedCount,remaining,campaignId).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"notification_campaign.dispatch_batch","notification_campaign",campaignId).run();
 return c.json({processed:(recipients.results??[]).length,sent,failed:failed,deliveredCount:delivered,failedCount,remaining,status});
});


app.get("/api/admin/channel-broadcasts",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const existing=await c.env.DB.prepare("SELECT id FROM admin_channel_broadcasts WHERE title='TONBYT Referral Contest' AND status='draft' LIMIT 1").first<{id:string}>();
 if(!existing){
  await c.env.DB.prepare("INSERT INTO admin_channel_broadcasts(id,title,caption,media_type,media_url,target_chat,button_text,button_url,button_style,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)")
   .bind(crypto.randomUUID().replace(/-/g,""),"TONBYT Referral Contest","🚀 <b>THE TONBYT REFERRAL CONTEST IS HERE!</b>\n\n<b>10,000 GRAM.</b> One growing community. And an opportunity to earn your share. 💎\n\nWe're giving the TONBYT community a new reason to grow.\n\nInvite your friends, bring more people into the TONBYT ecosystem, and earn rewards through our referral campaigns.\n\n🏆 <b>What's up for grabs?</b>\n\n• A share of the 10,000 GRAM reward pool.\n• TONBYT referral rewards.\n• Additional GRAM rewards for reaching referral milestones.\n\nThe more your network grows, the more opportunities you unlock.\n\nThis is your chance to grow with TONBYT and earn along the way.\n\n<b>INVITE. COMPETE. EARN.</b> 💙\n\n#TONBYT #ReferralContest #GRAM","photo","","@tonbytoffcial","💎 JOIN THE CONTEST","https://t.me/Tonbytbot?startapp=gram-contest","primary",a.sub).run();
 }
 const rows=await c.env.DB.prepare("SELECT id,title,caption,media_type,media_url,target_chat,button_text,button_url,button_style,status,created_at,sent_at,telegram_message_id FROM admin_channel_broadcasts ORDER BY created_at DESC LIMIT 50").all();
 return c.json({broadcasts:rows.results??[]});
});
app.post("/api/admin/channel-broadcasts",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{title?:string;caption?:string;mediaType?:string;mediaUrl?:string;targetChat?:string;buttonText?:string;buttonUrl?:string;buttonStyle?:string}>().catch(()=>null);
 const title=String(body?.title??"").trim(),caption=String(body?.caption??"").trim(),mediaType=String(body?.mediaType??"photo"),mediaUrl=String(body?.mediaUrl??"").trim(),targetChat=String(body?.targetChat??"").trim(),buttonText=String(body?.buttonText??"").trim(),buttonUrl=String(body?.buttonUrl??"").trim(),buttonStyle=String(body?.buttonStyle??"primary");
 if(title.length<3||title.length>100||!caption||caption.length>1024||!["animation","photo"].includes(mediaType)||(mediaUrl&&(!/^https:\/\//i.test(mediaUrl)||mediaUrl.length>1000))||targetChat!=="@tonbytoffcial"||!buttonText||buttonText.length>64||!/^https:\/\//i.test(buttonUrl)||buttonUrl.length>1000||buttonStyle!=="primary")return c.json({error:"Enter a title, caption, optional valid HTTPS media URL, approved channel, and valid primary inline button."},400);
 const id=crypto.randomUUID().replace(/-/g,"");
 await c.env.DB.prepare("INSERT INTO admin_channel_broadcasts(id,title,caption,media_type,media_url,target_chat,button_text,button_url,button_style,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,title,caption,mediaType,mediaUrl,targetChat,buttonText,buttonUrl,buttonStyle,a.sub).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"channel_broadcast.create","channel_broadcast",id).run();
 return c.json({created:true,id},201);
});
app.patch("/api/admin/channel-broadcasts/:id",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 const id=c.req.param("id"),body=await c.req.json<{title?:string;caption?:string;mediaType?:string;mediaUrl?:string;targetChat?:string;buttonText?:string;buttonUrl?:string;buttonStyle?:string}>().catch(()=>null);
 const title=String(body?.title??"").trim(),caption=String(body?.caption??"").trim(),mediaType=String(body?.mediaType??"photo"),mediaUrl=String(body?.mediaUrl??"").trim(),targetChat=String(body?.targetChat??"").trim(),buttonText=String(body?.buttonText??"").trim(),buttonUrl=String(body?.buttonUrl??"").trim(),buttonStyle=String(body?.buttonStyle??"primary");
 if(title.length<3||title.length>100||!caption||caption.length>1024||!["animation","photo"].includes(mediaType)||(mediaUrl&&(!/^https:\/\//i.test(mediaUrl)||mediaUrl.length>1000))||targetChat!=="@tonbytoffcial"||!buttonText||buttonText.length>64||!/^https:\/\//i.test(buttonUrl)||buttonUrl.length>1000||buttonStyle!=="primary")return c.json({error:"Enter a title, caption, optional valid HTTPS media URL, approved channel, and valid primary inline button."},400);
 const result=await c.env.DB.prepare("UPDATE admin_channel_broadcasts SET title=?,caption=?,media_type=?,media_url=?,target_chat=?,button_text=?,button_url=?,button_style=? WHERE id=? AND status='draft'").bind(title,caption,mediaType,mediaUrl,targetChat,buttonText,buttonUrl,buttonStyle,id).run();
 if(!result.meta.changes)return c.json({error:"Draft not found or already sent."},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"channel_broadcast.update","channel_broadcast",id).run();
 return c.json({updated:true,id});
});
app.post("/api/admin/channel-broadcasts/:id/send",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(a.role!=="owner")return c.json({error:"Forbidden"},403);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram bot delivery is not configured."},503);
 const id=c.req.param("id");
 const item=await c.env.DB.prepare("SELECT id,title,caption,media_type,media_url,target_chat,button_text,button_url,button_style,status FROM admin_channel_broadcasts WHERE id=?").bind(id).first<any>();
 if(!item||item.status!=="draft")return c.json({error:"Broadcast not found or already sent."},404);
 const requestType=c.req.header("Content-Type")??"";
 let uploadFile:File|null=null;
 let telegramMethod=item.media_type==="animation"?"sendAnimation":"sendPhoto";
 if(requestType.includes("multipart/form-data")){
  const form=await c.req.formData().catch(()=>null);
  const candidate=form?.get("media");
  if(candidate instanceof File)uploadFile=candidate;
  if(!uploadFile)return c.json({error:"Select an image, GIF or MP4 video before publishing."},400);
  if(uploadFile.size>25*1024*1024)return c.json({error:"Media file exceeds the 25 MB upload limit."},413);
  const type=(uploadFile.type||"application/octet-stream").toLowerCase();
  if(type==="image/gif"){telegramMethod="sendAnimation";}
  else if(type==="video/mp4"){telegramMethod="sendVideo";}
  else if(["image/jpeg","image/png","image/webp"].includes(type)){
   // Keep large images as documents to avoid Telegram photo upload limits.
   telegramMethod=uploadFile.size>10*1024*1024?"sendDocument":"sendPhoto";
  }else{
   // Any other browser-selected format is delivered as a Telegram document.
   telegramMethod="sendDocument";
  }
 }else if(!/^https:\/\//i.test(item.media_url??""))return c.json({error:"Choose media from your gallery or add a valid HTTPS media URL before publishing."},400);
 const claimed=await c.env.DB.prepare("UPDATE admin_channel_broadcasts SET status='sending' WHERE id=? AND status='draft'").bind(id).run();
 if(!claimed.meta.changes)return c.json({error:"This broadcast is already being sent or has already been processed."},409);
 const mediaField=telegramMethod==="sendAnimation"?"animation":telegramMethod==="sendVideo"?"video":telegramMethod==="sendDocument"?"document":"photo";
 const replyMarkup={inline_keyboard:[[{text:item.button_text||"💎 JOIN THE CONTEST",url:item.button_url,style:item.button_style||"primary"}]]};
 let telegram:{ok?:boolean;description?:string;result?:{message_id?:number}}={};
 try{
  let response:Response;
  if(uploadFile){
   const telegramForm=new FormData();
   telegramForm.set("chat_id",item.target_chat);
   telegramForm.set(mediaField,uploadFile,uploadFile.name);
   telegramForm.set("caption",item.caption);
   telegramForm.set("parse_mode","HTML");
   telegramForm.set("reply_markup",JSON.stringify(replyMarkup));
   response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/"+telegramMethod,{method:"POST",body:telegramForm});
  }else{
   const payload={chat_id:item.target_chat,[mediaField]:item.media_url,caption:item.caption,parse_mode:"HTML",reply_markup:replyMarkup};
   response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/"+telegramMethod,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  }
  telegram=await response.json() as typeof telegram;
  if(!response.ok||telegram.ok!==true)throw new Error(telegram.description??"Telegram rejected the channel post.");
 }catch(cause){
  const error=(cause instanceof Error?cause.message:"Telegram delivery failed").slice(0,500);
  await c.env.DB.prepare("UPDATE admin_channel_broadcasts SET status='failed',last_error=? WHERE id=?").bind(error,id).run();
  await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"channel_broadcast.failed","channel_broadcast",id).run();
  return c.json({error:"Telegram could not publish the post: "+error},502);
 }
 await c.env.DB.prepare("UPDATE admin_channel_broadcasts SET status='sent',sent_at=CURRENT_TIMESTAMP,telegram_message_id=?,last_error=NULL WHERE id=?").bind(telegram.result?.message_id??null,id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"channel_broadcast.sent","channel_broadcast",id).run();
 return c.json({sent:true,messageId:telegram.result?.message_id??null,targetChat:item.target_chat});
});

app.get("/api/admin/users",async c=>{const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"users.read"))return c.json({error:"Forbidden"},403);const limit=Math.min(100,Math.max(1,Number(c.req.query("limit")??25)||25));const offset=Math.max(0,Number(c.req.query("offset")??0)||0);const result=await c.env.DB.prepare("SELECT id,first_name,last_name,username,display_name,onboarding_completed_at,created_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?").bind(limit,offset).all();return c.json({users:result.results??[],limit,offset});});


type ChallengeObjectiveRow={id:string;objective_key:string;title:string;description:string;event_type:string;required_count:number;sort_order:number};
async function getChallengeProgress(db:D1Database,userId:string,challengeId:string,startsAt:string,endsAt:string,objectives:ChallengeObjectiveRow[]){
 const progress=[];
 for(const objective of objectives){
  const row=await db.prepare("SELECT COUNT(*) AS count FROM activity_events WHERE user_id=? AND event_type=? AND datetime(occurred_at)>=datetime(?) AND datetime(occurred_at)<=datetime(?)").bind(userId,objective.event_type,startsAt,endsAt).first<{count:number}>();
  const count=row?.count??0;
  progress.push({...objective,completed_count:count,complete:count>=objective.required_count});
 }
 return progress;
}
app.get("/api/challenges",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const now=new Date().toISOString();
 const rows=await c.env.DB.prepare("SELECT * FROM challenge_campaigns WHERE enabled=1 AND starts_at<=? AND ends_at>=? ORDER BY featured DESC,ends_at ASC").bind(now,now).all<any>();
 const challenges=[];
 for(const challenge of rows.results??[]){
  const objectives=(await c.env.DB.prepare("SELECT * FROM challenge_objectives WHERE challenge_id=? ORDER BY sort_order,id").bind(challenge.id).all<ChallengeObjectiveRow>()).results??[];
  const progress=await getChallengeProgress(c.env.DB,user.id,challenge.id,challenge.starts_at,challenge.ends_at,objectives);
  const claimed=await c.env.DB.prepare("SELECT id,claimed_at FROM challenge_claims WHERE challenge_id=? AND user_id=?").bind(challenge.id,user.id).first<{id:string;claimed_at:string}>();
  challenges.push({...challenge,objectives:progress,claimed:Boolean(claimed),claimedAt:claimed?.claimed_at??null,claimable:progress.length>0&&progress.every(x=>x.complete)&&!claimed});
 }
 return c.json({challenges},200,{"Cache-Control":"no-store"});
});
app.post("/api/challenges/:challengeId/claim",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const challenge=await c.env.DB.prepare("SELECT * FROM challenge_campaigns WHERE id=? AND enabled=1 AND starts_at<=? AND ends_at>=?").bind(c.req.param("challengeId"),new Date().toISOString(),new Date().toISOString()).first<any>();
 if(!challenge)return c.json({error:"Challenge is unavailable or outside its active dates"},404);
 const objectives=(await c.env.DB.prepare("SELECT * FROM challenge_objectives WHERE challenge_id=? ORDER BY sort_order,id").bind(challenge.id).all<ChallengeObjectiveRow>()).results??[];
 if(!objectives.length)return c.json({error:"Challenge has no configured objectives"},409);
 const progress=await getChallengeProgress(c.env.DB,user.id,challenge.id,challenge.starts_at,challenge.ends_at,objectives);
 if(!progress.every(x=>x.complete))return c.json({error:"Complete every challenge objective before claiming"},409);
 const tonbyt=applyGlobalReduction(challenge.tonbyt_reward);
 const points=challenge.byt_points_reward;
 const claimId=crypto.randomUUID();
 const statements:D1PreparedStatement[]=[
  c.env.DB.prepare("INSERT OR IGNORE INTO challenge_claims(id,challenge_id,user_id,tonbyt_amount,byt_points_amount) VALUES(?,?,?,?,?)").bind(claimId,challenge.id,user.id,tonbyt,points)
 ];
 if(tonbyt>0)statements.push(
  c.env.DB.prepare("INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?, 'TONBYT', ?, 'special_challenge', ?, ?, ? WHERE EXISTS(SELECT 1 FROM challenge_claims WHERE challenge_id=? AND user_id=? AND id=?)").bind(user.id,tonbyt,challenge.id,"challenge:"+challenge.id+":"+user.id+":TONBYT",JSON.stringify({challengeType:challenge.challenge_type,globalReduction:0.85}),challenge.id,user.id,claimId),
  c.env.DB.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?, 'TONBYT', ? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(user.id,tonbyt)
 );
 if(points>0)statements.push(
  c.env.DB.prepare("INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?, 'BYT_POINTS', ?, 'special_challenge', ?, ?, ? WHERE EXISTS(SELECT 1 FROM challenge_claims WHERE challenge_id=? AND user_id=? AND id=?)").bind(user.id,points,challenge.id,"challenge:"+challenge.id+":"+user.id+":BYT_POINTS",JSON.stringify({challengeType:challenge.challenge_type,globalReduction:0.95}),challenge.id,user.id,claimId),
  c.env.DB.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?, 'BYT_POINTS', ? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(user.id,points)
 );
 await c.env.DB.batch(statements);
 const claim=await c.env.DB.prepare("SELECT id,tonbyt_amount,byt_points_amount,claimed_at FROM challenge_claims WHERE challenge_id=? AND user_id=?").bind(challenge.id,user.id).first<any>();
 const credited=await c.env.DB.prepare("SELECT COUNT(*) AS count FROM reward_ledger WHERE source_reference=? AND user_id=? AND reward_type='special_challenge'").bind(challenge.id,user.id).first<{count:number}>();
 return c.json({ok:true,claimed:Boolean(claim),alreadyClaimed:(claim?.id!==claimId),amounts:{TONBYT:claim?.tonbyt_amount??0,BYT_POINTS:claim?.byt_points_amount??0},ledgerEntries:credited?.count??0},200,{"Cache-Control":"no-store"});
});
app.get("/api/leaderboards/weekly-community",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 // Build Rank from the canonical activity and qualified-referral records. This also
 // works on existing D1 databases that have not yet received the optional snapshot migrations.
 const rows=await c.env.DB.prepare(`WITH task_counts AS (
   SELECT user_id,COUNT(*) AS tasks_count FROM activity_events WHERE event_type='task_completed' GROUP BY user_id
 ), referral_counts AS (
   SELECT referrer_user_id AS user_id,COUNT(*) AS referrals_count FROM referral_attributions
   WHERE attribution_status='attributed' AND qualified_at IS NOT NULL GROUP BY referrer_user_id
 ), members AS (
   SELECT u.id AS user_id,CASE WHEN lower(COALESCE(u.username,''))='coderushdev' THEN 'Malta🎉' ELSE COALESCE(NULLIF(u.display_name,''),NULLIF(trim(u.first_name||' '||COALESCE(u.last_name,'')),''),u.username,'TONBYT Member') END AS display_name,
     COALESCE(t.tasks_count,0) AS tasks_count,COALESCE(r.referrals_count,0) AS referrals_count,u.photo_url
   FROM users u LEFT JOIN task_counts t ON t.user_id=u.id LEFT JOIN referral_counts r ON r.user_id=u.id
   WHERE COALESCE(t.tasks_count,0)>0 OR COALESCE(r.referrals_count,0)>0
 ), ranked AS (
   SELECT user_id,display_name,tasks_count,referrals_count,photo_url,tasks_count+referrals_count AS score,
     ROW_NUMBER() OVER(ORDER BY tasks_count+referrals_count DESC,referrals_count DESC,tasks_count DESC,user_id ASC) AS rank,
     COUNT(*) OVER() AS participant_count,datetime('now') AS refreshed_at
   FROM members
 )
 SELECT *,CASE WHEN user_id=(SELECT id FROM users WHERE telegram_id=? LIMIT 1) THEN 1 ELSE 0 END AS is_current
 FROM ranked WHERE rank<=100 OR user_id=(SELECT id FROM users WHERE telegram_id=? LIMIT 1)
 ORDER BY rank LIMIT 101`).bind(telegramId,telegramId).all<any>();
 const results=rows.results??[],ranked=results.filter((r:any)=>r.rank<=100),current=results.find((r:any)=>r.is_current===1);
 const member=(r:any)=>({rank:r.rank,displayName:r.display_name,activityCount:Number(r.score??0),tasksCount:Number(r.tasks_count??0),referralsCount:Number(r.referrals_count??0),photoUrl:r.photo_url});
 return c.json({refreshedAt:results[0]?.refreshed_at??null,totalParticipants:ranked[0]?.participant_count??current?.participant_count??0,currentUser:current?member(current):null,leaderboard:ranked.map(member)},200,{"Cache-Control":"private, max-age=60, stale-while-revalidate=300"});
});


app.post("/api/admin/challenges/:challengeId/duplicate",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const source=await c.env.DB.prepare("SELECT * FROM challenge_campaigns WHERE id=?").bind(c.req.param("challengeId")).first<any>();if(!source)return c.json({error:"Challenge not found"},404);
 const id=crypto.randomUUID(),key=(source.challenge_key+"_copy_"+id.slice(0,8)).slice(0,100);
 await c.env.DB.prepare("INSERT INTO challenge_campaigns(id,challenge_key,title,description,challenge_type,starts_at,ends_at,tonbyt_reward,byt_points_reward,featured,enabled,created_by) VALUES(?,?,?,?,?,?,?,?,?,0,0,?)").bind(id,key,source.title+" (copy)",source.description,source.challenge_type,source.starts_at,source.ends_at,source.tonbyt_reward,source.byt_points_reward,a.sub).run();
 const objectives=(await c.env.DB.prepare("SELECT * FROM challenge_objectives WHERE challenge_id=? ORDER BY sort_order").bind(source.id).all<any>()).results??[];
 for(const objective of objectives)await c.env.DB.prepare("INSERT INTO challenge_objectives(id,challenge_id,objective_key,title,description,event_type,required_count,sort_order) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),id,objective.objective_key,objective.title,objective.description,objective.event_type,objective.required_count,objective.sort_order).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'challenge.duplicate','challenge',?)").bind(a.sub,id).run();
 return c.json({created:true,id,challengeKey:key},201);
});
app.post("/api/admin/challenges/:challengeId/archive",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const result=await c.env.DB.prepare("UPDATE challenge_campaigns SET enabled=0,featured=0,ends_at=CASE WHEN datetime(ends_at)>datetime('now') THEN CURRENT_TIMESTAMP ELSE ends_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND enabled=1").bind(c.req.param("challengeId")).run();
 if(!(result.meta.changes??0))return c.json({error:"Challenge not found or already archived"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'challenge.archive','challenge',?)").bind(a.sub,c.req.param("challengeId")).run();
 return c.json({archived:true});
});
app.get("/api/admin/challenges",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT c.*,COUNT(DISTINCT o.id) objective_count,COUNT(DISTINCT cc.id) participant_count FROM challenge_campaigns c LEFT JOIN challenge_objectives o ON o.challenge_id=c.id LEFT JOIN challenge_claims cc ON cc.challenge_id=c.id GROUP BY c.id ORDER BY c.created_at DESC").all();
 return c.json({challenges:rows.results??[]});
});
app.post("/api/admin/challenges",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<any>().catch(()=>null);
 const types=["weekly","monthly","seasonal","limited_time","founding_member"];
 if(!body||typeof body.title!=="string"||!body.title.trim()||typeof body.description!=="string"||!types.includes(body.challengeType)||typeof body.startsAt!=="string"||!Number.isFinite(Date.parse(body.startsAt))||typeof body.endsAt!=="string"||!Number.isFinite(Date.parse(body.endsAt))||Date.parse(body.endsAt)<=Date.parse(body.startsAt)||!Array.isArray(body.objectives)||body.objectives.length<1||body.objectives.length>10)return c.json({error:"Provide valid challenge details, dates and 1–10 objectives"},400);
 const rewards:Record<string,[number,number]>={weekly:[475,95],monthly:[950,285],seasonal:[713,190],limited_time:[285,48],founding_member:[950,285]};
 const [tonbyt,points]=rewards[body.challengeType];
 const id=crypto.randomUUID(),key=typeof body.key==="string"&&/^[a-z0-9_-]{3,64}$/.test(body.key)?body.key:body.challengeType+"-"+id.slice(0,8);
 const objectives=body.objectives.filter((o:any)=>o&&typeof o.title==="string"&&typeof o.description==="string"&&["checkin_completed","task_completed","core_cycle_collected"].includes(o.eventType)&&Number.isInteger(o.requiredCount)&&o.requiredCount>0&&o.requiredCount<=1000);
 if(objectives.length!==body.objectives.length)return c.json({error:"Objectives must use supported server-verified events and positive count targets"},400);
 if(body.featured===true)await c.env.DB.prepare("UPDATE challenge_campaigns SET featured=0,updated_at=CURRENT_TIMESTAMP").run();
 await c.env.DB.batch([
  c.env.DB.prepare("INSERT INTO challenge_campaigns(id,challenge_key,title,description,challenge_type,starts_at,ends_at,tonbyt_reward,byt_points_reward,featured,enabled,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,1,?)").bind(id,key,body.title.trim().slice(0,120),body.description.trim().slice(0,1000),body.challengeType,new Date(body.startsAt).toISOString(),new Date(body.endsAt).toISOString(),tonbyt,points,body.featured===true?1:0,a.sub),
  ...objectives.map((o:any,i:number)=>c.env.DB.prepare("INSERT INTO challenge_objectives(id,challenge_id,objective_key,title,description,event_type,required_count,sort_order) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),id,"objective-"+(i+1),String(o.title).trim().slice(0,120),String(o.description).trim().slice(0,500),o.eventType,o.requiredCount,i))
 ]);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'challenge.create','challenge',?)").bind(a.sub,id).run();
 return c.json({created:true,id,challengeKey:key,rewards:{TONBYT:applyGlobalReduction(tonbyt),BYT_POINTS:points}},201);
});
app.patch("/api/admin/challenges/:challengeId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<any>().catch(()=>null);if(!body||typeof body!=="object")return c.json({error:"Invalid challenge update"},400);
 const current=await c.env.DB.prepare("SELECT id,starts_at,ends_at FROM challenge_campaigns WHERE id=?").bind(c.req.param("challengeId")).first<any>();if(!current)return c.json({error:"Challenge not found"},404);
 if(body.title!==undefined&&(typeof body.title!=="string"||!body.title.trim()||body.title.length>120))return c.json({error:"Challenge title must be 1–120 characters"},400);
 if(body.description!==undefined&&(typeof body.description!=="string"||body.description.length>1000))return c.json({error:"Challenge description is too long"},400);
 let startsAt=current.starts_at,endsAt=current.ends_at;
 try{if(body.startsAt!==undefined)startsAt=new Date(body.startsAt).toISOString();if(body.endsAt!==undefined)endsAt=new Date(body.endsAt).toISOString();}catch{return c.json({error:"Invalid challenge date"},400);}
 if(Date.parse(endsAt)<=Date.parse(startsAt))return c.json({error:"Challenge end date must be after its start date"},400);
 if(body.featured===true)await c.env.DB.prepare("UPDATE challenge_campaigns SET featured=0,updated_at=CURRENT_TIMESTAMP").run();
 await c.env.DB.prepare("UPDATE challenge_campaigns SET title=COALESCE(?,title),description=COALESCE(?,description),starts_at=?,ends_at=?,enabled=COALESCE(?,enabled),featured=COALESCE(?,featured),updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(body.title?.trim().slice(0,120)??null,body.description?.trim().slice(0,1000)??null,startsAt,endsAt,typeof body.enabled==="boolean"?(body.enabled?1:0):null,typeof body.featured==="boolean"?(body.featured?1:0):null,current.id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'challenge.update','challenge',?)").bind(a.sub,current.id).run();
 return c.json({updated:true});
});


app.get("/api/mystery-boxes",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,username FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;username:string|null}>();if(!user)return c.json({error:"User not found"},404);if((user.username??"").toLowerCase()!=="coderushdev")return c.json({error:"Gift Boxes are not available for this account"},404);
 const [catalogue,history,purchases,balance]=await Promise.all([getMysteryBoxCatalogue(c.env.DB),getMysteryBoxHistory(c.env.DB,user.id),getMysteryBoxPurchases(c.env.DB,user.id),c.env.DB.prepare("SELECT balance FROM wallet_balances WHERE user_id=? AND currency='BYT_POINTS'").bind(user.id).first<{balance:number}>()]);
 return c.json({catalogue:{...catalogue,tiers:catalogue.tiers.filter(t=>t.enabled===1)},testMode:c.env.MYSTERY_BOX_TEST_MODE==="true",history,purchases,bytPoints:balance?.balance??0},200,{"Cache-Control":"no-store"});
});
app.post("/api/mystery-boxes/purchase",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,username FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;username:string|null}>();if(!user)return c.json({error:"User not found"},404);if((user.username??"").toLowerCase()!=="coderushdev")return c.json({error:"Gift Boxes are not available for this account"},404);
 const body=await c.req.json<{tierKey?:string;idempotencyKey?:string}>().catch(()=>null);
 if(!body||!["basic","plus","premium","elite"].includes(body.tierKey??"")||typeof body.idempotencyKey!=="string"||body.idempotencyKey.length<8||body.idempotencyKey.length>120)return c.json({error:"A supported tier and valid idempotencyKey are required"},400);
 const result=await purchaseMysteryBox(c.env.DB,{userId:user.id,tierKey:body.tierKey as MysteryBoxTierKey,idempotencyKey:body.idempotencyKey,allowTestMode:c.env.MYSTERY_BOX_TEST_MODE==="true"});
 if(!result.ok)return c.json({error:result.reason},result.reason==="insufficient_byt_points"||result.reason==="tier_unavailable"||result.reason==="daily_limit_reached"||result.reason==="global_limit_reached"?409:423);
 const [purchases,balance]=await Promise.all([getMysteryBoxPurchases(c.env.DB,user.id),c.env.DB.prepare("SELECT balance FROM wallet_balances WHERE user_id=? AND currency='BYT_POINTS'").bind(user.id).first<{balance:number}>()]);
 return c.json({purchase:result.purchase,replayed:result.replayed,purchases,bytPoints:balance?.balance??0},result.replayed?200:201,{"Cache-Control":"no-store"});
});
app.post("/api/mystery-boxes/unwrap",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,username FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;username:string|null}>();if(!user)return c.json({error:"User not found"},404);if((user.username??"").toLowerCase()!=="coderushdev")return c.json({error:"Gift Boxes are not available for this account"},404);
 const body=await c.req.json<{purchaseId?:string}>().catch(()=>null);
 if(!body||typeof body.purchaseId!=="string"||body.purchaseId.length<8||body.purchaseId.length>120)return c.json({error:"A valid purchaseId is required"},400);
 const result=await unwrapMysteryBox(c.env.DB,{userId:user.id,purchaseId:body.purchaseId});
 if(!result.ok)return c.json({error:result.reason},result.reason==="purchase_not_found"?404:409);
 const [history,purchases,bytPoints]=await Promise.all([getMysteryBoxHistory(c.env.DB,user.id),getMysteryBoxPurchases(c.env.DB,user.id),c.env.DB.prepare("SELECT balance FROM wallet_balances WHERE user_id=? AND currency='BYT_POINTS'").bind(user.id).first<{balance:number}>()]);
 return c.json({opening:result.opening,replayed:result.replayed,history,purchases,bytPoints:bytPoints?.balance??0},result.replayed?200:201,{"Cache-Control":"no-store"});
});
app.post("/api/mystery-boxes/open",async c=>c.json({error:"Direct Vault opening is no longer supported. Purchase a sealed Gift Box, then unwrap it."},410));
app.get("/api/admin/mystery-boxes",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const [catalogue,totals]=await Promise.all([getMysteryBoxCatalogue(c.env.DB),c.env.DB.prepare("SELECT tier_key,COUNT(*) AS openings,COALESCE(SUM(price_byt_points),0) AS points_spent,COALESCE(SUM(prize_tonbyt),0) AS tonbyt_paid FROM mystery_box_openings GROUP BY tier_key").all()]);
 return c.json({catalogue,totals:totals.results??[]},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/mystery-boxes/openings",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const limit=Math.max(1,Math.min(100,Number(c.req.query("limit")??50)||50));
 const rows=await c.env.DB.prepare("SELECT o.id,o.user_id,u.telegram_id,u.username,o.tier_key,o.price_byt_points,o.outcome_key,o.probability_percent,o.prize_tonbyt,o.boost_percentage,o.boost_duration_hours,o.created_at FROM mystery_box_openings o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT ?").bind(limit).all();
 return c.json({openings:rows.results??[]},200,{"Cache-Control":"no-store"});
});
app.put("/api/admin/mystery-boxes",async c=>{
 const admin=await getAdmin(c);if(!admin)return c.json({error:"Unauthorized"},401);if(!hasPermission(admin,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{legalReviewed?:boolean;perUserDailyLimit?:number|null;globalDailyLimit?:number|null;tiers?:Array<{tierKey:string;enabled:boolean;price:number;outcomes:Array<{outcomeKey:string;probability:number;minTonbyt:number|null;maxTonbyt:number|null;boostPercentage:number|null;boostDurationHours:number|null}>}>}>().catch(()=>null);
 if(!body||typeof body.legalReviewed!=="boolean"||!Array.isArray(body.tiers)||!(body.perUserDailyLimit===null||Number.isSafeInteger(body.perUserDailyLimit)&&body.perUserDailyLimit!>0)||!(body.globalDailyLimit===null||Number.isSafeInteger(body.globalDailyLimit)&&body.globalDailyLimit!>0))return c.json({error:"Provide legalReviewed, valid optional daily limits and all four tier configurations"},400);
 const ok=await configureMysteryBoxes(c.env.DB,{adminId:admin.sub,legalReviewed:body.legalReviewed,perUserDailyLimit:body.perUserDailyLimit??null,globalDailyLimit:body.globalDailyLimit??null,tiers:body.tiers as Array<{tierKey:MysteryBoxTierKey;enabled:boolean;price:number;outcomes:Array<{outcomeKey:MysteryBoxOutcomeKey;probability:number;minTonbyt:number|null;maxTonbyt:number|null;boostPercentage:number|null;boostDurationHours:number|null}>}>});
 if(!ok)return c.json({error:"Invalid configuration. All four tiers need five outcomes totalling exactly 100%; enabled tiers require recorded legal review."},400);
 return c.json({updated:true,catalogue:await getMysteryBoxCatalogue(c.env.DB)},200,{"Cache-Control":"no-store"});
});

app.get("/api/tasks",async c=>{
 const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,onboarding_completed_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;onboarding_completed_at:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 return c.json({tasks:await listTasks(c.env.DB,user.id)},200,{"Cache-Control":"no-store"});
});
app.post("/api/tasks/telegram-profile-name/verify",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,telegram_id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;telegram_id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram verification bot is not configured"},503);
 const profileResponse=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getChat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:Number(user.telegram_id)})});
 const profile=await profileResponse.json<{ok?:boolean;description?:string;result?:{id?:number;type?:string;first_name?:string;last_name?:string}}>().catch(()=>null);
 if(!profileResponse.ok||!profile?.ok||profile.result?.type!=="private"||String(profile.result.id)!==String(user.telegram_id)){
  return c.json({error:"Telegram could not refresh your private profile details. Open the TONBYT bot in Telegram, then try verification again.",verified:false},502);
 }
 const profileName=[profile.result.first_name,profile.result.last_name].filter(Boolean).join(" ").trim();
 if(!hasTonbytNameSuffix(profileName)){
  return c.json({error:"Add TONBYT anywhere in your Telegram first or last name, save the change, and verify again.",verified:false},200,{"Cache-Control":"no-store"});
 }
 const result=await completeAutomaticTask(c.env.DB,user.id,"add_tonbyt_to_telegram_name");
 if(!result.ok){
  const existing=await c.env.DB.prepare("SELECT id FROM task_submissions s JOIN tasks t ON t.id=s.task_id WHERE s.user_id=? AND t.task_key=? AND s.status='reward_credited' LIMIT 1").bind(user.id,"add_tonbyt_to_telegram_name").first<{id:string}>();
  return c.json({ok:true,verified:true,rewardCredited:false,alreadyCredited:Boolean(existing)},200,{"Cache-Control":"no-store"});
 }
 return c.json({ok:true,verified:true,rewardCredited:true,amounts:result.amounts},200,{"Cache-Control":"no-store"});
});

app.post("/api/tasks/telegram-channel/verify",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,telegram_id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;telegram_id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram verification bot is not configured"},503);
 const task=await c.env.DB.prepare("SELECT id,destination_url,enabled FROM tasks WHERE task_key='join_official_channel'").first<{id:string;destination_url:string|null;enabled:number}>();
 if(!task||task.enabled!==1||!task.destination_url)return c.json({error:"The official Telegram channel has not been configured by the TONBYT team"},409);
 let url:URL;try{url=new URL(task.destination_url);}catch{return c.json({error:"The configured Telegram channel link is invalid"},409);}
 if(!["t.me","www.t.me","telegram.me","www.telegram.me"].includes(url.hostname.toLowerCase()))return c.json({error:"The official channel destination is not a supported Telegram link"},409);
 const slug=url.pathname.split("/").filter(Boolean)[0]??"";
 let chatTarget:string;
 if(/^[A-Za-z0-9_]{5,64}$/.test(slug)&&slug!=="joinchat"&&slug!=="c")chatTarget="@"+slug;
 else{
  const channels=await c.env.DB.prepare("SELECT chat_id FROM telegram_channel_chats WHERE bot_status IN (?,?) ORDER BY updated_at DESC LIMIT 2").bind("administrator","creator").all<{chat_id:string}>();
  if((channels.results??[]).length!==1)return c.json({error:"The private channel could not be uniquely matched. Ensure the bot is an administrator in only the configured channel, or use its public @username link."},409);
  chatTarget=channels.results![0].chat_id;
 }
 const botInfoResponse=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getMe");
 const botInfo=await botInfoResponse.json<{ok?:boolean;result?:{id?:number}}>().catch(()=>null);
 if(!botInfoResponse.ok||!botInfo?.ok||!Number.isSafeInteger(botInfo.result?.id))return c.json({error:"Unable to identify the TONBYT verification bot"},502);
 const botMemberResponse=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getChatMember",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatTarget,user_id:botInfo.result!.id})});
 const botMember=await botMemberResponse.json<{ok?:boolean;result?:{status?:string}}>().catch(()=>null);
 if(!botMemberResponse.ok||!botMember?.ok||!["administrator","creator"].includes(botMember.result?.status??""))return c.json({error:"The TONBYT bot must be an administrator in the official channel before membership can be verified"},409);
 const response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getChatMember",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatTarget,user_id:Number(user.telegram_id)})});
 const payload=await response.json<{ok?:boolean;description?:string;result?:{status?:string;is_member?:boolean}}>().catch(()=>null);
 if(!response.ok||!payload?.ok)return c.json({error:"The TONBYT bot could not verify channel membership. Confirm that the bot is an administrator in the configured channel.",telegramError:payload?.description??null},502);
 const status=payload.result?.status;
 const member=status==="creator"||status==="administrator"||status==="member"||(status==="restricted"&&payload.result?.is_member===true);
 if(!member)return c.json({error:"Join the official TONBYT Telegram channel first, then verify again.",member:false},403);
 const claimed=await c.env.DB.prepare("SELECT id FROM task_submissions WHERE user_id=? AND task_id=? AND status='reward_credited' LIMIT 1").bind(user.id,task.id).first<{id:string}>();
 if(claimed)return c.json({ok:true,member:true,verified:true,alreadyClaimed:true,rewardCredited:false},200,{"Cache-Control":"no-store"});
 const pending=await c.env.DB.prepare("SELECT id FROM task_submissions WHERE user_id=? AND task_id=? AND status='approved' LIMIT 1").bind(user.id,task.id).first<{id:string}>();
 if(!pending)await c.env.DB.prepare("INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at) VALUES(?,?,?,'approved',?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").bind(crypto.randomUUID(),user.id,task.id,"telegram-channel-verified:"+user.id+":"+task.id).run();
 return c.json({ok:true,member:true,verified:true,claimable:true,rewardCredited:false},200,{"Cache-Control":"no-store"});
});


app.post("/api/tasks/telegram-channel/claim",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,telegram_id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;telegram_id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const task=await c.env.DB.prepare("SELECT id,destination_url,enabled FROM tasks WHERE task_key='join_official_channel'").first<{id:string;destination_url:string|null;enabled:number}>();
 if(!task||task.enabled!==1||!task.destination_url)return c.json({error:"The official Telegram channel is unavailable"},409);
 const claimed=await c.env.DB.prepare("SELECT id FROM task_submissions WHERE user_id=? AND task_id=? AND status='reward_credited' LIMIT 1").bind(user.id,task.id).first<{id:string}>();
 if(claimed)return c.json({ok:true,alreadyClaimed:true,rewardCredited:false},200,{"Cache-Control":"no-store"});
 const verified=await c.env.DB.prepare("SELECT id FROM task_submissions WHERE user_id=? AND task_id=? AND status='approved' LIMIT 1").bind(user.id,task.id).first<{id:string}>();
 if(!verified)return c.json({error:"Verify your channel membership before claiming this reward."},409);
 if(!c.env.TELEGRAM_BOT_TOKEN)return c.json({error:"Telegram verification bot is not configured"},503);
 let url:URL;try{url=new URL(task.destination_url);}catch{return c.json({error:"The configured Telegram channel link is invalid"},409);}
 const slug=url.pathname.split("/").filter(Boolean)[0]??"";
 if(!["t.me","www.t.me","telegram.me","www.telegram.me"].includes(url.hostname.toLowerCase())||! /^[A-Za-z0-9_]{5,64}$/.test(slug)||["joinchat","c"].includes(slug))return c.json({error:"The official channel link cannot be revalidated"},409);
 const response=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/getChatMember",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:"@"+slug,user_id:Number(user.telegram_id)})});
 const payload=await response.json<{ok?:boolean;result?:{status?:string;is_member?:boolean}}>().catch(()=>null);
 if(!response.ok||!payload?.ok)return c.json({error:"Unable to re-check your channel membership. Please try again."},502);
 const status=payload.result?.status;
 const member=status==="creator"||status==="administrator"||status==="member"||(status==="restricted"&&payload.result?.is_member===true);
 if(!member)return c.json({error:"Your channel membership could not be confirmed. Join the channel and verify again.",member:false},403);
 const result=await completeAutomaticTask(c.env.DB,user.id,"join_official_channel");
 if(!result.ok){
  const already=await c.env.DB.prepare("SELECT id FROM task_submissions WHERE user_id=? AND task_id=? AND status='reward_credited' LIMIT 1").bind(user.id,task.id).first<{id:string}>();
  if(already)return c.json({ok:true,alreadyClaimed:true,rewardCredited:false},200,{"Cache-Control":"no-store"});
  return c.json({error:"Your reward could not be claimed. Please try again."},409);
 }
 return c.json({ok:true,alreadyClaimed:false,rewardCredited:true,amounts:result.amounts},200,{"Cache-Control":"no-store"});
});

app.post("/api/ton-proof/payload",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first();if(!user)return c.json({error:"User not found"},404);
 const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);const payload=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(payload));const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 await c.env.DB.prepare("INSERT INTO ton_proof_nonces(id,user_id,payload_hash,expires_at) VALUES(?,?,?,datetime('now','+5 minutes'))").bind(crypto.randomUUID(),user.id,hash).run();
 return c.json({payload},200,{"Cache-Control":"no-store"});
});
app.post("/api/ton-proof/verify",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first();if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json().catch(()=>null);
 if(!body||typeof body.address!=="string"||typeof body.network!=="string"||typeof body.appName!=="string"||!body.proof||typeof body.proof.payload!=="string"||typeof body.proof.state_init!=="string")return c.json({error:"A complete TON Connect proof and wallet account are required"},400);
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body.proof.payload));const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 const nonce=await c.env.DB.prepare("SELECT id FROM ton_proof_nonces WHERE user_id=? AND payload_hash=? AND consumed_at IS NULL AND expires_at>datetime('now')").bind(user.id,hash).first();if(!nonce)return c.json({error:"TON proof challenge is missing, expired or already used"},401);
 const expectedDomain=new URL(c.env.MINI_APP_URL??c.req.url).host;
 const valid=await verifyTonProof({address:body.address,network:body.network,publicKey:body.public_key,proof:body.proof,expectedDomain,expectedNetwork:c.env.TON_NETWORK??"-239",expectedPayload:body.proof.payload});if(!valid)return c.json({error:"TON wallet proof is invalid or uses an unsupported wallet contract"},401);
 const consumed=await c.env.DB.prepare("UPDATE ton_proof_nonces SET consumed_at=CURRENT_TIMESTAMP WHERE id=? AND consumed_at IS NULL AND expires_at>datetime('now')").bind(nonce.id).run();if(!(consumed.meta.changes??0))return c.json({error:"TON proof challenge has already been consumed"},409);
 try{await c.env.DB.prepare("INSERT INTO ton_wallet_connections(user_id,wallet_address,network,app_name,verified_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET wallet_address=excluded.wallet_address,network=excluded.network,app_name=excluded.app_name,verified_at=CURRENT_TIMESTAMP").bind(user.id,normalizeTonWalletAddress(body.address),body.network,body.appName.slice(0,100)).run();}catch{return c.json({error:"This wallet address is already linked to another TONBYT account"},409);}
 return c.json({verified:true,address:body.address,network:body.network},200,{"Cache-Control":"no-store"});
});

app.post("/api/tasks/wallet/connect",async c=>{
 const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{address?:string;appName?:string}>().catch(()=>null);
 if(typeof body?.address!=="string"||body.address.length<20||body.address.length>128||typeof body.appName!=="string"||body.appName.length<1||body.appName.length>100)return c.json({error:"A valid connected TON wallet and wallet app are required"},400);
 const verified=await c.env.DB.prepare("SELECT wallet_address FROM ton_wallet_connections WHERE user_id=? AND wallet_address=? AND verified_at>=datetime('now','-10 minutes')").bind(user.id,normalizeTonWalletAddress(body.address)).first();if(!verified)return c.json({error:"Verify wallet ownership with TON Connect proof before claiming this reward"},403);
 const task=await c.env.DB.prepare("SELECT id FROM tasks WHERE task_key='connect_ton_wallet' AND enabled=1 AND verification_method='automatic'").first<{id:string}>();
 if(!task)return c.json({error:"Automatic wallet rewards are not enabled"},409);
 const result=await completeAutomaticTask(c.env.DB,user.id,"connect_ton_wallet");
 if(!result.ok){
  const existing=await c.env.DB.prepare("SELECT id FROM task_submissions WHERE user_id=? AND task_id=? AND status='reward_credited' LIMIT 1").bind(user.id,task.id).first<{id:string}>();
  return c.json({ok:true,rewardCredited:false,alreadyCredited:Boolean(existing)},200,{"Cache-Control":"no-store"});
 }
 return c.json({ok:true,rewardCredited:true,amounts:result.amounts},200,{"Cache-Control":"no-store"});
});
app.post("/api/tasks/:taskId/start",async c=>{
 const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,onboarding_completed_at FROM users WHERE telegram_id=?").bind(id).first<{id:string;onboarding_completed_at:string|null}>();
 if(!user)return c.json({error:"User not found"},404);
 const result=await startTask(c.env.DB,user.id,c.req.param("taskId"));
 return result.ok?c.json(result,200):c.json({error:result.reason},404);
});
app.post("/api/tasks/:taskId/submit",async c=>{
 const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(id).first<{id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 const body=await c.req.json<{submission?:string}>().catch(()=>null);
 if(typeof body?.submission!=="string")return c.json({error:"A submission description or evidence link is required"},400);
 const result=await submitTask(c.env.DB,user.id,c.req.param("taskId"),body.submission);
 return result.ok?c.json(result,201):c.json({error:result.reason},409);
});
app.get("/api/admin/tasks",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT t.*, (SELECT COUNT(*) FROM task_submissions s WHERE s.task_id=t.id) AS participation_count FROM tasks t ORDER BY t.sort_order,t.title").all();
 return c.json({tasks:rows.results??[]});
});
app.get("/api/admin/tasks/analytics",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"dashboard.read"))return c.json({error:"Forbidden"},403);
 const [byTask,byStatus]=await Promise.all([c.env.DB.prepare("SELECT t.task_key,t.title,COUNT(s.id) AS submissions,SUM(CASE WHEN s.status='reward_credited' THEN 1 ELSE 0 END) AS rewarded FROM tasks t LEFT JOIN task_submissions s ON s.task_id=t.id GROUP BY t.id ORDER BY submissions DESC").all(),c.env.DB.prepare("SELECT status,COUNT(*) AS count FROM task_submissions GROUP BY status").all()]);
 const challenges=await c.env.DB.prepare("SELECT c.challenge_type,c.title,COUNT(DISTINCT cc.user_id) AS participants FROM challenge_campaigns c LEFT JOIN challenge_claims cc ON cc.challenge_id=c.id GROUP BY c.id ORDER BY c.created_at DESC").all();
 return c.json({tasks:byTask.results??[],statuses:byStatus.results??[],challenges:challenges.results??[]});
});

app.post("/api/admin/tasks/submissions/:submissionId/revoke",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const submissionId=c.req.param("submissionId");
 const body=await c.req.json<{reason?:string}>().catch(()=>null);
 const reason=typeof body?.reason==="string"?body.reason.trim().slice(0,1000):"";
 if(reason.length<5)return c.json({error:"Provide a reason of at least 5 characters"},400);
 const submission=await c.env.DB.prepare("SELECT s.id,s.user_id,s.task_id,s.status,t.task_key FROM task_submissions s JOIN tasks t ON t.id=s.task_id WHERE s.id=?").bind(submissionId).first<{id:string;user_id:string;task_id:string;status:string;task_key:string}>();
 if(!submission)return c.json({error:"Task submission not found"},404);
 if(!["add_tonbyt_to_telegram_name","first_identity_share"].includes(submission.task_key))return c.json({error:"This task cannot be reset through this action"},400);
 if(submission.status!=="reward_credited")return c.json({error:"This task reward is not currently credited or has already been revoked"},409);
 const ledger=await c.env.DB.prepare("SELECT currency,amount FROM task_reward_ledger WHERE submission_id=? ORDER BY currency").bind(submissionId).all<{currency:string;amount:number}>();
 if(!ledger.results?.length)return c.json({error:"No reward ledger entries were found for this submission"},409);
 const grantId=crypto.randomUUID();
 const statements:D1PreparedStatement[]=[
  c.env.DB.prepare("INSERT INTO task_reward_reversals(id,user_id,task_id,submission_id,currency,amount,reason,admin_id,idempotency_key) SELECT lower(hex(randomblob(16))),l.user_id,l.task_id,l.submission_id,l.currency,l.amount,?,?,('task-reversal:'||l.submission_id||':'||l.currency) FROM task_reward_ledger l WHERE l.submission_id=? AND NOT EXISTS(SELECT 1 FROM task_reward_reversals x WHERE x.submission_id=l.submission_id) AND (SELECT COUNT(*) FROM task_reward_ledger x JOIN wallet_balances w ON w.user_id=x.user_id AND w.currency=x.currency WHERE x.submission_id=l.submission_id AND w.balance>=x.amount)=(SELECT COUNT(*) FROM task_reward_ledger x WHERE x.submission_id=l.submission_id)").bind(reason,a.sub,submissionId),
  c.env.DB.prepare("UPDATE wallet_balances SET balance=balance-(SELECT r.amount FROM task_reward_reversals r WHERE r.submission_id=? AND r.user_id=wallet_balances.user_id AND r.currency=wallet_balances.currency),updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND EXISTS(SELECT 1 FROM task_reward_reversals r WHERE r.submission_id=? AND r.user_id=wallet_balances.user_id AND r.currency=wallet_balances.currency)").bind(submissionId,submission.user_id,submissionId),
  c.env.DB.prepare("UPDATE task_submissions SET status='rejected',review_reason=?,reviewed_at=CURRENT_TIMESTAMP,reviewed_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='reward_credited' AND (SELECT COUNT(*) FROM task_reward_reversals WHERE submission_id=?)=(SELECT COUNT(*) FROM task_reward_ledger WHERE submission_id=?)").bind("Reward reversed and retry authorized: "+reason,a.sub,submissionId,submissionId,submissionId),
  c.env.DB.prepare("INSERT INTO task_retry_grants(id,user_id,task_id,revoked_submission_id,status,created_by) SELECT ?,?,?,?,'pending',? WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id=? AND status='rejected' AND (SELECT COUNT(*) FROM task_reward_reversals WHERE submission_id=?)=(SELECT COUNT(*) FROM task_reward_ledger WHERE submission_id=?))").bind(grantId,submission.user_id,submission.task_id,submissionId,a.sub,submissionId,submissionId,submissionId),
  c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) SELECT ?,'task.submission.revoke','task_submission',? WHERE EXISTS(SELECT 1 FROM task_retry_grants WHERE id=?)").bind(a.sub,submissionId,grantId)
 ];
 const result=await c.env.DB.batch(statements);
 if((result[0].meta.changes??0)!==ledger.results.length)return c.json({error:"Reward reversal was not applied. Check the user's available balances and retry status."},409);
 return c.json({revoked:true,retryAuthorized:true,reversed:ledger.results,grantId},200,{"Cache-Control":"no-store"});
});

app.post("/api/admin/tasks",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<any>().catch(()=>null);
 const categories=["getting_started","daily_engagement","community","sharing","social"];
 if(!body||typeof body.taskKey!=="string"||!/^[a-z0-9_]{3,80}$/.test(body.taskKey)||typeof body.title!=="string"||!body.title.trim()||typeof body.description!=="string"||typeof body.instructions!=="string"||!categories.includes(body.category)||!["once","daily","repeatable"].includes(body.frequency)||!["automatic","manual","tracked_link"].includes(body.verificationMethod))return c.json({error:"Provide a valid task key, category, title, instructions, frequency and verification method"},400);
 const tonbyt=body.tonbytReward??0,points=body.bytPointsReward??0;
 if(!Number.isSafeInteger(tonbyt)||tonbyt<0||tonbyt>1000000||!Number.isSafeInteger(points)||points<0||points>1000000)return c.json({error:"Task rewards must be non-negative whole numbers"},400);
 if(body.category==="social"&&(!body.destinationUrl||!/^https:\/\//i.test(body.destinationUrl)))return c.json({error:"Social tasks require an HTTPS destination"},400);
 const parseDate=(v:any)=>v?new Date(v).toISOString():null;
 let startsAt:string|null=null,endsAt:string|null=null;try{startsAt=parseDate(body.startsAt);endsAt=parseDate(body.endsAt);}catch{return c.json({error:"Invalid task date"},400);}
 if(startsAt&&endsAt&&Date.parse(endsAt)<=Date.parse(startsAt))return c.json({error:"Task end date must be after its start date"},400);
 const participantLimit=body.participantLimit==null||body.participantLimit===""?null:Number(body.participantLimit);
 if(participantLimit!==null&&(!Number.isSafeInteger(participantLimit)||participantLimit<1||participantLimit>10000000))return c.json({error:"Participant limit must be a positive whole number"},400);
 const id=crypto.randomUUID();
 try{await c.env.DB.prepare("INSERT INTO tasks(id,task_key,category,title,description,instructions,tonbyt_reward,byt_points_reward,frequency,verification_method,qualifying_for_core,destination_url,enabled,sort_order,starts_at,ends_at,participant_limit) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,body.taskKey,body.category,body.title.trim().slice(0,120),body.description.trim().slice(0,1000),body.instructions.trim().slice(0,2000),tonbyt,points,body.frequency,body.verificationMethod,body.qualifyingForCore===true?1:0,body.destinationUrl??null,body.enabled===false?0:1,Number.isSafeInteger(body.sortOrder)?body.sortOrder:100,startsAt,endsAt,participantLimit).run();}
 catch{return c.json({error:"Task key already exists or task configuration is invalid"},409);}
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'task.create','task',?)").bind(a.sub,id).run();
 return c.json({created:true,id,taskKey:body.taskKey},201);
});
app.patch("/api/admin/tasks/:taskId",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const id=c.req.param("taskId");const current=await c.env.DB.prepare("SELECT id FROM tasks WHERE id=? AND archived_at IS NULL").bind(id).first<{id:string}>();if(!current)return c.json({error:"Task not found"},404);
 const body=await c.req.json<any>().catch(()=>null);if(!body||typeof body!=="object")return c.json({error:"Invalid task update"},400);
 const allowed=["title","description","instructions","tonbyt_reward","byt_points_reward","frequency","verification_method","qualifying_for_core","destination_url","enabled","starts_at","ends_at","participant_limit"];
 for(const key of Object.keys(body))if(!allowed.includes(key))return c.json({error:"Unsupported task field: "+key},400);
 if(body.title!==undefined&&(typeof body.title!=="string"||!body.title.trim()||body.title.length>120))return c.json({error:"Task title must be 1–120 characters"},400);
 if(body.frequency!==undefined&&!["once","daily","repeatable"].includes(body.frequency))return c.json({error:"Invalid task frequency"},400);
 if(body.verification_method!==undefined&&!["automatic","manual","tracked_link"].includes(body.verification_method))return c.json({error:"Invalid verification method"},400);
 for(const key of ["tonbyt_reward","byt_points_reward"])if(body[key]!==undefined&&(!Number.isSafeInteger(body[key])||body[key]<0||body[key]>1000000))return c.json({error:"Reward amounts must be non-negative whole numbers"},400);
 if(body.participant_limit!==undefined&&body.participant_limit!==null&&(!Number.isSafeInteger(body.participant_limit)||body.participant_limit<1||body.participant_limit>10000000))return c.json({error:"Participant limit must be a positive whole number"},400);
 for(const key of ["starts_at","ends_at"])if(body[key]!==undefined&&body[key]!==null&&(typeof body[key]!=="string"||!Number.isFinite(Date.parse(body[key]))))return c.json({error:"Invalid task date"},400);
 const sets=allowed.filter(k=>body[k]!==undefined);if(!sets.length)return c.json({updated:false});
 const sql="UPDATE tasks SET "+sets.map(k=>k+"=?").join(",")+",updated_at=CURRENT_TIMESTAMP WHERE id=?";
 const values=sets.map(k=>body[k]===undefined?null:body[k]);
 await c.env.DB.prepare(sql).bind(...values,id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(? ,'task.update','task',?)").bind(a.sub,id).run();return c.json({updated:true});
});
app.post("/api/admin/tasks/:taskId/duplicate",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const id=c.req.param("taskId");const copyId=crypto.randomUUID();const source=await c.env.DB.prepare("SELECT task_key FROM tasks WHERE id=? AND archived_at IS NULL").bind(id).first<{task_key:string}>();if(!source)return c.json({error:"Task not found"},404);
 const key=(source.task_key+"_copy_"+copyId.slice(0,8)).slice(0,100);
 await c.env.DB.prepare("INSERT INTO tasks(id,task_key,category,title,description,instructions,tonbyt_reward,byt_points_reward,frequency,verification_method,qualifying_for_core,destination_url,enabled,sort_order) SELECT ?,?,category,title||' (copy)',description,instructions,tonbyt_reward,byt_points_reward,frequency,verification_method,qualifying_for_core,destination_url,0,sort_order+1 FROM tasks WHERE id=?").bind(copyId,key,id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(? ,'task.duplicate','task',?)").bind(a.sub,copyId).run();return c.json({created:true,id:copyId,taskKey:key},201);
});
app.post("/api/admin/tasks/:taskId/archive",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const id=c.req.param("taskId");const result=await c.env.DB.prepare("UPDATE tasks SET enabled=0,archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND archived_at IS NULL").bind(id).run();if(!(result.meta.changes??0))return c.json({error:"Task not found or already archived"},404);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(? ,'task.archive','task',?)").bind(a.sub,id).run();return c.json({archived:true});
});
app.get("/api/admin/tasks/submissions",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const status=c.req.query("status")??"under_review";
 const rows=await c.env.DB.prepare("SELECT s.id,s.user_id,u.first_name,u.username,t.task_key,t.title,s.status,s.submission_text,s.submitted_at FROM task_submissions s JOIN users u ON u.id=s.user_id JOIN tasks t ON t.id=s.task_id WHERE s.status=? ORDER BY s.submitted_at ASC LIMIT 100").bind(status).all();
 return c.json({submissions:rows.results??[]});
});
app.post("/api/admin/tasks/submissions/:submissionId/review",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"support.manage"))return c.json({error:"Forbidden"},403);
 const body=await c.req.json<{decision?:"approve"|"reject";reason?:string;exceptionalBonus?:{tonbyt?:number;bytPoints?:number}}>().catch(()=>null);
 if(body?.decision!=="approve"&&body?.decision!=="reject")return c.json({error:"decision must be approve or reject"},400);
 const bonus={tonbyt:body.exceptionalBonus?.tonbyt??0,bytPoints:body.exceptionalBonus?.bytPoints??0};
 const result=await reviewTask(c.env.DB,a.sub,c.req.param("submissionId"),body.decision,body.reason,bonus);
 if(!result.ok)return c.json({error:result.reason},result.reason==="invalid_exceptional_bonus"?400:404);
 if(result.status==="reward_credited"&&result.qualifyingForCore){
  await recordActivityEvent(c.env.DB,{userId:result.userId,eventType:"task_completed",sourceType:"qualifying_task",sourceReference:result.taskKey,idempotencyKey:"qualifying-task:"+c.req.param("submissionId")});
  await evaluateReferralForUser(c.env.DB,result.userId);
 }
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?,?,?)").bind(a.sub,"task.submission."+body.decision,"task_submission",c.req.param("submissionId")).run();
 return c.json(result);
});
app.get("/api/admin/social-tasks",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const rows=await c.env.DB.prepare("SELECT setting_key,display_name,destination_url,enabled,updated_at FROM social_task_settings ORDER BY display_name").all();
 return c.json({socialTasks:rows.results??[]});
});
app.put("/api/admin/social-tasks/:key",async c=>{
 const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);
 if(!hasPermission(a,"settings.manage"))return c.json({error:"Forbidden"},403);
 const key=c.req.param("key");
 const current=await c.env.DB.prepare("SELECT setting_key,display_name FROM social_task_settings WHERE setting_key=?").bind(key).first<{setting_key:string;display_name:string}>();
 if(!current)return c.json({error:"Unknown social task"},404);
 const body=await c.req.json<{url?:string|null;enabled?:boolean}>().catch(()=>null);
 const url=typeof body?.url==="string"?body.url.trim():"";
 if(url&&!/^https:\/\/(t\.me|telegram\.me|www\.facebook\.com|facebook\.com|www\.instagram\.com|instagram\.com|www\.youtube\.com|youtube\.com|youtu\.be|www\.tiktok\.com|tiktok\.com)\//i.test(url))return c.json({error:"Use a valid HTTPS link for a supported social destination"},400);
 const enabled=body?.enabled===true&&Boolean(url);
 await c.env.DB.batch([
  c.env.DB.prepare("UPDATE social_task_settings SET destination_url=?,enabled=?,updated_at=CURRENT_TIMESTAMP WHERE setting_key=?").bind(url||null,enabled?1:0,key),
  c.env.DB.prepare("UPDATE tasks SET destination_url=?,enabled=?,verification_method=CASE WHEN ?='telegram_channel' THEN 'automatic' ELSE verification_method END,updated_at=CURRENT_TIMESTAMP WHERE task_key=?").bind(url||null,enabled?1:0,key,key==="telegram_channel"?"join_official_channel":"social_"+key)
 ]);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'social_task.update','social_task',?)").bind(a.sub,key).run();

 let webhookActivated=false;
 if(key==="telegram_channel"&&enabled&&c.env.TELEGRAM_BOT_TOKEN&&c.env.TELEGRAM_WEBHOOK_SECRET){
  try{
   const appUrl=new URL(c.env.MINI_APP_URL??"https://tonbyt-api-dev.kyledicks2002.workers.dev/");
   const webhookUrl=new URL("/api/telegram/webhook",appUrl).toString();
   const hook=await fetch("https://api.telegram.org/bot"+c.env.TELEGRAM_BOT_TOKEN+"/setWebhook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:webhookUrl,secret_token:c.env.TELEGRAM_WEBHOOK_SECRET,allowed_updates:["message","channel_post","my_chat_member","chat_member"],drop_pending_updates:false,max_connections:40})});
   const hookResult=await hook.json<{ok?:boolean}>();webhookActivated=hook.ok&&hookResult.ok===true;
  }catch{webhookActivated=false;}
 }
 return c.json({saved:true,enabled,destinationUrl:url||null,webhookActivated});
});


const marketingAdmin = async (c:any) => {
 const a=await getAdmin(c);
 if(!a)return {response:c.json({error:"Unauthorized"},401),admin:null};
 if(!hasPermission(a,"marketing.manage"))return {response:c.json({error:"Forbidden"},403),admin:null};
 return {response:null,admin:a};
};
app.get("/api/marketer/dashboard",async c=>{
 const telegramId=await getTelegramId(c);if(!telegramId)return c.json({error:"Unauthorized"},401);
 const user=await c.env.DB.prepare("SELECT id,telegram_id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string;telegram_id:string}>();
 if(!user)return c.json({error:"User not found"},404);
 let member=await c.env.DB.prepare("SELECT id,status,user_id,activated_at FROM marketing_members WHERE telegram_id=?").bind(telegramId).first<{id:string;status:string;user_id:string|null;activated_at:string|null}>();
 if(!member)return c.json({error:"Marketer access is not enabled"},404);
 if(member.status==="pending"&&!member.user_id){
  await c.env.DB.prepare("UPDATE marketing_members SET user_id=?,status='active',activated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending' AND user_id IS NULL").bind(user.id,member.id).run();
  member=await c.env.DB.prepare("SELECT id,status,user_id,activated_at FROM marketing_members WHERE id=?").bind(member.id).first<{id:string;status:string;user_id:string|null;activated_at:string|null}>();
 }
 if(member?.status!=="active"||member.user_id!==user.id)return c.json({error:"Marketer access is not active"},403);
 const [settings,totals,payoutTotals,referrals,sales,payouts,salesTotals]=await Promise.all([
  c.env.DB.prepare("SELECT enabled,intro_rate_bps,standard_rate_bps,intro_window_hours,intro_window_mode FROM marketing_program_settings WHERE id='default'").first<any>(),
  c.env.DB.prepare("SELECT c.currency,c.decimals,SUM(CASE WHEN c.status<>'reversed' THEN c.amount_minor ELSE 0 END) AS total_earned_minor,SUM(CASE WHEN c.status='pending' THEN c.amount_minor ELSE 0 END) AS pending_minor,SUM(CASE WHEN c.status='available' THEN c.amount_minor-COALESCE((SELECT SUM(a.amount_minor) FROM marketing_payout_allocations a WHERE a.commission_id=c.id),0) ELSE 0 END) AS ready_minor FROM marketing_commissions c WHERE c.marketer_user_id=? GROUP BY c.currency,c.decimals").bind(user.id).all<any>(),
  c.env.DB.prepare("SELECT currency,decimals,SUM(amount_minor) AS total_paid_minor FROM marketing_payouts WHERE marketer_user_id=? GROUP BY currency,decimals").bind(user.id).all<any>(),
  c.env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN attribution_status='attributed' THEN 1 ELSE 0 END) AS attributed, SUM(CASE WHEN qualified_at IS NOT NULL THEN 1 ELSE 0 END) AS qualified FROM referral_attributions WHERE referrer_user_id=?").bind(user.id).first<any>(),
  c.env.DB.prepare("SELECT s.id,s.feature_key,s.amount_minor,s.currency,s.decimals,s.settled_at,c.amount_minor AS commission_minor,c.rate_bps,c.commission_window FROM marketing_sales s LEFT JOIN marketing_commissions c ON c.sale_id=s.id WHERE s.marketer_user_id=? AND s.status='settled' ORDER BY s.settled_at DESC LIMIT 30").bind(user.id).all<any>(),
  c.env.DB.prepare("SELECT id,amount_minor,currency,decimals,destination_wallet,transaction_hash,paid_at,note FROM marketing_payouts WHERE marketer_user_id=? ORDER BY paid_at DESC LIMIT 30").bind(user.id).all<any>(),
  c.env.DB.prepare("SELECT currency,decimals,SUM(amount_minor) AS revenue_minor FROM marketing_sales WHERE marketer_user_id=? AND status='settled' GROUP BY currency,decimals").bind(user.id).all<any>()
 ]);
 const paidMap=new Map((payoutTotals.results??[]).map((row:any)=>[row.currency+":"+row.decimals,row.total_paid_minor]));
 const currencies=(totals.results??[]).map((row:any)=>({...row,total_paid_minor:paidMap.get(row.currency+":"+row.decimals)??0}));
 for(const row of payoutTotals.results??[])if(!currencies.some((item:any)=>item.currency===row.currency&&item.decimals===row.decimals))currencies.push({currency:row.currency,decimals:row.decimals,total_earned_minor:0,pending_minor:0,ready_minor:0,total_paid_minor:row.total_paid_minor});
 return c.json({marketer:{status:member.status,activatedAt:member.activated_at},settings:{introRateBps:settings?.intro_rate_bps??8000,standardRateBps:settings?.standard_rate_bps??3500,introWindowHours:settings?.intro_window_hours??24},referrals:{total:referrals?.total??0,attributed:referrals?.attributed??0,qualified:referrals?.qualified??0},currencies,sales:sales.results??[],salesTotals:salesTotals.results??[],payouts:payouts.results??[]},200,{"Cache-Control":"no-store"});
});

app.get("/api/admin/marketing/overview",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const [settings,marketers,sales,totals,payouts]=await Promise.all([
  c.env.DB.prepare("SELECT * FROM marketing_program_settings WHERE id='default'").first<any>(),
  c.env.DB.prepare("SELECT m.id,m.telegram_id,m.status,m.activated_at,m.created_at,u.id AS user_id,u.first_name,u.last_name,u.username,COALESCE((SELECT COUNT(*) FROM referral_attributions r WHERE r.referrer_user_id=m.user_id),0) AS referrals,COALESCE((SELECT COUNT(*) FROM marketing_sales s WHERE s.marketer_user_id=m.user_id AND s.status='settled'),0) AS sales_count FROM marketing_members m LEFT JOIN users u ON u.id=m.user_id ORDER BY CASE m.status WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,m.created_at DESC").all<any>(),
  c.env.DB.prepare("SELECT s.id,s.feature_key,s.amount_minor,s.currency,s.decimals,s.referral_depth,s.external_reference,s.settled_at,u.first_name,u.username,m.telegram_id,c.amount_minor AS commission_minor,c.rate_bps,c.commission_window FROM marketing_sales s JOIN users u ON u.id=s.customer_user_id JOIN marketing_members m ON m.user_id=s.marketer_user_id LEFT JOIN marketing_commissions c ON c.sale_id=s.id WHERE s.status='settled' ORDER BY s.settled_at DESC LIMIT 50").all<any>(),
  c.env.DB.prepare("SELECT currency,decimals,SUM(amount_minor) AS commission_minor FROM marketing_commissions WHERE status<>'reversed' GROUP BY currency,decimals").all<any>(),
  c.env.DB.prepare("SELECT currency,decimals,SUM(amount_minor) AS paid_minor FROM marketing_payouts GROUP BY currency,decimals").all<any>()
 ]);
 const [available,balances,payoutHistory,salesTotals,dailyEarnings]=await Promise.all([
  c.env.DB.prepare("SELECT c.currency,c.decimals,SUM(c.amount_minor-COALESCE((SELECT SUM(a.amount_minor) FROM marketing_payout_allocations a WHERE a.commission_id=c.id),0)) AS ready_minor FROM marketing_commissions c WHERE c.status='available' GROUP BY c.currency,c.decimals").all<any>(),
  c.env.DB.prepare("SELECT m.id AS marketer_id,m.telegram_id,u.first_name,u.username,c.currency,c.decimals,SUM(c.amount_minor) AS earned_minor,SUM(COALESCE(a.allocated,0)) AS paid_minor,SUM(c.amount_minor-COALESCE(a.allocated,0)) AS ready_minor FROM marketing_members m JOIN marketing_commissions c ON c.marketer_user_id=m.user_id AND c.status='available' LEFT JOIN users u ON u.id=m.user_id LEFT JOIN (SELECT commission_id,SUM(amount_minor) AS allocated FROM marketing_payout_allocations GROUP BY commission_id) a ON a.commission_id=c.id GROUP BY m.id,c.currency,c.decimals ORDER BY m.created_at DESC").all<any>(),
  c.env.DB.prepare("SELECT p.id,p.amount_minor,p.currency,p.decimals,p.destination_wallet,p.transaction_hash,p.paid_at,p.note,m.telegram_id,u.first_name,u.username FROM marketing_payouts p JOIN marketing_members m ON m.user_id=p.marketer_user_id JOIN users u ON u.id=p.marketer_user_id ORDER BY p.paid_at DESC LIMIT 50").all<any>(),
  c.env.DB.prepare("SELECT currency,decimals,SUM(amount_minor) AS sales_minor,COUNT(*) AS sales_count FROM marketing_sales WHERE status='settled' GROUP BY currency,decimals").all<any>(),
  c.env.DB.prepare("SELECT m.id AS marketer_id,m.telegram_id,u.first_name,u.username,date(s.settled_at) AS sale_day,c.currency,c.decimals,SUM(c.amount_minor) AS commission_minor,COUNT(*) AS sales_count FROM marketing_sales s JOIN marketing_commissions c ON c.sale_id=s.id JOIN marketing_members m ON m.user_id=s.marketer_user_id JOIN users u ON u.id=m.user_id WHERE s.status='settled' AND c.status<>'reversed' GROUP BY m.id,date(s.settled_at),c.currency,c.decimals ORDER BY sale_day DESC LIMIT 60").all<any>()
 ]);
 return c.json({settings,marketers:marketers.results??[],sales:sales.results??[],totals:totals.results??[],payouts:payouts.results??[],available:available.results??[],balances:balances.results??[],payoutHistory:payoutHistory.results??[],salesTotals:salesTotals.results??[],dailyEarnings:dailyEarnings.results??[]},200,{"Cache-Control":"no-store"});
});

app.get("/api/admin/marketing/user-search",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const raw=String(c.req.query("username")??"").trim().replace(/^@/,"");
 if(raw.length<2)return c.json({users:[]},200,{"Cache-Control":"no-store"});
 if(!/^[A-Za-z0-9_]{2,32}$/.test(raw))return c.json({error:"Enter a valid Telegram username."},400);
 const users=await c.env.DB.prepare("SELECT u.id,u.telegram_id,u.first_name,u.last_name,u.username,CASE WHEN m.id IS NULL THEN 0 ELSE 1 END AS already_marketer FROM users u LEFT JOIN marketing_members m ON m.telegram_id=u.telegram_id WHERE lower(u.username)=lower(?) OR lower(u.username) LIKE lower(?) ORDER BY CASE WHEN lower(u.username)=lower(?) THEN 0 ELSE 1 END,u.username LIMIT 12").bind(raw,raw+"%",raw).all<any>();
 return c.json({users:users.results??[]},200,{"Cache-Control":"no-store"});
});

app.post("/api/admin/marketing/marketers",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const body=await c.req.json<{telegramId?:string}>().catch(()=>null);
 const telegramId=String(body?.telegramId??"").trim();
 if(!/^[0-9]{1,24}$/.test(telegramId))return c.json({error:"Enter a valid Telegram ID."},400);
 const user=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 await c.env.DB.prepare("INSERT OR IGNORE INTO marketing_members(id,telegram_id,user_id,status,added_by,activated_at) VALUES(?,?,?, ?,?,CASE WHEN ? IS NULL THEN NULL ELSE CURRENT_TIMESTAMP END)").bind(crypto.randomUUID(),telegramId,user?.id??null,user?"active":"pending",auth.admin!.sub,user?.id??null).run();
 const member=await c.env.DB.prepare("SELECT id,telegram_id,status,user_id FROM marketing_members WHERE telegram_id=?").bind(telegramId).first<any>();
 if(member?.status==="pending"&&user?.id){await c.env.DB.prepare("UPDATE marketing_members SET user_id=?,status='active',activated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(user.id,member.id).run();}
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'marketing.marketer.add','marketing_member',?)").bind(auth.admin!.sub,member?.id??null).run();
 return c.json({member},201);
});

app.patch("/api/admin/marketing/marketers/:id/status",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const body=await c.req.json<{status?:string}>().catch(()=>null);
 if(!["active","suspended"].includes(String(body?.status)))return c.json({error:"Choose active or suspended."},400);
 const current=await c.env.DB.prepare("SELECT id,user_id,status FROM marketing_members WHERE id=?").bind(c.req.param("id")).first<any>();
 if(!current)return c.json({error:"Marketer not found."},404);
 if(body!.status==="active"&&!current.user_id)return c.json({error:"This Telegram account has not registered yet. Access will activate automatically when they join."},409);
 await c.env.DB.prepare("UPDATE marketing_members SET status=?,activated_at=CASE WHEN ?='active' THEN COALESCE(activated_at,CURRENT_TIMESTAMP) ELSE activated_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(body!.status,body!.status,current.id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,?, 'marketing_member',?)").bind(auth.admin!.sub,"marketing.marketer."+body!.status,current.id).run();
 return c.json({saved:true});
});

app.put("/api/admin/marketing/settings",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const body=await c.req.json<{enabled?:boolean;introRate?:number;standardRate?:number;indirectIntroRate?:number;indirectStandardRate?:number;introHours?:number;introWindowMode?:string}>().catch(()=>null);
 const introRate=Number(body?.introRate),standardRate=Number(body?.standardRate),indirectIntroRate=Number(body?.indirectIntroRate),indirectStandardRate=Number(body?.indirectStandardRate),introHours=Number(body?.introHours);
 const mode=body?.introWindowMode;
 if(![introRate,standardRate,indirectIntroRate,indirectStandardRate].every(rate=>Number.isFinite(rate)&&rate>=0&&rate<=100)||!Number.isInteger(introHours)||introHours<1||introHours>168)return c.json({error:"Enter valid direct and indirect commission rates and an introductory period between 1 and 168 hours."},400);
 if(mode!=="marketer_activation"&&mode!=="programme_launch")return c.json({error:"Choose when the introductory commission period begins."},400);
 const enabled=body?.enabled===true;
 await c.env.DB.prepare("UPDATE marketing_program_settings SET enabled=?,intro_rate_bps=?,standard_rate_bps=?,indirect_intro_rate_bps=?,indirect_standard_rate_bps=?,intro_window_hours=?,intro_window_mode=?,programme_started_at=CASE WHEN ?=1 AND ?='programme_launch' THEN COALESCE(programme_started_at,CURRENT_TIMESTAMP) ELSE programme_started_at END,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id='default'").bind(enabled?1:0,Math.round(introRate*100),Math.round(standardRate*100),Math.round(indirectIntroRate*100),Math.round(indirectStandardRate*100),introHours,mode,enabled?1:0,mode,auth.admin!.sub).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'marketing.settings.update','marketing_settings')").bind(auth.admin!.sub).run();
 return c.json({saved:true});
});

app.post("/api/admin/marketing/sales",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const body=await c.req.json<{customerTelegramId?:string;featureKey?:string;amountMinor?:number;currency?:string;decimals?:number;externalReference?:string;idempotencyKey?:string}>().catch(()=>null);
 const telegramId=String(body?.customerTelegramId??"").trim(),featureKey=String(body?.featureKey??"").trim(),currency=String(body?.currency??"").trim().toUpperCase(),decimals=Number(body?.decimals),amountMinor=Number(body?.amountMinor),idempotencyKey=String(body?.idempotencyKey??"").trim();
 if(!/^[0-9]{1,24}$/.test(telegramId)||!/^[a-z0-9_-]{2,48}$/i.test(featureKey)||!/^[A-Z0-9_-]{2,12}$/.test(currency)||!Number.isInteger(decimals)||decimals<0||decimals>12||!Number.isSafeInteger(amountMinor)||amountMinor<=0||idempotencyKey.length<8||idempotencyKey.length>120)return c.json({error:"Transaction details are incomplete or invalid."},400);
 const prior=await c.env.DB.prepare("SELECT id FROM marketing_sales WHERE idempotency_key=?").bind(idempotencyKey).first<{id:string}>();
 if(prior)return c.json({error:"This transaction has already been recorded.",saleId:prior.id},409);
 const settings=await c.env.DB.prepare("SELECT enabled,intro_rate_bps,standard_rate_bps,indirect_intro_rate_bps,indirect_standard_rate_bps,intro_window_hours,intro_window_mode,programme_started_at FROM marketing_program_settings WHERE id='default'").first<any>();
 if(settings?.enabled!==1||!settings.intro_window_mode)return c.json({error:"Enable the Marketing Programme and save its commission rules before recording transactions."},409);
 const customer=await c.env.DB.prepare("SELECT id FROM users WHERE telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!customer)return c.json({error:"The customer has not registered on TONBYT yet."},404);
 const attribution=await c.env.DB.prepare(`WITH RECURSIVE marketer_network(marketer_user_id,user_id,depth,path) AS (
  SELECT m.user_id,r.referred_user_id,1,'|'||m.user_id||'|'||r.referred_user_id||'|'
  FROM marketing_members m JOIN referral_attributions r ON r.referrer_user_id=m.user_id
  WHERE m.status='active' AND m.user_id IS NOT NULL AND r.referred_user_id IS NOT NULL AND r.attribution_status='attributed'
  UNION ALL
  SELECT n.marketer_user_id,r.referred_user_id,n.depth+1,n.path||r.referred_user_id||'|'
  FROM referral_attributions r JOIN marketer_network n ON r.referrer_user_id=n.user_id
  WHERE r.referred_user_id IS NOT NULL AND r.attribution_status='attributed'
   AND n.depth<100 AND instr(n.path,'|'||r.referred_user_id||'|')=0
 )
 SELECT marketer_user_id,depth FROM marketer_network WHERE user_id=? ORDER BY depth ASC LIMIT 1`).bind(customer.id).first<{marketer_user_id:string;depth:number}>();
 if(!attribution)return c.json({error:"This customer is not in the referral network of an active TONBYT marketer."},409);
 const marketer=await c.env.DB.prepare("SELECT activated_at,status FROM marketing_members WHERE user_id=?").bind(attribution.marketer_user_id).first<any>();
 if(!marketer||marketer.status!=="active")return c.json({error:"The attributed marketer is not active."},409);
 const startValue=settings.intro_window_mode==="marketer_activation"?marketer.activated_at:settings.programme_started_at;
 if(!startValue)return c.json({error:"The introductory commission window has not started."},409);
 const startMs=Date.parse(String(startValue).includes("T")?String(startValue):String(startValue).replace(" ","T")+"Z");
 const now=Date.now(),introEnd=startMs+Number(settings.intro_window_hours)*3600000;
 const inIntro=Number.isFinite(startMs)&&now>=startMs&&now<introEnd;
 const direct=Number(attribution.depth)===1;
 const rateBps=direct
  ?(inIntro?Number(settings.intro_rate_bps):Number(settings.standard_rate_bps))
  :(inIntro?Number(settings.indirect_intro_rate_bps??500):Number(settings.indirect_standard_rate_bps??200));
 const commissionMinor=Math.round(amountMinor*rateBps/10000);
 if(commissionMinor<=0)return c.json({error:"The configured commission for this transaction is zero."},409);
 const saleId=crypto.randomUUID(),commissionId=crypto.randomUUID();
 const statements=[
  c.env.DB.prepare("INSERT INTO marketing_sales(id,customer_user_id,marketer_user_id,feature_key,amount_minor,currency,decimals,external_reference,idempotency_key,status,settled_at,referral_depth) VALUES(?,?,?,?,?,?,?,?,?,'settled',CURRENT_TIMESTAMP,?)").bind(saleId,customer.id,attribution.marketer_user_id,featureKey,amountMinor,currency,decimals,String(body?.externalReference??"").slice(0,160)||null,idempotencyKey,Number(attribution.depth)),
  c.env.DB.prepare("INSERT INTO marketing_commissions(id,marketer_user_id,sale_id,amount_minor,currency,decimals,rate_bps,commission_window,status) VALUES(?,?,?,?,?,?,?,?, 'available')").bind(commissionId,attribution.marketer_user_id,saleId,commissionMinor,currency,decimals,rateBps,inIntro?"intro":"standard")
 ];
 await c.env.DB.batch(statements);
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'marketing.sale.record','marketing_sale',?)").bind(auth.admin!.sub,saleId).run();
 return c.json({saved:true,saleId,commission:{amountMinor:commissionMinor,currency,decimals,rateBps,window:inIntro?"intro":"standard",referralType:direct?"direct":"indirect",referralDepth:Number(attribution.depth)}},201);
});

app.post("/api/admin/marketing/marketers/:id/payouts",async c=>{
 const auth=await marketingAdmin(c);if(auth.response)return auth.response;
 const body=await c.req.json<{amountMinor?:number;currency?:string;decimals?:number;destinationWallet?:string;transactionHash?:string;note?:string}>().catch(()=>null);
 const amountMinor=Number(body?.amountMinor),currency=String(body?.currency??"").trim().toUpperCase(),decimals=Number(body?.decimals),wallet=String(body?.destinationWallet??"").trim(),txHash=String(body?.transactionHash??"").trim();
 if(!Number.isSafeInteger(amountMinor)||amountMinor<=0||!/^[A-Z0-9_-]{2,12}$/.test(currency)||!Number.isInteger(decimals)||decimals<0||decimals>12||wallet.length<8||wallet.length>160||txHash.length<16||txHash.length>180)return c.json({error:"Enter a valid payout amount, asset, destination wallet and transaction hash."},400);
 const member=await c.env.DB.prepare("SELECT user_id FROM marketing_members WHERE id=? AND status IN ('active','suspended') AND user_id IS NOT NULL").bind(c.req.param("id")).first<{user_id:string}>();
 if(!member)return c.json({error:"Active marketer not found."},404);
 const commissions=await c.env.DB.prepare("SELECT c.id,c.amount_minor,COALESCE((SELECT SUM(a.amount_minor) FROM marketing_payout_allocations a WHERE a.commission_id=c.id),0) AS allocated FROM marketing_commissions c WHERE c.marketer_user_id=? AND c.currency=? AND c.decimals=? AND c.status='available' ORDER BY c.created_at ASC").bind(member.user_id,currency,decimals).all<any>();
 let remaining=amountMinor;
 const allocations:Array<{commissionId:string;amount:number}>=[];
 for(const row of commissions.results??[]){const available=Number(row.amount_minor)-Number(row.allocated);if(available<=0)continue;const take=Math.min(available,remaining);allocations.push({commissionId:row.id,amount:take});remaining-=take;if(remaining===0)break;}
 if(remaining>0)return c.json({error:"The payout exceeds this marketer's available balance for the selected asset."},409);
 const payoutId=crypto.randomUUID();
 const statements=[c.env.DB.prepare("INSERT INTO marketing_payouts(id,marketer_user_id,amount_minor,currency,decimals,destination_wallet,transaction_hash,paid_by,note) VALUES(?,?,?,?,?,?,?,?,?)").bind(payoutId,member.user_id,amountMinor,currency,decimals,wallet,txHash,auth.admin!.sub,String(body?.note??"").slice(0,240)||null)];
 for(const allocation of allocations)statements.push(c.env.DB.prepare("INSERT INTO marketing_payout_allocations(id,payout_id,commission_id,amount_minor) VALUES(?,?,?,?)").bind(crypto.randomUUID(),payoutId,allocation.commissionId,allocation.amount));
 try{await c.env.DB.batch(statements);}catch{return c.json({error:"Payout could not be recorded. Check that the transaction hash has not already been used."},409);}
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'marketing.payout.record','marketing_payout',?)").bind(auth.admin!.sub,payoutId).run();
 return c.json({saved:true,payoutId});
});

app.get("/admin",c=>c.redirect("/admin/",308));
app.get("/tonconnect-manifest.json",c=>{
 const origin=new URL(c.req.url).origin;
 return c.json({url:origin,name:"TONBYT",iconUrl:origin+"/tonbyt-icon.png"},200,{"Access-Control-Allow-Origin":"*","Cache-Control":"public, max-age=3600"});
});
app.get("/tonbyt-icon.png",async c=>{
 const response=await c.env.ASSETS.fetch(c.req.raw);
 const headers=new Headers(response.headers);
 headers.set("Access-Control-Allow-Origin","*");
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
});
app.route("/api/facebook-campaign",facebookCampaign);
app.route("/api/email-broadcast",emailBroadcast);
app.all("/api/*",c=>c.json({error:"Not found"},404));
app.all("*",c=>c.env.ASSETS.fetch(c.req.raw));


async function scheduled(_controller: ScheduledController, env: Bindings, _ctx: ExecutionContext) {
 const result=await processCoreAutoClaims(env.DB);
 const campaignResult=await processScheduledFacebookPagePosts(env);
 console.log(JSON.stringify({level:"info",event:"facebook_campaign_scheduled_posts",...campaignResult}));
 console.log(JSON.stringify({level:"info",event:"core_auto_claim_scheduled",...result}));
 const meta=await env.DB.prepare("SELECT refreshed_at FROM leaderboard_snapshot_meta WHERE id=1").first<{refreshed_at:string}>();
 const stale=!meta?.refreshed_at||Date.now()-Date.parse(meta.refreshed_at)>=24*60*60*1000;
 if(!stale)return;
 const rankDelete=env.DB.prepare("DELETE FROM leaderboard_rank_snapshots WHERE board_key='weekly_community'");
 const rankInsert=env.DB.prepare("INSERT INTO leaderboard_rank_snapshots(board_key,user_id,display_name,score,rank,participant_count,tasks_count,referrals_count) WITH task_totals AS (SELECT user_id,COUNT(*) AS tasks_count FROM activity_events WHERE event_type='task_completed' GROUP BY user_id), referral_totals AS (SELECT referrer_user_id AS user_id,COUNT(*) AS referrals_count FROM referral_attributions WHERE attribution_status='attributed' AND qualified_at IS NOT NULL GROUP BY referrer_user_id), scores AS (SELECT u.id,u.display_name,u.first_name,COALESCE(t.tasks_count,0) AS tasks_count,COALESCE(r.referrals_count,0) AS referrals_count,COALESCE(t.tasks_count,0)+COALESCE(r.referrals_count,0) AS score FROM users u LEFT JOIN task_totals t ON t.user_id=u.id LEFT JOIN referral_totals r ON r.user_id=u.id WHERE COALESCE(t.tasks_count,0)+COALESCE(r.referrals_count,0)>0), ranked AS (SELECT id,COALESCE(display_name,first_name) AS display_name,score,tasks_count,referrals_count,ROW_NUMBER() OVER (ORDER BY score DESC,referrals_count DESC,tasks_count DESC,id ASC) AS rank,COUNT(*) OVER () AS participant_count FROM scores) SELECT 'weekly_community',id,display_name,score,rank,participant_count,tasks_count,referrals_count FROM ranked");
 await env.DB.batch([rankDelete,rankInsert,env.DB.prepare("INSERT INTO leaderboard_snapshot_meta(id,refreshed_at) VALUES(1,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(id) DO UPDATE SET refreshed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')")]);
 console.log(JSON.stringify({level:"info",event:"leaderboard_daily_snapshot_refreshed"}));
}

const worker = Object.assign(app, { scheduled, queue: processEmailBroadcastQueue });
export default worker;
