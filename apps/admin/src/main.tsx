import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "./style.css";
import { MarketingPanel } from "./MarketingPanel";
import { EmailBroadcastPanel } from "./EmailBroadcastPanel";

const parseCampaignTimestamp = (value: string) => Date.parse(value.includes("T") ? value : value.replace(" ","T")+"Z");

const BROADCAST_MEDIA_DB="tonbyt-admin-broadcast-media";
const openBroadcastMediaDb=()=>new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open(BROADCAST_MEDIA_DB,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("media"))request.result.createObjectStore("media");};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error??new Error("Unable to open local media storage."));
});
const saveBroadcastMedia=async(id:string,file:File)=>{const db=await openBroadcastMediaDb();await new Promise<void>((resolve,reject)=>{const tx=db.transaction("media","readwrite");tx.objectStore("media").put(file,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();};
const loadBroadcastMedia=async(id:string)=>{const db=await openBroadcastMediaDb();const file=await new Promise<File|null>((resolve,reject)=>{const request=db.transaction("media","readonly").objectStore("media").get(id);request.onsuccess=()=>resolve((request.result as File|undefined)??null);request.onerror=()=>reject(request.error);});db.close();return file;};
const deleteBroadcastMedia=async(id:string)=>{const db=await openBroadcastMediaDb();await new Promise<void>((resolve,reject)=>{const tx=db.transaction("media","readwrite");tx.objectStore("media").delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();};

const API = import.meta.env.VITE_API_BASE_URL ?? "";
const KEY = "tonbyt_admin_session";

type Admin = { id: string; email: string; role: string };
type Metrics = { totalUsers: number; activeAdmins: number; newUsersLast7Days: number };
type User = { id: string; first_name: string; username: string | null; display_name: string | null; onboarding_completed_at: string | null; created_at: string };
type TelegramWebhook = { configured: boolean; url: string; pendingUpdateCount: number; lastError: string | null; lastErrorAt: number | null };
type CoreSetting = { setting_key:string; setting_value:string };
type SocialTask = {setting_key:string;display_name:string;destination_url:string|null;enabled:number};
type TaskSubmission = {id:string;user_id:string;first_name:string;username:string|null;task_key:string;title:string;status:string;submission_text:string|null;submitted_at:string|null};
type ChallengeAdmin = {id:string;title:string;description:string;challenge_type:string;starts_at:string;ends_at:string;enabled:number;featured:number;objective_count:number;participant_count:number};
type ChallengeEditDraft = {title:string;description:string;startsAt:string;endsAt:string};
type AdminTask = {id:string;task_key:string;title:string;description:string;instructions:string;tonbyt_reward:number;byt_points_reward:number;frequency:string;verification_method:string;category:string;destination_url:string|null;enabled:number;archived_at:string|null;starts_at:string|null;ends_at:string|null;participant_limit:number|null;participation_count:number};
type TaskEditDraft = {title:string;description:string;instructions:string;tonbytReward:string;bytPointsReward:string;frequency:string;verificationMethod:string;destinationUrl:string};
type TaskScheduleDraft = {startsAt:string;endsAt:string;participantLimit:string};
type TaskAnalytics = {tasks:Array<{task_key:string;title:string;submissions:number;rewarded:number}>;statuses:Array<{status:string;count:number}>;challenges:Array<{title:string;challenge_type:string;participants:number}>};

function App() {
  const [token, setToken] = useState(sessionStorage.getItem(KEY) ?? "");
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [webhook, setWebhook] = useState<TelegramWebhook | null>(null);
  const [coreSettings, setCoreSettings] = useState<Record<string,string>>({});
  const [socialTasks,setSocialTasks]=useState<SocialTask[]>([]);
  const [foundersCampaign,setFoundersCampaign]=useState<any>(null);
  const [foundersTiers,setFoundersTiers]=useState<any[]>([]);
  const [foundersReviews,setFoundersReviews]=useState<any[]>([]);
  const [taskSubmissions,setTaskSubmissions]=useState<TaskSubmission[]>([]);
  const [challenges,setChallenges]=useState<ChallengeAdmin[]>([]);
  const [challengeEditDrafts,setChallengeEditDrafts]=useState<Record<string,ChallengeEditDraft>>({});
  const [adminTasks,setAdminTasks]=useState<AdminTask[]>([]);
  const [taskScheduleDrafts,setTaskScheduleDrafts]=useState<Record<string,TaskScheduleDraft>>({});
  const [taskEditDrafts,setTaskEditDrafts]=useState<Record<string,TaskEditDraft>>({});
  const [taskDraft,setTaskDraft]=useState({taskKey:"community_task",category:"community",title:"",description:"",instructions:"",tonbytReward:"0",bytPointsReward:"0",frequency:"once",verificationMethod:"manual",destinationUrl:"",participantLimit:"",startsAt:"",endsAt:"",qualifyingForCore:false});
  const [taskAnalytics,setTaskAnalytics]=useState<TaskAnalytics|null>(null);
  const [challengeDraft,setChallengeDraft]=useState({title:"",description:"",challengeType:"weekly",startsAt:new Date().toISOString().slice(0,16),endsAt:new Date(Date.now()+7*86400000).toISOString().slice(0,16),objectiveTitle:"Complete qualifying tasks",objectiveDescription:"Complete verified TONBYT tasks during this challenge.",eventType:"task_completed",requiredCount:"3",objective2Title:"Complete daily check-ins",objective2Description:"Complete verified daily check-ins during this challenge.",eventType2:"checkin_completed",requiredCount2:"3",objective3Title:"Collect TONBYT Core",objective3Description:"Collect completed TONBYT Core cycles during this challenge.",eventType3:"core_cycle_collected",requiredCount3:"2",featured:true});
  const [reviewReasons,setReviewReasons]=useState<Record<string,string>>({});
  const [exceptionalBonuses,setExceptionalBonuses]=useState<Record<string,{tonbyt:string;bytPoints:string}>>({});
  const [reviewBusy,setReviewBusy]=useState<string|null>(null);
  const [boostUserId, setBoostUserId] = useState("");
  const [boostType, setBoostType] = useState("standard");
  const [lastBoostId, setLastBoostId] = useState("");
  const [coreBusy, setCoreBusy] = useState(false);
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(Boolean(sessionStorage.getItem(KEY)));
  const [platformControls,setPlatformControls]=useState<any[]>([]);
  const [controlReasons,setControlReasons]=useState<Record<string,string>>({});
  const [adminAnalytics,setAdminAnalytics]=useState<any>(null);
  const [acquisitionOverview,setAcquisitionOverview]=useState<any>(null);
  const [growthIntelligence,setGrowthIntelligence]=useState<any>(null);
  const [campaignLinkSource,setCampaignLinkSource]=useState("telegram");
  const [campaignLinkName,setCampaignLinkName]=useState("");
  const [generatedCampaignLink,setGeneratedCampaignLink]=useState("");
  const [analyticsFrom,setAnalyticsFrom]=useState(()=>new Date(Date.now()-30*86400000).toISOString().slice(0,10));
  const [analyticsTo,setAnalyticsTo]=useState(()=>new Date().toISOString().slice(0,10));
  const [auditEntries,setAuditEntries]=useState<any[]>([]);
  const [riskReviews,setRiskReviews]=useState<any[]>([]);
  const [riskSignals,setRiskSignals]=useState<any[]>([]);
  const [supportCases,setSupportCases]=useState<any[]>([]);
  const [riskDraft,setRiskDraft]=useState({subjectType:"user",subjectId:"",reason:""});
  const [adminUsers,setAdminUsers]=useState<any[]>([]);
  const [adminRoleDrafts,setAdminRoleDrafts]=useState<Record<string,string>>({});
  const [notificationCampaigns,setNotificationCampaigns]=useState<any[]>([]);
  const [notificationDraft,setNotificationDraft]=useState({title:"",message:""});
  const [notificationBusy,setNotificationBusy]=useState(false);
  const [channelBroadcasts,setChannelBroadcasts]=useState<any[]>([]);
  const [channelBroadcastDraft,setChannelBroadcastDraft]=useState({title:"TONBYT Referral Contest",caption:"🚀 <b>THE TONBYT REFERRAL CONTEST IS HERE!</b>\n\n<b>10,000 GRAM.</b> One growing community. And an opportunity to earn your share. 💎\n\nWe're giving the TONBYT community a new reason to grow.\n\nInvite your friends, bring more people into the TONBYT ecosystem, and earn rewards through our referral campaigns.\n\n🏆 <b>What's up for grabs?</b>\n\n• A share of the 10,000 GRAM reward pool.\n• TONBYT referral rewards.\n• Additional GRAM rewards for reaching referral milestones.\n\nThe more your network grows, the more opportunities you unlock.\n\nThis is your chance to grow with TONBYT and earn along the way.\n\n<b>INVITE. COMPETE. EARN.</b> 💙\n\n#TONBYT #ReferralContest #GRAM",mediaType:"photo",mediaUrl:"",targetChat:"@tonbytoffcial",buttonText:"💎 JOIN THE CONTEST",buttonUrl:"https://t.me/Tonbytbot?startapp=gram-contest",buttonStyle:"primary"});
  const [channelBroadcastBusy,setChannelBroadcastBusy]=useState(false);
  const [channelBroadcastFile,setChannelBroadcastFile]=useState<File|null>(null);
  const [channelBroadcastRemoveFile,setChannelBroadcastRemoveFile]=useState(false);
  const [channelBroadcastPreviewUrl,setChannelBroadcastPreviewUrl]=useState("");
  useEffect(()=>{if(!channelBroadcastFile||!channelBroadcastFile.type.startsWith("image/")){setChannelBroadcastPreviewUrl("");return;}const url=URL.createObjectURL(channelBroadcastFile);setChannelBroadcastPreviewUrl(url);return()=>URL.revokeObjectURL(url);},[channelBroadcastFile]);
  const [selectedChannelBroadcastId,setSelectedChannelBroadcastId]=useState<string|null>(null);
  const [userDetail,setUserDetail]=useState<any>(null);
  const [resetBusy,setResetBusy]=useState(false);
  const [newAdmin,setNewAdmin]=useState({email:"",password:"",role:"support"});
  const [activeSection,setActiveSection]=useState("overview");
  const [mobileNavOpen,setMobileNavOpen]=useState(false);

  const refreshAnalytics=async(session=token,from=analyticsFrom,to=analyticsTo)=>{
    const response=await fetch(API+"/api/admin/analytics?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to),{headers:{Authorization:"Bearer "+session}});
    const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to load analytics.");setAdminAnalytics(data);
  };
  const exportAnalytics=()=>{
    if(!adminAnalytics)return;
    const rows=[["Metric","Value"],["Date range",String(adminAnalytics.range?.from??"")+" to "+String(adminAnalytics.range?.to??"")],["Users",String(adminAnalytics.users?.total??0)],["Onboarded",String(adminAnalytics.users?.onboarded??0)],["Task submissions",String(adminAnalytics.tasks?.submissions??0)],["Task rewards",String(adminAnalytics.tasks?.rewarded??0)],["Referrals",String(adminAnalytics.referrals?.total??0)],["Qualified referrals",String(adminAnalytics.referrals?.qualified??0)],["Vault openings",String(adminAnalytics.vaults?.openings??0)],["BYT Points spent",String(adminAnalytics.vaults?.points_spent??0)],["Core collections",String(adminAnalytics.core?.collections??0)],["Check-ins",String(adminAnalytics.checkins?.claims??0)],["Recorded visitor events",String(adminAnalytics.traffic?.visits??0)],["Unique visitors",String(adminAnalytics.traffic?.uniqueUsers??0)],...(adminAnalytics.traffic?.countries??[]).map((x:any)=>["Visitors country "+x.country_code,String(x.users)+" users / "+x.visits+" visits"]),...(adminAnalytics.traffic?.devices??[]).map((x:any)=>["Device "+x.device_type,String(x.users)+" users / "+x.visits+" visits"]),...(adminAnalytics.traffic?.operatingSystems??[]).map((x:any)=>["Operating system "+x.operating_system,String(x.visits)]),...(adminAnalytics.traffic?.browsers??[]).map((x:any)=>["Browser "+x.browser,String(x.visits)]),...(adminAnalytics.traffic?.languages??[]).map((x:any)=>["Language "+x.language_code,String(x.visits)]),...(adminAnalytics.rewards??[]).map((x:any)=>["Issued "+x.currency,String(x.amount??0)])];
    const csv=rows.map(row=>row.map((value:string)=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const link=document.createElement("a");link.href=url;link.download="tonbyt-operations-"+analyticsFrom+"-to-"+analyticsTo+".csv";link.click();URL.revokeObjectURL(url);
  };
  const load = async (session: string) => {
    const headers = { Authorization: "Bearer " + session };
    const [adminResponse, overviewResponse, usersResponse] = await Promise.all([
      fetch(API + "/api/admin/me", { headers }),
      fetch(API + "/api/admin/overview", { headers }),
      fetch(API + "/api/admin/users?limit=10", { headers }),
    ]);
    if (!adminResponse.ok || !overviewResponse.ok || !usersResponse.ok) {
      throw new Error("Your admin session has expired. Please sign in again.");
    }
    const adminData = await adminResponse.json() as { admin: Admin };
    const overviewData = await overviewResponse.json() as { metrics: Metrics };
    const usersData = await usersResponse.json() as { users: User[] };
    setAdmin(adminData.admin);
    setMetrics(overviewData.metrics);
    setUsers(usersData.users);
    await refreshAnalytics(session,analyticsFrom,analyticsTo);
    const acquisitionResponse=await fetch(API+"/api/admin/acquisition/overview",{headers});if(acquisitionResponse.ok){setAcquisitionOverview(await acquisitionResponse.json());}
    const growthResponse=await fetch(API+"/api/admin/growth-intelligence",{headers});if(growthResponse.ok){setGrowthIntelligence(await growthResponse.json());}
    if(adminData.admin.role==="owner"){const campaignsResponse=await fetch(API+"/api/admin/notification-campaigns",{headers});if(campaignsResponse.ok){const campaignData=await campaignsResponse.json();setNotificationCampaigns(campaignData.campaigns??[]);}}
    if(adminData.admin.role==="owner")await loadChannelBroadcasts(session);
    if (["owner","admin","support"].includes(adminData.admin.role)) {
      const queueResponse=await fetch(API+"/api/admin/tasks/submissions?status=under_review",{headers});
      if(queueResponse.ok){const queueData=await queueResponse.json() as {submissions:TaskSubmission[]};setTaskSubmissions(queueData.submissions);}
    }
    if (["owner","admin","support"].includes(adminData.admin.role)) {
      const riskResponse=await fetch(API+"/api/admin/risk-reviews",{headers});if(riskResponse.ok){const d=await riskResponse.json();setRiskReviews(d.reviews??[]);}
      const signalsResponse=await fetch(API+"/api/admin/risk-signals",{headers});if(signalsResponse.ok){const d=await signalsResponse.json();setRiskSignals(d.signals??[]);}
      const casesResponse=await fetch(API+"/api/admin/support-cases",{headers});if(casesResponse.ok){const d=await casesResponse.json();setSupportCases(d.cases??[]);}
    }
    if (adminData.admin.role === "owner") {
      const adminUsersResponse=await fetch(API+"/api/admin/admins",{headers});if(adminUsersResponse.ok){const d=await adminUsersResponse.json();setAdminUsers(d.admins??[]);}
      const controlsResponse=await fetch(API+"/api/admin/platform-controls",{headers});if(controlsResponse.ok){const d=await controlsResponse.json();setPlatformControls(d.controls??[]);}
      const auditResponse=await fetch(API+"/api/admin/audit-log?limit=40",{headers});if(auditResponse.ok){const d=await auditResponse.json();setAuditEntries(d.entries??[]);}
      const configHistoryResponse=await fetch(API+"/api/admin/config-history",{headers});if(configHistoryResponse.ok){const d=await configHistoryResponse.json();setAuditEntries(old=>[...(d.history??[]).map((x:any)=>({...x,action:"config."+x.config_key,resource_type:"configuration",admin_email:x.admin_email})),...old].slice(0,80));}
      const taskResponse=await fetch(API+"/api/admin/tasks",{headers});if(taskResponse.ok){const taskData=await taskResponse.json() as {tasks:AdminTask[]};setAdminTasks(taskData.tasks);}
      const analyticsResponse=await fetch(API+"/api/admin/tasks/analytics",{headers});if(analyticsResponse.ok){setTaskAnalytics(await analyticsResponse.json() as TaskAnalytics);}
      const challengesResponse=await fetch(API+"/api/admin/challenges",{headers});
      if(challengesResponse.ok){const challengeData=await challengesResponse.json() as {challenges:ChallengeAdmin[]};setChallenges(challengeData.challenges);}
      const settingsResponse = await fetch(API + "/api/admin/core/settings", { headers });
      if (settingsResponse.ok) { const settingsData = await settingsResponse.json() as {settings:CoreSetting[]}; setCoreSettings(Object.fromEntries(settingsData.settings.map((item)=>[item.setting_key,item.setting_value]))); }
      const webhookResponse = await fetch(API + "/api/admin/telegram/webhook", { headers });
      if (webhookResponse.ok) { const webhookData = await webhookResponse.json() as { webhook: TelegramWebhook }; setWebhook(webhookData.webhook); }
      const socialResponse=await fetch(API+"/api/admin/social-tasks",{headers});
      if(socialResponse.ok){const socialData=await socialResponse.json() as {socialTasks:SocialTask[]};setSocialTasks(socialData.socialTasks);}
      const foundersCampaignResponse=await fetch(API+"/api/admin/founders/campaign",{headers});
      if(foundersCampaignResponse.ok){const data=await foundersCampaignResponse.json() as {campaign:any;tiers:any[]};setFoundersCampaign(data.campaign);setFoundersTiers(data.tiers);}
      const foundersReviewsResponse=await fetch(API+"/api/admin/founders/reviews",{headers});
      if(foundersReviewsResponse.ok){const data=await foundersReviewsResponse.json() as {reviews:any[]};setFoundersReviews(data.reviews);}
    }
  };

  useEffect(() => {
    if (!token) { setChecking(false); return; }
    void load(token)
      .catch((cause) => {
        sessionStorage.removeItem(KEY);
        setToken("");
        setError(cause instanceof Error ? cause.message : "Unable to verify your session.");
      })
      .finally(() => setChecking(false));
  }, []);



  const openUserDetail=async(userId:string)=>{setError("");setNotice("");try{const response=await fetch(API+"/api/admin/users/"+encodeURIComponent(userId),{headers:{Authorization:"Bearer "+token}});const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to load user details.");setUserDetail(data);}catch(cause){setError(cause instanceof Error?cause.message:"Unable to load user details.");}};
  const resetUserAccount=async()=>{
    if(!userDetail||admin?.role!=="owner"||resetBusy)return;
    const user=userDetail.user;
    const label=user.username?"@"+user.username:"Telegram ID "+user.telegram_id;
    if(!window.confirm("PERMANENTLY RESET "+label+"? This clears this account's TONBYT profile, onboarding, rewards, balances, tasks, check-ins, Core activity, referrals, wallet connection and sharing records. Other users and global settings are not changed. The same Telegram account can register again."))return;
    const typed=window.prompt("Type RESET to confirm the account-specific deletion:");
    if(typed!=="RESET"){if(typed!==null)setError("Reset cancelled: confirmation text did not match.");return;}
    setResetBusy(true);setError("");setNotice("");
    try{
      const response=await fetch(API+"/api/admin/users/"+encodeURIComponent(user.id)+"/reset",{method:"POST",headers:{Authorization:"Bearer "+token}});
      const data=await response.json();
      if(!response.ok||data.reset!==true)throw new Error(data.error??"The account reset was not confirmed by the server.");
      setUserDetail(null);
      const refreshed=await fetch(API+"/api/admin/users?limit=10",{headers:{Authorization:"Bearer "+token}});
      if(refreshed.ok){const usersData=await refreshed.json();setUsers(usersData.users??[]);}
      setNotice("Account reset completed for "+label+". Its TONBYT profile has been removed; the same Telegram account can start again with /start.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to reset this account.");}
    finally{setResetBusy(false);}
  };
  const createAdminUser=async()=>{const response=await fetch(API+"/api/admin/admins",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(newAdmin)});const data=await response.json();if(!response.ok){setError(data.error??"Unable to create administrator.");return;}const refreshed=await fetch(API+"/api/admin/admins",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const d=await refreshed.json();setAdminUsers(d.admins??[]);}setNewAdmin({email:"",password:"",role:"support"});setNotice("Administrator account created.");};
  const updateAdminUser=async(item:any,active:boolean,role?:string)=>{const response=await fetch(API+"/api/admin/admins/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({active,...(role?{role}:{})})});const data=await response.json();if(!response.ok){setError(data.error??"Unable to update administrator.");return;}setAdminUsers(old=>old.map(x=>x.id===item.id?{...x,is_active:active?1:0,...(role?{role}:{})}:x));setNotice(role?"Administrator role updated and audited.":"Administrator access updated.");};
  const loadNotificationCampaigns=async()=>{
    const response=await fetch(API+"/api/admin/notification-campaigns",{headers:{Authorization:"Bearer "+token}});
    if(response.ok){const data=await response.json();setNotificationCampaigns(data.campaigns??[]);}
  };
  const createNotificationCampaign=async()=>{
    setNotificationBusy(true);setError("");setNotice("");
    try{const response=await fetch(API+"/api/admin/notification-campaigns",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(notificationDraft)});const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to save campaign.");setNotificationDraft({title:"",message:""});await loadNotificationCampaigns();setNotice("Notification campaign saved as a draft. It has not been sent.");}
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to save campaign.");}
    finally{setNotificationBusy(false);}
  };
  const dispatchNotificationCampaign=async(item:any)=>{
    if(!window.confirm("Send this operational notice to TONBYT members in batches of up to 10? Each batch is audited. Failed Telegram deliveries will be recorded and not retried automatically."))return;
    setNotificationBusy(true);setError("");setNotice("");
    try{const response=await fetch(API+"/api/admin/notification-campaigns/"+encodeURIComponent(item.id)+"/dispatch",{method:"POST",headers:{Authorization:"Bearer "+token}});const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to dispatch campaign.");await loadNotificationCampaigns();setNotice("Campaign batch processed: "+data.sent+" sent, "+data.failed+" failed, "+data.remaining+" remaining.");}
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to dispatch campaign.");}
    finally{setNotificationBusy(false);}
  };
  const loadChannelBroadcasts=async(session=token)=>{
    const response=await fetch(API+"/api/admin/channel-broadcasts",{headers:{Authorization:"Bearer "+session}});
    if(response.ok){const data=await response.json();setChannelBroadcasts(data.broadcasts??[]);}
  };
  const saveChannelBroadcast=async()=>{
    setChannelBroadcastBusy(true);setError("");setNotice("");
    try{
      const payload={...channelBroadcastDraft,mediaType:channelBroadcastDraft.mediaType==="video"?"photo":channelBroadcastDraft.mediaType};
      const response=await fetch(API+(selectedChannelBroadcastId?"/api/admin/channel-broadcasts/"+encodeURIComponent(selectedChannelBroadcastId):"/api/admin/channel-broadcasts"),{method:selectedChannelBroadcastId?"PATCH":"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(payload)});
      const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to save broadcast template.");
      const id=data.id??selectedChannelBroadcastId;if(id){setSelectedChannelBroadcastId(id);if(channelBroadcastFile)await saveBroadcastMedia(id,channelBroadcastFile);else if(channelBroadcastRemoveFile)await deleteBroadcastMedia(id);}
      await loadChannelBroadcasts();setChannelBroadcastRemoveFile(false);setNotice("Broadcast template saved. The selected media is saved in this browser and nothing has been published.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to save broadcast template.");}finally{setChannelBroadcastBusy(false);}
  };
  const sendChannelBroadcast=async(item:any)=>{
    const file=channelBroadcastFile??(item.id?await loadBroadcastMedia(item.id):null);
    if(!file&&!/^https:\/\//i.test(item.media_url??channelBroadcastDraft.mediaUrl??"")){setError("Choose a photo, GIF or MP4 video from your gallery, or provide a media URL.");return;}
    if(!window.confirm("Publish this media and caption to @tonbytoffcial now? This sends one live channel post."))return;
    setChannelBroadcastBusy(true);setError("");setNotice("");
    try{
      const headers:Record<string,string>={Authorization:"Bearer "+token};
      let body:BodyInit|undefined;
      if(file){const form=new FormData();form.set("media",file,file.name);body=form;}
      const response=await fetch(API+"/api/admin/channel-broadcasts/"+encodeURIComponent(item.id)+"/send",{method:"POST",headers,body});
      const data=await response.json();if(!response.ok)throw new Error(data.error??"Telegram could not publish the post.");
      await deleteBroadcastMedia(item.id);setChannelBroadcastFile(null);setChannelBroadcastRemoveFile(false);await loadChannelBroadcasts();setNotice("Published successfully to @tonbytoffcial. Telegram message ID: "+(data.messageId??"confirmed")+".");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to publish channel post.");}finally{setChannelBroadcastBusy(false);}
  };
  const reviewAdminAccess=async(item:any)=>{
    const notes=window.prompt("Record access-review notes for "+item.email+" (minimum 5 characters):");
    if(notes===null)return;
    if(notes.trim().length<5){setError("Access-review notes must contain at least 5 characters.");return;}
    const decision=window.confirm("Does this administrator retain the access currently assigned? Choose OK for retained, Cancel for follow-up required.")?"retained":"follow_up_required";
    const response=await fetch(API+"/api/admin/admins/"+encodeURIComponent(item.id)+"/access-review",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({decision,notes})});
    const data=await response.json();if(!response.ok){setError(data.error??"Unable to record access review.");return;}
    setAdminUsers(old=>old.map(x=>x.id===item.id?{...x,last_access_review_at:data.reviewedAt}:x));
    setNotice("Administrator access review recorded in the audit trail.");
  };
  const updatePlatformControl=async(key:string,enabled:boolean)=>{
    setError("");setNotice("");
    const reason=(controlReasons[key]??"").trim();if(reason.length<5){setError("Add a reason (at least 5 characters) before changing a platform control.");return;}
    try{const response=await fetch(API+"/api/admin/platform-controls/"+encodeURIComponent(key),{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({enabled,reason})});const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to update platform control.");const refreshed=await fetch(API+"/api/admin/platform-controls",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const d=await refreshed.json();setPlatformControls(d.controls??[]);}setNotice("Platform control updated and recorded in configuration history.");}
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to update platform control.");}
  };
  const exportUsers=async()=>{try{const response=await fetch(API+"/api/admin/users/export.csv",{headers:{Authorization:"Bearer "+token}});if(!response.ok)throw new Error("User export is unavailable.");const url=URL.createObjectURL(await response.blob());const link=document.createElement("a");link.href=url;link.download="tonbyt-users.csv";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);setNotice("User export created.");}catch(cause){setError(cause instanceof Error?cause.message:"User export failed.");}};
  const scanRiskSignals=async()=>{
    const response=await fetch(API+"/api/admin/risk-signals/scan",{method:"POST",headers:{Authorization:"Bearer "+token}});
    const data=await response.json();if(!response.ok){setError(data.error??"Unable to scan risk signals.");return;}
    const refreshed=await fetch(API+"/api/admin/risk-signals",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const d=await refreshed.json();setRiskSignals(d.signals??[]);}
    setNotice("Risk scan complete. "+data.signalsCreated+" new review signals recorded; no accounts were penalized.");
  };
  const resolveRiskSignal=async(item:any,status:"reviewed"|"dismissed")=>{
    const notes=window.prompt("Add review notes (minimum 5 characters):")??"";if(notes.trim().length<5)return;
    const response=await fetch(API+"/api/admin/risk-signals/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status,notes})});
    const data=await response.json();if(!response.ok){setError(data.error??"Unable to update risk signal.");return;}
    setRiskSignals(old=>old.filter(x=>x.id!==item.id));setNotice("Risk signal review recorded.");
  };
  const resolveRisk=async(item:any,status:"cleared"|"actioned")=>{const resolution=window.prompt("Record the review outcome (minimum 5 characters):")??"";if(resolution.trim().length<5)return;const response=await fetch(API+"/api/admin/risk-reviews/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status,resolution})});const data=await response.json();if(!response.ok){setError(data.error??"Unable to update review.");return;}setRiskReviews(old=>old.filter(x=>x.id!==item.id));setNotice("Risk review outcome recorded.");};
  const createRiskReview=async()=>{const response=await fetch(API+"/api/admin/risk-reviews",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(riskDraft)});const data=await response.json();if(!response.ok){setError(data.error??"Unable to create risk review.");return;}const refreshed=await fetch(API+"/api/admin/risk-reviews",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const d=await refreshed.json();setRiskReviews(d.reviews??[]);}setRiskDraft({subjectType:"user",subjectId:"",reason:""});setNotice("Risk review opened.");};
  const updateSupportCase=async(item:any,status:string)=>{const resolution=status==="resolved"||status==="closed"?(window.prompt("Resolution note (minimum 5 characters):")??""):undefined;if((status==="resolved"||status==="closed")&&(resolution??"").trim().length<5)return;const response=await fetch(API+"/api/admin/support-cases/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status,resolution})});const data=await response.json();if(!response.ok){setError(data.error??"Unable to update support case.");return;}setSupportCases(old=>old.filter(x=>x.id!==item.id));setNotice("Support case updated.");};

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(API + "/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json() as { token?: string; error?: string };
      if (!response.ok || !data.token) throw new Error(data.error ?? "Unable to sign in.");
      sessionStorage.setItem(KEY, data.token);
      setToken(data.token);
      await load(data.token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in.");
      sessionStorage.removeItem(KEY);
      setToken("");
    } finally {
      setBusy(false);
    }
  };

  const registerTelegramWebhook = async () => {
    setWebhookBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(API + "/api/admin/telegram/webhook/register", {
        method: "POST", headers: { Authorization: "Bearer " + token },
      });
      const data = await response.json() as { ok?: boolean; url?: string; error?: string; description?: string };
      if (!response.ok || !data.ok) throw new Error(data.description ?? data.error ?? "Unable to register Telegram webhook.");
      const refreshed = await fetch(API + "/api/admin/telegram/webhook", { headers: { Authorization: "Bearer " + token } });
      if (refreshed.ok) { const result = await refreshed.json() as { webhook: TelegramWebhook }; setWebhook(result.webhook); }
      setNotice("Telegram webhook registered successfully.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to register Telegram webhook.");
    } finally { setWebhookBusy(false); }
  };

  const exportFoundersEligible = async () => {
    setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/founders/eligible.csv",{headers:{Authorization:"Bearer "+token}});
      if(!response.ok)throw new Error("Unable to export Founders eligible list.");
      const url=URL.createObjectURL(await response.blob());
      const link=document.createElement("a");link.href=url;link.download="tonbyt-founders-eligible.csv";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
      setNotice("Founders eligible list exported.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to export Founders eligible list.");}
  };

  const saveFoundersCampaign = async () => {
    setCoreBusy(true);setError("");setNotice("");
    try {
      const payload={enabled:Boolean(foundersCampaign?.enabled),startsAt:foundersCampaign?.starts_at?new Date(foundersCampaign.starts_at.replace(" ","T")).toISOString():null,endsAt:foundersCampaign?.ends_at?new Date(foundersCampaign.ends_at.replace(" ","T")).toISOString():null,tiers:foundersTiers.map(t=>({key:t.tier_key,required:Number(t.qualified_referrals_required),tonbytReward:Number(t.tonbyt_reward),bytPointsReward:Number(t.byt_points_reward),enabled:Boolean(t.enabled)}))};
      const response=await fetch(API+"/api/admin/founders/campaign",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(payload)});
      const data=await response.json() as {error?:string;campaign?:any;tiers?:any[]};
      if(!response.ok)throw new Error(data.error??"Unable to save Founders campaign.");
      setFoundersCampaign(data.campaign);setFoundersTiers(data.tiers??[]);setNotice("Founders campaign settings saved.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to save Founders campaign.");}
    finally{setCoreBusy(false);}
  };
  const restartFoundersWhitelistTimer = async () => {
    if(!window.confirm("Restart the TONBYT whitelist for a fresh 14-day period from now? This will open the campaign and replace its current start and end dates."))return;
    const start=new Date();const end=new Date(start.getTime()+14*24*60*60*1000);
    const localValue=(date:Date)=>{const pad=(n:number)=>String(n).padStart(2,"0");return date.getFullYear()+"-"+pad(date.getMonth()+1)+"-"+pad(date.getDate())+"T"+pad(date.getHours())+":"+pad(date.getMinutes());};
    setFoundersCampaign((old:any)=>({...old,enabled:1,starts_at:localValue(start),ends_at:localValue(end)}));
    setCoreBusy(true);setError("");setNotice("");
    try {
      const payload={enabled:true,startsAt:start.toISOString(),endsAt:end.toISOString(),tiers:foundersTiers.map(t=>({key:t.tier_key,required:Number(t.qualified_referrals_required),tonbytReward:Number(t.tonbyt_reward),bytPointsReward:Number(t.byt_points_reward),enabled:Boolean(t.enabled)}))};
      const response=await fetch(API+"/api/admin/founders/campaign",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(payload)});
      const data=await response.json() as {error?:string;campaign?:any;tiers?:any[]};
      if(!response.ok)throw new Error(data.error??"Unable to restart the whitelist timer.");
      setFoundersCampaign(data.campaign);setFoundersTiers(data.tiers??[]);setNotice("TONBYT whitelist restarted for 14 days. The change was recorded.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to restart the whitelist timer.");}
    finally{setCoreBusy(false);}
  };
  const reviewFounder = async (item:any,decision:"approve"|"reject") => {
    setReviewBusy(item.id);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/founders/reviews/"+encodeURIComponent(item.id),{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({decision,reason:reviewReasons[item.id]??""})});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error??"Unable to review Founders qualification.");
      setFoundersReviews(old=>old.filter(row=>row.id!==item.id));setNotice(decision==="approve"?"Founders tier approved and rewards credited.":"Founders qualification rejected.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to review Founders qualification.");}
    finally{setReviewBusy(null);}
  };

  const saveCoreSetting = async (key:string) => {
    setCoreBusy(true); setError(""); setNotice("");
    try {
      const response=await fetch(API+"/api/admin/core/settings",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({key,value:coreSettings[key]})});
      const data=await response.json() as {error?:string};
      if(!response.ok) throw new Error(data.error??"Unable to save Core setting.");
      setNotice("Saved "+key.replaceAll("_"," ")+".");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Unable to save Core setting."); }
    finally { setCoreBusy(false); }
  };
  const reviewSubmission = async (item:TaskSubmission,decision:"approve"|"reject") => {
    if(decision==="reject" && !(reviewReasons[item.id]??"").trim()) { setError("Add a reason before rejecting a submission."); return; }
    setReviewBusy(item.id);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/tasks/submissions/"+encodeURIComponent(item.id)+"/review",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({decision,reason:reviewReasons[item.id]??"",exceptionalBonus:{tonbyt:Number(exceptionalBonuses[item.id]?.tonbyt??0),bytPoints:Number(exceptionalBonuses[item.id]?.bytPoints??0)}})});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error??"Unable to review task submission.");
      setTaskSubmissions(old=>old.filter(row=>row.id!==item.id));
      setNotice(decision==="approve"?"Task approved and reward credited.":"Task submission rejected.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to review task submission.");}
    finally{setReviewBusy(null);}
  };

  const createTask = async (event:React.FormEvent) => {
    event.preventDefault();setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/tasks",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({taskKey:taskDraft.taskKey,category:taskDraft.category,title:taskDraft.title,description:taskDraft.description,instructions:taskDraft.instructions,tonbytReward:Number(taskDraft.tonbytReward),bytPointsReward:Number(taskDraft.bytPointsReward),frequency:taskDraft.frequency,verificationMethod:taskDraft.verificationMethod,destinationUrl:taskDraft.destinationUrl||null,participantLimit:taskDraft.participantLimit?Number(taskDraft.participantLimit):null,startsAt:taskDraft.startsAt||null,endsAt:taskDraft.endsAt||null,qualifyingForCore:taskDraft.qualifyingForCore})});
      const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Unable to create task.");
      const refreshed=await fetch(API+"/api/admin/tasks",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const result=await refreshed.json() as {tasks:AdminTask[]};setAdminTasks(result.tasks);}
      setTaskDraft(old=>({...old,taskKey:old.taskKey+"_2",title:"",description:"",instructions:""}));setNotice("Task created successfully.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to create task.");}
    finally{setCoreBusy(false);}
  };

  const saveTaskEdits = async (item:AdminTask) => {
    const draft=taskEditDrafts[item.id]??{title:item.title,description:item.description,instructions:item.instructions,tonbytReward:String(item.tonbyt_reward),bytPointsReward:String(item.byt_points_reward),frequency:item.frequency,verificationMethod:item.verification_method,destinationUrl:item.destination_url??""};
    setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/tasks/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({title:draft.title,description:draft.description,instructions:draft.instructions,tonbyt_reward:Number(draft.tonbytReward),byt_points_reward:Number(draft.bytPointsReward),frequency:draft.frequency,verification_method:draft.verificationMethod,destination_url:draft.destinationUrl||null})});
      const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Unable to save task.");
      const refreshed=await fetch(API+"/api/admin/tasks",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const result=await refreshed.json() as {tasks:AdminTask[]};setAdminTasks(result.tasks);}
      setNotice("Task details saved.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to save task.");}
    finally{setCoreBusy(false);}
  };

  const saveTaskSchedule = async (item:AdminTask) => {
    const draft=taskScheduleDrafts[item.id]??{startsAt:item.starts_at?.slice(0,16)??"",endsAt:item.ends_at?.slice(0,16)??"",participantLimit:item.participant_limit?.toString()??""};
    setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/tasks/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({starts_at:draft.startsAt?new Date(draft.startsAt).toISOString():null,ends_at:draft.endsAt?new Date(draft.endsAt).toISOString():null,participant_limit:draft.participantLimit?Number(draft.participantLimit):null})});
      const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Unable to save task schedule.");
      const refreshed=await fetch(API+"/api/admin/tasks",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const result=await refreshed.json() as {tasks:AdminTask[]};setAdminTasks(result.tasks);}
      setNotice("Task schedule and participant cap saved.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to save task schedule.");}
    finally{setCoreBusy(false);}
  };

  const changeTaskState = async (item:AdminTask,action:"toggle"|"duplicate"|"archive") => {
    setCoreBusy(true);setError("");setNotice("");
    try {
      const url=action==="duplicate"?"/api/admin/tasks/"+encodeURIComponent(item.id)+"/duplicate":action==="archive"?"/api/admin/tasks/"+encodeURIComponent(item.id)+"/archive":"/api/admin/tasks/"+encodeURIComponent(item.id);
      const response=await fetch(API+url,{method:action==="toggle"?"PATCH":"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:action==="toggle"?JSON.stringify({enabled:item.enabled?0:1}):undefined});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error??"Unable to update task.");
      const refreshed=await fetch(API+"/api/admin/tasks",{headers:{Authorization:"Bearer "+token}});
      if(refreshed.ok){const result=await refreshed.json() as {tasks:AdminTask[]};setAdminTasks(result.tasks);}
      setNotice(action==="duplicate"?"Task duplicated as a disabled draft.":action==="archive"?"Task archived.":"Task availability updated.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to update task.");}
    finally{setCoreBusy(false);}
  };

  const createChallenge = async (event:React.FormEvent) => {
    event.preventDefault();setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/challenges",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({title:challengeDraft.title,description:challengeDraft.description,challengeType:challengeDraft.challengeType,startsAt:new Date(challengeDraft.startsAt).toISOString(),endsAt:new Date(challengeDraft.endsAt).toISOString(),featured:challengeDraft.featured,objectives:[{title:challengeDraft.objectiveTitle,description:challengeDraft.objectiveDescription,eventType:challengeDraft.eventType,requiredCount:Number(challengeDraft.requiredCount)},{title:challengeDraft.objective2Title,description:challengeDraft.objective2Description,eventType:challengeDraft.eventType2,requiredCount:Number(challengeDraft.requiredCount2)},{title:challengeDraft.objective3Title,description:challengeDraft.objective3Description,eventType:challengeDraft.eventType3,requiredCount:Number(challengeDraft.requiredCount3)}]})});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error??"Unable to create challenge.");
      const refreshed=await fetch(API+"/api/admin/challenges",{headers:{Authorization:"Bearer "+token}});
      if(refreshed.ok){const result=await refreshed.json() as {challenges:ChallengeAdmin[]};setChallenges(result.challenges);}
      setChallengeDraft(old=>({...old,title:"",description:""}));setNotice("Challenge created successfully.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to create challenge.");}
    finally{setCoreBusy(false);}
  };
  const saveChallengeEdits = async (item:ChallengeAdmin) => {
    const draft=challengeEditDrafts[item.id]??{title:item.title,description:item.description,startsAt:item.starts_at.slice(0,16),endsAt:item.ends_at.slice(0,16)};
    setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/challenges/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({title:draft.title,description:draft.description,startsAt:new Date(draft.startsAt).toISOString(),endsAt:new Date(draft.endsAt).toISOString()})});
      const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Unable to save challenge.");
      const refreshed=await fetch(API+"/api/admin/challenges",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const result=await refreshed.json() as {challenges:ChallengeAdmin[]};setChallenges(result.challenges);}
      setNotice("Challenge details saved.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to save challenge.");}
    finally{setCoreBusy(false);}
  };

  const duplicateChallenge = async (item:ChallengeAdmin) => {
    setCoreBusy(true);setError("");setNotice("");
    try {const response=await fetch(API+"/api/admin/challenges/"+encodeURIComponent(item.id)+"/duplicate",{method:"POST",headers:{Authorization:"Bearer "+token}});const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Unable to duplicate challenge.");const refreshed=await fetch(API+"/api/admin/challenges",{headers:{Authorization:"Bearer "+token}});if(refreshed.ok){const result=await refreshed.json() as {challenges:ChallengeAdmin[]};setChallenges(result.challenges);}setNotice("Challenge duplicated as a disabled draft.");}
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to duplicate challenge.");}finally{setCoreBusy(false);}
  };
  const archiveChallenge = async (item:ChallengeAdmin) => {
    setCoreBusy(true);setError("");setNotice("");
    try {const response=await fetch(API+"/api/admin/challenges/"+encodeURIComponent(item.id)+"/archive",{method:"POST",headers:{Authorization:"Bearer "+token}});const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Unable to archive challenge.");setChallenges(old=>old.map(row=>row.id===item.id?{...row,enabled:0,featured:0}:row));setNotice("Challenge archived.");}
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to archive challenge.");}finally{setCoreBusy(false);}
  };

  const updateChallenge = async (item:ChallengeAdmin,enabled:boolean,featured=item.featured===1) => {
    setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/challenges/"+encodeURIComponent(item.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({enabled,featured})});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error??"Unable to update challenge.");
      setChallenges(old=>old.map(row=>row.id===item.id?{...row,enabled:enabled?1:0,featured:featured?1:0}:featured?{...row,featured:0}:row));
      setNotice("Challenge settings updated.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to update challenge.");}
    finally{setCoreBusy(false);}
  };

  const saveSocialTask = async (item:SocialTask,enable=true) => {
    setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/social-tasks/"+encodeURIComponent(item.setting_key),{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({url:item.destination_url??"",enabled:enable})});
      const data=await response.json() as {error?:string;enabled?:boolean;webhookActivated?:boolean};
      if(!response.ok)throw new Error(data.error??"Unable to save social destination.");
      setSocialTasks(old=>old.map(row=>row.setting_key===item.setting_key?{...row,enabled:data.enabled?1:0,destination_url:item.destination_url}:row));
      setNotice(item.display_name+" settings saved."+(item.setting_key==="telegram_channel"&&enable?(data.webhookActivated?" Telegram membership webhook activated.":" Membership webhook activation will be retried when bot credentials are configured."):""));
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to save social destination.");}
    finally{setCoreBusy(false);}
  };
  const grantBoost = async () => {
    setCoreBusy(true); setError(""); setNotice("");
    try {
      const response=await fetch(API+"/api/admin/core/boosts",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({userId:boostUserId,boostType,idempotencyKey:crypto.randomUUID(),sourceReference:"admin_console"})});
      const data=await response.json() as {error?:string;boost?:{id:string}};
      if(!response.ok) throw new Error(data.error??"Unable to grant boost.");
      setLastBoostId(data.boost?.id??"");
      setNotice("Core boost granted successfully.");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Unable to grant boost."); }
    finally { setCoreBusy(false); }
  };

  const revokeBoost = async () => {
    if(!lastBoostId)return;
    setCoreBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(API+"/api/admin/core/boosts/"+encodeURIComponent(lastBoostId),{method:"DELETE",headers:{Authorization:"Bearer "+token}});
      const data=await response.json() as {revoked?:boolean;error?:string};
      if(!response.ok||!data.revoked)throw new Error(data.error??"This boost is no longer active.");
      setLastBoostId("");setNotice("Core boost revoked.");
    } catch(cause) {setError(cause instanceof Error?cause.message:"Unable to revoke boost.");}
    finally {setCoreBusy(false);}
  };

  const logout = () => {
    sessionStorage.removeItem(KEY);
    setToken("");
    setAdmin(null);
    setMetrics(null);
    setUsers([]);
    setPassword("");
  };

  if (checking) {
    return <main className="login-wrap"><section className="login-card loading-card"><div className="brand">T</div><p className="eyebrow">TONBYT CONTROL CENTRE</p><h1>Securing your workspace</h1><p className="muted">Checking your administrator session…</p><div className="loading-track"><span /></div></section></main>;
  }

  if (!token || !admin) {
    return (
      <main className="login-wrap">
        <div className="login-glow" aria-hidden="true" />
        <section className="login-card">
          <div className="brand">T</div>
          <p className="eyebrow">TONBYT CONTROL CENTRE</p>
          <h1>Admin sign in</h1>
          <p className="muted">A secure workspace for authorised TONBYT operators.</p>
          <form onSubmit={login}>
            <label htmlFor="admin-email">Email address</label>
            <input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            <button disabled={busy || !email.trim() || !password}>{busy ? "Signing in…" : "Sign in"} <span>→</span></button>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
          <p className="footnote"><span className="secure-dot" /> Admin sessions expire automatically after 8 hours.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand-row"><div className="brand small">T</div><div><strong>TONBYT</strong><small>CONTROL CENTRE</small></div></div>
        <p className="nav-label">WORKSPACE</p>
        <nav className={"workspace-nav"+(mobileNavOpen?" is-open":"")} aria-label="Admin sections">{[
          ["overview","▦","Overview"],["community","♙","Community"],["engagement","◈","Engagement"],["rewards","✦","Rewards & Core"],["operations","⌁","Operations"],["trust","◇","Trust & Security"],["reports","▤","Reports"],["marketing","◎","Marketing"],["email","✉","Email"],["administration","⚙","Administration"]
        ].filter(([key])=>key==="overview"||admin.role==="owner"||(["community","trust","reports"].includes(key)&&["admin","support"].includes(admin.role))).map(([key,icon,label])=><button type="button" key={key} className={"nav-item"+(activeSection===key?" active":"")} onClick={()=>{setError("");setNotice("");setActiveSection(key);setMobileNavOpen(false);window.scrollTo({top:0,behavior:"smooth"});}}><span className="nav-icon">{icon}</span><span>{label}</span>{activeSection===key&&<i/>}</button>)}</nav>
        <button className="mobile-nav-toggle" type="button" onClick={()=>setMobileNavOpen(v=>!v)} aria-expanded={mobileNavOpen}>☰ <span>{activeSection.replaceAll("_"," ")}</span></button>
        <div className="sidebar-bottom">
          <div className="operator-avatar">{admin.email.slice(0, 1).toUpperCase()}</div>
          <div className="operator-copy"><span>{admin.email}</span><small>{admin.role.toUpperCase()}</small></div>
          <button className="logout" onClick={logout} aria-label="Sign out" title="Sign out">↗</button>
        </div>
      </aside>
      <section className="content" data-active-section={activeSection}>
        <header className="topbar">
          <div><p className="eyebrow">CONTROL CENTRE <span className="eyebrow-separator">/</span> {activeSection.replaceAll("_"," ").toUpperCase()}</p><h1>{({overview:"Overview",community:"Community",engagement:"Engagement",rewards:"Rewards & Core",operations:"Operations",trust:"Trust & Security",reports:"Reports",marketing:"Marketing",email:"Email",administration:"Administration"} as Record<string,string>)[activeSection]}</h1><p className="muted">Manage TONBYT {activeSection==="overview"?"operations and platform health":activeSection.replaceAll("_"," ")}.</p></div>
          <div className="topbar-meta"><span className="live-indicator"><i /> SYSTEM ONLINE</span><div className="role-pill">{admin.role}</div></div>
        </header>
        <MarketingPanel token={token} />
        {admin.role==="owner"&&<EmailBroadcastPanel token={token} />}
        <section className="welcome-strip">
          <div><p className="eyebrow">WORKSPACE SUMMARY</p><h2>Welcome back.</h2><p>Here’s the latest snapshot of your TONBYT community.</p></div>
          <div className="welcome-symbol" aria-hidden="true">✦</div>
        </section>
        <div className="section-heading"><div><p className="eyebrow">AT A GLANCE</p><h2>Platform metrics</h2></div><span className="updated-label">LIVE ACCOUNT DATA</span></div>
        <div className="metrics">
          <article className="metric metric-primary"><div className="metric-top"><span>Total users</span><i>◎</i></div><strong>{metrics?.totalUsers ?? "—"}</strong><small>All connected Telegram accounts</small></article>
          <article className="metric"><div className="metric-top"><span>New this week</span><i>↗</i></div><strong>{metrics?.newUsersLast7Days ?? "—"}</strong><small>Accounts created in the last 7 days</small></article>
          <article className="metric"><div className="metric-top"><span>Active admins</span><i>⌘</i></div><strong>{metrics?.activeAdmins ?? "—"}</strong><small>Enabled operator accounts</small></article>
        </div>
        {admin.role === "owner" && (
          <article data-admin-section="operations" className="panel integration-panel">
            <div className="panel-heading"><div><p className="eyebrow">TELEGRAM INTEGRATION</p><h2>Bot webhook</h2><p className="muted">Connect Telegram updates to the TONBYT bot entry flow.</p></div><span className={webhook?.configured ? "status status-complete" : "status status-pending"}><i />{webhook?.configured ? "Connected" : "Not connected"}</span></div>
            <div className="integration-details">
              <div><small>Webhook endpoint</small><strong>{webhook?.url || "https://tonbyt-api-dev.kyledicks2002.workers.dev/api/telegram/webhook"}</strong></div>
              <div><small>Pending updates</small><strong>{webhook?.pendingUpdateCount ?? "—"}</strong></div>
              {webhook?.lastError && <p className="error">Telegram's last delivery error: {webhook.lastError}</p>}
            </div>
            <button className="integration-action" onClick={() => void registerTelegramWebhook()} disabled={webhookBusy}>{webhookBusy ? "Connecting…" : webhook?.configured ? "Refresh webhook registration" : "Connect Telegram bot"}</button>
            {notice && <p className="success-notice" role="status">{notice}</p>}
            {error && <p className="error" role="alert">{error}</p>}
          </article>
        )}
        {["owner","admin","support"].includes(admin.role) && (
          <article data-admin-section="community" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">TASK OPERATIONS</p><h2>Community review centre</h2><p className="muted">Review member evidence before any community reward is credited. Approvals are recorded against the task submission; rejected entries require a reason.</p></div><span className="count-pill">{taskSubmissions.length} pending</span></div>
            {!taskSubmissions.length ? <p className="muted">No community submissions are waiting for review.</p> : <div className="review-queue">
              {taskSubmissions.map(item=><section className="review-item" key={item.id}>
                <div className="panel-heading"><div><strong>{item.title}</strong><p className="muted">{item.first_name}{item.username?" · @"+item.username:""} · {item.submitted_at?new Date(item.submitted_at+"Z").toLocaleString():"Submission time unavailable"}</p></div><span className="status status-pending">UNDER REVIEW</span></div>
                <p className="review-evidence">{item.submission_text||"No evidence text supplied."}</p>
                {item.task_key==="reproduced_bug_report"&&<div className="exceptional-bonus"><strong>Exceptional bug-report award (optional)</strong><p className="muted">Additional original reward before the standard 5% reduction. Total award is capped at 950 TONBYT and 143 BYT Points.</p><label>Bonus TONBYT<input type="number" min="0" max="475" step="1" value={exceptionalBonuses[item.id]?.tonbyt??"0"} onChange={event=>setExceptionalBonuses(old=>({...old,[item.id]:{tonbyt:event.target.value,bytPoints:old[item.id]?.bytPoints??"0"}}))}/></label><label>Bonus BYT Points<input type="number" min="0" max="72" step="1" value={exceptionalBonuses[item.id]?.bytPoints??"0"} onChange={event=>setExceptionalBonuses(old=>({...old,[item.id]:{tonbyt:old[item.id]?.tonbyt??"0",bytPoints:event.target.value}}))}/></label></div>}
                <label>Rejection reason (required to reject)<textarea value={reviewReasons[item.id]??""} onChange={event=>setReviewReasons(old=>({...old,[item.id]:event.target.value}))} placeholder="Explain what is missing or why this does not meet the task criteria."/></label>
                <div className="review-actions"><button disabled={reviewBusy===item.id} onClick={()=>void reviewSubmission(item,"approve")}>Approve & credit reward</button><button className="secondary-button" disabled={reviewBusy===item.id||!(reviewReasons[item.id]??"").trim()} onClick={()=>void reviewSubmission(item,"reject")}>Reject submission</button></div>
              </section>)}
            </div>}
            {notice&&<p className="success-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
          </article>
        )}
        {admin.role === "owner" && (
          <article data-admin-section="engagement" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">PHASE 6 · FOUNDING WHITELIST</p><h2>Founders campaign control</h2><p className="muted">The campaign starts closed. Set confirmed dates before opening it. Founders tier rewards are separate from referral rewards.</p></div><span className="count-pill">{foundersReviews.filter(x=>x.status==="pending").length} pending reviews</span></div>
            {foundersCampaign?.starts_at&&foundersCampaign?.ends_at&&<p className="muted">{foundersCampaign.enabled?"Campaign countdown: "+Math.max(0,Math.ceil((parseCampaignTimestamp(foundersCampaign.ends_at)-Date.now())/86400000))+" days remaining":"Campaign opens in "+Math.max(0,Math.ceil((parseCampaignTimestamp(foundersCampaign.starts_at)-Date.now())/86400000))+" days"}.</p>}
            {foundersCampaign&&<details className="admin-editor"><summary>Edit Founders campaign & tiers</summary><div className="core-setting-grid">
              <label><input type="checkbox" checked={Boolean(foundersCampaign.enabled)} onChange={e=>setFoundersCampaign((old:any)=>({...old,enabled:e.target.checked}))}/> Campaign enabled</label>
              <label>Campaign start<input type="datetime-local" value={foundersCampaign.starts_at?foundersCampaign.starts_at.replace(" ","T").slice(0,16):""} onChange={e=>setFoundersCampaign((old:any)=>({...old,starts_at:e.target.value||null}))}/></label>
              <label>Campaign end<input type="datetime-local" value={foundersCampaign.ends_at?foundersCampaign.ends_at.replace(" ","T").slice(0,16):""} onChange={e=>setFoundersCampaign((old:any)=>({...old,ends_at:e.target.value||null}))}/></label>
              {foundersTiers.map((tier:any)=><section className="review-item" key={tier.tier_key}>
                <strong>{tier.display_name}</strong>
                <label>Qualified referrals required<input type="number" min="1" value={tier.qualified_referrals_required} onChange={e=>setFoundersTiers(old=>old.map(x=>x.tier_key===tier.tier_key?{...x,qualified_referrals_required:Number(e.target.value)}:x))}/></label>
                <label>TONBYT reward<input type="number" min="1" value={tier.tonbyt_reward} onChange={e=>setFoundersTiers(old=>old.map(x=>x.tier_key===tier.tier_key?{...x,tonbyt_reward:Number(e.target.value)}:x))}/></label>
                <label>BYT Points reward<input type="number" min="0" value={tier.byt_points_reward} onChange={e=>setFoundersTiers(old=>old.map(x=>x.tier_key===tier.tier_key?{...x,byt_points_reward:Number(e.target.value)}:x))}/></label>
                <label><input type="checkbox" checked={Boolean(tier.enabled)} onChange={e=>setFoundersTiers(old=>old.map(x=>x.tier_key===tier.tier_key?{...x,enabled:e.target.checked}:x))}/> Tier enabled</label>
              </section>)}
              <button className="integration-action" disabled={coreBusy} onClick={()=>void restartFoundersWhitelistTimer()}>{coreBusy?"Working…":"Restart 14-day whitelist timer"}</button>
              <button className="integration-action" disabled={coreBusy} onClick={()=>void saveFoundersCampaign()}>{coreBusy?"Saving…":"Save Founders campaign settings"}</button>
            </div></details>}
            <h3>Founders qualification reviews</h3>
            {!foundersReviews.filter(x=>x.status==="pending").length?<p className="muted">No Founders qualification requests are pending.</p>:foundersReviews.filter(x=>x.status==="pending").map((item:any)=><section className="review-item" key={item.id}>
              <strong>{item.display_name||item.username||item.telegram_id} · {item.tier_key.replaceAll("_"," ")}</strong>
              <p className="muted">Telegram ID: {item.telegram_id} · Submitted {new Date(item.created_at+"Z").toLocaleString()}</p>
              <label>Review reason<textarea value={reviewReasons[item.id]??""} onChange={e=>setReviewReasons(old=>({...old,[item.id]:e.target.value}))} placeholder="Reason required when rejecting."/></label>
              <div className="review-actions"><button disabled={reviewBusy===item.id} onClick={()=>void reviewFounder(item,"approve")}>Approve & credit tier reward</button><button className="secondary-button" disabled={reviewBusy===item.id||!(reviewReasons[item.id]??"").trim()} onClick={()=>void reviewFounder(item,"reject")}>Reject</button></div>
            </section>)}
            <button className="integration-action" onClick={()=>void exportFoundersEligible()}>Export Founders eligible list (CSV)</button>
            {notice&&<p className="success-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
          </article>
        )}
        {admin.role === "owner" && (
          <article data-admin-section="engagement" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">PHASE 5 · TASK CATALOGUE</p><h2>Create task</h2><p className="muted">Create a configurable task. Rewards are reduced once by the backend when credited.</p></div></div>
            <details className="admin-editor"><summary>Create a new task</summary><form onSubmit={createTask} className="core-setting-grid">
              <label>Task key<input required pattern="[a-z0-9_]{3,80}" value={taskDraft.taskKey} onChange={e=>setTaskDraft(old=>({...old,taskKey:e.target.value}))}/></label>
              <label>Category<select value={taskDraft.category} onChange={e=>setTaskDraft(old=>({...old,category:e.target.value}))}><option value="getting_started">Getting Started</option><option value="daily_engagement">Daily Engagement</option><option value="community">Community</option><option value="sharing">Sharing</option><option value="social">Social</option></select></label>
              <label>Title<input required maxLength={120} value={taskDraft.title} onChange={e=>setTaskDraft(old=>({...old,title:e.target.value}))}/></label>
              <label>Description<textarea required maxLength={1000} value={taskDraft.description} onChange={e=>setTaskDraft(old=>({...old,description:e.target.value}))}/></label>
              <label>Instructions<textarea required maxLength={2000} value={taskDraft.instructions} onChange={e=>setTaskDraft(old=>({...old,instructions:e.target.value}))}/></label>
              <label>TONBYT reward<input type="number" min="0" step="1" value={taskDraft.tonbytReward} onChange={e=>setTaskDraft(old=>({...old,tonbytReward:e.target.value}))}/></label>
              <label>BYT Points reward<input type="number" min="0" step="1" value={taskDraft.bytPointsReward} onChange={e=>setTaskDraft(old=>({...old,bytPointsReward:e.target.value}))}/></label>
              <label>Frequency<select value={taskDraft.frequency} onChange={e=>setTaskDraft(old=>({...old,frequency:e.target.value}))}><option value="once">One time</option><option value="daily">Daily</option><option value="repeatable">Repeatable</option></select></label>
              <label>Verification<select value={taskDraft.verificationMethod} onChange={e=>setTaskDraft(old=>({...old,verificationMethod:e.target.value}))}><option value="automatic">Automatic</option><option value="manual">Manual review</option><option value="tracked_link">Tracked link</option></select></label>
              {taskDraft.category==="social"&&<label>HTTPS destination<input type="url" required value={taskDraft.destinationUrl} onChange={e=>setTaskDraft(old=>({...old,destinationUrl:e.target.value}))}/></label>}
              <label>Starts at<input type="datetime-local" value={taskDraft.startsAt} onChange={e=>setTaskDraft(old=>({...old,startsAt:e.target.value}))}/></label>
              <label>Ends at<input type="datetime-local" value={taskDraft.endsAt} onChange={e=>setTaskDraft(old=>({...old,endsAt:e.target.value}))}/></label>
              <label>Participant limit<input type="number" min="1" step="1" value={taskDraft.participantLimit} onChange={e=>setTaskDraft(old=>({...old,participantLimit:e.target.value}))} placeholder="Unlimited"/></label>
              <label><input type="checkbox" checked={taskDraft.qualifyingForCore} onChange={e=>setTaskDraft(old=>({...old,qualifyingForCore:e.target.checked}))}/> Qualifying Core activity</label>
              <button className="integration-action" disabled={coreBusy||!taskDraft.title.trim()||!taskDraft.description.trim()||!taskDraft.instructions.trim()}>Create task</button>
            </form></details>
          </article>
        )}
        {admin.role === "owner" && (
          <article data-admin-section="engagement" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">PHASE 5 · TASK OPERATIONS</p><h2>Task catalogue management</h2><p className="muted">Pause, duplicate and archive tasks. Scheduling and participant limits are available through the task configuration API.</p></div><span className="count-pill">{adminTasks.length} tasks</span></div>
            <div className="review-queue">{adminTasks.map(item=><section className="review-item" key={item.id}><div className="panel-heading"><div><strong>{item.title}</strong><p className="muted">{item.task_key} · {item.participation_count} participations{item.participant_limit? " / "+item.participant_limit+" limit":""}</p></div><span className={item.archived_at?"status status-pending":item.enabled?"status status-complete":"status status-pending"}>{item.archived_at?"ARCHIVED":item.enabled?"ACTIVE":"PAUSED"}</span></div>{!item.archived_at&&<details className="admin-editor task-editor"><summary>Edit task & schedule</summary><div className="core-setting-grid">
              <label>Task title<input value={taskEditDrafts[item.id]?.title??item.title} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:e.target.value,description:old[item.id]?.description??item.description,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:old[item.id]?.frequency??item.frequency,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}/></label>
              <label>Description<textarea value={taskEditDrafts[item.id]?.description??item.description} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:e.target.value,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:old[item.id]?.frequency??item.frequency,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}/></label>
              <label>Instructions<textarea value={taskEditDrafts[item.id]?.instructions??item.instructions} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,instructions:e.target.value,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:old[item.id]?.frequency??item.frequency,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}/></label>
              <label>TONBYT<input type="number" min="0" value={taskEditDrafts[item.id]?.tonbytReward??String(item.tonbyt_reward)} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:e.target.value,bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:old[item.id]?.frequency??item.frequency,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}/></label>
              <label>BYT Points<input type="number" min="0" value={taskEditDrafts[item.id]?.bytPointsReward??String(item.byt_points_reward)} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:e.target.value,frequency:old[item.id]?.frequency??item.frequency,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}/></label>
              <label>Frequency<select value={taskEditDrafts[item.id]?.frequency??item.frequency} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:e.target.value,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}><option value="once">One time</option><option value="daily">Daily</option><option value="repeatable">Repeatable</option></select></label>
              <label>Verification<select value={taskEditDrafts[item.id]?.verificationMethod??item.verification_method} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:old[item.id]?.frequency??item.frequency,verificationMethod:e.target.value,destinationUrl:old[item.id]?.destinationUrl??item.destination_url??""}}))}><option value="automatic">Automatic</option><option value="manual">Manual</option><option value="tracked_link">Tracked link</option></select></label>
              {item.category==="social"&&<label>Destination URL<input type="url" value={taskEditDrafts[item.id]?.destinationUrl??item.destination_url??""} onChange={e=>setTaskEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,instructions:old[item.id]?.instructions??item.instructions,tonbytReward:old[item.id]?.tonbytReward??String(item.tonbyt_reward),bytPointsReward:old[item.id]?.bytPointsReward??String(item.byt_points_reward),frequency:old[item.id]?.frequency??item.frequency,verificationMethod:old[item.id]?.verificationMethod??item.verification_method,destinationUrl:e.target.value}}))}/></label>}
              <button disabled={coreBusy} onClick={()=>void saveTaskEdits(item)}>Save task details</button>
            </div><div className="core-setting-grid">
              <label>Starts at<input type="datetime-local" value={(taskScheduleDrafts[item.id]?.startsAt??item.starts_at?.slice(0,16))??""} onChange={e=>setTaskScheduleDrafts(old=>({...old,[item.id]:{startsAt:e.target.value,endsAt:old[item.id]?.endsAt??item.ends_at?.slice(0,16)??"",participantLimit:old[item.id]?.participantLimit??item.participant_limit?.toString()??""}}))}/></label>
              <label>Ends at<input type="datetime-local" value={(taskScheduleDrafts[item.id]?.endsAt??item.ends_at?.slice(0,16))??""} onChange={e=>setTaskScheduleDrafts(old=>({...old,[item.id]:{startsAt:old[item.id]?.startsAt??item.starts_at?.slice(0,16)??"",endsAt:e.target.value,participantLimit:old[item.id]?.participantLimit??item.participant_limit?.toString()??""}}))}/></label>
              <label>Unique participant limit<input type="number" min="1" step="1" value={taskScheduleDrafts[item.id]?.participantLimit??item.participant_limit?.toString()??""} placeholder="Unlimited" onChange={e=>setTaskScheduleDrafts(old=>({...old,[item.id]:{startsAt:old[item.id]?.startsAt??item.starts_at?.slice(0,16)??"",endsAt:old[item.id]?.endsAt??item.ends_at?.slice(0,16)??"",participantLimit:e.target.value}}))}/></label>
              <button disabled={coreBusy} onClick={()=>void saveTaskSchedule(item)}>Save schedule</button>
            </div></details>}
            <div className="review-actions">{!item.archived_at&&<><button disabled={coreBusy} onClick={()=>void changeTaskState(item,"toggle")}>{item.enabled?"Pause":"Enable"}</button><button className="secondary-button" disabled={coreBusy} onClick={()=>void changeTaskState(item,"duplicate")}>Duplicate</button><button className="secondary-button" disabled={coreBusy} onClick={()=>void changeTaskState(item,"archive")}>Archive</button></>}</div></section>)}</div>
            {notice&&<p className="success-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
          </article>
        )}
        {admin.role === "owner" && taskAnalytics && (
          <article data-admin-section="engagement" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">PHASE 5 · PERFORMANCE</p><h2>Task & challenge analytics</h2><p className="muted">Server-side participation, submission and reward-credit totals.</p></div></div>
            <div className="table-wrap"><table><thead><tr><th>TASK</th><th>SUBMISSIONS</th><th>REWARDED</th></tr></thead><tbody>{taskAnalytics.tasks.map(row=><tr key={row.task_key}><td>{row.title}</td><td>{row.submissions}</td><td>{row.rewarded}</td></tr>)}</tbody></table></div>
            <div className="review-queue">{taskAnalytics.statuses.map(row=><div className="participation-detail" key={row.status}><span>{row.status.replaceAll("_"," ")}</span><strong>{row.count}</strong></div>)}</div>
            <h3>Challenge completions</h3>
            {taskAnalytics.challenges.map(row=><div className="participation-detail" key={row.title}><span>{row.title} · {row.challenge_type.replaceAll("_"," ")}</span><strong>{row.participants} claimed</strong></div>)}
          </article>
        )}
        {admin.role === "owner" && (
          <article data-admin-section="engagement" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">PHASE 5 · SPECIAL CAMPAIGNS</p><h2>Challenge management</h2><p className="muted">Create date-bounded challenges with server-verified objectives. Rewards follow the master blueprint.</p></div><span className="count-pill">{challenges.length} campaigns</span></div>
            <details className="admin-editor"><summary>Create a new challenge</summary><form onSubmit={createChallenge} className="core-setting-grid">
              <label>Challenge title<input required maxLength={120} value={challengeDraft.title} onChange={e=>setChallengeDraft(old=>({...old,title:e.target.value}))}/></label>
              <label>Challenge type<select value={challengeDraft.challengeType} onChange={e=>setChallengeDraft(old=>({...old,challengeType:e.target.value}))}><option value="weekly">Weekly · 475 + 95</option><option value="monthly">Monthly · 950 + 285</option><option value="seasonal">Seasonal · 713 + 190</option><option value="limited_time">Limited-time · 285 + 48</option><option value="founding_member">Founding-member · 950 + 285</option></select></label>
              <label>Description<textarea required maxLength={1000} value={challengeDraft.description} onChange={e=>setChallengeDraft(old=>({...old,description:e.target.value}))}/></label>
              <label>Starts<input type="datetime-local" required value={challengeDraft.startsAt} onChange={e=>setChallengeDraft(old=>({...old,startsAt:e.target.value}))}/></label>
              <label>Ends<input type="datetime-local" required value={challengeDraft.endsAt} onChange={e=>setChallengeDraft(old=>({...old,endsAt:e.target.value}))}/></label>
              <label>Verified objective<select value={challengeDraft.eventType} onChange={e=>setChallengeDraft(old=>({...old,eventType:e.target.value}))}><option value="task_completed">Qualifying task completions</option><option value="checkin_completed">Daily check-ins</option><option value="core_cycle_collected">Core collections</option></select></label>
              <label>Objective title<input required value={challengeDraft.objectiveTitle} onChange={e=>setChallengeDraft(old=>({...old,objectiveTitle:e.target.value}))}/></label>
              <label>Objective description<input required value={challengeDraft.objectiveDescription} onChange={e=>setChallengeDraft(old=>({...old,objectiveDescription:e.target.value}))}/></label>
              <label>Required verified events<input type="number" min="1" max="1000" required value={challengeDraft.requiredCount} onChange={e=>setChallengeDraft(old=>({...old,requiredCount:e.target.value}))}/></label>
              <label>Objective 2 title<input required value={challengeDraft.objective2Title} onChange={e=>setChallengeDraft(old=>({...old,objective2Title:e.target.value}))}/></label>
              <label>Objective 2 description<input required value={challengeDraft.objective2Description} onChange={e=>setChallengeDraft(old=>({...old,objective2Description:e.target.value}))}/></label>
              <label>Objective 2 event<select value={challengeDraft.eventType2} onChange={e=>setChallengeDraft(old=>({...old,eventType2:e.target.value}))}><option value="task_completed">Qualifying tasks</option><option value="checkin_completed">Daily check-ins</option><option value="core_cycle_collected">Core collections</option></select></label>
              <label>Objective 2 target<input type="number" min="1" max="1000" required value={challengeDraft.requiredCount2} onChange={e=>setChallengeDraft(old=>({...old,requiredCount2:e.target.value}))}/></label>
              <label>Objective 3 title<input required value={challengeDraft.objective3Title} onChange={e=>setChallengeDraft(old=>({...old,objective3Title:e.target.value}))}/></label>
              <label>Objective 3 description<input required value={challengeDraft.objective3Description} onChange={e=>setChallengeDraft(old=>({...old,objective3Description:e.target.value}))}/></label>
              <label>Objective 3 event<select value={challengeDraft.eventType3} onChange={e=>setChallengeDraft(old=>({...old,eventType3:e.target.value}))}><option value="task_completed">Qualifying tasks</option><option value="checkin_completed">Daily check-ins</option><option value="core_cycle_collected">Core collections</option></select></label>
              <label>Objective 3 target<input type="number" min="1" max="1000" required value={challengeDraft.requiredCount3} onChange={e=>setChallengeDraft(old=>({...old,requiredCount3:e.target.value}))}/></label>
              <label><input type="checkbox" checked={challengeDraft.featured} onChange={e=>setChallengeDraft(old=>({...old,featured:e.target.checked}))}/> Feature this challenge</label>
              <button className="integration-action" disabled={coreBusy||!challengeDraft.title.trim()||!challengeDraft.description.trim()||Number(challengeDraft.requiredCount)<1}>Create challenge</button>
            </form></details>
            <div className="review-queue">{challenges.map(item=><section className="review-item" key={item.id}><div className="panel-heading"><div><strong>{item.title}</strong><p className="muted">{item.challenge_type.replaceAll("_"," ")} · {item.objective_count} objectives · {item.participant_count} completions</p></div><span className={item.enabled?"status status-complete":"status status-pending"}>{item.enabled?"ENABLED":"PAUSED"}</span></div>
            <details className="admin-editor"><summary>Edit challenge</summary><div className="core-setting-grid">
              <label>Challenge title<input value={challengeEditDrafts[item.id]?.title??item.title} onChange={e=>setChallengeEditDrafts(old=>({...old,[item.id]:{title:e.target.value,description:old[item.id]?.description??item.description,startsAt:old[item.id]?.startsAt??item.starts_at.slice(0,16),endsAt:old[item.id]?.endsAt??item.ends_at.slice(0,16)}}))}/></label>
              <label>Description<textarea value={challengeEditDrafts[item.id]?.description??item.description} onChange={e=>setChallengeEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:e.target.value,startsAt:old[item.id]?.startsAt??item.starts_at.slice(0,16),endsAt:old[item.id]?.endsAt??item.ends_at.slice(0,16)}}))}/></label>
              <label>Starts<input type="datetime-local" value={challengeEditDrafts[item.id]?.startsAt??item.starts_at.slice(0,16)} onChange={e=>setChallengeEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,startsAt:e.target.value,endsAt:old[item.id]?.endsAt??item.ends_at.slice(0,16)}}))}/></label>
              <label>Ends<input type="datetime-local" value={challengeEditDrafts[item.id]?.endsAt??item.ends_at.slice(0,16)} onChange={e=>setChallengeEditDrafts(old=>({...old,[item.id]:{title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,startsAt:old[item.id]?.startsAt??item.starts_at.slice(0,16),endsAt:e.target.value}}))}/></label>
              <button disabled={coreBusy} onClick={()=>void saveChallengeEdits(item)}>Save challenge details</button>
            </div></details>
            <div className="review-actions"><button disabled={coreBusy} onClick={()=>void updateChallenge(item,item.enabled!==1)}>{item.enabled?"Pause":"Activate"}</button><button className="secondary-button" disabled={coreBusy||item.featured===1} onClick={()=>void updateChallenge(item,item.enabled===1,true)}>Feature</button><button className="secondary-button" disabled={coreBusy} onClick={()=>void duplicateChallenge(item)}>Duplicate</button><button className="secondary-button" disabled={coreBusy||!item.enabled} onClick={()=>void archiveChallenge(item)}>Archive</button></div></section>)}</div>
            {notice&&<p className="success-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
          </article>
        )}
        {admin.role === "owner" && (
          <article data-admin-section="engagement" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">COMMUNITY & SOCIAL</p><h2>Social task destinations</h2><p className="muted">Add the official links when they are ready. A social task stays hidden from members until a valid destination is saved and enabled. External follows are reviewed manually; TONBYT will not pretend it can verify them automatically.</p></div></div>
            <details className="admin-editor"><summary>Edit social destinations</summary><div className="core-setting-grid">
              {socialTasks.map(item=><label key={item.setting_key}>{item.display_name}<div className="core-setting-input"><input type="url" value={item.destination_url??""} placeholder="https://…" onChange={e=>setSocialTasks(old=>old.map(row=>row.setting_key===item.setting_key?{...row,destination_url:e.target.value}:row))}/><button disabled={coreBusy||!item.destination_url?.trim()} onClick={()=>void saveSocialTask(item,true)}>Save & enable</button>{item.enabled===1&&<button className="secondary-button" disabled={coreBusy} onClick={()=>void saveSocialTask(item,false)}>Disable</button>}</div><small>{item.enabled===1?"Enabled":"Not active — link required"}</small></label>)}
            </div></details>
            {notice&&<p className="success-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
          </article>
        )}
        {admin.role === "owner" && (
          <article data-admin-section="rewards" className="panel">
            <div className="panel-heading"><div><p className="eyebrow">TONBYT CORE</p><h2>Core configuration</h2><p className="muted">Set Auto-Claim prices, boost durations and the final check-in reward schedule. Values are the actual credited amounts; the blueprint’s 5% reduction is already applied.</p></div></div>
            <details className="admin-editor"><summary>Edit Core configuration</summary><div className="core-setting-grid">
              {[
                ["auto_claim_price_1_day","Auto-Claim · 1 day"],["auto_claim_price_2_day","Auto-Claim · 2 days"],
                ["auto_claim_price_3_day","Auto-Claim · 3 days"],["auto_claim_price_4_day","Auto-Claim · 4 days"],
                ["core_boost_standard_duration_hours","Standard boost · hours"],["core_boost_strong_duration_hours","Strong boost · hours"],
                ["core_boost_special_event_duration_hours","Special event boost · hours"],
                ...Array.from({length:7},(_,i)=>[[`checkin_day_${i+1}_tonbyt`,`Check-in day ${i+1} · TONBYT`],[`checkin_day_${i+1}_byt_points`,`Check-in day ${i+1} · BYT Points`]]).flat(),
                ["checkin_milestone_14_tonbyt","Day 14 milestone · TONBYT"],["checkin_milestone_14_byt_points","Day 14 milestone · BYT Points"],["checkin_milestone_30_tonbyt","Day 30 milestone · TONBYT"],["checkin_milestone_30_byt_points","Day 30 milestone · BYT Points"]
              ].map(([key,label])=><label key={key}>{label}<div className="core-setting-input"><input type="number" min={key.startsWith("checkin_")?"0":"1"} step="1" value={coreSettings[key]??""} placeholder="Not configured" onChange={e=>setCoreSettings(old=>({...old,[key]:e.target.value}))}/><button disabled={coreBusy||coreSettings[key]===undefined||coreSettings[key]===""||!Number.isInteger(Number(coreSettings[key]))||Number(coreSettings[key])<0} onClick={()=>void saveCoreSetting(key)}>Save</button></div></label>)}
            </div>
            <div className="core-boost-grant">
              <h3>Grant a Core boost</h3>
              <label>User ID<input value={boostUserId} onChange={e=>setBoostUserId(e.target.value)} placeholder="Paste the user's internal ID"/></label>
              <label>Boost type<select value={boostType} onChange={e=>setBoostType(e.target.value)}><option value="standard">Standard · +10%</option><option value="strong">Strong · +20%</option><option value="special_event">Special event · +30%</option></select></label>
              <button className="integration-action" disabled={coreBusy||!boostUserId.trim()} onClick={()=>void grantBoost()}>Grant boost</button>
              {lastBoostId && <button className="integration-action" disabled={coreBusy} onClick={()=>void revokeBoost()}>Revoke latest boost</button>}
            </div></details>
            {notice && <p className="success-notice" role="status">{notice}</p>}
            {error && <p className="error" role="alert">{error}</p>}
          </article>
        )}
        <article data-admin-section="community" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">COMMUNITY</p><h2>Recent users</h2><p className="muted">Latest Telegram accounts connected to TONBYT.</p></div><span className="count-pill">{users.length} shown</span></div>
          <div className="table-wrap"><table><thead><tr><th>USER</th><th>TELEGRAM</th><th>ONBOARDING</th><th>JOINED</th><th>DETAILS</th></tr></thead><tbody>
            {users.map((user) => <tr key={user.id}><td><div className="user-cell"><span className="table-avatar">{(user.display_name || user.first_name).slice(0, 1).toUpperCase()}</span><strong>{user.display_name || user.first_name}</strong></div></td><td>{user.username ? "@" + user.username : "—"}</td><td><span className={user.onboarding_completed_at ? "status status-complete" : "status status-pending"}><i />{user.onboarding_completed_at ? "Complete" : "Pending"}</span></td><td>{new Date(user.created_at + "Z").toLocaleDateString()}</td><td><button className="secondary-button" onClick={()=>void openUserDetail(user.id)}>View</button></td></tr>)}
            {!users.length && <tr><td className="empty-state" colSpan={5}>No users have connected yet.</td></tr>}
          </tbody></table></div>
        </article>

        {["owner","admin","support"].includes(admin.role)&&<article data-admin-section="trust" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">AUTOMATED · REVIEW ONLY</p><h2>Risk signals</h2><p className="muted">Signals flag patterns for human review. They are not fraud findings and never trigger automatic penalties.</p></div>{["owner","admin"].includes(admin.role)&&<button className="integration-action" onClick={()=>void scanRiskSignals()}>Run signal scan</button>}</div>
          {!riskSignals.length?<p className="muted">No open automated risk signals.</p>:<div className="review-queue">{riskSignals.map((item:any)=><section className="review-item" key={item.id}><div className="panel-heading"><div><strong>{item.signal_type.replaceAll("_"," ")} · {item.first_name??item.subject_id}</strong><p className="muted">{item.details}</p><small>{item.created_at}</small></div><span className="status status-pending">{item.severity.toUpperCase()}</span></div><div className="review-actions"><button onClick={()=>void resolveRiskSignal(item,"reviewed")}>Mark reviewed</button><button className="secondary-button" onClick={()=>void resolveRiskSignal(item,"dismissed")}>Dismiss signal</button></div></section>)}</div>}
        </article>}
        <article data-admin-section="reports" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">ACQUISITION · GROWTH TRACKING</p><h2>Onboarding & whitelist conversion</h2><p className="muted">Live account totals and members who have completed every Founding Whitelist requirement.</p></div><button className="integration-action" onClick={()=>void fetch(API+"/api/admin/acquisition/overview",{headers:{Authorization:"Bearer "+token}}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to refresh acquisition data.");setAcquisitionOverview(data);setNotice("Acquisition data refreshed.");}).catch(cause=>setError(cause instanceof Error?cause.message:"Unable to refresh acquisition data."))}>Refresh data</button></div>
          <div className="metrics">
            <div className="metric"><div className="metric-top"><span>Telegram accounts</span></div><strong>{acquisitionOverview?.users?.total??"—"}</strong><small>Accounts registered with TONBYT</small></div>
            <div className="metric"><div className="metric-top"><span>Onboarding completed</span></div><strong>{acquisitionOverview?.users?.onboarded??"—"}</strong><small>Completed onboarding separately</small></div>
            <div className="metric"><div className="metric-top"><span>Whitelist qualified</span></div><strong>{acquisitionOverview?.waitlist?.qualified??"—"}</strong><small>All mandatory checks and tier referral threshold met</small></div>
            <div className="metric"><div className="metric-top"><span>Approved</span></div><strong>{acquisitionOverview?.waitlist?.approved??"—"}</strong><small>{acquisitionOverview?.waitlist?.pending??0} pending review · {acquisitionOverview?.waitlist?.applicants??0} applications</small></div>
          </div>
          <h3>Founding Whitelist · Member progress</h3>
          <p className="muted">All registered members are shown here. Qualification requires identity discovery, official-channel verification, a verified TON wallet task and at least 3 qualified direct referrals. Review approval is tracked separately.</p>
          <div className="table-wrap"><table><thead><tr><th>MEMBER</th><th>TELEGRAM</th><th>IDENTITY</th><th>CHANNEL</th><th>TON WALLET</th><th>QUALIFIED REFERRALS</th><th>QUALIFICATION</th><th>REVIEW</th></tr></thead><tbody>
            {(acquisitionOverview?.waitlist?.users??[]).map((item:any)=><tr key={item.id}><td>{item.display_name||[item.first_name,item.last_name].filter(Boolean).join(" ")||"Member"}</td><td>{item.username?"@"+item.username:item.telegram_id}</td><td>{item.identity_complete?"✓":"—"}</td><td>{item.channel_complete?"✓":"—"}</td><td>{item.wallet_complete?"✓":"—"}</td><td>{item.qualified_referrals} / {item.qualified_referrals_required??3}</td><td><span className={item.is_qualified?"status status-complete":"status status-pending"}>{item.is_qualified?"QUALIFIED":"IN PROGRESS"}</span></td><td><span className={item.review_status==="approved"?"status status-complete":item.review_status==="pending"?"status status-pending":"status"}>{item.review_status?item.review_status.replaceAll("_"," ").toUpperCase():item.is_qualified?"NOT SUBMITTED":"—"}</span></td></tr>)}
            {!(acquisitionOverview?.waitlist?.users??[]).length&&<tr><td colSpan={8}>No registered members found.</td></tr>}
          </tbody></table></div>
        </article>
        <article data-admin-section="reports" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">REFERRAL PERFORMANCE · GROWTH TRACKING</p><h2>Top referral contributors</h2><p className="muted">Ranked by qualified referrals, then joined referrals and total invitations. Counts show referral quality, not just link clicks.</p></div></div>
          <div className="metrics">
            <div className="metric"><div className="metric-top"><span>Invitations tracked</span></div><strong>{acquisitionOverview?.referrals?.totals?.invitations??"—"}</strong><small>Unique attributed invitation records</small></div>
            <div className="metric"><div className="metric-top"><span>Joined</span></div><strong>{acquisitionOverview?.referrals?.totals?.joined??"—"}</strong><small>Attribution attached to a TONBYT account</small></div>
            <div className="metric"><div className="metric-top"><span>Qualified</span></div><strong>{acquisitionOverview?.referrals?.totals?.qualified??"—"}</strong><small>Identity discovery completed</small></div>
            <div className="metric"><div className="metric-top"><span>Active referrals</span></div><strong>{acquisitionOverview?.referrals?.totals?.active??"—"}</strong><small>Returned and completed qualifying activity</small></div>
          </div>
          <div className="table-wrap"><table><thead><tr><th>RANK</th><th>REFERRER</th><th>TELEGRAM</th><th>INVITATIONS</th><th>JOINED</th><th>QUALIFIED</th><th>ACTIVATED</th><th>ACTIVE</th></tr></thead><tbody>
            {(acquisitionOverview?.referrals?.topReferrers??[]).map((item:any,index:number)=><tr key={item.user_id}><td>{index+1}</td><td>{item.display_name||[item.first_name,item.last_name].filter(Boolean).join(" ")||"Member"}</td><td>{item.username?"@"+item.username:item.telegram_id}</td><td>{item.invitations}</td><td>{item.joined}</td><td>{item.qualified}</td><td>{item.activated}</td><td>{item.active}</td></tr>)}
            {!(acquisitionOverview?.referrals?.topReferrers??[]).length&&<tr><td colSpan={8}>No tracked referral activity yet.</td></tr>}
          </tbody></table></div>
        </article>
        <article data-admin-section="reports" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">GROWTH INTELLIGENCE</p><h2>Acquisition & retention performance</h2><p className="muted">Track first-touch sources through onboarding, identity discovery, Core activation and seven-day return activity.</p></div><button className="integration-action" onClick={()=>void fetch(API+"/api/admin/growth-intelligence",{headers:{Authorization:"Bearer "+token}}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to refresh growth intelligence.");setGrowthIntelligence(data);setNotice("Growth intelligence refreshed.");}).catch(cause=>setError(cause instanceof Error?cause.message:"Unable to refresh growth intelligence."))}>Refresh growth data</button></div>
          <section className="visitor-analytics campaign-link-generator">
            <div className="panel-heading"><div><p className="eyebrow">CAMPAIGN TOOLS</p><h3>Campaign link generator</h3><p className="muted">Create a unique TONBYT Mini App link for each platform and campaign. Use a different campaign name for each post or promotion you want to compare.</p></div></div>
            <div className="core-setting-grid">
              <label>Promotion source<select value={campaignLinkSource} onChange={e=>{setCampaignLinkSource(e.target.value);setGeneratedCampaignLink("");}}><option value="telegram">Telegram</option><option value="whatsapp">WhatsApp</option><option value="youtube">YouTube</option><option value="tiktok">TikTok</option><option value="instagram">Instagram</option><option value="twitter">X</option><option value="website">Website</option><option value="partner">Partner</option></select></label>
              <label>Campaign / post name<input maxLength={80} value={campaignLinkName} onChange={e=>{setCampaignLinkName(e.target.value);setGeneratedCampaignLink("");}} placeholder="e.g. December launch video"/></label>
            </div>
            <div className="review-actions"><button className="integration-action" disabled={campaignLinkName.trim().length<2} onClick={()=>{const slug=campaignLinkName.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60).replace(/-+$/g,"");if(slug.length<2){setError("Use at least two letters or numbers in the campaign name.");return;}const param="source-"+campaignLinkSource+"-campaign-"+slug;setGeneratedCampaignLink("https://t.me/Tonbytbot?startapp="+param);setError("");setNotice("Campaign link generated. Copy it into the matching promotion.");}}>Generate tracking link</button></div>
            {generatedCampaignLink&&<div className="broadcast-upload-info"><div><strong>Your tracking link</strong><p className="muted">{generatedCampaignLink}</p><small className="muted">Source: {campaignLinkSource} · Campaign: {campaignLinkName.trim()}</small></div><button type="button" className="secondary-button" onClick={()=>{void navigator.clipboard.writeText(generatedCampaignLink).then(()=>setNotice("Campaign link copied.")).catch(()=>setError("Copy was blocked by the browser. Select and copy the link manually."));}}>Copy link</button></div>}
            <p className="muted">Each link opens TONBYT inside Telegram. The source and campaign are attached when a new user registers. Existing users are not reassigned to a new first-touch source. The dashboard records attributed registrations and campaign opens after Telegram authentication; anonymous link clicks are not counted yet.</p>
          </section>
          <div className="metrics">
            <div className="metric metric-primary"><div className="metric-top"><span>Registered users</span></div><strong>{growthIntelligence?.funnel?.registered??"—"}</strong><small>All registered Telegram accounts</small></div>
            <div className="metric"><div className="metric-top"><span>Onboarded</span></div><strong>{growthIntelligence?.funnel?.onboarded??"—"}</strong><small>Completed onboarding</small></div>
            <div className="metric"><div className="metric-top"><span>7-day retained</span></div><strong>{growthIntelligence?.retention?.retainedUsers??"—"}</strong><small>{growthIntelligence?.retention?.rate??0}% of {growthIntelligence?.retention?.matureUsers??0} mature accounts</small></div>
          </div>
          <p className="muted">Retention definition: a user completed a qualifying activity between day 7 and before day 14 after registration. Newer accounts are excluded until their cohort matures.</p>
          <h3>First-touch acquisition sources</h3>
          <div className="table-wrap"><table><thead><tr><th>SOURCE</th><th>MEDIUM</th><th>CAMPAIGN</th><th>REGISTRATIONS</th><th>ONBOARDED</th><th>IDENTITY</th><th>CORE</th><th>DAY 7 RETURN</th></tr></thead><tbody>
            {(growthIntelligence?.sources??[]).map((item:any,index:number)=><tr key={item.source+"-"+item.medium+"-"+item.campaign+"-"+index}><td>{item.source}</td><td>{item.medium}</td><td>{item.campaign}</td><td>{item.registrations}</td><td>{item.onboarded} ({item.registrations?Math.round(item.onboarded/item.registrations*100):0}%)</td><td>{item.identity_discovered}</td><td>{item.core_activated}</td><td>{item.retained_day_7_to_14} / {item.mature_users}</td></tr>)}
            {!(growthIntelligence?.sources??[]).length&&<tr><td colSpan={8}>No acquisition records yet.</td></tr>}
          </tbody></table></div>
          <h3>Tracked campaign opens</h3>
          <div className="table-wrap"><table><thead><tr><th>SOURCE</th><th>MEDIUM</th><th>CAMPAIGN</th><th>OPENS</th><th>UNIQUE USERS</th></tr></thead><tbody>
            {(growthIntelligence?.campaigns??[]).map((item:any,index:number)=><tr key={item.campaign+"-"+index}><td>{item.source}</td><td>{item.medium}</td><td>{item.campaign}</td><td>{item.opens}</td><td>{item.unique_users}</td></tr>)}
            {!(growthIntelligence?.campaigns??[]).length&&<tr><td colSpan={5}>No tagged campaign opens yet. Use a tagged Telegram Mini App link to begin tracking.</td></tr>}
          </tbody></table></div>
          <h3>Referral reward cost</h3>
          <div className="table-wrap"><table><thead><tr><th>CURRENCY</th><th>REWARD ENTRIES</th><th>TOTAL ISSUED</th></tr></thead><tbody>
            {(growthIntelligence?.referralRewardCost??[]).map((item:any)=><tr key={item.currency}><td>{item.currency}</td><td>{item.entries}</td><td>{Number(item.amount??0).toLocaleString()}</td></tr>)}
            {!(growthIntelligence?.referralRewardCost??[]).length&&<tr><td colSpan={3}>No referral rewards recorded.</td></tr>}
          </tbody></table></div>
          <h3>GRAM reward cost by campaign</h3>
          <div className="table-wrap"><table><thead><tr><th>CAMPAIGN</th><th>REWARD TYPE</th><th>ENTRIES</th><th>GRAM ISSUED</th></tr></thead><tbody>
            {(growthIntelligence?.gramRewardCost??[]).map((item:any,index:number)=><tr key={item.campaign_key+"-"+item.reward_type+"-"+index}><td>{item.campaign_key}</td><td>{item.reward_type}</td><td>{item.entries}</td><td>{Number(item.amount??0).toLocaleString(undefined,{maximumFractionDigits:9})}</td></tr>)}
            {!(growthIntelligence?.gramRewardCost??[]).length&&<tr><td colSpan={4}>No GRAM reward entries recorded.</td></tr>}
          </tbody></table></div>
          <p className="muted">Historical users are marked legacy_unattributed because their original campaign source cannot be reconstructed. New Telegram campaign links using startapp=gram-contest or campaign-&lt;name&gt; will be tracked going forward. Referral deep links are attributed separately as referral traffic.</p>
        </article>
        <article data-admin-section="reports" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">PHASE 8 · PLATFORM OPERATIONS</p><h2>Operational analytics</h2><p className="muted">Aggregated figures from the server-side ledgers and feature records.</p></div>{["owner","admin"].includes(admin.role)&&<button className="integration-action" onClick={()=>void exportUsers()}>Export users CSV</button>}</div>
          <div className="core-setting-grid">
            <label>From date<input type="date" value={analyticsFrom} max={analyticsTo} onChange={e=>setAnalyticsFrom(e.target.value)}/></label>
            <label>To date<input type="date" value={analyticsTo} min={analyticsFrom} onChange={e=>setAnalyticsTo(e.target.value)}/></label>
            <div className="review-actions"><button className="integration-action" onClick={()=>void refreshAnalytics()}>Apply date range</button><button className="secondary-button" onClick={exportAnalytics} disabled={!adminAnalytics}>Export analytics CSV</button></div>
          </div>
          <div className="metrics">
            <div className="metric"><div className="metric-top"><span>Onboarded users</span></div><strong>{adminAnalytics?.users?.onboarded??"—"}</strong><small>Of {adminAnalytics?.users?.total??"—"} total accounts</small></div>
            <div className="metric"><div className="metric-top"><span>Task submissions</span></div><strong>{adminAnalytics?.tasks?.submissions??"—"}</strong><small>{adminAnalytics?.tasks?.rewarded??0} rewarded</small></div>
            <div className="metric"><div className="metric-top"><span>Qualified referrals</span></div><strong>{adminAnalytics?.referrals?.qualified??"—"}</strong><small>Of {adminAnalytics?.referrals?.total??"—"} attributed</small></div>
            <div className="metric"><div className="metric-top"><span>Vault openings</span></div><strong>{adminAnalytics?.vaults?.openings??"—"}</strong><small>{adminAnalytics?.vaults?.points_spent??0} BYT Points spent</small></div>
          </div>
          <div className="table-wrap"><table><thead><tr><th>REWARD CURRENCY</th><th>ISSUED</th><th>LEDGER ENTRIES</th></tr></thead><tbody>{(adminAnalytics?.rewards??[]).map((x:any)=><tr key={x.currency}><td>{x.currency}</td><td>{x.amount??0}</td><td>{x.entries??0}</td></tr>)}</tbody></table></div>
          {["owner","admin"].includes(admin.role)&&<section className="visitor-analytics">
            <div className="panel-heading"><div><p className="eyebrow">AUDIENCE INTELLIGENCE · OWNER & ADMIN</p><h2>Visitor locations & devices</h2><p className="muted">Country is estimated from Cloudflare network metadata. Device and browser details are broad categories; no raw IP address or GPS coordinates are stored.</p></div></div>
            <div className="metrics visitor-metrics"><div className="metric"><div className="metric-top"><span>Recorded visits</span></div><strong>{adminAnalytics?.traffic?.visits??0}</strong><small>Deduplicated by user, day and device profile</small></div><div className="metric"><div className="metric-top"><span>Unique visitors</span></div><strong>{adminAnalytics?.traffic?.uniqueUsers??0}</strong><small>Across the selected date range</small></div></div>
            <div className="visitor-tables">
              <div className="table-wrap"><h3>Visitors by country</h3><table><thead><tr><th>COUNTRY</th><th>VISITORS</th><th>VISITS</th></tr></thead><tbody>{(adminAnalytics?.traffic?.countries??[]).map((x:any)=><tr key={x.country_code}><td>{x.country_code==="ZZ"?"Unresolved":new Intl.DisplayNames(undefined,{type:"region"}).of(x.country_code)??x.country_code}</td><td>{x.users}</td><td>{x.visits}</td></tr>)}{!(adminAnalytics?.traffic?.countries??[]).length&&<tr><td colSpan={3}>No visitor data recorded in this date range yet.</td></tr>}</tbody></table></div>
              <div className="table-wrap"><h3>Devices & operating systems</h3><table><thead><tr><th>DEVICE</th><th>VISITS</th></tr></thead><tbody>{(adminAnalytics?.traffic?.devices??[]).map((x:any)=><tr key={x.device_type}><td>{x.device_type}</td><td>{x.visits}</td></tr>)}{(adminAnalytics?.traffic?.operatingSystems??[]).map((x:any)=><tr key={x.operating_system}><td>{x.operating_system}</td><td>{x.visits}</td></tr>)}</tbody></table></div>
              <div className="table-wrap"><h3>Browsers & languages</h3><table><thead><tr><th>BROWSER / LANGUAGE</th><th>VISITS</th></tr></thead><tbody>{(adminAnalytics?.traffic?.browsers??[]).map((x:any)=><tr key={x.browser}><td>{x.browser}</td><td>{x.visits}</td></tr>)}{(adminAnalytics?.traffic?.languages??[]).map((x:any)=><tr key={x.language_code}><td>{x.language_code?.toUpperCase()}</td><td>{x.visits}</td></tr>)}</tbody></table></div>
              <div className="table-wrap"><h3>Referring websites</h3><table><thead><tr><th>SOURCE HOST</th><th>VISITS</th></tr></thead><tbody>{(adminAnalytics?.traffic?.referrers??[]).map((x:any)=><tr key={x.referrer_host}><td>{x.referrer_host}</td><td>{x.visits}</td></tr>)}{!(adminAnalytics?.traffic?.referrers??[]).length&&<tr><td colSpan={2}>No referrer data available.</td></tr>}</tbody></table></div>
            </div>
            <p className="visitor-privacy-note">Analytics retention: 12 months. IP addresses are not saved. Country may be unavailable for some network connections.</p>
          </section>}
        </article>
        {admin.role==="owner"&&<article data-admin-section="trust" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">OWNER ONLY · EMERGENCY MANAGEMENT</p><h2>Platform controls</h2><p className="muted">Pause member actions immediately. Every change requires a reason and is written to configuration history. Vault legal approval remains a separate mandatory gate.</p></div></div>
          <div className="review-queue">{platformControls.map((item:any)=><section className="review-item" key={item.control_key}>
            <div className="panel-heading"><div><strong>{item.control_key.replaceAll("_"," ")}</strong><p className="muted">{item.description}</p></div><span className={item.enabled?"status status-complete":"status status-pending"}>{item.enabled?"ENABLED":"DISABLED"}</span></div>
            <details className="admin-editor"><summary>Change control</summary><label>Reason for next change<input value={controlReasons[item.control_key]??""} onChange={e=>setControlReasons(old=>({...old,[item.control_key]:e.target.value}))} placeholder="Why is this control changing?"/></label>
            <div className="review-actions"><button disabled={(controlReasons[item.control_key]??"").trim().length<5||Boolean(coreBusy)} onClick={()=>void updatePlatformControl(item.control_key,!Boolean(item.enabled))}>{item.enabled?"Disable":"Enable"} control</button></div></details>
          </section>)}</div>
        </article>}
        {["owner","admin","support"].includes(admin.role)&&<article data-admin-section="community" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">SUPPORT & TRUST</p><h2>Disputes and support cases</h2><p className="muted">Member-submitted cases with assignment, resolution notes and a complete audit trail.</p></div><span className="count-pill">{supportCases.length} open</span></div>
          {!supportCases.length?<p className="muted">No open support cases.</p>:<div className="review-queue">{supportCases.map((item:any)=><section className="review-item" key={item.id}><div className="panel-heading"><div><strong>{item.subject}</strong><p className="muted">{item.category} · {item.display_name||item.username||item.telegram_id} · {new Date(item.created_at+"Z").toLocaleString()}</p></div><span className="status status-pending">{item.status}</span></div><p className="review-evidence">{item.description}</p><div className="review-actions"><button onClick={()=>void updateSupportCase(item,"in_progress")}>Assign to me</button><button className="secondary-button" onClick={()=>void updateSupportCase(item,"resolved")}>Resolve</button><button className="secondary-button" onClick={()=>void updateSupportCase(item,"closed")}>Close</button></div></section>)}</div>}
        </article>}
        {["owner","admin","support"].includes(admin.role)&&<article data-admin-section="trust" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">FRAUD & RISK OPERATIONS</p><h2>Manual risk review queue</h2><p className="muted">Record and resolve suspected issues. A manual flag is not itself a finding of fraud or an automatic account penalty.</p></div><span className="count-pill">{riskReviews.length} open</span></div>
          <details className="admin-editor"><summary>Open a manual risk review</summary><div className="core-setting-grid"><label>Subject type<select value={riskDraft.subjectType} onChange={e=>setRiskDraft(old=>({...old,subjectType:e.target.value}))}><option value="user">User</option><option value="referral">Referral</option><option value="task_submission">Task submission</option><option value="reward">Reward</option></select></label><label>Subject ID<input value={riskDraft.subjectId} onChange={e=>setRiskDraft(old=>({...old,subjectId:e.target.value}))} placeholder="Internal record ID"/></label><label>Reason<input value={riskDraft.reason} onChange={e=>setRiskDraft(old=>({...old,reason:e.target.value}))} placeholder="Explain the signal or concern"/></label></div>
          <button className="integration-action" disabled={!riskDraft.subjectId.trim()||riskDraft.reason.trim().length<5} onClick={()=>void createRiskReview()}>Open risk review</button></details>
          {!riskReviews.length?<p className="muted">No open risk reviews.</p>:<div className="review-queue">{riskReviews.map((item:any)=><section className="review-item" key={item.id}><div className="panel-heading"><div><strong>{item.subject_type} · {item.subject_id}</strong><p className="muted">{item.reason} · opened by {item.created_by_email}</p></div><span className="status status-pending">OPEN</span></div><div className="review-actions"><button onClick={()=>void resolveRisk(item,"cleared")}>Clear review</button><button className="secondary-button" onClick={()=>void resolveRisk(item,"actioned")}>Mark actioned</button></div></section>)}</div>}
        </article>}
        {admin.role==="owner"&&<article data-admin-section="operations" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">OWNER ONLY · TELEGRAM CHANNEL</p><h2>Telegram broadcasts</h2><p className="muted">Prepare a reusable media-and-caption post, preview it, then publish one post directly to the official channel.</p></div><span className="count-pill">{channelBroadcasts.length} saved</span></div>
          <div className="broadcast-composer">
            <div className="core-setting-grid">
              <label>Template title<input maxLength={100} value={channelBroadcastDraft.title} onChange={e=>setChannelBroadcastDraft(old=>({...old,title:e.target.value}))}/></label>
              <label>Channel<input value={channelBroadcastDraft.targetChat} readOnly/></label>
              <label>Media type<select value={channelBroadcastDraft.mediaType} onChange={e=>setChannelBroadcastDraft(old=>({...old,mediaType:e.target.value}))}><option value="photo">Image</option><option value="animation">GIF / animation</option><option value="video">MP4 video</option></select></label>
              <div className="broadcast-upload-control"><strong>Upload media from your device</strong><input id="channel-broadcast-media" type="file" accept="*/*" aria-label="Choose image, GIF, video or document to upload" onChange={e=>{const file=e.target.files?.[0]??null;if(!file)return;if(file.size>25*1024*1024){setError("The selected file is larger than 25 MB.");e.currentTarget.value="";return;}setError("");setChannelBroadcastFile(file);setChannelBroadcastRemoveFile(false);setChannelBroadcastDraft(old=>({...old,mediaType:file.type==="image/gif"?"animation":file.type==="video/mp4"?"video":"photo",mediaUrl:""}));}}/><small className="muted">Tap “Choose file” to open your phone gallery or file manager. Images, GIFs, videos and documents up to 25 MB. The media is saved with this draft in this browser.</small></div>
              <label>Or use a media URL<input value={channelBroadcastDraft.mediaUrl} onChange={e=>{setChannelBroadcastDraft(old=>({...old,mediaUrl:e.target.value}));if(e.target.value)setChannelBroadcastFile(null);}} placeholder="https://…"/></label>
              {channelBroadcastFile&&<div className="broadcast-upload-info"><strong>{channelBroadcastFile.name}</strong><span>{(channelBroadcastFile.size/1024/1024).toFixed(2)} MB</span><button type="button" className="secondary-button" onClick={()=>{setChannelBroadcastFile(null);setChannelBroadcastRemoveFile(true);}}>Remove selected file</button></div>}
            </div>
            <label>Caption (Telegram HTML supported; maximum 1,024 characters)<textarea rows={9} maxLength={1024} value={channelBroadcastDraft.caption} onChange={e=>setChannelBroadcastDraft(old=>({...old,caption:e.target.value}))}/></label>
            <div className="core-setting-grid"><label>Inline button text<input maxLength={64} value={channelBroadcastDraft.buttonText} onChange={e=>setChannelBroadcastDraft(old=>({...old,buttonText:e.target.value}))}/></label><label>Button destination URL<input value={channelBroadcastDraft.buttonUrl} onChange={e=>setChannelBroadcastDraft(old=>({...old,buttonUrl:e.target.value}))}/></label><label>Button colour<input value="Blue · Primary" readOnly/></label></div>
            <div className="broadcast-preview"><p className="eyebrow">POST PREVIEW</p>{channelBroadcastFile&&channelBroadcastFile.type.startsWith("image/")&&<img src={channelBroadcastPreviewUrl} alt="Selected broadcast media preview"/>}{!channelBroadcastFile&&channelBroadcastDraft.mediaUrl&&<img src={channelBroadcastDraft.mediaUrl} alt="Selected broadcast media preview" onError={e=>{e.currentTarget.style.display="none";}}/>}{channelBroadcastFile&&channelBroadcastFile.type.startsWith("video/")&&<p className="muted">Video selected: {channelBroadcastFile.name}</p>}<p className="broadcast-caption-preview">{channelBroadcastDraft.caption.replace(/<[^>]*>/g,"")}</p><button type="button" className="secondary-button" disabled>{channelBroadcastDraft.buttonText}</button><p className="muted">Your media stays attached to this saved draft in this browser until it is published or removed.</p></div>
            <div className="panel-actions"><button className="integration-action" disabled={channelBroadcastBusy||channelBroadcastDraft.title.trim().length<3||!channelBroadcastDraft.caption.trim()||!channelBroadcastDraft.buttonText.trim()||!channelBroadcastDraft.buttonUrl.startsWith("https://") } onClick={()=>void saveChannelBroadcast()}>{channelBroadcastBusy?"Saving…":"Save template changes"}</button>{selectedChannelBroadcastId&&<button className="danger-button" disabled={channelBroadcastBusy} onClick={()=>void sendChannelBroadcast({id:selectedChannelBroadcastId})}>{channelBroadcastBusy?"Sending…":"Send selected broadcast"}</button>}</div>
          </div>
          <div className="table-wrap"><table><thead><tr><th>TEMPLATE</th><th>MEDIA</th><th>STATUS</th><th>CREATED</th><th>ACTION</th></tr></thead><tbody>{channelBroadcasts.map((item:any)=><tr key={item.id}><td><strong>{item.title}</strong><small>{item.target_chat}</small></td><td>{item.media_type}</td><td>{item.status}</td><td>{item.created_at}</td><td><button className="secondary-button" disabled={channelBroadcastBusy} onClick={()=>{setChannelBroadcastDraft({title:item.title,caption:item.caption,mediaType:item.media_type,mediaUrl:item.media_url,targetChat:item.target_chat,buttonText:item.button_text??"💎 JOIN THE CONTEST",buttonUrl:item.button_url??"https://t.me/Tonbytbot?startapp=gram-contest",buttonStyle:item.button_style??"primary"});setSelectedChannelBroadcastId(item.status==="draft"?item.id:null);setChannelBroadcastRemoveFile(false);void loadBroadcastMedia(item.id).then(file=>{setChannelBroadcastFile(file);if(file)setChannelBroadcastDraft(old=>({...old,mediaType:file.type==="image/gif"?"animation":file.type==="video/mp4"?"video":"photo"}));}).catch(()=>setChannelBroadcastFile(null));setNotice("Template loaded into the composer for review.");}}>Load template</button></td></tr>)}{!channelBroadcasts.length&&<tr><td colSpan={5} className="empty-state">No channel broadcast templates saved yet.</td></tr>}</tbody></table></div>
        </article>}
        {admin.role==="owner"&&<article data-admin-section="administration" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">GOVERNANCE</p><h2>Audit and configuration history</h2><p className="muted">Recent administrator actions and recorded configuration changes.</p></div><span className="count-pill">{auditEntries.length} records</span></div>
          <div className="table-wrap"><table><thead><tr><th>WHEN</th><th>ADMIN</th><th>ACTION</th><th>RESOURCE</th></tr></thead><tbody>{auditEntries.slice(0,80).map((item:any,i:number)=><tr key={item.id??i}><td>{item.created_at?new Date(item.created_at+"Z").toLocaleString():"—"}</td><td>{item.admin_email??"—"}</td><td>{item.action}</td><td>{item.resource_type??item.config_key??"—"}</td></tr>)}{!auditEntries.length&&<tr><td colSpan={4} className="empty-state">No audit entries yet.</td></tr>}</tbody></table></div>
        </article>}


        {admin.role==="owner"&&<article data-admin-section="operations" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">OWNER ONLY · MEMBER COMMUNICATIONS</p><h2>Operational notifications</h2><p className="muted">Create operational notices as drafts. Dispatch is manual, owner-only, gated by platform controls and recorded per recipient. Each click sends at most 10 messages.</p></div><span className="count-pill">{notificationCampaigns.length} campaigns</span></div>
          <details className="admin-editor"><summary>Create notification draft</summary><div className="core-setting-grid"><label>Campaign title<input maxLength={100} value={notificationDraft.title} onChange={e=>setNotificationDraft(old=>({...old,title:e.target.value}))}/></label></div>
          <label>Message<textarea rows={4} maxLength={1000} value={notificationDraft.message} onChange={e=>setNotificationDraft(old=>({...old,message:e.target.value}))} placeholder="Write an operational update for TONBYT members."/></label>
          <button className="integration-action" disabled={notificationBusy||notificationDraft.title.trim().length<4||notificationDraft.message.trim().length<10} onClick={()=>void createNotificationCampaign()}>Save campaign draft</button></details>
          <div className="table-wrap"><table><thead><tr><th>CAMPAIGN</th><th>STATUS</th><th>DELIVERED</th><th>FAILED</th><th>RECIPIENTS</th><th>ACTION</th></tr></thead><tbody>{notificationCampaigns.map((item:any)=><tr key={item.id}><td><strong>{item.title}</strong><small>{item.created_at}</small></td><td>{item.status}</td><td>{item.delivered_count}</td><td>{item.failed_count}</td><td>{item.recipient_count}</td><td>{["draft","sending"].includes(item.status)&&<button className="secondary-button" disabled={notificationBusy} onClick={()=>void dispatchNotificationCampaign(item)}>{item.status==="draft"?"Send first batch":"Continue batch"}</button>}</td></tr>)}{!notificationCampaigns.length&&<tr><td colSpan={6} className="empty-state">No notification campaigns created.</td></tr>}</tbody></table></div>
        </article>}
        {admin.role==="owner"&&<article data-admin-section="administration" className="panel">
          <div className="panel-heading"><div><p className="eyebrow">OWNER ONLY · ACCESS GOVERNANCE</p><h2>Administrator accounts</h2><p className="muted">Create and deactivate operator accounts. Owner accounts are protected from deactivation or role changes.</p></div><span className="count-pill">{adminUsers.filter(x=>x.is_active===1).length} active</span></div>
          <details className="admin-editor"><summary>Add administrator</summary><div className="core-setting-grid">
            <label>Email address<input type="email" value={newAdmin.email} onChange={e=>setNewAdmin(old=>({...old,email:e.target.value}))}/></label>
            <label>Temporary password<input type="password" minLength={12} value={newAdmin.password} onChange={e=>setNewAdmin(old=>({...old,password:e.target.value}))} placeholder="At least 12 characters"/></label>
            <label>Role<select value={newAdmin.role} onChange={e=>setNewAdmin(old=>({...old,role:e.target.value}))}><option value="admin">Admin</option><option value="support">Support</option><option value="viewer">Viewer</option></select></label>
          </div>
          <button className="integration-action" disabled={!newAdmin.email.includes("@")||newAdmin.password.length<12} onClick={()=>void createAdminUser()}>Create administrator</button></details>
          <div className="table-wrap"><table><thead><tr><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>LAST LOGIN</th><th>LAST ACCESS REVIEW</th><th>ACCESS</th></tr></thead><tbody>{adminUsers.map((item:any)=><tr key={item.id}><td>{item.email}</td><td>{item.role==="owner"?"owner":<details className="admin-editor admin-role-editor"><summary>Edit role</summary><select aria-label={"Role for "+item.email} value={adminRoleDrafts[item.id]??item.role} onChange={e=>setAdminRoleDrafts(old=>({...old,[item.id]:e.target.value}))}><option value="admin">Admin</option><option value="support">Support</option><option value="viewer">Viewer</option></select><button className="integration-action" disabled={(adminRoleDrafts[item.id]??item.role)===item.role} onClick={()=>void updateAdminUser(item,item.is_active===1,adminRoleDrafts[item.id]??item.role)}>Save role</button></details>}</td><td>{item.is_active?"Active":"Disabled"}</td><td>{item.last_login_at??"Never"}</td><td>{item.last_access_review_at?new Date(item.last_access_review_at+"Z").toLocaleDateString():"Not reviewed"}</td><td>{item.role!=="owner"&&<><button className="secondary-button" onClick={()=>void reviewAdminAccess(item)}>Record review</button> <button className="secondary-button" onClick={()=>void updateAdminUser(item,item.is_active!==1)}>{item.is_active?"Deactivate":"Activate"}</button></>}</td></tr>)}</tbody></table></div>
        </article>}

        {userDetail&&<div className="admin-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setUserDetail(null);}}><article className="panel admin-user-modal" role="dialog" aria-modal="true" aria-labelledby="user-detail-title">
          <div className="panel-heading"><div><p className="eyebrow">USER OPERATIONS</p><h2 id="user-detail-title">{userDetail.user.display_name||userDetail.user.first_name}</h2><p className="muted">Telegram ID {userDetail.user.telegram_id} · @{userDetail.user.username||"no username"} · Joined {userDetail.user.created_at}</p></div><div className="panel-actions"><button className="secondary-button" onClick={()=>setUserDetail(null)}>Close</button>{admin?.role==="owner"&&<button className="danger-button" disabled={resetBusy} onClick={()=>void resetUserAccount()}>{resetBusy?"Resetting…":"Reset account"}</button>}</div></div>
          <div className="metrics">{(userDetail.wallets??[]).map((wallet:any)=><div className="metric" key={wallet.currency}><div className="metric-top"><span>{wallet.currency}</span></div><strong>{wallet.balance}</strong><small>Current server-side balance</small></div>)}</div>
          <div className="table-wrap"><table><thead><tr><th>DATE</th><th>CURRENCY</th><th>AMOUNT</th><th>REWARD TYPE</th><th>REFERENCE</th></tr></thead><tbody>{(userDetail.recentRewards??[]).map((item:any,i:number)=><tr key={i}><td>{item.created_at}</td><td>{item.currency}</td><td>{item.amount}</td><td>{item.reward_type}</td><td>{item.source_reference}</td></tr>)}{!userDetail.recentRewards?.length&&<tr><td colSpan={5} className="empty-state">No reward history.</td></tr>}</tbody></table></div>
        </article></div>}
        <footer className="content-footer"><span>TONBYT ADMIN</span><span>PHASE 8 · ADMIN OPERATIONS</span></footer>
      </section>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);
