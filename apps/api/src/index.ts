import { Hono } from "hono";
import { cors } from "hono/cors";
import { validateTelegramInitData } from "./telegram-auth";
import { createSessionToken, verifySessionToken } from "./session";
import { createAdminSession, verifyAdminSession, verifyAdminPassword, type AdminRole } from "./admin-auth";
type Bindings={DB:D1Database;TELEGRAM_BOT_TOKEN:string;SESSION_SECRET:string;APP_ORIGIN?:string;ADMIN_ORIGIN?:string;ADMIN_EMAIL?:string;ADMIN_PASSWORD_HASH?:string;FEATURE_ONBOARDING?:string;FEATURE_ADMIN?:string};
type UserRow={id:string;first_name:string;last_name:string|null;username:string|null;language_code:string|null;photo_url:string|null;display_name:string|null;onboarding_completed_at:string|null;created_at:string};
type AdminRow={id:string;email:string;password_hash:string;role:AdminRole;is_active:number};
const app=new Hono<{Bindings:Bindings}>();
app.use("/api/*",cors({origin:(origin,c)=>[c.env.APP_ORIGIN,c.env.ADMIN_ORIGIN,"http://localhost:5173","http://localhost:5174"].filter(Boolean).includes(origin)?origin:"",allowMethods:["GET","POST","OPTIONS"],allowHeaders:["Content-Type","Authorization"],maxAge:600}));
app.use("/api/*",async(c,next)=>{const start=Date.now();const requestId=crypto.randomUUID();await next();console.log(JSON.stringify({level:"info",event:"api_request",requestId,method:c.req.method,path:new URL(c.req.url).pathname,status:c.res.status,durationMs:Date.now()-start}));});
app.onError((err,c)=>{console.error(JSON.stringify({level:"error",event:"api_error",path:new URL(c.req.url).pathname,message:err.message}));return c.json({error:"Internal server error"},500);});
app.get("/health",c=>c.json({service:"tonbyt-api",status:"ok"}));
app.get("/api/config",c=>c.json({features:{onboarding:c.env.FEATURE_ONBOARDING!=="false",admin:c.env.FEATURE_ADMIN!=="false"}}));
app.post("/api/auth/telegram",async c=>{
 if(!c.env.TELEGRAM_BOT_TOKEN||!c.env.SESSION_SECRET)return c.json({error:"Authentication is not configured"},503);
 const body=await c.req.json<{initData?:string}>().catch(()=>null);
 if(!body||typeof body.initData!=="string")return c.json({error:"Telegram initData is required"},400);
 const tg=await validateTelegramInitData(body.initData,c.env.TELEGRAM_BOT_TOKEN);
 if(!tg)return c.json({error:"Invalid or expired Telegram authentication"},401);
 const id=String(tg.id);
 await c.env.DB.prepare("INSERT INTO users (telegram_id,first_name,last_name,username,language_code,photo_url,updated_at) VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(telegram_id) DO UPDATE SET first_name=excluded.first_name,last_name=excluded.last_name,username=excluded.username,language_code=excluded.language_code,photo_url=excluded.photo_url,updated_at=CURRENT_TIMESTAMP").bind(id,tg.first_name,tg.last_name??null,tg.username??null,tg.language_code??null,tg.photo_url??null).run();
 const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at FROM users WHERE telegram_id=?").bind(id).first<UserRow>();
 if(!user)return c.json({error:"Unable to load user profile"},500);
 return c.json({token:await createSessionToken(id,c.env.SESSION_SECRET),user},200,{"Cache-Control":"no-store"});
});
async function getTelegramId(c:any):Promise<string|null>{const m=/^Bearer ([A-Za-z0-9._-]+)$/.exec(c.req.header("Authorization")??"");return m&&c.env.SESSION_SECRET?verifySessionToken(m[1],c.env.SESSION_SECRET):null;}
async function getAdmin(c:any){if(c.env.FEATURE_ADMIN==="false"||!c.env.SESSION_SECRET)return null;const m=/^Bearer ([A-Za-z0-9._-]+)$/.exec(c.req.header("Authorization")??"");if(!m)return null;const a=await verifyAdminSession(m[1],c.env.SESSION_SECRET);if(!a)return null;const row=await c.env.DB.prepare("SELECT is_active FROM admin_users WHERE id=?").bind(a.sub).first();return (row as {is_active:number}|null)?.is_active===1?a:null;}
app.get("/api/me",async c=>{const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at FROM users WHERE telegram_id=?").bind(id).first<UserRow>();return user?c.json({user},200,{"Cache-Control":"no-store"}):c.json({error:"User not found"},404);});
app.post("/api/onboarding/complete",async c=>{if(c.env.FEATURE_ONBOARDING==="false")return c.json({error:"Onboarding unavailable"},503);const id=await getTelegramId(c);if(!id)return c.json({error:"Unauthorized"},401);const body=await c.req.json<{displayName?:string}>().catch(()=>null);const name=typeof body?.displayName==="string"?body.displayName.trim():"";if(!name||name.length>40)return c.json({error:"Display name must be 1–40 characters"},400);await c.env.DB.prepare("UPDATE users SET display_name=?,onboarding_completed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE telegram_id=?").bind(name,id).run();const user=await c.env.DB.prepare("SELECT id,first_name,last_name,username,language_code,photo_url,display_name,onboarding_completed_at,created_at FROM users WHERE telegram_id=?").bind(id).first<UserRow>();return c.json({user},200,{"Cache-Control":"no-store"});});
app.post("/api/admin/auth/login",async c=>{
 if(c.env.FEATURE_ADMIN==="false")return c.json({error:"Admin access disabled"},503);
 if(!c.env.SESSION_SECRET||!c.env.ADMIN_EMAIL||!c.env.ADMIN_PASSWORD_HASH)return c.json({error:"Admin login is not configured"},503);
 const body=await c.req.json<{email?:string;password?:string}>().catch(()=>null);const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";const password=typeof body?.password==="string"?body.password:"";
 if(!email||!password||password.length>256)return c.json({error:"Email and password are required"},400);
 let admin=await c.env.DB.prepare("SELECT id,email,password_hash,role,is_active FROM admin_users WHERE email=?").bind(email).first<AdminRow>();
 if(!admin&&email===c.env.ADMIN_EMAIL.toLowerCase()){await c.env.DB.prepare("INSERT OR IGNORE INTO admin_users(email,password_hash,role) VALUES(?,?,'owner')").bind(email,c.env.ADMIN_PASSWORD_HASH).run();admin=await c.env.DB.prepare("SELECT id,email,password_hash,role,is_active FROM admin_users WHERE email=?").bind(email).first<AdminRow>();}
 if(!admin||admin.is_active!==1||!await verifyAdminPassword(password,admin.password_hash))return c.json({error:"Invalid email or password"},401);
 await c.env.DB.prepare("UPDATE admin_users SET last_login_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(admin.id).run();
 await c.env.DB.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type) VALUES(?,'admin.login','admin_session')").bind(admin.id).run();
 const token=await createAdminSession({sub:admin.id,email:admin.email,role:admin.role},c.env.SESSION_SECRET);
 return c.json({token,admin:{id:admin.id,email:admin.email,role:admin.role}},200,{"Cache-Control":"no-store"});
});
app.get("/api/admin/me",async c=>{const a=await getAdmin(c);return a?c.json({admin:a},200,{"Cache-Control":"no-store"}):c.json({error:"Unauthorized"},401);});
app.get("/api/admin/overview",async c=>{const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);const [u,ad,n]=await Promise.all([c.env.DB.prepare("SELECT COUNT(*) count FROM users").first<{count:number}>(),c.env.DB.prepare("SELECT COUNT(*) count FROM admin_users WHERE is_active=1").first<{count:number}>(),c.env.DB.prepare("SELECT COUNT(*) count FROM users WHERE created_at>=datetime('now','-7 days')").first<{count:number}>()]);return c.json({admin:{email:a.email,role:a.role},metrics:{totalUsers:u?.count??0,activeAdmins:ad?.count??0,newUsersLast7Days:n?.count??0}});});
app.get("/api/admin/users",async c=>{const a=await getAdmin(c);if(!a)return c.json({error:"Unauthorized"},401);const limit=Math.min(100,Math.max(1,Number(c.req.query("limit")??25)||25));const offset=Math.max(0,Number(c.req.query("offset")??0)||0);const result=await c.env.DB.prepare("SELECT id,first_name,last_name,username,display_name,onboarding_completed_at,created_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?").bind(limit,offset).all();return c.json({users:result.results??[],limit,offset});});
export default app;
