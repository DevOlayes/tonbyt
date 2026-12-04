const enc = new TextEncoder();
const dec = new TextDecoder();
const ab = (v: Uint8Array): ArrayBuffer => { const b = new ArrayBuffer(v.byteLength); new Uint8Array(b).set(v); return b; };
const b64u = (v: Uint8Array): string => { let s=""; v.forEach(x=>s+=String.fromCharCode(x)); return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_"); };
const unb64u = (s:string):Uint8Array => { if(!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("bad base64url"); const x=atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)); return Uint8Array.from(x,c=>c.charCodeAt(0)); };
async function derive(password:string,salt:Uint8Array,iterations:number):Promise<ArrayBuffer>{
 const key=await crypto.subtle.importKey("raw",ab(enc.encode(password)),"PBKDF2",false,["deriveBits"]);
 return crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:ab(salt),iterations},key,256);
}
export async function hashAdminPassword(password:string):Promise<string>{
 const salt=crypto.getRandomValues(new Uint8Array(16));
 const hash=new Uint8Array(await derive(password,salt,100000));
 return ["pbkdf2","100000",b64u(salt),b64u(hash)].join("$");
}
export async function verifyAdminPassword(password:string,stored:string):Promise<boolean>{
 const [scheme,it,salt,hash]=stored.split("$"); const n=Number(it);
 if(scheme!=="pbkdf2"||!Number.isInteger(n)||![100000,310000].includes(n)||!salt||!hash)return false;
 // Legacy records were labelled 310000 but were actually derived at 100000.
 const iterations=n===310000?100000:n;
 try{const a=new Uint8Array(await derive(password,unb64u(salt),iterations));const b=unb64u(hash);if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0;}catch{return false;}
}
export type AdminRole="owner"|"admin"|"support"|"viewer";
export type AdminClaims={sub:string;email:string;role:AdminRole};
export async function createAdminSession(admin:AdminClaims,secret:string):Promise<string>{
 const now=Math.floor(Date.now()/1000);const h=b64u(enc.encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
 const p=b64u(enc.encode(JSON.stringify({...admin,typ:"admin",iat:now,exp:now+28800})));
 const input=h+"."+p;const k=await crypto.subtle.importKey("raw",ab(enc.encode(secret)),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return input+"."+b64u(new Uint8Array(await crypto.subtle.sign("HMAC",k,ab(enc.encode(input)))));
}
export async function verifyAdminSession(token:string,secret:string):Promise<AdminClaims|null>{
 if(token.length>4096)return null;const parts=token.split(".");if(parts.length!==3)return null;
 try{const h=JSON.parse(dec.decode(unb64u(parts[0])));if(h.alg!=="HS256")return null;
 const k=await crypto.subtle.importKey("raw",ab(enc.encode(secret)),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("HMAC",k,ab(unb64u(parts[2])),ab(enc.encode(parts[0]+"."+parts[1]))))return null;
 const p=JSON.parse(dec.decode(unb64u(parts[1])));
 if(p.typ!=="admin"||typeof p.sub!=="string"||typeof p.email!=="string"||!["owner","admin","support","viewer"].includes(p.role)||typeof p.exp!=="number"||p.exp<=Math.floor(Date.now()/1000))return null;
 return {sub:p.sub,email:p.email,role:p.role};
 }catch{return null;}
}
