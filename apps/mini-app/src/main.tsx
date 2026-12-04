import React,{useEffect,useState} from "react";
import ReactDOM from "react-dom/client";
import "./style.css";
declare global{interface Window{Telegram?:{WebApp?:{initData:string;ready:()=>void;expand:()=>void;setHeaderColor?:(v:string)=>void;setBackgroundColor?:(v:string)=>void}}}}
type User={first_name:string;display_name:string|null;onboarding_completed_at:string|null};
const API=import.meta.env.VITE_API_BASE_URL??"";
function App(){
 const [state,setState]=useState<"loading"|"onboarding"|"ready"|"error">("loading");
 const [name,setName]=useState("");const [message,setMessage]=useState("Connecting securely to Telegram…");const [busy,setBusy]=useState(false);const [user,setUser]=useState<User|null>(null);
 useEffect(()=>{const run=async()=>{const tg=window.Telegram?.WebApp;tg?.ready();tg?.expand();tg?.setHeaderColor?.("#f5f8fc");tg?.setBackgroundColor?.("#f5f8fc");if(!tg?.initData){setState("error");setMessage("Open TONBYT inside Telegram to continue.");return;}
 try{const r=await fetch(API+"/api/auth/telegram",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({initData:tg.initData})});const d=await r.json() as {token?:string;user?:User;error?:string};if(!r.ok||!d.token||!d.user)throw new Error(d.error??"Authentication failed");sessionStorage.setItem("tonbyt_session",d.token);setUser(d.user);setName(d.user.display_name||d.user.first_name);setState(d.user.onboarding_completed_at?"ready":"onboarding");}catch(e){setState("error");setMessage(e instanceof Error?e.message:"Unable to authenticate");}};void run();},[]);
 const complete=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);try{const token=sessionStorage.getItem("tonbyt_session");const r=await fetch(API+"/api/onboarding/complete",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({displayName:name.trim()})});const d=await r.json() as {user?:User;error?:string};if(!r.ok||!d.user)throw new Error(d.error??"Could not save profile");setUser(d.user);setState("ready");}catch(e){setMessage(e instanceof Error?e.message:"Could not save profile");}finally{setBusy(false);}};
 return <main className="shell"><header className="topbar"><div className="brand">T</div><b>TONBYT</b><span>SECURE MINI APP</span></header><section className="card"><div className="orb">✦</div>
 {state==="loading"&&<><p className="eyebrow">WELCOME TO TONBYT</p><h1>Getting things ready.</h1><p className="copy">{message}</p><div className="loader"/></>}
 {state==="error"&&<><p className="eyebrow">CONNECTION REQUIRED</p><h1>Let’s get you connected.</h1><p className="copy">{message}</p><p className="hint">TONBYT authentication works inside the Telegram app.</p></>}
 {state==="onboarding"&&<><p className="eyebrow">YOUR PROFILE</p><h1>What should we call you?</h1><p className="copy">Your Telegram account is connected. Choose your display name.</p><form onSubmit={complete}><label htmlFor="displayName">Display name</label><input id="displayName" value={name} maxLength={40} onChange={e=>setName(e.target.value)} required/><button disabled={busy||!name.trim()}>{busy?"Saving…":"Continue"}</button></form>{message!=="Connecting securely to Telegram…"&&<p className="error">{message}</p>}</>}
 {state==="ready"&&<><p className="eyebrow">YOU’RE CONNECTED</p><h1>Welcome, {user?.display_name||user?.first_name}.</h1><p className="copy">Your Telegram account and TONBYT profile are ready.</p><div className="badge">● Secure connection active</div><p className="hint">Your TONBYT experience will appear here as features become available.</p></>}
 </section><footer>Built for the TON ecosystem <i>•</i> Your account stays yours</footer></main>;
}
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);
