import React,{useState} from "react";
import "./marketing.css";
import {ArrowUpRight,Copy,CheckCircle2,Clock3,Wallet,RefreshCw,ReceiptText} from "lucide-react";
type Props={data:any;request:(path:string,init?:RequestInit)=>Promise<any>;onRefresh:()=>Promise<void>};
const value=(n:number,d:number,c:string)=>((Number(n)||0)/Math.pow(10,Number(d)||0)).toLocaleString(undefined,{minimumFractionDigits:Math.min(d,2),maximumFractionDigits:Math.min(d,2)})+" "+c;
const totals=(rows:any[],key:string)=>rows?.length?rows.map((x:any)=>value(x[key],x.decimals,x.currency)).join(" · "):"0";
export function MarketerDashboard({data,request,onRefresh}:Props){
 const [url,setUrl]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[copied,setCopied]=useState(false);
 const getLink=async()=>{setBusy(true);setError("");try{const d=await request("/api/referrals/share-link",{method:"POST"});setUrl(d.referralUrl??"");}catch(e){setError(e instanceof Error?e.message:"Unable to create referral link.");}finally{setBusy(false);}};
 const copy=async()=>{try{await navigator.clipboard.writeText(url);setCopied(true);window.setTimeout(()=>setCopied(false),1600);}catch{setError("Copy is unavailable on this device.");}};
 const currencies=data?.currencies??[],sales=data?.sales??[];
 return <section className="marketer-dashboard" aria-label="Marketing dashboard">
  <section className="marketer-revenue marketer-earnings">
   <div className="marketer-revenue-top"><span><Wallet size={14}/> YOUR COMMISSION EARNED</span></div>
   <strong>{totals(currencies,"total_earned_minor")}</strong>
   <p>Your total commission earned from eligible activity in your referral network.</p>
  </section>
  <div className="marketer-balance-grid">
   <article className="marketer-balance ready"><span><Wallet size={14}/> READY FOR PAYOUT</span><strong>{totals(currencies,"ready_minor")}</strong><small>Available to receive</small></article>
   <article className="marketer-balance pending"><span><Clock3 size={14}/> PENDING COMMISSION</span><strong>{totals(currencies,"pending_minor")}</strong><small>Awaiting confirmation</small></article>
   <article className="marketer-balance paid"><span><CheckCircle2 size={14}/> TOTAL PAID</span><strong>{totals(currencies,"total_paid_minor")}</strong><small>Already received</small></article>
  </div>
  <section className="marketer-share">
   <div className="marketer-share-copy"><span className="marketer-kicker">GROW YOUR EARNINGS</span><h3>Your referral link</h3><p>Share your link and earn commission from eligible activity.</p></div>
   {url?<div className="marketer-link"><span>{url}</span><button onClick={()=>void copy()}><Copy size={14}/>{copied?"Copied":"Copy"}</button></div>:<button className="marketer-primary" disabled={busy} onClick={()=>void getLink()}>{busy?"Preparing…":"Get referral link"} <ArrowUpRight size={15}/></button>}
   {error&&<p className="marketer-error">{error}</p>}
  </section>
  <section className="marketer-activity">
   <div className="marketer-section-heading"><div><span className="marketer-kicker">YOUR EARNINGS</span><h3>Commission activity</h3></div><button onClick={()=>void onRefresh()} aria-label="Refresh commission activity"><RefreshCw size={14}/></button></div>
   <div className="marketer-list">{sales.slice(0,5).map((x:any)=><article key={x.id}><div><b>{String(x.feature_key).replaceAll("_"," ")}</b><small>{x.settled_at?new Date(x.settled_at.replace(" ","T")+"Z").toLocaleDateString():"Confirmed"}</small></div><div className="marketer-amount"><b>{value(x.commission_minor??0,x.decimals,x.currency)}</b><small>{((x.rate_bps??0)/100).toFixed(1)}% commission</small></div></article>)}{!sales.length&&<p className="marketer-empty">Your confirmed commission will appear here.</p>}</div>
  </section>
  <details className="marketer-history"><summary><span><ReceiptText size={14}/> Payout history</span><small>{(data?.payouts??[]).length} records</small></summary><div className="marketer-list">{(data?.payouts??[]).map((x:any)=><article key={x.id}><div><b>{value(x.amount_minor,x.decimals,x.currency)}</b><small>{x.paid_at?new Date(x.paid_at.replace(" ","T")+"Z").toLocaleDateString():"Payment recorded"}</small></div><div className="marketer-amount"><b>Paid</b><small>{x.transaction_hash?String(x.transaction_hash).slice(0,12)+"…":""}</small></div></article>)}{!data?.payouts?.length&&<p className="marketer-empty">Completed payouts will appear here.</p>}</div></details>
 </section>;
}