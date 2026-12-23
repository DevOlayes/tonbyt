import React, { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { PartyPopper, X, Gift, CheckCircle2, Clock3, CalendarDays, Camera, ChevronRight, Send, Users, Share2, LockKeyhole } from "lucide-react";
import { motion } from "motion/react";
import { TonConnectUIProvider, useTonWallet, useTonConnectUI } from "@tonconnect/ui-react";
import ReactDOM from "react-dom/client";
import "./style.css";
// Founders TON wallet selector and verified checklist state are deployed together.
import { createTonbytShareCard, createTonbytStoryCard, preloadTonbytShareAssets, tonbytShareCardBase64 } from "./share-card";
import type { TonbytShareCardData } from "./share-card";
import { TonbytFeatureArt } from "./components/visual/TonbytFeatureArt";
import { TonbytIcon } from "./components/visual/TonbytIcon";
import { GiftReveal } from "./components/visual/gift-reveal/GiftReveal";
import { MarketerDashboard } from "./MarketerDashboard";
import { developmentLeaderboard } from "./dev/leaderboard-fixture";

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        initDataUnsafe?: { user?: { id?: number; is_premium?: boolean } };
        ready: () => void;
        expand: () => void;
        setHeaderColor?: (value: string) => void;
        setBackgroundColor?: (value: string) => void;
        openLink?: (url: string) => void;
        shareMessage?: (messageId: string, callback?: (success: boolean) => void) => void;
        shareToStory?: (mediaUrl: string, params?: { text?: string; widget_link?: { url: string; name?: string } }) => void;
        version?: string;
        platform?: string;
        isVersionAtLeast?: (version: string) => boolean;
        BackButton?: { show: () => void; hide: () => void; onClick: (fn: () => void) => void; offClick: (fn: () => void) => void };
      };
    };
  }
}


type RewardCelebrationData = { id:string; title:string; value:string; secondary?:string; detail:string };
type SocialPlatform = "whatsapp"|"facebook"|"instagram"|"x";
function SocialBrandIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === "whatsapp") return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.52 3.48A11.8 11.8 0 0 0 12.12 0C5.55 0 .2 5.34.2 11.92c0 2.1.55 4.15 1.6 5.96L.1 24l6.28-1.64a11.9 11.9 0 0 0 5.73 1.46h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.52-8.42ZM12.12 21.8a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.73.98.99-3.64-.24-.37a9.86 9.86 0 1 1 8.39 4.62Zm5.42-7.39c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.5 1.69.64.71.23 1.36.2 1.87.12.57-.08 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>;
  if (platform === "facebook") return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.02 10.13 11.93v-8.44H7.08v-3.49h3.05V9.4c0-3.03 1.79-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.88v2.28h3.34l-.53 3.49h-2.81V24C19.61 23.09 24 18.09 24 12.07Z"/></svg>;
  if (platform === "instagram") return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.8 0h8.4C20.5 0 24 3.5 24 7.8v8.4c0 4.3-3.5 7.8-7.8 7.8H7.8C3.5 24 0 20.5 0 16.2V7.8C0 3.5 3.5 0 7.8 0Zm-.2 2.4a5.2 5.2 0 0 0-5.2 5.2v8.8a5.2 5.2 0 0 0 5.2 5.2h8.8a5.2 5.2 0 0 0 5.2-5.2V7.6a5.2 5.2 0 0 0-5.2-5.2H7.6Zm4.4 3.4a6.2 6.2 0 1 1 0 12.4 6.2 6.2 0 0 1 0-12.4Zm0 2.4a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Zm6.5-3.8a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 1.2h3.7l-8.1 9.3L24 22.8h-7.4l-5.8-7.6-6.7 7.6H.4l8.7-10L0 1.2h7.6l5.2 6.9 6.1-6.9Zm-1.3 19.5h2L6.5 3.2H4.4l13.2 17.5Z"/></svg>;
}

function RewardCelebration({ data, onClose }: { data:RewardCelebrationData; onClose:()=>void }) {
  useEffect(() => {
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const colors=["#3298F0","#75C8FF","#F8F4E8","#20A464","#E6BD68"];
      confetti({particleCount:42,spread:48,startVelocity:30,gravity:.92,ticks:105,origin:{x:.39,y:.49},angle:38,colors,scalar:.86,zIndex:1600});
      const burstTimer=window.setTimeout(()=>confetti({particleCount:24,spread:64,startVelocity:22,gravity:1,ticks:85,origin:{x:.43,y:.47},angle:42,colors,scalar:.72,zIndex:1600}),180);
      const closeTimer=window.setTimeout(onClose,4300);
      return ()=>{window.clearTimeout(burstTimer);window.clearTimeout(closeTimer);confetti.reset();};
    }
    const closeTimer=window.setTimeout(onClose,4300);
    return ()=>window.clearTimeout(closeTimer);
  }, []);
  return <div className="reward-celebration-backdrop" role="presentation" onClick={onClose}>
    <section className="reward-celebration" role="dialog" aria-modal="true" aria-label={data.title+" reward"} onClick={event=>event.stopPropagation()}>
      <button className="reward-celebration-close" type="button" aria-label="Close reward confirmation" onClick={onClose}><X size={17}/></button>
      <span className="reward-celebration-kicker">TONBYT REWARD</span>
      <h2>{data.title}</h2>
      <div className="reward-celebration-value-row">
        <span className="reward-celebration-popper" aria-hidden="true"><PartyPopper size={43} strokeWidth={1.55}/></span>
        <span className="reward-celebration-amount"><strong>{data.value}</strong>{data.secondary&&<small>{data.secondary}</small>}</span>
      </div>
      <p>{data.detail}</p>
    </section>
  </div>;
}

/* Gift-box motion adapted from natnaelengeda/v0-gift-unboxing-animation (MIT); TONBYT theme and reward flow are local. */
/* MIT-licensed 3D GiftReveal adapted from RamaHerbin/fancy-ui; theme tokens are TONBYT. */
function WelcomeClockMotion() {
  return <motion.div className="welcome-reveal-symbol welcome-clock-symbol" initial={{opacity:0,scale:.72,y:12}} animate={{opacity:1,scale:1,y:0}} transition={{duration:.75,ease:[.16,1,.3,1]}} aria-label="A clock winding forward">
    <Clock3 size={88} strokeWidth={1.05}/>
    <motion.span className="welcome-clock-hand welcome-clock-hand--minute" initial={{rotate:-28}} animate={{rotate:692}} transition={{duration:3.1,ease:[.12,.72,.2,1]}}/>
    <motion.span className="welcome-clock-hand welcome-clock-hand--second" initial={{rotate:12}} animate={{rotate:1092}} transition={{duration:3.1,ease:[.12,.72,.2,1]}}/>
    <span className="welcome-clock-pivot"/>
  </motion.div>;
}

function WelcomeFootprintMotion() {
  // Preserve the selected Visual Flow Lab footprint artwork; only its visibility and landing glow are enhanced.
  const steps = [
    { left: 6, top: 90, side: "left", delay: .12 },
    { left: 26, top: 66, side: "right", delay: .62 },
    { left: 46, top: 42, side: "left", delay: 1.12 },
    { left: 66, top: 18, side: "right", delay: 1.62 },
    { left: 86, top: -6, side: "left", delay: 2.12 },
  ];
  return <div className="welcome-reveal-symbol welcome-footsteps-symbol" role="img" aria-label="Five alternating human footprints walking diagonally upwards from left to right">
    <div className="welcome-footprints-trail">
      <motion.div className="welcome-footprints-path" initial={{opacity:0,scaleX:0}} animate={{opacity:1,scaleX:1}} transition={{duration:2.25,delay:.1,ease:[.16,1,.3,1]}}/>
      {steps.map((step,index)=><motion.span key={index} className={"welcome-footprint-step welcome-footprint-step--" + step.side} style={{left:step.left + "%",top:step.top + "%",rotate:45}} initial={{opacity:0,scale:.72,y:9}} animate={{opacity:[0,1,1],scale:[.72,1.18,1],y:[9,-2,0]}} transition={{delay:step.delay,duration:.82,ease:[.16,1,.3,1],times:[0,.42,1]}}/>)}
    </div>
  </div>;
}

function WelcomeGiftBox({opened,onOpen,disabled=false}:{opened:boolean;onOpen:()=>void;disabled?:boolean}) {
 return <div className={"welcome-gift" + (disabled ? " is-busy" : "")}>
  <motion.div className="welcome-gift-bounce" animate={opened||disabled?{y:0,scale:1}:{y:[0,-7,0],scale:[1,1.025,1]}} transition={opened||disabled?{duration:.25}:{duration:1.8,repeat:Infinity,ease:"easeInOut"}}>
   <GiftReveal open={opened} onOpenChange={(next)=>{if(next&&!opened&&!disabled)onOpen();}} once
    color="#17466B" ribbonColor="#8CCBFA" glowColor="#3298F0" size={126} speed={1.2}
    label="Tap to unwrap your TONBYT welcome reward">
    <div className="welcome-gift-inside">
     <img src="/brand/tonbyt-logo-white.png" alt="TONBYT"/>
     <span>YOUR WELCOME REWARD</span>
    </div>
   </GiftReveal>
  </motion.div>
  {!opened&&<motion.div className="welcome-gift-tap-hint" animate={{opacity:[.78,1,.78],scale:[.97,1.04,.97]}} transition={{duration:1.5,repeat:Infinity,ease:"easeInOut"}} aria-hidden="true">TAP TO OPEN</motion.div>}
 </div>;
}
function CoreGramLiquid({ progress, level }: { progress: number; level: string }) {
  const fill = Math.max(0, Math.min(100, progress));
  const y = 514 - fill * 4.9;
  // A seamless, repeating two-cycle surface travels at a constant rate.
  // Translating a continuous wave avoids the visible keyframe morphing jumps.
  const surface = `M0 ${y.toFixed(1)} C85 ${(y-15).toFixed(1)} 255 ${(y-15).toFixed(1)} 340 ${y.toFixed(1)} C425 ${(y+15).toFixed(1)} 595 ${(y+15).toFixed(1)} 680 ${y.toFixed(1)} C765 ${(y-15).toFixed(1)} 935 ${(y-15).toFixed(1)} 1020 ${y.toFixed(1)} C1105 ${(y+15).toFixed(1)} 1275 ${(y+15).toFixed(1)} 1360 ${y.toFixed(1)}`;
  const liquid = surface + " L1360 540 L0 540 Z";
  // This is the approved TONBYT Gram silhouette. Do not alter its geometry.
  const shape = "M175 12 H505 C540 12 570 28 590 57 L655 128 C670 151 665 173 648 196 L390 490 C372 512 355 522 340 522 C325 522 308 512 290 490 L32 196 C15 173 10 151 25 128 L90 57 C110 28 140 12 175 12 Z";
  const leftGlassEdge = "M175 20 H505 C536 20 562 34 582 61 L645 132 C656 145 655 160 642 178 L384 482 C369 500 353 511 340 511 C327 511 311 500 296 482 L38 178 C25 160 24 145 35 132 L98 61 C118 34 144 20 175 20";
  const leftHighlight = "M174 24 H504 C533 24 557 37 576 63 L638 133 C648 145 647 156 636 172 L380 474";
  const rightHighlight = "M506 24 C537 24 560 38 579 64 L642 134";
  return <div className="tonbyt-core-vessel" role="img" aria-label={"TONBYT Core, " + level + " level, " + progress.toFixed(2) + " percent complete"}>
    <svg className="tonbyt-core-vessel-svg" viewBox="0 0 680 540" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <clipPath id="tonbytCoreVesselClip"><path d={shape}/></clipPath>
        <linearGradient id="tonbytCoreLiquid" x1="0" y1="0" x2=".16" y2="1"><stop offset="0" stopColor="#A6E9FF"/><stop offset=".1" stopColor="#65C8F2"/><stop offset=".43" stopColor="#3298F0"/><stop offset=".82" stopColor="#247FCB"/><stop offset="1" stopColor="#33C187" stopOpacity=".82"/></linearGradient>
        <linearGradient id="tonbytCoreGlassDepth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".10"/><stop offset=".18" stopColor="#BCEBFF" stopOpacity=".045"/><stop offset=".5" stopColor="#3298F0" stopOpacity=".01"/><stop offset=".82" stopColor="#071827" stopOpacity=".07"/><stop offset="1" stopColor="#061321" stopOpacity=".18"/></linearGradient>
        <linearGradient id="tonbytCoreBevel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".62"/><stop offset=".16" stopColor="#DDF7FF" stopOpacity=".42"/><stop offset=".38" stopColor="#78C8F0" stopOpacity=".12"/><stop offset=".62" stopColor="#163B59" stopOpacity=".12"/><stop offset=".84" stopColor="#BCEBFF" stopOpacity=".20"/><stop offset="1" stopColor="#FFFFFF" stopOpacity=".48"/></linearGradient>
        <linearGradient id="tonbytCoreEdgeLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".68"/><stop offset=".38" stopColor="#C8F0FF" stopOpacity=".34"/><stop offset="1" stopColor="#6AAAD8" stopOpacity=".06"/></linearGradient>
        <linearGradient id="tonbytCoreEdgeShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#061321" stopOpacity=".45"/><stop offset=".16" stopColor="#FFFFFF" stopOpacity=".04"/><stop offset=".5" stopColor="#FFFFFF" stopOpacity=".0"/><stop offset=".84" stopColor="#FFFFFF" stopOpacity=".04"/><stop offset="1" stopColor="#061321" stopOpacity=".48"/></linearGradient>
        <linearGradient id="tonbytCoreReflection" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".0"/><stop offset=".18" stopColor="#FFFFFF" stopOpacity=".24"/><stop offset=".38" stopColor="#E8FAFF" stopOpacity=".07"/><stop offset=".7" stopColor="#FFFFFF" stopOpacity=".025"/><stop offset="1" stopColor="#FFFFFF" stopOpacity="0"/></linearGradient>
        <linearGradient id="tonbytCoreRimGlint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".12"/><stop offset=".14" stopColor="#FFFFFF" stopOpacity=".58"/><stop offset=".72" stopColor="#DDF7FF" stopOpacity=".48"/><stop offset="1" stopColor="#FFFFFF" stopOpacity=".10"/></linearGradient>
        <filter id="tonbytCoreGlassSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>
      </defs>
      <g clipPath="url(#tonbytCoreVesselClip)">
        <path d={shape} fill="url(#tonbytCoreGlassDepth)"/>
        <g className="tonbyt-core-liquid-motion">
          <path d={liquid} fill="url(#tonbytCoreLiquid)"/>
          <path d={surface} fill="none" stroke="#3298F0" strokeWidth="20" strokeOpacity=".22" strokeLinecap="round" filter="url(#tonbytCoreGlassSoft)"/>
          <path d={surface} fill="none" stroke="#8CCFF4" strokeWidth="3.5" strokeOpacity=".72" strokeLinecap="round"/>
          <path d={surface} fill="none" stroke="#E5FAFF" strokeWidth="1.1" strokeOpacity=".28" strokeLinecap="round"/>
        </g>
        <path d={shape} fill="url(#tonbytCoreEdgeShade)"/>
        <path d="M103 83 C151 55 207 58 258 87 C285 103 307 125 329 149 C274 125 226 117 181 127 C148 134 122 119 103 101Z" fill="url(#tonbytCoreReflection)" opacity=".22"/>
        <path d="M125 101 C148 121 166 133 188 143" fill="none" stroke="#FFFFFF" strokeOpacity=".10" strokeWidth="1.2" strokeLinecap="round"/>
        <g className="tonbyt-core-bubbles" fill="rgba(221,248,255,.12)" stroke="#D9F4FF" strokeWidth="2"><circle cx="150" cy={y+62} r="5.5"/><circle cx="218" cy={y+105} r="7"/><circle cx="340" cy={y+49} r="5"/><circle cx="463" cy={y+119} r="7.5"/><circle cx="535" cy={y+75} r="5"/><circle cx="300" cy={y+150} r="4.5"/><circle cx="382" cy={y+170} r="5"/></g>
      </g>
      <path d={shape} fill="none" stroke="#061321" strokeOpacity=".48" strokeWidth="7" strokeLinejoin="round"/>
      <path d={shape} fill="none" stroke="url(#tonbytCoreBevel)" strokeWidth="4.5" strokeLinejoin="round"/>
      <path d={leftGlassEdge + " Z"} fill="none" stroke="#E8FAFF" strokeOpacity=".12" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d={leftHighlight} fill="none" stroke="url(#tonbytCoreEdgeLight)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
      <path d={rightHighlight} fill="none" stroke="#FFFFFF" strokeOpacity=".30" strokeWidth="1.3" strokeLinecap="round"/>
      <path d="M180 19 H501 C534 19 561 33 583 60" fill="none" stroke="url(#tonbytCoreRimGlint)" strokeWidth="2.4" strokeLinecap="round"/>
      <path d="M31 139 C24 151 27 164 38 177 L291 483" fill="none" stroke="#FFFFFF" strokeOpacity=".09" strokeWidth="1.2" strokeLinecap="round"/>
      <path d="M649 139 C656 151 653 164 642 177 L389 483" fill="none" stroke="#061321" strokeOpacity=".20" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M310 513 Q340 523 370 513" fill="none" stroke="#EAFBFF" strokeOpacity=".38" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
    <span className="tonbyt-core-percentage">{progress.toFixed(2)}<small>%</small></span>
  </div>;
}
function TonbytMotionIllustration({ variant = "journey" }: { variant?: "journey" | "welcome" }) {
  return (
    <div className={`tonbyt-motion-art tonbyt-motion-art--${variant}`} aria-hidden="true">
      <svg viewBox="0 0 320 220" role="presentation" focusable="false">
        <defs>
          <linearGradient id="tonbytOrb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#75C8FF"/><stop offset="1" stopColor="#247FD0"/></linearGradient>
          <radialGradient id="tonbytCore"><stop offset="0" stopColor="#76D2FF" stopOpacity=".42"/><stop offset="1" stopColor="#3298F0" stopOpacity="0"/></radialGradient>
          <linearGradient id="tonbytRibbon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9AD8FF"/><stop offset="1" stopColor="#3298F0"/></linearGradient>
        </defs>
        <circle className="art-halo" cx="160" cy="108" r="91" fill="url(#tonbytCore)"/>
        <ellipse className="art-orbit art-orbit--one" cx="160" cy="108" rx="116" ry="42" fill="none" stroke="#5EB8F8" strokeOpacity=".42" strokeWidth="1.4"/>
        <ellipse className="art-orbit art-orbit--two" cx="160" cy="108" rx="83" ry="108" fill="none" stroke="#8BD2FF" strokeOpacity=".2" strokeWidth="1.2" transform="rotate(48 160 108)"/>
        <circle className="art-star art-star--one" cx="54" cy="73" r="4" fill="#A8DEFF"/>
        <circle className="art-star art-star--two" cx="255" cy="53" r="3" fill="#D0EDFF"/>
        <circle className="art-star art-star--three" cx="270" cy="157" r="5" fill="#3298F0"/>
        <path d="M160 57 198 79V127L160 149 122 127V79Z" fill="#173B59" stroke="#79C8FF" strokeWidth="2"/>
        <path d="M160 69 187 85V119L160 135 133 119V85Z" fill="url(#tonbytOrb)" opacity=".92"/>
        <path d="M160 83 176 92V112L160 121 144 112V92Z" fill="#E7F6FF"/>
        <path d="M160 88V116" stroke="#3298F0" strokeWidth="4" strokeLinecap="round"/>
        <path d="M151 101 160 110 171 96" fill="none" stroke="#3298F0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="160" cy="108" r="61" fill="none" stroke="#3298F0" strokeOpacity=".12" strokeWidth="1"/>
      </svg>
      <span className="art-caption">{variant === "welcome" ? "YOUR COMMUNITY. YOUR JOURNEY." : "DISCOVER · CONNECT · GROW"}</span>
    </div>
  );
}

const parseCampaignTimestamp = (value: string) => Date.parse(value.includes("T") ? value : value.replace(" ","T")+"Z");

// Agreed TONBYT launch schedule: allocations and GRAM distribution one day before listing.
const GRAM_LISTING_DATE: string | null = "2027-01-27";
const formatGramEventDate = (value: Date | null) => value && Number.isFinite(value.getTime()) ? value.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"}) : "To be announced";

type User = {
  id: string;
  first_name: string;
  last_name: string | null;
  username: string | null;
  language_code: string | null;
  photo_url: string | null;
  display_name: string | null;
  onboarding_completed_at: string | null;
  created_at: string;
};

type CoreSummary = { level: string; ratePerCycle: number; cycleDurationSeconds: number; progress?: {checkins:number;qualifyingTasks:number;verifiedDirectReferrals:number;nextLevel?:{name:string;rate:number;checkins:number;tasks:number;referrals:number}|null}; boost?: {percentage:number;boosts:Array<{boost_type:string;percentage:number;expires_at:string}>}; cycle: { id: string; activated_at: string; completes_at: string; status: string } | null; canActivate: boolean; canCollect: boolean; progressSeconds: number; remainingSeconds: number; accumulated: number };
type CheckinSummary = { today:string; currentStreak:number; lastCheckinDate:string|null; cooldownStartedAt:string|null; nextClaimAt:string|null; graceDaysAvailable:number; successesSinceGrace:number; canClaim:boolean; todayClaim?:unknown; schedule:Array<{day:number;tonbyt:number;bytPoints:number;status:string}>; recent:Array<{checkin_date:string;streak_day:number;schedule_day:number;grace_day_used:number}>; nextMilestone:number|null };
type RewardSummary = { balances: { TONBYT: number; BYT_POINTS: number }; ledger: Array<{ currency: "TONBYT" | "BYT_POINTS"; amount: number; reward_type: string; created_at: string }> };
type ParticipationSummary = {
  tonbytTenure: { status: string; firstSeenAt: string; days: number | null };
  status: string;
  totalEngagementEvents: number;
  engagementEventsLast7Days: number;
  engagementEventsLast30Days: number;
  activeDaysLast30Days: number;
  lastEngagementAt: string | null;
  windows: string;
};
type IdentitySummary = {
  seniority: {
    status: string;
    reason: string;
    estimate?: {
      estimatedRegistrationDate: string;
      estimatedAgeDays: number;
      estimatedAgeMonths: number;
      eligibleByEstimate: boolean;
      confidence: string;
      uncertainty: string;
    };
  };
  eligibility: { status: string; minimumAgeMonths: number; confidence?: string; reason?: string };
  activity?: { status: string; category: string; score: number; confidence: string; explanation: string };
  combinedTitle?: { status: string; value: string | null };
};
type IdentityHistoryItem = {
  id: string;
  seniority_category: string | null;
  activity_category: string | null;
  combined_title: string | null;
  seniority_percentile: number | null;
  activity_percentile: number | null;
  seniority_method: string | null;
  activity_method: string | null;
  seniority_confidence: string | null;
  activity_confidence: string | null;
  calculated_at: string;
};
type ActivityTimelineEvent = { event_type: string; source_type: string; occurred_at: string };
type TaskItem = {id:string;task_key:string;category:string;title:string;description:string;instructions:string;tonbyt_reward:number;byt_points_reward:number;frequency:string;verification_method:string;destination_url:string|null;status:string;review_reason?:string|null;share_completed?:number;share_required?:number;share_methods?:string|null};
type Challenge = {id:string;title:string;description:string;challenge_type:string;starts_at:string;ends_at:string;tonbyt_reward:number;byt_points_reward:number;featured:number;objectives:Array<{id:string;title:string;description:string;required_count:number;completed_count:number;complete:boolean}>;claimed:boolean;claimable:boolean};
type SharePreview = { cardType: string; seniorityCategory: string | null; activityCategory: string | null; combinedTitle: string; percentiles: string };
type ShareDialogState = { kind:"identity"|"invite"|"founders"; title:string; caption:string; text:string; url:string; buttonText:string; preparedMessageId:string; mediaUrl:string; storyMediaUrl?:string; file:File; taskKey?:"first_identity_share"|"first_referral_share"; shareLinkId:string };
type Screen = "loading" | "share" | "eligibility" | "onboarding" | "home" | "profile" | "error";
type OnboardingStage = "intro" | "age" | "activity" | "identity" | "reward" | "founder";
type WelcomeRewardSummary = { amounts: { TONBYT: number; BYT_POINTS: number }; balances: { TONBYT: number; BYT_POINTS: number }; };
const API = import.meta.env.VITE_API_BASE_URL ?? "";

// Telegram's in-app browser can leave a fetch pending indefinitely on a
// transient connection. Bound startup/API requests so the branded loader
// always resolves into either the app or a recoverable error screen.
async function fetchTonbyt(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}
type TonbytClientDiagnostic = { kind: string; message: string; stack?: string; componentStack?: string; stage: string; timestamp: string; userAgent: string };
let tonbytStartupStage = "module_loaded";
let tonbytLastDiagnosticAt = 0;
const sanitizeDiagnosticText = (value: unknown, max = 1800) => String(value ?? "")
  .replace(/https?:\/\/[^\s)]+/g, (url) => { try { const parsed = new URL(url); return parsed.origin + parsed.pathname; } catch { return "[url]"; } })
  .replace(/Bearer\s+[^\s]+/gi, "Bearer [redacted]")
  .replace(/(?:initData|token|authorization|session)=?[^&\s]*/gi, "[redacted]")
  .slice(0, max);
function reportTonbytClientDiagnostic(input: { kind: string; message: unknown; stack?: unknown; componentStack?: unknown }) {
  const now = Date.now();
  if (now - tonbytLastDiagnosticAt < 2500) return;
  tonbytLastDiagnosticAt = now;
  const report: TonbytClientDiagnostic = {
    kind: sanitizeDiagnosticText(input.kind, 80),
    message: sanitizeDiagnosticText(input.message, 1200),
    stack: sanitizeDiagnosticText(input.stack, 1800),
    componentStack: sanitizeDiagnosticText(input.componentStack, 1200),
    stage: tonbytStartupStage,
    timestamp: new Date(now).toISOString(),
    userAgent: sanitizeDiagnosticText(navigator.userAgent, 300),
  };
  try {
    void fetch(API + "/api/diagnostics/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
      keepalive: true,
      credentials: "omit",
    }).catch(() => {});
  } catch { /* Diagnostics must never interrupt app startup. */ }
}

class TonbytErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    reportTonbytClientDiagnostic({ kind: "react_render_error", message: error.message, stack: error.stack, componentStack: info.componentStack });
  }
  render() {
    if (this.state.failed) return (
      <main className="app-shell" role="alert">
        <section className="loading-screen">
          <h1>TONBYT</h1>
          <p>Something interrupted this screen. Your account data is safe.</p>
          <button className="primary-button" type="button" onClick={() => window.location.reload()}>Reload TONBYT <span>→</span></button>
        </section>
      </main>
    );
    return this.props.children;
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("error", event => reportTonbytClientDiagnostic({
    kind: "window_error",
    message: event.message || "Uncaught browser error",
    stack: event.error instanceof Error ? event.error.stack : "",
  }));
  window.addEventListener("unhandledrejection", event => {
    const reason = event.reason;
    reportTonbytClientDiagnostic({
      kind: "unhandled_rejection",
      message: reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "Unhandled promise rejection",
      stack: reason instanceof Error ? reason.stack : "",
    });
  });
}

function FounderClockDigits({ value }: { value: string }) {
  const segments: Record<string, string[]> = {
    "0": ["a","b","c","d","e","f"], "1": ["b","c"], "2": ["a","b","g","e","d"],
    "3": ["a","b","g","c","d"], "4": ["f","g","b","c"], "5": ["a","f","g","c","d"],
    "6": ["a","f","g","e","c","d"], "7": ["a","b","c"], "8": ["a","b","c","d","e","f","g"],
    "9": ["a","b","c","d","f","g"]
  };
  const shapes: Record<string, string> = {
    a:"M4 0 H13 L11 2 H6 Z", b:"M14 2 L16 4 V12 L14 14 L12 12 V4 Z",
    c:"M14 16 L16 14 V25 L14 28 L12 26 V18 Z", d:"M4 28 H13 L11 30 H6 Z",
    e:"M2 16 L4 18 V26 L2 28 L0 25 V18 Z", f:"M2 2 L4 4 V12 L2 14 L0 12 V4 Z",
    g:"M4 14 H13 L11 16 H6 Z"
  };
  return <svg className="founders-clock-digits" viewBox="0 0 39 30" role="img" aria-label={value}>
    {value.split("").map((digit,index)=><g key={index} transform={`translate(${index*21} 0)`}>
      {Object.entries(shapes).map(([segment,path])=><path key={segment} d={path} fill="currentColor" opacity={(segments[digit]??[]).includes(segment)?1:.12}/>)}
    </g>)}
  </svg>;
}

function App() {
  const wallet = useTonWallet();
  useEffect(() => {
    const clearStoryLaunchTimeout = () => {
      if (storyLaunchTimeoutRef.current !== null) {
        window.clearTimeout(storyLaunchTimeoutRef.current);
        storyLaunchTimeoutRef.current = null;
      }
    };
    const markStoryReturned = () => {
      if (!storyLaunchPendingRef.current || !storyWentBackgroundRef.current) return;
      clearStoryLaunchTimeout();
      storyLaunchPendingRef.current = false;
      storyWentBackgroundRef.current = false;
      setStoryAwaitingConfirmation(true);
    };
    const onVisibilityChange = () => {
      if (!storyLaunchPendingRef.current) return;
      if (document.visibilityState === "hidden") {
        storyWentBackgroundRef.current = true;
        clearStoryLaunchTimeout();
      } else {
        markStoryReturned();
      }
    };
    const onPageHide = () => {
      if (!storyLaunchPendingRef.current) return;
      storyWentBackgroundRef.current = true;
      clearStoryLaunchTimeout();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", markStoryReturned);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", markStoryReturned);
      clearStoryLaunchTimeout();
    };
  }, []);
  const [tonConnectUI] = useTonConnectUI();
  const [screen, setScreen] = useState<Screen>("loading");
  const [onboardingStage,setOnboardingStage]=useState<OnboardingStage>("intro");
  const [welcomeReward,setWelcomeReward]=useState<WelcomeRewardSummary|null>(null);
  const [welcomeRewardBusy,setWelcomeRewardBusy]=useState(false);
  const [welcomeGiftOpened,setWelcomeGiftOpened]=useState(false);
  const [welcomeRewardRevealed,setWelcomeRewardRevealed]=useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [participation, setParticipation] = useState<ParticipationSummary | null>(null);
  const [rewards, setRewards] = useState<RewardSummary | null>(null);
  const [core, setCore] = useState<CoreSummary | null>(null);
  const [checkins, setCheckins] = useState<CheckinSummary | null>(null);
  const [checkinBusy, setCheckinBusy] = useState(false);
  const [coreBusy, setCoreBusy] = useState(false);
  const [autoClaimPricing, setAutoClaimPricing] = useState<Array<{durationDays:number;bytPointsCost:number|null}>>([]);
  const [autoClaimActive, setAutoClaimActive] = useState<{duration_days:number;expires_at:string}|null>(null);
  const [autoClaimRequestKey, setAutoClaimRequestKey] = useState<string | null>(null);
  const [clock, setClock] = useState(Date.now());
  const refreshedCoreCycle = useRef<string | null>(null);
  const refreshedCheckinUnlock = useRef<string | null>(null);
  const [identity, setIdentity] = useState<IdentitySummary | null>(null);
  const [identityHistory, setIdentityHistory] = useState<IdentityHistoryItem[]>([]);
  const [shareConsent, setShareConsent] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareDialog, setShareDialog] = useState<ShareDialogState | null>(null);
  const [shareActionBusy, setShareActionBusy] = useState(false);
  const [shareProgress, setShareProgress] = useState("CONNECTING");
  const [storyAwaitingConfirmation, setStoryAwaitingConfirmation] = useState(false);
  const [shareTaskProgress,setShareTaskProgress]=useState<{completed:number;required:number;methods:string[]}>({completed:0,required:0,methods:[]});
  const storyLaunchPendingRef = useRef(false);
  const storyWentBackgroundRef = useRef(false);
  const storyLaunchTimeoutRef = useRef<number | null>(null);
  const [externalAwaitingConfirmation, setExternalAwaitingConfirmation] = useState(false);
  const [externalSharePickerOpen, setExternalSharePickerOpen] = useState(false);
  const [sharePreview, setSharePreview] = useState<SharePreview | null>(null);
  const [shareBotUrl, setShareBotUrl] = useState("");
  const [activityEvents, setActivityEvents] = useState<ActivityTimelineEvent[]>([]);
  const [tasks,setTasks]=useState<TaskItem[]>([]);
  const [challenges,setChallenges]=useState<Challenge[]>([]);
  const [leaderboard,setLeaderboard]=useState<{rows:Array<any>;current:any;total:number;refreshedAt:string|null}>({rows:[],current:null,total:0,refreshedAt:null});
  const [leaderboardVisible,setLeaderboardVisible]=useState(10);
  const [challengeBusy,setChallengeBusy]=useState<string|null>(null);
  const [taskDrafts,setTaskDrafts]=useState<Record<string,string>>({});
  const [taskBusy,setTaskBusy]=useState<string|null>(null);
  const [referralShareUrl,setReferralShareUrl]=useState("");
  const [foundersShareUrl,setFoundersShareUrl]=useState("");
  const [identityStoryMediaUrl,setIdentityStoryMediaUrl]=useState("");
  const [taskStoryMediaUrl,setTaskStoryMediaUrl]=useState("");
  const [foundersStoryMediaUrl,setFoundersStoryMediaUrl]=useState("");
  const [referralData,setReferralData]=useState<any>(null);
  const [gramPreview,setGramPreview]=useState<any>(null);
  const [gramBalance,setGramBalance]=useState<number|null>(null);
  const [telegramUserId,setTelegramUserId]=useState("");
  const [withdrawTimelineOpen,setWithdrawTimelineOpen]=useState(false);
  const isCodeRushDev = telegramUserId === "840031222";
  const gramListingDate = GRAM_LISTING_DATE ? new Date(GRAM_LISTING_DATE+"T12:00:00") : null;
  const gramDistributionDate = gramListingDate ? new Date(gramListingDate.getTime()-24*60*60*1000) : null;
  const [gramJoinBusy,setGramJoinBusy]=useState(false);
  const [activeGramCampaign,setActiveGramCampaign]=useState<"referral"|"milestones"|null>(null);
  const [gramPreviewError,setGramPreviewError]=useState("");
  const [friendsDataError,setFriendsDataError]=useState("");
  const [friendsRefreshing,setFriendsRefreshing]=useState(false);
  const [marketerData,setMarketerData]=useState<any>(null);
  const [friendsView,setFriendsView]=useState<"friends"|"marketing">("friends");
  const [foundersData,setFoundersData]=useState<any>(null);
  const [foundersBusy,setFoundersBusy]=useState(false);
  const [foundersLaunchOpen,setFoundersLaunchOpen]=useState(false);
  const [foundersCountdownNow,setFoundersCountdownNow]=useState(Date.now());
  useEffect(()=>{const interval=window.setInterval(()=>setFoundersCountdownNow(Date.now()),1000);return()=>window.clearInterval(interval);},[]);
  const [mysteryBoxes,setMysteryBoxes]=useState<any>(null);
  const [boxBusy,setBoxBusy]=useState(false);
  const [bpShortfallTier,setBpShortfallTier]=useState<{name:string;price:number;balance:number}|null>(null);
    const [vaultPurchase,setVaultPurchase]=useState<{purchase:any;tier:any}|null>(null);
  const [boxPurchaseRequestKey,setBoxPurchaseRequestKey]=useState<{key:string;tierKey:string}|null>(null);
  const [unwrapBusy,setUnwrapBusy]=useState(false);
  const [celebration,setCelebration]=useState<RewardCelebrationData|null>(null);
  const [coreActivationNotice,setCoreActivationNotice]=useState(false);
  const [profileNameHelpOpen,setProfileNameHelpOpen]=useState(false);
  const [profileNameCopyStatus,setProfileNameCopyStatus]=useState("");
  const [activeTab,setActiveTab]=useState("home");
  const [homeSection,setHomeSection]=useState<"core"|"boosters">("core");
  const [taskSection,setTaskSection]=useState<"tasks"|"vault">("tasks");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [supportCategory,setSupportCategory]=useState("other");
  const [supportSubject,setSupportSubject]=useState("");
  const [supportDescription,setSupportDescription]=useState("");
  const [supportCases,setSupportCases]=useState<Array<{id:string;category:string;subject:string;status:string;resolution:string|null;created_at:string}>>([]);
  const [supportBusy,setSupportBusy]=useState(false);
  const [walletPickerOpen,setWalletPickerOpen]=useState(false);
  const [walletPickerLoading,setWalletPickerLoading]=useState(false);
  const [walletPickerError,setWalletPickerError]=useState("");
  const [walletOptions,setWalletOptions]=useState<Array<{appName:string;name:string;imageUrl:string}>>([]);
  const [walletVerificationFailed,setWalletVerificationFailed]=useState(false);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const token = sessionStorage.getItem("tonbyt_session");
    const response = await fetchTonbyt(API + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...init.headers,
      },
    });
    const data = await response.json().catch(() => ({})) as {
      [key:string]:any; user?: User; caseId: string; cases?: Array<{id:string;category:string;subject:string;status:string;resolution:string|null;created_at:string}>; referrals?: any; founders?: any; events?: ActivityTimelineEvent[]; participation?: ParticipationSummary;
      identity?: IdentitySummary; history?: IdentityHistoryItem[]; tasks?:TaskItem[]; challenges?:Challenge[]; submission?:{id:string;status:string}; core?: CoreSummary; checkins?: CheckinSummary; checkin?: {tonbytReward:number;bytPointsReward:number;milestoneTonbyt:number;milestoneBytPoints:number;streakDay:number;graceDayUsed:boolean;graceDayEarned:boolean}; collection?: { amount: number; currency: "TONBYT" };
      consent?: { active: boolean }; share?: { url: string }; rewards?: RewardSummary; leaderboard?: Array<{rank:number;displayName:string;activityCount?:number;achievements?:number}>; rewardCredited?: boolean; alreadyCredited?: boolean; alreadyClaimed?: boolean; amounts?: {TONBYT:number;BYT_POINTS:number}; pricing?: Array<{durationDays:number;bytPointsCost:number|null}>; active?: {duration_days:number;expires_at:string}|null; autoClaim?: {durationDays:number;bytPointsCost:number;startsAt:string;expiresAt:string}; error?: string; payload?:string; referralUrl?:string; linkId?:string;
    };
    if (!response.ok) {
      if (response.status === 401) {
        sessionStorage.removeItem("tonbyt_session");
        throw new Error("Your session has expired. Close and reopen TONBYT in Telegram to reconnect.");
      }
      throw new Error(data.error ?? "Something went wrong. Please try again.");
    }
    return data;
  }, []);

  const refreshFriendsPage = useCallback(async () => {
    if (!user) return;
    const isPrivateTester = telegramUserId === "840031222";
    setFriendsRefreshing(true);
    setFriendsDataError("");
    if (isPrivateTester) setGramPreviewError("");
    try {
      // Refresh referral data and the private preview independently. A problem
      // in one endpoint must not hide the other section from the member.
      const referrals = await request("/api/referrals/dashboard");
      setReferralData(referrals.referrals ?? null);
    } catch (cause) {
      setFriendsDataError(cause instanceof Error ? cause.message : "Your referral data could not be refreshed.");
    }
    try {
      if (!isPrivateTester) { setGramPreview(null); return; }
      const gram = await request("/api/gram/preview");
      setGramPreview(gram.preview ?? null);
      setGramPreviewError("");
    } catch (cause) {
      setGramPreview(null);
      if (isPrivateTester) setGramPreviewError(cause instanceof Error ? cause.message : "The private GRAM preview could not be loaded.");
    } finally {
      setFriendsRefreshing(false);
    }
  }, [request, user, telegramUserId]);

  const joinGramReferralCampaign = useCallback(async () => {
    setGramJoinBusy(true);
    setError("");
    try {
      await request("/api/gram/referral/join", { method: "POST" });
      await refreshFriendsPage();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to activate the GRAM referral campaign.");
    } finally {
      setGramJoinBusy(false);
    }
  }, [request, refreshFriendsPage]);

  useEffect(() => {
    if (activeTab !== "referrals" || !user) return;
    void refreshFriendsPage();
  }, [activeTab, user?.id, refreshFriendsPage]);

  const refreshFoundersData = useCallback(async () => {
    try {
      const [foundersResult, referralResult] = await Promise.all([
        request("/api/founders/status"),
        request("/api/referrals/dashboard"),
      ]);
      setFoundersData(foundersResult.founders ?? null);
      setReferralData(referralResult.referrals ?? null);
    } catch {
      // Keep the last successfully loaded status visible if a refresh is interrupted.
    }
  }, [request]);

  const prepareTonProofRequest = useCallback(async () => {
    const challenge = await request("/api/ton-proof/payload", { method: "POST" });
    if (typeof challenge.payload !== "string" || !challenge.payload) {
      throw new Error("Unable to prepare TON wallet verification. Please try again.");
    }
    await tonConnectUI.setConnectRequestParameters({ state: "ready", value: { tonProof: challenge.payload } });
  }, [request, tonConnectUI]);

  const openTonWalletPicker = async () => {
    setWalletPickerOpen(true);
    setWalletPickerLoading(true);
    setWalletPickerError("");
    setError("");
    try {
      // Always attach a fresh proof challenge before opening a wallet. The initial
      // background request may still be pending when the user taps Connect.
      await prepareTonProofRequest();
      const available = await tonConnectUI.getWallets();
      const filtered = available
        .filter(item => item.appName !== "telegram")
        .map(item => ({ appName:item.appName, name:item.name, imageUrl:item.imageUrl }))
        .sort((a,b) => a.appName === "gramwallet" ? -1 : b.appName === "gramwallet" ? 1 : 0);
      setWalletOptions(filtered);
      if (!filtered.length) setWalletPickerError("No compatible TON wallets are available right now.");
    } catch {
      setWalletPickerError("Unable to load TON wallets. Please try again.");
    } finally {
      setWalletPickerLoading(false);
    }
  };

  const selectTonWallet = async (appName:string) => {
    setWalletPickerOpen(false);
    setWalletPickerError("");
    try {
      // A wallet connected without a proof must start a fresh TON Connect
      // session; reconnecting against the old session cannot add tonProof.
      if (wallet && !(wallet as any).connectItems?.tonProof?.proof) {
        await tonConnectUI.disconnect();
      }
      await prepareTonProofRequest();
      await tonConnectUI.openSingleWalletModal(appName);
    } catch (cause) {
      setWalletVerificationFailed(true);
      setError(cause instanceof Error ? cause.message : "Unable to open this TON wallet.");
    }
  };

  const loadTelegramPhotoDataUrl = useCallback(async (): Promise<string | undefined> => {
    try {
      const result = await request("/api/me/avatar");
      return typeof result.dataUrl === "string" && result.dataUrl.startsWith("data:image/") ? result.dataUrl : undefined;
    } catch {
      return undefined;
    }
  }, [request]);

  const prepareTonbytShareCard = async (file: File, details: { caption: string; buttonText: string; url: string }) => {
    const imageBase64 = await tonbytShareCardBase64(file);
    const prepared = await request("/api/share/prepare", {
      method: "POST",
      body: JSON.stringify({ imageBase64, caption: details.caption, buttonText: details.buttonText, buttonUrl: details.url }),
    });
    if (!prepared.preparedMessageId || !prepared.mediaUrl) throw new Error("Telegram could not prepare the personalised share card.");
    return { preparedMessageId: prepared.preparedMessageId as string, mediaUrl: prepared.mediaUrl as string };
  };

  const prepareTonbytStoryMedia = async (file: File) => {
    const imageBase64 = await tonbytShareCardBase64(file);
    const prepared = await request("/api/share/story-media", {
      method: "POST",
      body: JSON.stringify({ imageBase64 }),
    });
    if (!prepared.mediaUrl || !/^https:\/\//i.test(prepared.mediaUrl)) {
      throw new Error("Telegram Story media could not be prepared. Please try again.");
    }
    const mediaUrl = new URL(prepared.mediaUrl);
    if (mediaUrl.protocol !== "https:") throw new Error("Telegram Story media must use a secure HTTPS address.");
    // The upload endpoint validates the complete JPEG signature and size before
    // storing it. Re-downloading the same image here only adds latency and traffic.
    return { mediaUrl: mediaUrl.toString() };
  };

  const finishShareTask = async (platform: "telegram_story"|"telegram_chat"|"external", method: "status"|"contacts"|"groups"|"external") => {
    if (!shareDialog) return;
    if (!shareDialog.taskKey) {
      setNotice("Your TONBYT card has been shared.");
      setShareDialog(null); setStoryAwaitingConfirmation(false); setExternalAwaitingConfirmation(false); setExternalSharePickerOpen(false);
      return;
    }
    const result = await request("/api/tasks/share-complete", {
      method: "POST",
      body: JSON.stringify({ taskKey: shareDialog.taskKey, shareLinkId: shareDialog.shareLinkId, platform, method }),
    });
    const [taskList,rewardSummary]=await Promise.all([
      request("/api/tasks").then(r=>r.tasks??[]),
      request("/api/rewards/summary").then(r=>r.rewards??null),
    ]);
    setTasks(taskList); setRewards(rewardSummary);
    if(result.progress){setShareTaskProgress({completed:result.progress.completed,required:result.progress.required,methods:Array.isArray(result.progress.methods)?result.progress.methods:[]});}
    if (result.amounts?.TONBYT || result.amounts?.BYT_POINTS) {
      setCelebration({id:crypto.randomUUID(),title:"Share task completed",value:"+"+Number(result.amounts.TONBYT??0).toLocaleString()+" TONBYT",secondary:result.amounts.BYT_POINTS? "+"+Number(result.amounts.BYT_POINTS).toLocaleString()+" BYT Points":undefined,detail:"You completed every required sharing method. Your TONBYT reward has been credited."});
      setShareDialog(null); setStoryAwaitingConfirmation(false); setExternalAwaitingConfirmation(false); setExternalSharePickerOpen(false);
    } else {
      const completed=Number(result.progress?.completed??0),required=Number(result.progress?.required??(shareDialog.taskKey==="first_identity_share"?4:3));
      setStoryAwaitingConfirmation(false); setExternalAwaitingConfirmation(false); setExternalSharePickerOpen(false);
    }
  };

  const chooseShareDestination = async (destination: "story"|"contacts"|"groups"|"external") => {
    if (!shareDialog || shareActionBusy) return;
    if (destination === "external") {
      setExternalSharePickerOpen(true);
      return;
    }
    setShareActionBusy(true); setError("");
    try {
      if (destination === "story") {
        // Use Telegram's own WebApp bridge only. Do not mix the legacy
        // telegram-web-app.js bridge with @telegram-apps/sdk: both install
        // competing event handlers for the same native WebView protocol.
        const webApp = window.Telegram?.WebApp;
        const shareToStory = webApp?.shareToStory;
        if (!webApp || typeof shareToStory !== "function") {
          throw new Error("This Telegram app does not expose Story sharing. Please update Telegram and reopen TONBYT.");
        }
        if (webApp.isVersionAtLeast && !webApp.isVersionAtLeast("7.8")) {
          throw new Error("Telegram Story sharing requires Telegram version 7.8 or later. Please update Telegram and reopen TONBYT.");
        }
        // All media preparation is completed before this tap. The native
        // handoff itself stays synchronous inside the user's tap handler.
        const storyUrl = shareDialog.storyMediaUrl;
        if (!storyUrl || !/^https:\/\//i.test(storyUrl)) throw new Error("The vertical TONBYT Story image is not ready. Please close this window and try again.");
        const referralUrl = shareDialog.url;
        if (!/^https:\/\//i.test(referralUrl)) throw new Error("Your tracked TONBYT invitation link is invalid. Please regenerate the share card.");
        const storyCaption = (shareDialog.caption.slice(0, Math.max(0, 190 - referralUrl.length)) + "\n" + referralUrl).slice(0, 200);
        storyLaunchPendingRef.current = true;
        storyWentBackgroundRef.current = false;
        if (storyLaunchTimeoutRef.current !== null) window.clearTimeout(storyLaunchTimeoutRef.current);
        // This native bridge call must remain synchronous in the original tap
        // handler. Do not await network work or UI state before invoking it.
        shareToStory.call(webApp, storyUrl, { text: storyCaption });
        reportTonbytClientDiagnostic({ kind: "story_share_requested", message: JSON.stringify({ telegramVersion: webApp.version ?? "unknown", platform: webApp.platform ?? "unknown", methodAvailable: typeof shareToStory === "function", mediaProtocol: new URL(storyUrl).protocol, mediaEndpoint: "/api/share/media/[token]", captionLength: storyCaption.length }) });
        // Telegram's method has no success callback. If the Mini App never
        // leaves the foreground, report that the handoff was not observable;
        // never treat the method call itself as a successful share.
        storyLaunchTimeoutRef.current = window.setTimeout(() => {
          storyLaunchTimeoutRef.current = null;
          if (storyLaunchPendingRef.current && !storyWentBackgroundRef.current) {
            storyLaunchPendingRef.current = false;
            reportTonbytClientDiagnostic({ kind: "story_share_no_handoff", message: "Telegram did not background the Mini App after the native Story request." });
          }
        }, 10000);
      } else {
        const telegramShare = window.Telegram?.WebApp?.shareMessage;
        if (!telegramShare) throw new Error("Telegram's native chat sharing is not available in this Telegram version.");
        const success = await new Promise<boolean>((resolve, reject) => {
          try { telegramShare.call(window.Telegram?.WebApp, shareDialog.preparedMessageId, resolve); }
          catch (cause) { reject(cause); }
        });
        if (success) await finishShareTask("telegram_chat",destination==="groups"?"groups":"contacts");
        else setNotice("Sharing was cancelled. Your task is still available.");
      }
    } catch (cause) {
      if (destination === "story") {
        storyLaunchPendingRef.current = false;
        storyWentBackgroundRef.current = false;
        if (storyLaunchTimeoutRef.current !== null) {
          window.clearTimeout(storyLaunchTimeoutRef.current);
          storyLaunchTimeoutRef.current = null;
        }
        reportTonbytClientDiagnostic({ kind: "story_share_launch_error", message: cause instanceof Error ? cause.message : String(cause), stack: cause instanceof Error ? cause.stack : "" });
      }
      if (!(cause instanceof DOMException && cause.name === "AbortError")) setError(cause instanceof Error ? cause.message : "Unable to share this TONBYT card.");
    } finally { setShareActionBusy(false); }
  };

  const shareToExternalPlatform = async (platform: "whatsapp"|"facebook"|"instagram"|"x") => {
    if (!shareDialog || shareActionBusy) return;
    setExternalSharePickerOpen(false);
    setShareActionBusy(true); setError("");
    try {
      const shareText = shareDialog.text + " " + shareDialog.url;
      if (platform === "instagram") {
        // Instagram accepts image uploads, not ordinary URL-share intents.
        if (typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({files:[shareDialog.file]})) {
          await navigator.share({files:[shareDialog.file], title:shareDialog.title, text:shareDialog.caption + " " + shareDialog.url});
          await finishShareTask("external","external");
          return;
        }
        const objectUrl=URL.createObjectURL(shareDialog.file);
        const anchor=document.createElement("a");
        anchor.href=objectUrl; anchor.download=shareDialog.file.name; anchor.click();
        window.setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
        window.Telegram?.WebApp?.openLink?.("https://www.instagram.com/");
        setExternalAwaitingConfirmation(true);
      } else {
        const target = platform === "whatsapp"
          ? "https://wa.me/?text=" + encodeURIComponent(shareText)
          : platform === "facebook"
            ? "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(shareDialog.url)
            : "https://twitter.com/intent/tweet?text=" + encodeURIComponent(shareDialog.text) + "&url=" + encodeURIComponent(shareDialog.url);
        const webApp=window.Telegram?.WebApp;
        if (webApp?.openLink) webApp.openLink(target);
        else window.open(target,"_blank","noopener,noreferrer");
        setExternalAwaitingConfirmation(true);
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") {
        setNotice("Sharing was cancelled. Your task is still available.");
      } else setError(cause instanceof Error ? cause.message : "Unable to open the selected sharing app.");
    } finally { setShareActionBusy(false); }
  };

  const confirmExternalShare = async () => {
    if (!shareDialog || !externalAwaitingConfirmation || shareActionBusy) return;
    setShareActionBusy(true);
    try { await finishShareTask("external","external"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to confirm your share."); }
    finally { setShareActionBusy(false); }
  };

  const confirmStoryPublished = async () => {
    if (!shareDialog || !storyAwaitingConfirmation || shareActionBusy) return;
    setShareActionBusy(true);
    try { await finishShareTask("telegram_story","status"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to confirm your Story share."); }
    finally { setShareActionBusy(false); }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void prepareTonProofRequest()
      .catch(() => { /* The Connect action retries challenge preparation before opening a wallet. */ });
    return () => { cancelled = true; };
  }, [user?.id, prepareTonProofRequest]);

  useEffect(() => {
    if (!user) return;
    let cancelled=false;
    void request("/api/support/cases").then(result=>{if(!cancelled)setSupportCases(result.cases??[]);}).catch(()=>{});
    return ()=>{cancelled=true;};
  },[user?.id,request]);

  const submitSupportCase = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSupportBusy(true);setError("");setNotice("");
    try {
      const result=await request("/api/support/cases",{method:"POST",body:JSON.stringify({category:supportCategory,subject:supportSubject,description:supportDescription})});
      setSupportCases(current=>[{id:result.caseId,category:supportCategory,subject:supportSubject,status:"open",resolution:null,created_at:new Date().toISOString()},...current]);
      setSupportSubject("");setSupportDescription("");
      setNotice("Your support request has been submitted. You can track its status here.");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Unable to submit your support request."); }
    finally { setSupportBusy(false); }
  };

  const walletRewarded = useRef<string | null>(null);
  useEffect(() => {
    if (!wallet || !user) return;
    const connectionKey = wallet.account.address + ":" + wallet.device.appName;
    if (walletRewarded.current === connectionKey) return;
    const reply = (wallet as any).connectItems?.tonProof;
    if (!reply || !("proof" in reply)) {
      // A restored TON Connect session has no fresh proof. Keep the wallet linked
      // in the UI and offer an explicit reconnect instead of raising a global error.
      setWalletVerificationFailed(true);
      return;
    }
    walletRewarded.current = connectionKey;
    setWalletVerificationFailed(false);
    void (async () => {
      try {
        await request("/api/ton-proof/verify", {
          method: "POST",
          body: JSON.stringify({
            address: wallet.account.address,
            network: wallet.account.chain,
            public_key: wallet.account.publicKey,
            appName: wallet.device.appName,
            proof: { ...reply.proof, state_init: wallet.account.walletStateInit },
          }),
        });
        const result = await request("/api/tasks/wallet/connect", {
          method: "POST",
          body: JSON.stringify({ address: wallet.account.address, appName: wallet.device.appName }),
        });
        setTasks(await request("/api/tasks").then(r => r.tasks ?? []));
        setRewards(await request("/api/rewards/summary").then(r => r.rewards ?? null));
        const founderStatus = await request("/api/founders/status");
        setFoundersData(founderStatus.founders ?? null);
        setWalletVerificationFailed(false);
        if (result.rewardCredited) setCelebration({id:crypto.randomUUID(),title:"TON wallet connected",value:"+"+(result.amounts?.TONBYT??0).toLocaleString()+" TONBYT",secondary:(result.amounts?.BYT_POINTS??0)>0?"+"+(result.amounts?.BYT_POINTS??0).toLocaleString()+" BYT Points":undefined,detail:"Your wallet achievement is complete. Congratulations!"});
      } catch (cause) {
        walletRewarded.current = null;
        setWalletVerificationFailed(true);
        setError(cause instanceof Error ? cause.message : "Unable to verify TON wallet ownership.");
      }
    })();
  }, [wallet?.account.address, wallet?.device.appName, user?.id, tasks, request]);


  useEffect(() => {
    const start = async () => {
      const shareToken = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("share");
      if (shareToken) {
        try {
          const previewResponse = await fetch(API + "/api/identity/shares/preview", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: shareToken }),
          });
          const previewData = await previewResponse.json() as { preview?: SharePreview; error?: string };
          if (!previewResponse.ok || !previewData.preview) throw new Error(previewData.error ?? "This identity share link is unavailable.");
          setSharePreview(previewData.preview);
          const botResponse = await fetch(API + "/api/telegram/bot-info");
          const botData = await botResponse.json() as { url?: string };
          setShareBotUrl(botResponse.ok ? botData.url ?? "" : "");
          setScreen("share");
        } catch (cause) {
          setScreen("error");
          setError(cause instanceof Error ? cause.message : "Unable to load this identity card.");
        }
        return;
      }

      const telegram = window.Telegram?.WebApp;
      setTelegramUserId(String(telegram?.initDataUnsafe?.user?.id ?? ""));
      telegram?.ready();
      telegram?.expand();
      telegram?.setHeaderColor?.("#151E27");
      telegram?.setBackgroundColor?.("#151E27");
      if (!telegram?.initData) {
        setScreen("error");
        setError("Open TONBYT inside Telegram to create or access your account.");
        return;
      }

      try {
        const auth = await fetchTonbyt(API + "/api/auth/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: telegram.initData }),
        });
        const authData = await auth.json() as { token?: string; user?: User; error?: string };
        if (!auth.ok || !authData.token || !authData.user) {
          throw new Error(authData.error ?? "We couldn't verify your Telegram account.");
        }
        sessionStorage.setItem("tonbyt_session", authData.token);
        tonbytStartupStage = "telegram_auth_succeeded";

        // Read the canonical profile after authentication so the app always
        // renders the latest server-side onboarding and profile state.
        const profile = await request("/api/me");
        if (!profile.user) throw new Error("We couldn't load your TONBYT profile.");
        setUser(profile.user);
        tonbytStartupStage = "profile_loaded";
        const telegramProfileName = [profile.user.first_name, profile.user.last_name].filter(Boolean).join(" ").trim().slice(0, 40);
        setName(profile.user.display_name || (telegramProfileName.length >= 2 ? telegramProfileName : "Telegram member"));
        // Resolve only the data required to choose the first real screen before
        // dismissing the branded loader. Secondary dashboard data loads after.
        let eligibleByEstimate = false;
        try {
          const identityResult = await request("/api/identity/summary");
          setIdentity(identityResult.identity ?? null);
          eligibleByEstimate = identityResult.identity?.eligibility?.status === "eligible_by_estimate";
        } catch { setIdentity(null); }
        const storyProgressKey="tonbyt:welcome-story:"+profile.user.id;
        const savedStoryStage=localStorage.getItem(storyProgressKey);
        const resumableStage=(["age","activity","identity","reward","founder"] as string[]).includes(savedStoryStage??"")?savedStoryStage as OnboardingStage:null;
        if(!profile.user.onboarding_completed_at){setOnboardingStage("intro");setScreen(eligibleByEstimate?"onboarding":"eligibility");}
        else if(resumableStage){setOnboardingStage(resumableStage);setScreen("onboarding");}
        else setScreen("home");
        tonbytStartupStage = "first_screen_selected";

        // Load the remaining dashboard data in parallel so it never holds the
        // first screen behind a long chain of unrelated API requests.
        void Promise.all([
          request("/api/rewards/summary").then(result => setRewards(result.rewards ?? null)).catch(() => setRewards(null)),
          String(telegram?.initDataUnsafe?.user?.id ?? "") === "840031222"
            ? request("/api/gram/preview").then(result=>setGramPreview(result.preview??null)).catch(()=>setGramPreview(null))
            : Promise.resolve(setGramPreview(null)),
          String(telegram?.initDataUnsafe?.user?.id ?? "") === "840031222"
            ? request("/api/gram/balance").then(result=>setGramBalance(Number(result.balance??0))).catch(()=>setGramBalance(0))
            : Promise.resolve(setGramBalance(null)),
          request("/api/tasks").then(result => setTasks(result.tasks ?? [])).catch(() => setTasks([])),
          request("/api/challenges").then(result => setChallenges(result.challenges ?? [])).catch(() => setChallenges([])),
          request("/api/marketer/dashboard").then(result=>setMarketerData(result)).catch(()=>setMarketerData(null)),
          Promise.all([request("/api/referrals/dashboard"), request("/api/founders/status")]).then(async ([referralResult, foundersResult]) => {
            setReferralData(referralResult.referrals ?? null);
            const founderState = foundersResult.founders ?? null;
            setFoundersData(founderState);
            if (founderState?.campaign?.open && founderState?.requirements?.identityDiscovery) {
              const landingKey = "tonbyt:founders-first-landing:" + String(profile.user?.id ?? telegram?.initDataUnsafe?.user?.id ?? "member");
              if (!localStorage.getItem(landingKey)) {
                localStorage.setItem(landingKey, "1");
                setActiveTab("founders");
              }
            }
            try { const boxes=await request("/api/mystery-boxes"); setMysteryBoxes(boxes); const sealed=(boxes.purchases??[]).find((purchase:any)=>purchase.status==="sealed"); if(sealed){const tier=(boxes.catalogue?.tiers??[]).find((item:any)=>item.tier_key===sealed.tier_key); if(tier)setVaultPurchase({purchase:sealed,tier});} } catch { setMysteryBoxes(null); }
          }).catch(() => { setReferralData(null); setFoundersData(null); }),
          request("/api/leaderboards/weekly-community").then(result=>{const normalizeRankRow=(row:any)=>({...row,displayName:String(row.displayName??row.display_name??"TONBYT Member"),tasksCount:Number(row.tasksCount??row.tasks_count??0),referralsCount:Number(row.referralsCount??row.referrals_count??0),photoUrl:row.photoUrl??row.photo_url??""});const liveRows=(result.leaderboard??[]).map(normalizeRankRow);const demoRows=developmentLeaderboard.map((row:any)=>({...normalizeRankRow(row),isDemo:true}));const rankedRows=[...liveRows,...demoRows].sort((a:any,b:any)=>{const scoreA=a.tasksCount+a.referralsCount;const scoreB=b.tasksCount+b.referralsCount;if(scoreA!==scoreB)return scoreB-scoreA;if(a.referralsCount!==b.referralsCount)return b.referralsCount-a.referralsCount;if(a.tasksCount!==b.tasksCount)return b.tasksCount-a.tasksCount;const idA=String(a.userId??a.user_id??a.id??a.displayName??"");const idB=String(b.userId??b.user_id??b.id??b.displayName??"");return idA.localeCompare(idB);}).map((row:any,index:number)=>({...row,rank:index+1}));const currentUser=result.currentUser?normalizeRankRow(result.currentUser):null;const currentId=currentUser?String(currentUser.userId??currentUser.user_id??currentUser.id??""): "";const currentRanked=currentUser?rankedRows.find((row:any)=>(currentId&&String(row.userId??row.user_id??row.id??"")===currentId)||String(row.displayName??"").trim().toLocaleLowerCase()===currentUser.displayName.trim().toLocaleLowerCase()):null;setLeaderboard({rows:rankedRows.slice(0,100),current:currentUser?{...currentUser,rank:currentRanked?.rank??currentUser.rank}:null,total:(result.totalParticipants??liveRows.length)+developmentLeaderboard.length,refreshedAt:result.refreshedAt??null});setLeaderboardVisible(10);}).catch(()=>{const demoRows=developmentLeaderboard.map((row:any)=>({...row,isDemo:true})).sort((a:any,b:any)=>(Number(b.tasksCount??0)+Number(b.referralsCount??0))-(Number(a.tasksCount??0)+Number(a.referralsCount??0))||Number(b.referralsCount??0)-Number(a.referralsCount??0)||Number(b.tasksCount??0)-Number(a.tasksCount??0)||String(a.displayName??"").localeCompare(String(b.displayName??""))).map((row:any,index:number)=>({...row,rank:index+1}));setLeaderboard({rows:demoRows,current:null,total:demoRows.length,refreshedAt:null});setLeaderboardVisible(10);}),
          request("/api/core/summary").then(result => setCore(result.core ?? null)).catch(() => setCore(null)),
          request("/api/checkins/calendar").then(result => setCheckins(result.checkins ?? null)).catch(() => setCheckins(null)),
          request("/api/core/auto-claim/pricing").then(result => { setAutoClaimPricing(result.pricing ?? []); setAutoClaimActive(result.active ?? null); }).catch(() => { setAutoClaimPricing([]); setAutoClaimActive(null); }),
          request("/api/participation/summary").then(async result => {
            setParticipation(result.participation ?? null);
            try { const activity = await request("/api/participation/activity?limit=8"); setActivityEvents(activity.events ?? []); } catch { setActivityEvents([]); }
          }).catch(() => { setParticipation(null); setActivityEvents([]); }),
          request("/api/identity/history").then(async result => {
            setIdentityHistory(result.history ?? []);
            try { const consent = await request("/api/identity/share-consent"); setShareConsent(consent.consent?.active ?? false); } catch { setShareConsent(false); }
          }).catch(() => { setIdentityHistory([]); setShareConsent(false); })
        ]).then(() => { tonbytStartupStage = "dashboard_data_loaded"; }).catch(cause => {
          reportTonbytClientDiagnostic({ kind: "dashboard_hydration_error", message: cause instanceof Error ? cause.message : "Dashboard hydration failed", stack: cause instanceof Error ? cause.stack : "" });
        });
      } catch (cause) {
        tonbytStartupStage = "startup_caught_error";
        reportTonbytClientDiagnostic({ kind: "startup_error", message: cause instanceof Error ? cause.message : "Startup failed", stack: cause instanceof Error ? cause.stack : "" });
        setScreen("error");
        setError(cause instanceof Error ? cause.message : "Unable to connect to TONBYT.");
      }
    };
    void start();
  }, [request]);

  useEffect(() => {
    if (screen !== "home" || (!core?.cycle && !checkins?.nextClaimAt)) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [screen, core?.cycle?.id, checkins?.nextClaimAt]);

  const refreshCore = async () => {
    const result = await request("/api/core/summary");
    setCore(result.core ?? null);
  };

  useEffect(() => {
    if (!core?.cycle || core.canCollect) return;
    const completesAt = Date.parse(core.cycle.completes_at.replace(" ", "T") + "Z");
    if (clock >= completesAt && refreshedCoreCycle.current !== core.cycle.id) {
      refreshedCoreCycle.current = core.cycle.id;
      void refreshCore().catch(() => { /* The server will retry on the next app refresh. */ });
    }
  }, [clock, core?.cycle?.id, core?.cycle?.completes_at, core?.canCollect]);

  useEffect(() => {
    if (!checkins?.nextClaimAt) return;
    const unlockAt = Date.parse(checkins.nextClaimAt);
    if (clock >= unlockAt && refreshedCheckinUnlock.current !== checkins.nextClaimAt) {
      refreshedCheckinUnlock.current = checkins.nextClaimAt;
      void request("/api/checkins/calendar")
        .then((result) => setCheckins(result.checkins ?? null))
        .catch(() => { refreshedCheckinUnlock.current = null; });
    }
  }, [clock, checkins?.nextClaimAt, request]);

  const startTask = async (task:TaskItem) => {
    setTaskBusy(task.id);setError("");setNotice("");
    try { await request("/api/tasks/"+encodeURIComponent(task.id)+"/start",{method:"POST"});setTasks(await request("/api/tasks").then(result=>result.tasks??[]));setNotice("Task started: "+task.title+". Complete the instructions and submit your evidence below."); }
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to start task.");}
    finally{setTaskBusy(null);}
  };
  const submitTask = async (task:TaskItem) => {
    setTaskBusy(task.id);setError("");setNotice("");
    try {
      await request("/api/tasks/"+encodeURIComponent(task.id)+"/submit",{method:"POST",body:JSON.stringify({submission:taskDrafts[task.id]??""})});
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      setTaskDrafts(old=>({...old,[task.id]:""}));
      setNotice("Your task submission is under review. Rewards are credited only after approval.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to submit task.");}
    finally{setTaskBusy(null);}
  };

  const addTonbytToTelegramName = async (task:TaskItem) => {
    setTaskBusy(task.id);setError("");setNotice("");
    try {
      await request("/api/tasks/"+encodeURIComponent(task.id)+"/start",{method:"POST"});
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      setProfileNameCopyStatus("");
      setProfileNameHelpOpen(true);
    } catch(cause) {
      setError(cause instanceof Error?cause.message:"Unable to start this task. Please try again.");
    } finally { setTaskBusy(null); }
  };

  const verifyTelegramProfileName = async (task:TaskItem) => {
    setTaskBusy(task.id);setError("");setNotice("");
    try {
      const result=await request("/api/tasks/telegram-profile-name/verify",{method:"POST"});
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      setRewards(await request("/api/rewards/summary").then(r=>r.rewards??null));
      if(result.rewardCredited)setCelebration({id:crypto.randomUUID(),title:"Telegram profile verified",value:"+"+(result.amounts?.TONBYT??550).toLocaleString()+" TONBYT",secondary:"+"+(result.amounts?.BYT_POINTS??150).toLocaleString()+" BYT Points",detail:"Your Telegram profile name now ends with TONBYT. Your one-time reward has been credited."});
      else if(result.alreadyCredited)setNotice("Your Telegram profile name is verified. This one-time reward has already been credited.");
      else if(result.verified===false){setProfileNameCopyStatus("");setProfileNameHelpOpen(true);}
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to verify your Telegram profile name.");}
    finally{setTaskBusy(null);}
  };

  const copyTelegramNameSuggestion = async () => {
    const suggestion=[user?.first_name,"TONBYT"].filter(Boolean).join(" ");
    try {
      await navigator.clipboard.writeText(suggestion);
      setProfileNameCopyStatus("Copied");
    } catch {
      setProfileNameCopyStatus("Select the suggested name to copy it.");
    }
  };

  const verifyTelegramChannel = async (task:TaskItem) => {
    setTaskBusy(task.id);setError("");setNotice("");
    try {
      const result=await request("/api/tasks/telegram-channel/verify",{method:"POST"});
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      if(result.alreadyClaimed)setNotice("This channel reward has already been claimed.");
      else setNotice("Membership verified. Your reward is ready to claim.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to verify Telegram channel membership.");}
    finally{setTaskBusy(null);}
  };

  const claimTelegramChannelReward = async (task:TaskItem) => {
    setTaskBusy(task.id);setError("");setNotice("");
    try {
      const result=await request("/api/tasks/telegram-channel/claim",{method:"POST"});
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      setRewards(await request("/api/rewards/summary").then(r=>r.rewards??null));
      if(result.rewardCredited)setCelebration({id:crypto.randomUUID(),title:"Official channel reward claimed",value:"+"+(result.amounts?.TONBYT??0).toLocaleString()+" TONBYT",secondary:(result.amounts?.BYT_POINTS??0)>0?"+"+(result.amounts?.BYT_POINTS??0).toLocaleString()+" BYT Points":undefined,detail:"Your channel achievement is complete. Congratulations!"});
      else setNotice("This channel reward has already been claimed.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to claim the channel reward.");}
    finally{setTaskBusy(null);}
  };

  const claimChallenge = async (challenge:Challenge) => {
    setChallengeBusy(challenge.id);setError("");setNotice("");
    try {
      const result=await request("/api/challenges/"+encodeURIComponent(challenge.id)+"/claim",{method:"POST"});
      setChallenges(await request("/api/challenges").then(r=>r.challenges??[]));
      setRewards(await request("/api/rewards/summary").then(r=>r.rewards??null));
      if(!result.alreadyClaimed)setCelebration({id:crypto.randomUUID(),title:challenge.title,value:"+"+(result.amounts?.TONBYT??0).toLocaleString()+" TONBYT",secondary:(result.amounts?.BYT_POINTS??0)>0?"+"+(result.amounts?.BYT_POINTS??0).toLocaleString()+" BYT Points":undefined,detail:"Achievement unlocked. Congratulations!"});else setNotice("This challenge reward has already been claimed.");
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to claim challenge reward.");}
    finally{setChallengeBusy(null);}
  };

  const createReferralShareLink = async (task?:TaskItem) => {
    if(task)setTaskBusy(task.id);
    setError("");setNotice("");setShareActionBusy(true);setShareProgress("CONNECTING");
    const caption="What’s your Telegram identity? Find out on TONBYT.";
    const pendingFile = new File([], "tonbyt-identity-card.jpg", {type:"image/jpeg"});
    setShareDialog({kind:"identity",title:"My TONBYT Identity",caption:"Preparing your identity card…",text:caption,url:"",buttonText:"Discover your identity",preparedMessageId:"",mediaUrl:"",file:pendingFile,taskKey:task?"first_referral_share":undefined,shareLinkId:""});
    try {
      if(!shareConsent){
        await request("/api/identity/share-consent",{method:"POST",body:JSON.stringify({accepted:true})});
        setShareConsent(true);
      }
      setShareProgress("BUILDING");
      const [result,telegramPhotoUrl]=await Promise.all([
        request("/api/referrals/share-link",{method:"POST"}),
        loadTelegramPhotoDataUrl(),
      ]);
      if(!result.referralUrl||!result.linkId)throw new Error("Tracked referral link was not returned.");
      setReferralShareUrl(result.referralUrl);
      const latestIdentity=identityHistory[0];
      const cardData:TonbytShareCardData={
        kind:"identity",
        displayName,
        telegramUsername:user?.username??"",
        telegramName:[user?.first_name,user?.last_name].filter(Boolean).join(" ")||displayName,
        telegramPhotoUrl,
        title:latestIdentity?.combined_title??identity?.combinedTitle?.value??"Your Telegram identity",
        subtitle:"A snapshot of your Telegram seniority and activity.",
        metricOneLabel:"TELEGRAM SENIORITY",
        metricOneValue:latestIdentity?.seniority_category??"Seniority pending",
        metricTwoLabel:"TELEGRAM ACTIVITY",
        metricTwoValue:latestIdentity?.activity_category??identity?.activity?.category??"Activity pending",
        footer:"Full Identity Card · TONBYT",
        referralUrl:result.referralUrl,
      };
      setShareProgress("RENDERING");
      const [identityCard,storyCard]=await Promise.all([
        createTonbytShareCard(cardData),
        createTonbytStoryCard(cardData),
      ]);
      setShareProgress("FINALISING");
      const [prepared,storyPrepared]=await Promise.all([
        prepareTonbytShareCard(identityCard,{caption,buttonText:"Discover your identity",url:result.referralUrl}),
        prepareTonbytStoryMedia(storyCard),
      ]);
      setTaskStoryMediaUrl(storyPrepared.mediaUrl);
      setShareDialog({
        kind:"identity",title:"My TONBYT Identity",caption,text:caption,
        url:result.referralUrl,buttonText:"Discover your identity",preparedMessageId:prepared.preparedMessageId,
        mediaUrl:prepared.mediaUrl,storyMediaUrl:storyPrepared.mediaUrl,file:identityCard,
        taskKey:task?"first_referral_share":undefined,shareLinkId:result.linkId,
      });
      setShareTaskProgress({completed:task?.share_completed??0,required:task?.share_required??3,methods:(task?.share_methods??"").split(",").filter(Boolean)});
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to create referral identity card.");}
    finally{if(task)setTaskBusy(null);setShareActionBusy(false);setShareProgress("READY");}
  };
  const createFoundersShare = async () => {
    setFoundersBusy(true);setError("");setNotice("");setShareDialog(null);
    try {
      const result=await request("/api/referrals/share-link",{method:"POST"});
      if(!result.referralUrl||!result.linkId)throw new Error("Founders invitation link was not returned.");
      setFoundersShareUrl(result.referralUrl);
      const foundersCardData = {
        kind:"founders" as const,displayName,title:"TONBYT Founding Whitelist",
        subtitle:"Discover your Telegram identity and join TONBYT's founding community.",
        metricOneLabel:"INVITED BY",metricOneValue:displayName,
        metricTwoLabel:"COMMUNITY",metricTwoValue:"Founding Whitelist",
        footer:"Your invitation to the TONBYT Founding Whitelist",
        referralUrl:result.referralUrl,
      };
      const [card, storyCard] = await Promise.all([
        createTonbytShareCard(foundersCardData),
        createTonbytStoryCard(foundersCardData),
      ]);
      const caption=displayName+" invites you to join the TONBYT Founding Whitelist. Discover your Telegram identity and join the community.";
      const [prepared, storyPrepared]=await Promise.all([
        prepareTonbytShareCard(card,{caption,buttonText:"Join the Founding Whitelist",url:result.referralUrl}),
        prepareTonbytStoryMedia(storyCard),
      ]);
      setFoundersStoryMediaUrl(storyPrepared.mediaUrl);
      setShareDialog({
        kind:"founders",title:"TONBYT Founding Whitelist",caption,
        text:"I'm inviting you to join the TONBYT Founding Whitelist. Discover your identity and join our community.",
        url:result.referralUrl,buttonText:"Join the Founding Whitelist",preparedMessageId:prepared.preparedMessageId,
        mediaUrl:prepared.mediaUrl,storyMediaUrl:storyPrepared.mediaUrl,file:card,shareLinkId:result.linkId,
      });
      setNotice("Your Founders invitation is ready. Choose where to share it.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Unable to create Founders invitation.");}
    finally{setFoundersBusy(false);}
  };

  const requestFoundersQualification = async () => {
    setFoundersBusy(true); setError(""); setNotice("");
    try {
      await request("/api/founders/request-review", { method: "POST", body: JSON.stringify({}) });
      const result = await request("/api/founders/status");
      setFoundersData(result.founders ?? null);
      setNotice("Your Founders qualification has been submitted for review.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to request Founders qualification review."); }
    finally { setFoundersBusy(false); }
  };

  const claimCheckin = async () => {
    setCheckinBusy(true); setError(""); setNotice("");
    try {
      const result = await request("/api/checkins/claim", { method: "POST" });
      if (!result.checkin || !result.checkins) throw new Error("Check-in confirmation was missing.");
      setCheckins(result.checkins);
      const totalTonbyt = result.checkin.tonbytReward + result.checkin.milestoneTonbyt;
      const totalPoints = result.checkin.bytPointsReward + result.checkin.milestoneBytPoints;
      setRewards(await request("/api/rewards/summary").then((r) => r.rewards ?? null));
      setCore(await request("/api/core/summary").then((r) => r.core ?? null));
      setCelebration({id:crypto.randomUUID(),title:"Daily check-in",value:"+"+totalTonbyt.toLocaleString()+" TONBYT",secondary:totalPoints?"+"+totalPoints.toLocaleString()+" BYT Points":undefined,detail:"Done for today. Come back tomorrow."});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to complete your daily check-in.");
      try { const refreshed = await request("/api/checkins/calendar"); setCheckins(refreshed.checkins ?? null); } catch { /* Keep the last confirmed check-in state. */ }
    } finally { setCheckinBusy(false); }
  };


  const purchaseVaultBox = async (tier:any) => {
    if(boxBusy)return;
    setBoxBusy(true);setError("");
    const idempotencyKey=boxPurchaseRequestKey&&boxPurchaseRequestKey.tierKey===tier.tier_key?boxPurchaseRequestKey.key:crypto.randomUUID();
    setBoxPurchaseRequestKey({key:idempotencyKey,tierKey:tier.tier_key});
    try {
      const result=await request("/api/mystery-boxes/purchase",{method:"POST",body:JSON.stringify({tierKey:tier.tier_key,idempotencyKey})});
      if(!result.purchase)throw new Error("Purchase confirmation was missing.");
      setMysteryBoxes((previous:any)=>({...previous,purchases:result.purchases??previous?.purchases,bytPoints:result.bytPoints??previous?.bytPoints}));
      setBoxPurchaseRequestKey(null);
      setVaultPurchase({purchase:result.purchase,tier});
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to purchase this Gift Box.");}
    finally{setBoxBusy(false);}
  };
  const unwrapVaultBox = async () => {
    if(!vaultPurchase||unwrapBusy)return;
    setUnwrapBusy(true);setError("");
    try {
      const result=await request("/api/mystery-boxes/unwrap",{method:"POST",body:JSON.stringify({purchaseId:vaultPurchase.purchase.id})});
      if(!result.opening)throw new Error("The Vault reveal could not be confirmed.");
      const opening=result.opening,tier=vaultPurchase.tier;
      setMysteryBoxes((previous:any)=>({...previous,history:result.history??previous?.history,purchases:result.purchases??previous?.purchases,bytPoints:result.bytPoints??previous?.bytPoints}));
      const [rewardResult,coreResult]=await Promise.all([request("/api/rewards/summary"),request("/api/core/summary")]);
      setRewards(rewardResult.rewards??null);setCore(coreResult.core??null);
      setVaultPurchase(null);
      setCelebration({id:crypto.randomUUID(),title:tier.display_name+" opened",value:opening.outcome_key==="boost"?"+"+opening.boost_percentage+"% Core boost":"+"+Number(opening.prize_tonbyt??0).toLocaleString()+" TONBYT",detail:"Congratulations! Your Vault reward is yours."});
    } catch(cause){setError(cause instanceof Error?cause.message:"Unable to unwrap this Gift Box.");}
    finally{setUnwrapBusy(false);}
  };

  const activateCoreCycle = async () => {
    setCoreBusy(true); setError(""); setNotice("");
    try {
      const result = await request("/api/core/activate", { method: "POST" });
      setCore(result.core ?? null);
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      setCoreActivationNotice(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to activate TONBYT Core.");
      try { await refreshCore(); } catch { /* Keep the last confirmed Core state. */ }
    } finally { setCoreBusy(false); }
  };

  const purchaseAutoClaim = async (durationDays: number) => {
    setCoreBusy(true); setError(""); setNotice("");
    const idempotencyKey = autoClaimRequestKey ?? crypto.randomUUID();
    setAutoClaimRequestKey(idempotencyKey);
    try {
      const result = await request("/api/core/auto-claim/purchase", {
        method: "POST",
        body: JSON.stringify({ durationDays, idempotencyKey }),
      });
      if (!result.autoClaim) throw new Error("Auto-Claim purchase confirmation was missing.");
      setAutoClaimActive({ duration_days: durationDays, expires_at: result.autoClaim.expiresAt });
      setAutoClaimRequestKey(null);
      setRewards(await request("/api/rewards/summary").then((r) => r.rewards ?? null));
      setNotice("Auto-Claim is active for " + durationDays + " day" + (durationDays === 1 ? "" : "s") + ". Completed cycles will be collected automatically.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to activate Auto-Claim.");
    } finally { setCoreBusy(false); }
  };

  const collectCoreCycle = async () => {
    setCoreBusy(true); setError(""); setNotice("");
    try {
      const result = await request("/api/core/collect", { method: "POST" });
      setCore(result.core ?? null);
      setTasks(await request("/api/tasks").then(r=>r.tasks??[]));
      const rewardResult = await request("/api/rewards/summary");
      setRewards(rewardResult.rewards ?? null);
      setCelebration({id:crypto.randomUUID(),title:"TONBYT Core",value:"+"+Number(result.collection?.amount??0).toLocaleString()+" TONBYT",detail:"Cycle collected. Your next 8-hour cycle has started automatically."});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to collect your Core reward.");
      try { await refreshCore(); } catch { /* Keep the last confirmed Core state. */ }
    } finally { setCoreBusy(false); }
  };

  const updateShareConsent = async (accepted: boolean) => {
    setBusy(true); setError(""); setShareUrl("");
    try {
      await request("/api/identity/share-consent", { method: "POST", body: JSON.stringify({ accepted }) });
      setShareConsent(accepted);
      setNotice(accepted ? "Identity-card sharing enabled. You can revoke it at any time." : "Identity-card sharing consent revoked. Existing links have been disabled.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update sharing consent.");
    } finally { setBusy(false); }
  };

  const createIdentityShare = async (cardType: "full" | "simplified") => {
    setBusy(true); setShareActionBusy(true); setShareProgress("CONNECTING"); setError(""); setShareUrl("");
    if (!shareConsent) {
      try {
        await request("/api/identity/share-consent", { method: "POST", body: JSON.stringify({ accepted: true }) });
        setShareConsent(true);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to enable identity-card sharing.");
        setBusy(false); setShareActionBusy(false);
        return;
      }
    }
    const pendingFile = new File([], "tonbyt-identity.png", {type:"image/png"});
    setShareDialog({kind:"identity",title:"My TONBYT Identity",caption:"Preparing your identity card…",text:"What’s your Telegram identity? Find out on TONBYT.",url:"",buttonText:"Discover your identity",preparedMessageId:"",mediaUrl:"",file:pendingFile,taskKey:"first_identity_share",shareLinkId:""});
    try {
      // Fetch independent resources together to reduce preparation time.
      setShareProgress("BUILDING");
      const [result, referral, telegramPhotoUrl] = await Promise.all([
        request("/api/identity/shares", { method: "POST", body: JSON.stringify({ cardType }) }),
        request("/api/referrals/share-link", { method: "POST" }),
        loadTelegramPhotoDataUrl(),
      ]);
      if (!result.share?.url || !result.linkId) throw new Error("The identity share record could not be created.");
      if (!referral.referralUrl || !referral.linkId || !/^https:\/\/t\.me\//i.test(referral.referralUrl)) {
        throw new Error("Your tracked TONBYT bot invitation could not be created.");
      }
      const outboundUrl = referral.referralUrl;
      setShareUrl(outboundUrl);
      const latestIdentity = identityHistory[0];
      const seniorityTitle = latestIdentity?.seniority_category ?? "Seniority pending";
      const activityTitle = latestIdentity?.activity_category ?? identity?.activity?.category ?? "Activity pending";
      const combinedIdentityTitle = latestIdentity?.combined_title ?? identity?.combinedTitle?.value ?? "Your Telegram identity";
      const percentileLabel = (value: number | null | undefined) => {
        if (value === null || value === undefined || !Number.isFinite(value)) return "Ranking pending";
        const rounded = Math.round(value);
        const suffix = rounded % 100 >= 11 && rounded % 100 <= 13 ? "th" : rounded % 10 === 1 ? "st" : rounded % 10 === 2 ? "nd" : rounded % 10 === 3 ? "rd" : "th";
        return rounded + suffix + " percentile";
      };
      setShareProgress("RENDERING");
      const identityCardData: TonbytShareCardData = {
        kind: "identity", displayName, telegramUsername: user?.username ?? "", telegramName: [user?.first_name, user?.last_name].filter(Boolean).join(" ") || displayName, telegramPhotoUrl, title: combinedIdentityTitle,
        subtitle: "A snapshot of your Telegram seniority and activity.",
        metricOneLabel: "TELEGRAM SENIORITY", metricOneValue: seniorityTitle,
        metricOneDetail: cardType === "full" ? percentileLabel(latestIdentity?.seniority_percentile) : undefined,
        metricTwoLabel: "TELEGRAM ACTIVITY", metricTwoValue: activityTitle,
        metricTwoDetail: cardType === "full" ? percentileLabel(latestIdentity?.activity_percentile) : undefined,
        footer: cardType === "full" ? "Full Identity Card · TONBYT" : "Simplified Identity Card · TONBYT",
      };
      const caption = "What’s your Telegram identity? Find out on TONBYT.";
      const storyCardData: TonbytShareCardData = {
        kind: "identity", displayName, telegramUsername: user?.username ?? "", telegramName: [user?.first_name, user?.last_name].filter(Boolean).join(" ") || displayName, telegramPhotoUrl, title:combinedIdentityTitle,
        subtitle:"A snapshot of your Telegram seniority and activity.",
        metricOneLabel:"TELEGRAM SENIORITY", metricOneValue:seniorityTitle,
        metricOneDetail:cardType==="full"?percentileLabel(latestIdentity?.seniority_percentile):undefined,
        metricTwoLabel:"TELEGRAM ACTIVITY", metricTwoValue:activityTitle,
        metricTwoDetail:cardType==="full"?percentileLabel(latestIdentity?.activity_percentile):undefined,
        footer:cardType==="full"?"Full Identity Card · TONBYT":"Simplified Identity Card · TONBYT",
        referralUrl:outboundUrl,
      };
      const [identityCard, storyCard] = await Promise.all([
        createTonbytShareCard(identityCardData),
        createTonbytStoryCard(storyCardData),
      ]);
      setShareProgress("FINALISING");
      const [prepared, storyPrepared] = await Promise.all([
        prepareTonbytShareCard(identityCard,{caption,buttonText:"Discover your identity",url:outboundUrl}),
        prepareTonbytStoryMedia(storyCard),
      ]);
      setIdentityStoryMediaUrl(storyPrepared.mediaUrl);
      setShareDialog({
        kind:"identity",title:"My TONBYT Identity",caption,text:"What’s your Telegram identity? Find out on TONBYT.",
        url:outboundUrl,buttonText:"Discover your identity",preparedMessageId:prepared.preparedMessageId,
        mediaUrl:prepared.mediaUrl,storyMediaUrl:storyPrepared.mediaUrl,file:identityCard,taskKey:"first_identity_share",shareLinkId:result.linkId,
      });
      const shareTask=tasks.find(item=>item.task_key==="first_identity_share");
      setShareTaskProgress({completed:shareTask?.share_completed??0,required:shareTask?.share_required??4,methods:(shareTask?.share_methods??"").split(",").filter(Boolean)});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create identity share link.");
    } finally { setBusy(false); setShareActionBusy(false); setShareProgress("READY"); }
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    const displayName=name.trim();
    if(displayName.length<2||displayName.length>40){setError("Your display name must be between 2 and 40 characters.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      const isOnboarding=screen==="onboarding";
      const result=await request(isOnboarding?"/api/onboarding/complete":"/api/profile",{method:isOnboarding?"POST":"PATCH",body:JSON.stringify({displayName})});
      if(!result.user)throw new Error("Your profile could not be refreshed.");
      setUser(result.user);setName(result.user.display_name??displayName);setEditing(false);
      if(isOnboarding){
        setOnboardingStage("age");localStorage.setItem("tonbyt:welcome-story:"+result.user.id,"age");
        const identityResult=await request("/api/identity/summary");setIdentity(identityResult.identity??null);
        const rewardResult=await request("/api/rewards/summary");setRewards(rewardResult.rewards??null);
      }else{setNotice("Your profile has been saved.");setScreen("home");}
    }catch(cause){setError(cause instanceof Error?cause.message:"We couldn't save your profile.");}
    finally{setBusy(false);}
  };

  const moveWelcomeStage=(stage:OnboardingStage)=>{
    setOnboardingStage(stage);setWelcomeGiftOpened(false);setWelcomeRewardRevealed(false);
    if(user?.id)localStorage.setItem("tonbyt:welcome-story:"+user.id,stage);
  };

  const retryIdentityDiscovery=async()=>{
    setBusy(true);setError("");
    try{
      const result=await request("/api/identity/summary");
      setIdentity(result.identity??null);
      if(!result.identity?.combinedTitle?.value)throw new Error("Your Telegram identity is not ready yet. Please try again.");
    }catch(cause){setError(cause instanceof Error?cause.message:"We couldn't load your identity.");}
    finally{setBusy(false);}
  };

  const unwrapWelcomeReward=async()=>{
    if(welcomeRewardBusy||welcomeGiftOpened)return;
    setWelcomeRewardBusy(true);setWelcomeGiftOpened(true);setWelcomeRewardRevealed(false);setError("");
    try{
      const result=await request("/api/identity/claim-initial-reward",{method:"POST",body:JSON.stringify({})});
      const reward=result.welcomeReward as WelcomeRewardSummary|undefined;
      if(!reward?.amounts||!reward?.balances)throw new Error("Your welcome reward could not be confirmed. Please try again.");
      setWelcomeReward(reward);setRewards({balances:reward.balances,ledger:rewards?.ledger??[]});window.setTimeout(()=>setWelcomeRewardRevealed(true),1650);
      if(!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){
        const colors=["#3298F0","#6AAAD8","#DDF2FF","#33C187","#E6BD68"];
        confetti({particleCount:112,spread:92,startVelocity:38,gravity:.78,ticks:210,scalar:.92,origin:{x:.5,y:.48},colors,zIndex:2000});
        window.setTimeout(()=>confetti({particleCount:58,spread:125,startVelocity:27,gravity:.86,ticks:175,scalar:.78,origin:{x:.18,y:.58},colors,zIndex:2000}),170);
        window.setTimeout(()=>confetti({particleCount:58,spread:125,startVelocity:27,gravity:.86,ticks:175,scalar:.78,origin:{x:.82,y:.58},colors,zIndex:2000}),260);
        window.setTimeout(()=>confetti({particleCount:72,spread:150,startVelocity:22,gravity:.72,ticks:230,scalar:.72,origin:{x:.5,y:.24},colors,zIndex:2000}),470);
      }
      const latest=await request("/api/rewards/summary");setRewards(latest.rewards??{balances:reward.balances,ledger:[]});
    }catch(cause){setWelcomeGiftOpened(false);setWelcomeRewardRevealed(false);setError(cause instanceof Error?cause.message:"We couldn't unwrap your reward. Please try again.");}
    finally{setWelcomeRewardBusy(false);}
  };

  const finishWelcomeStory=(destination:"founders"|"referrals"="founders")=>{
    if(user?.id){localStorage.removeItem("tonbyt:welcome-story:"+user.id);localStorage.setItem("tonbyt:welcome-story-complete:"+user.id,"1");}
    setError("");setNotice("");setActiveTab(destination);setScreen("home");
  };

  useEffect(() => {
    const backButton = window.Telegram?.WebApp?.BackButton;
    if (!backButton) return;
    const goBack = () => {
      setEditing(false);
      setError("");
      setNotice("");
      setScreen("home");
    };
    if (screen === "profile") {
      backButton.show();
      backButton.onClick(goBack);
    } else {
      backButton.hide();
    }
    return () => backButton.offClick(goBack);
  }, [screen]);

  const displayName = user?.display_name || user?.first_name || "TONBYT member";

  // Warm every share format in the background as soon as authenticated startup data is ready.
  // This is best-effort only: it never blocks the app screen or records task completion.
  const sharePrewarmKey = useRef("");
  useEffect(() => {
    if (!user?.id || !displayName.trim()) return;
    const latestIdentity = identityHistory[0];
    const warmKey = [user.id, displayName, latestIdentity?.id ?? latestIdentity?.calculated_at ?? "no-identity", shareConsent ? "consented" : "no-consent"].join(":");
    if (sharePrewarmKey.current === warmKey) return;
    sharePrewarmKey.current = warmKey;
    let cancelled = false;
    const run = async () => {
      try {
        // Start static asset loading immediately, alongside user-specific requests.
        const [referral, telegramPhotoUrl] = await Promise.all([
          request("/api/referrals/share-link", { method: "POST" }),
          shareConsent && latestIdentity ? loadTelegramPhotoDataUrl() : Promise.resolve(undefined),
          preloadTonbytShareAssets(),
        ]).then(([link, photo]) => [link, photo] as const);
        if (cancelled) return;

        const identityShareData = {
          kind: "identity" as const, displayName, telegramUsername: user.username ?? "",
          telegramName: [user.first_name, user.last_name].filter(Boolean).join(" ") || displayName,
          telegramPhotoUrl, title: latestIdentity?.combined_title ?? identity?.combinedTitle?.value ?? "Your Telegram identity",
          subtitle: "A snapshot of your Telegram seniority and activity.",
          metricOneLabel: "TELEGRAM SENIORITY", metricOneValue: latestIdentity?.seniority_category ?? "Seniority pending",
          metricTwoLabel: "TELEGRAM ACTIVITY", metricTwoValue: latestIdentity?.activity_category ?? identity?.activity?.category ?? "Activity pending",
          footer: "Full Identity Card · TONBYT", referralUrl: referral.referralUrl,
        };

        const warmReferral = async () => {
          if (!referral.referralUrl || !referral.linkId) return;
          const [landscape, story] = await Promise.all([
            createTonbytShareCard(identityShareData),
            createTonbytStoryCard(identityShareData),
          ]);
          const caption = "What’s your Telegram identity? Find out on TONBYT.";
          await Promise.all([
            prepareTonbytShareCard(landscape, { caption, buttonText: "Discover your identity", url: referral.referralUrl }),
            prepareTonbytStoryMedia(story),
          ]);
        };

        const warmIdentity = async () => {
          const identityReferralUrl = referral.referralUrl;
          if (!shareConsent || !latestIdentity || !identityReferralUrl) return;
          const links = await Promise.all((["full", "simplified"] as const).map(cardType =>
            request("/api/identity/shares", { method: "POST", body: JSON.stringify({ cardType }) })
          ));
          if (cancelled) return;
          const seniorityTitle = latestIdentity.seniority_category ?? "Seniority pending";
          const activityTitle = latestIdentity.activity_category ?? identity?.activity?.category ?? "Activity pending";
          const combinedIdentityTitle = latestIdentity.combined_title ?? identity?.combinedTitle?.value ?? "Your Telegram identity";
          const percentileLabel = (value: number | null | undefined) => {
            if (value === null || value === undefined || !Number.isFinite(value)) return "Ranking pending";
            const rounded = Math.round(value);
            const suffix = rounded % 100 >= 11 && rounded % 100 <= 13 ? "th" : rounded % 10 === 1 ? "st" : rounded % 10 === 2 ? "nd" : rounded % 10 === 3 ? "rd" : "th";
            return rounded + suffix + " percentile";
          };
          const base = {
            kind: "identity" as const, displayName, telegramUsername: user.username ?? "",
            telegramName: [user.first_name, user.last_name].filter(Boolean).join(" ") || displayName,
            telegramPhotoUrl, title: combinedIdentityTitle,
            subtitle: "A snapshot of your Telegram seniority and activity.",
            metricOneLabel: "TELEGRAM SENIORITY", metricOneValue: seniorityTitle,
            metricTwoLabel: "TELEGRAM ACTIVITY", metricTwoValue: activityTitle,
          };
          await Promise.all((["full", "simplified"] as const).map(async (cardType, index) => {
            const link = links[index];
            if (cancelled || !link.share?.url || !link.linkId) return;
            const cardData = {
              ...base,
              metricOneDetail: cardType === "full" ? percentileLabel(latestIdentity.seniority_percentile) : undefined,
              metricTwoDetail: cardType === "full" ? percentileLabel(latestIdentity.activity_percentile) : undefined,
              footer: cardType === "full" ? "Full Identity Card · TONBYT" : "Simplified Identity Card · TONBYT",
              referralUrl: referral.referralUrl,
            };
            const [landscape, story] = await Promise.all([
              createTonbytShareCard(cardData),
              createTonbytStoryCard(cardData),
            ]);
            const caption = "What’s your Telegram identity? Find out on TONBYT.";
            await Promise.all([
              prepareTonbytShareCard(landscape, { caption, buttonText: "Discover your identity", url: identityReferralUrl }),
              prepareTonbytStoryMedia(story),
            ]);
          }));
        };

        // Both task types warm independently; one failure must not prevent the other.
        await Promise.allSettled([warmReferral(), warmIdentity()]);
      } catch {
        // Background preparation is best-effort. The explicit share action retries missing resources.
        sharePrewarmKey.current = "";
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [user?.id, user?.username, user?.first_name, user?.last_name, displayName, identityHistory, identity, shareConsent, request, loadTelegramPhotoDataUrl]);
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "T";
  const coreElapsedSeconds = core?.cycle ? Math.max(core.progressSeconds, Math.floor((clock - Date.parse(core.cycle.activated_at.replace(" ", "T") + "Z")) / 1000)) : 0;
  const coreProgressPercent = core?.cycle ? Math.min(100, coreElapsedSeconds / core.cycleDurationSeconds * 100) : 0;
  const coreRemainingSeconds = core?.cycle ? Math.max(0, Math.ceil((Date.parse(core.cycle.completes_at.replace(" ", "T") + "Z") - clock) / 1000)) : 0;
  const coreLevelTargets = core?.progress?.nextLevel;
  const coreLevelRequirements = coreLevelTargets ? [
    { key: "checkins", label: "Verified check-ins", current: core?.progress?.checkins ?? 0, target: coreLevelTargets.checkins },
    { key: "tasks", label: "Qualifying tasks", current: core?.progress?.qualifyingTasks ?? 0, target: coreLevelTargets.tasks },
    { key: "referrals", label: "Verified direct referrals", current: core?.progress?.verifiedDirectReferrals ?? 0, target: coreLevelTargets.referrals },
  ].filter(item => item.target > 0) : [];
  const coreLevelProgress = coreLevelRequirements.length
    ? Math.round(coreLevelRequirements.reduce((sum, item) => sum + Math.min(100, item.current / item.target * 100), 0) / coreLevelRequirements.length)
    : 0;

  return (
    <main className="app-shell" data-active-tab={activeTab} data-home-section={homeSection}>
      {screen !== "loading" && <header className="app-header">
        <img className="brand-logo-header" src="/brand/tonbyt-logo-white.png" alt="TONBYT" />
        <div className="brand-copy"><strong>TONBYT</strong><span>YOUR COMMUNITY. YOUR JOURNEY.</span></div>
        {user && screen !== "error" && screen !== "onboarding" && (
          <button className="header-avatar" aria-label="Open profile" onClick={() => { setError(""); setNotice(""); setScreen("profile"); }}>{user.photo_url ? <img src={user.photo_url} alt="" referrerPolicy="no-referrer" /> : <span>{initials}</span>}</button>
        )}
      </header>}

      {screen === "loading" && (
        <section className="logo-loading-screen" role="status" aria-label="Loading TONBYT">
          <img src="/brand/tonbyt-logo-white.png" alt="TONBYT" />
        </section>
      )}

      {screen === "error" && (
        <section className="welcome-panel centered">
          <div className="brand-orbit"><span>!</span></div>
          <p className="eyebrow">CONNECTION NEEDED</p>
          <h1>Let's get you<br />connected.</h1>
          <p className="supporting-copy">{error}</p>
          <p className="micro-copy">TONBYT accounts are securely connected through Telegram.</p>
          <button className="primary-button" type="button" onClick={() => window.location.reload()}>Try again <span>↻</span></button>
        </section>
      )}

      {screen === "share" && sharePreview && (
        <section className="share-preview-screen">
          <div className="brand-orbit brand-orbit-logo"><img src="/brand/tonbyt-logo-white.png" alt="TONBYT" /></div>
          <p className="eyebrow">TONBYT IDENTITY CARD</p>
          <h1>{sharePreview.combinedTitle}</h1>
          {sharePreview.cardType === "full" ? <div className="share-preview-categories">
            <div><span>SENIORITY</span><strong>{sharePreview.seniorityCategory ?? "Pending"}</strong></div>
            <div><span>ACTIVITY</span><strong>{sharePreview.activityCategory ?? "Pending"}</strong></div>
          </div> : <p className="share-preview-private">A simplified identity card. Personal identity details remain private until each person completes their own discovery.</p>}
          <p className="participation-disclaimer">{sharePreview.cardType === "full" ? "This is a personalised preview. Percentile rankings are intentionally hidden until you discover your own identity." : "A simplified TONBYT identity preview. Discover your own Telegram identity to get your personal card."}</p>
          {shareBotUrl ? <a className="primary-button share-preview-cta" href={shareBotUrl}>Discover your identity <span>↗</span></a> : <p className="micro-copy">Open the TONBYT bot in Telegram to discover your identity.</p>}
          <p className="micro-copy">Powered by TONBYT · Identity discovery for Telegram users</p>
        </section>
      )}

      {screen === "eligibility" && (
        <section className="welcome-panel centered">
          <div className="brand-orbit"><span>◎</span></div>
          <p className="eyebrow">TELEGRAM ELIGIBILITY CHECK</p>
          <h1>One quick check<br />before we begin.</h1>
          <p className="supporting-copy">{identity?.seniority.reason ?? "We could not estimate your Telegram account age from the available reference data."}</p>
          {identity?.seniority.estimate && (
            <p className="micro-copy">Estimated age: {identity.seniority.estimate.estimatedAgeMonths} months. TONBYT requires at least 3 months.</p>
          )}
          <p className="micro-copy">Your age estimate is not verified directly by Telegram. If the reference data cannot support an estimate, onboarding remains paused rather than guessing.</p>
          <button className="primary-button" type="button" onClick={() => window.location.reload()}>Check again <span>↻</span></button>
        </section>
      )}


      {screen === "onboarding" && (
        <section key={onboardingStage} className={`welcome-story welcome-story--${onboardingStage}`}>
          <div className="welcome-story-progress" aria-label={`Onboarding step ${(["intro","age","activity","identity","reward","founder"] as OnboardingStage[]).indexOf(onboardingStage)+1} of 6`}>
            <span className="welcome-story-progress-fill" style={{width:`${((["intro","age","activity","identity","reward","founder"] as OnboardingStage[]).indexOf(onboardingStage)+1)/6*100}%`}}/>
          </div>
          {onboardingStage==="intro"&&<div className="welcome-story-content welcome-intro-content">
            <motion.div className="welcome-intro-brand" initial={{opacity:0,scale:.82,y:20}} animate={{opacity:1,scale:1,y:0}} transition={{duration:.8,ease:[.16,1,.3,1]}}><img src="/brand/tonbyt-logo-white.png" alt="TONBYT"/></motion.div>
            <motion.p className="eyebrow" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{delay:.22,duration:.55}}>YOUR TELEGRAM. YOUR IDENTITY.</motion.p>
            <motion.h1 initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{delay:.38,duration:.65}}>Discover your<br/><span>TONBYT Identity.</span></motion.h1>
            <motion.p className="supporting-copy" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.54,duration:.55}}>Your story. Your status. Your TONBYT identity.</motion.p>
            {error&&<p className="form-error" role="alert">{error}</p>}
            <motion.form className="welcome-story-action" onSubmit={saveProfile} initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{delay:.72,duration:.6}}><button className="primary-button" disabled={busy||name.trim().length<2}>{busy?"Preparing your identity…":"Discover my identity"} <span>→</span></button></motion.form>
          </div>}
          {onboardingStage==="age"&&<div className="welcome-story-content welcome-reveal-content welcome-age-content">
            <WelcomeClockMotion/>
            <motion.p className="eyebrow" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{delay:.35}}>YOUR JOURNEY HAS A HISTORY</motion.p>
            <motion.h1 initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{delay:.52,duration:.65}}>Your Telegram<br/><span>story began…</span></motion.h1>
            <motion.div className="welcome-age-value" initial={{opacity:0,scale:.7,y:16}} animate={{opacity:1,scale:1,y:0}} transition={{delay:1.05,type:"spring",stiffness:150,damping:16}}>
              {identity?.seniority?.estimate ? (identity.seniority.estimate.estimatedAgeMonths>=12 ? <><strong>{Math.floor(identity.seniority.estimate.estimatedAgeMonths/12)}</strong><span>{Math.floor(identity.seniority.estimate.estimatedAgeMonths/12)===1?"YEAR":"YEARS"} AGO</span></> : <><strong>{identity.seniority.estimate.estimatedAgeMonths}</strong><span>MONTHS AGO</span></>) : <><strong>—</strong><span>AGE UNAVAILABLE</span></>}
            </motion.div>

            {error&&<p className="form-error" role="alert">{error}</p>}
            <motion.button className="primary-button welcome-story-button" type="button" onClick={()=>moveWelcomeStage("activity")} initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{delay:1.55}}>Reveal my activity <span>→</span></motion.button>
          </div>}
          {onboardingStage==="activity"&&<div className="welcome-story-content welcome-reveal-content welcome-activity-content">
            <motion.p className="eyebrow" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{delay:.3}}>THE FOOTPRINT YOU LEAVE</motion.p>
            <div className="welcome-activity-heading">
              <WelcomeFootprintMotion/>
              <motion.h1 initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{delay:.5,duration:.65}}>Your Telegram<br/><span>activity is…</span></motion.h1>
            </div>
            <motion.div className="welcome-activity-value" initial={{opacity:0,scale:.76,y:18}} animate={{opacity:1,scale:1,y:0}} transition={{delay:.95,type:"spring",stiffness:145,damping:15}}><strong>{identity?.activity?.category??"PENDING"}</strong></motion.div>
            <motion.p className="welcome-activity-estimate" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:1.2}}>ESTIMATED ACTIVITY PROFILE</motion.p>
            {error&&<p className="form-error" role="alert">{error}</p>}
            <motion.button className="primary-button welcome-story-button" type="button" onClick={()=>moveWelcomeStage("identity")} initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{delay:1.45}}>Reveal my identity <span>→</span></motion.button>
          </div>}
          {onboardingStage==="identity"&&<div className="welcome-story-content welcome-identity-content">
            <motion.div className="welcome-identity-mark" initial={{opacity:0,scale:.55,rotate:-14,filter:"blur(12px)"}} animate={{opacity:1,scale:1,rotate:0,filter:"blur(0px)"}} transition={{duration:.95,ease:[.16,1,.3,1]}}><img src="/brand/tonbyt-logo-white.png" alt="TONBYT"/></motion.div>
            <motion.p className="eyebrow" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{delay:.25}}>THIS IS YOUR TONBYT IDENTITY</motion.p>
            <motion.h1 className="welcome-identity-title" initial={{opacity:0,y:30,filter:"blur(9px)"}} animate={{opacity:1,y:0,filter:"blur(0px)"}} transition={{delay:.42,duration:.85}}>{identity?.combinedTitle?.value??"Your Telegram Identity"}</motion.h1>
            <motion.p className="supporting-copy" initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{delay:.62}}>Your story. Your status. Your identity.</motion.p>
            <div className="welcome-identity-results">
              <motion.div className="welcome-identity-result welcome-identity-result--one" initial={{opacity:0,y:26}} animate={{opacity:1,y:0}} transition={{delay:.82,duration:.65}}><span>TELEGRAM SENIORITY</span><strong>{identity?.seniority?.estimate ? (identity.seniority.estimate.estimatedAgeMonths>=12 ? `${Math.floor(identity.seniority.estimate.estimatedAgeMonths/12)} ${Math.floor(identity.seniority.estimate.estimatedAgeMonths/12)===1?"year":"years"}` : `${identity.seniority.estimate.estimatedAgeMonths} months`) : "Unavailable"}</strong><small>{identity?.seniority?.estimate?"Account age":"Unavailable"}</small></motion.div>
              <motion.div className="welcome-identity-result welcome-identity-result--two" initial={{opacity:0,y:26}} animate={{opacity:1,y:0}} transition={{delay:1.05,duration:.65}}><span>TELEGRAM ACTIVITY</span><strong>{identity?.activity?.category??"Pending"}</strong><small>Activity estimate</small></motion.div>
              <motion.div className="welcome-identity-result welcome-identity-result--three" initial={{opacity:0,y:26}} animate={{opacity:1,y:0}} transition={{delay:1.28,duration:.65}}><span>IDENTITY CLASSIFICATION</span><strong>{identity?.combinedTitle?.value??"Pending"}</strong><small>Your TONBYT identity</small></motion.div>
            </div>
            {error&&<p className="form-error" role="alert">{error}</p>}
            {!identity?.combinedTitle?.value&&<button className="text-button" type="button" onClick={()=>void retryIdentityDiscovery()} disabled={busy}>{busy?"Checking…":"Retry identity discovery"}</button>}
            <motion.button className="primary-button welcome-story-button" type="button" onClick={()=>moveWelcomeStage("reward")} disabled={!identity?.combinedTitle?.value} initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{delay:1.55}}>Continue to your reward <span>→</span></motion.button>
          </div>}
          {onboardingStage==="reward"&&<div className="welcome-story-content welcome-reward-content">
            <p className="eyebrow">{welcomeGiftOpened?"A GIFT FROM TONBYT":"A LITTLE SOMETHING TO START"}</p>
            <h1>{welcomeGiftOpened?"Your reward is here.":<>Your welcome reward<br/><span>is ready.</span></>}</h1>
            <p className="supporting-copy">{welcomeGiftOpened?"A little something to begin your journey.":"A gift from TONBYT. Yours to unwrap."}</p>
            <WelcomeGiftBox opened={welcomeGiftOpened} onOpen={()=>void unwrapWelcomeReward()} disabled={welcomeRewardBusy}/>
            {welcomeGiftOpened&&welcomeRewardRevealed&&welcomeReward&&<motion.div className="welcome-reward-showcase" initial={{opacity:0,y:24,scale:.94}} animate={{opacity:1,y:0,scale:1}} transition={{duration:.72,delay:.12,ease:[.16,1,.3,1]}}>
              <div className="welcome-reward-showcase-item welcome-reward-showcase-item--tonbyt"><span>TONBYT</span><strong>+{welcomeReward.amounts.TONBYT.toLocaleString()}</strong><small>REWARD RECEIVED</small></div>
              <div className="welcome-reward-showcase-item welcome-reward-showcase-item--points"><span>BYT POINTS</span><strong>+{welcomeReward.amounts.BYT_POINTS.toLocaleString()}</strong><small>REWARD RECEIVED</small></div>
            </motion.div>}
            {!welcomeGiftOpened&&<div className="welcome-gift-prompt"><span className="welcome-gift-prompt-pulse"></span><strong>TAP TO UNWRAP</strong><small>Your TONBYT welcome gift is waiting</small></div>}
            {error&&<p className="form-error" role="alert">{error}</p>}
            {welcomeGiftOpened&&!welcomeRewardRevealed&&<p className="welcome-story-footnote">Unwrapping your welcome reward…</p>}
            {welcomeGiftOpened&&welcomeRewardRevealed&&<>
              <p className="eyebrow welcome-reward-claimed">WELCOME REWARD CLAIMED</p>
              <button className="primary-button welcome-story-button" type="button" onClick={()=>moveWelcomeStage("founder")}>Continue <span>→</span></button>
            </>}
          </div>}
          {onboardingStage==="founder"&&<div className="welcome-story-content welcome-founder-content">
            <motion.div className="welcome-founder-emblem" initial={{opacity:0,scale:.7,y:24}} animate={{opacity:1,scale:1,y:0}} transition={{duration:.85,type:"spring",stiffness:125,damping:17}}><img src="/brand/tonbyt-logo-white.png" alt="TONBYT logo"/></motion.div>
            <motion.p className="eyebrow" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{delay:.2}}>YOUR NEXT CHAPTER</motion.p>
            <motion.h1 initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{delay:.36,duration:.7}}>You've discovered your identity.<br/><span>Now build your legacy.</span></motion.h1>
            <motion.p className="supporting-copy" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.54}}>Complete your Founder Whitelist tasks to qualify, then invite friends to grow your TONBYT network.</motion.p>
            <motion.div className="welcome-founder-destination" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.7,duration:.6}}><span>YOUR NEXT STEP</span><strong>Founder Whitelist</strong></motion.div>
            <motion.button className="primary-button welcome-story-button" type="button" onClick={()=>finishWelcomeStory("founders")} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.9}}>Qualify for Founder Whitelist <span>→</span></motion.button>
            <motion.button className="text-button welcome-founder-secondary" type="button" onClick={()=>finishWelcomeStory("referrals")} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:1.08}}>Invite friends <span>→</span></motion.button>
          </div>}
        </section>
      )}

      {screen === "home" && user && (
        <>
          {notice && <div className="success-banner" role="status">✓ {notice}</div>}
          {error && <div className="home-error-banner" role="alert">{error}</div>}
          <section className="friends-page" id="referrals-tab" aria-labelledby="referrals-title">
            <div className="participation-card-heading page-title-heading">
              <h2 id="referrals-title">{friendsView==="marketing"?"Marketing":"Friends"}</h2>
            </div>
            {marketerData?.marketer?.status==="active"&&<nav className="friends-view-switch" aria-label="Friends and marketing"><button type="button" className={friendsView==="friends"?"is-active":""} aria-pressed={friendsView==="friends"} onClick={()=>setFriendsView("friends")}>Friends</button><button type="button" className={friendsView==="marketing"?"is-active":""} aria-pressed={friendsView==="marketing"} onClick={()=>setFriendsView("marketing")}>Marketing</button></nav>}
            {friendsView==="marketing"&&marketerData&&<MarketerDashboard data={marketerData} request={request} onRefresh={async()=>{const result=await request("/api/marketer/dashboard");setMarketerData(result);}}/>}
            <div className="friends-content" style={friendsView==="marketing"?{display:"none"}:undefined}>
            <p className="friends-intro">Invite friends. Earn more together.</p>
            {friendsDataError&&<div className="home-error-banner" role="alert">{friendsDataError}</div>}
            {referralData?.nextMilestone&&(()=>{const next=referralData.nextMilestone;const qualified=Number(referralData?.summary?.qualified??0);const previous=(referralData?.milestones??[]).filter((item:any)=>item.claimed&&item.count<next.count).slice(-1)[0];const baseline=Number(previous?.count??0);const target=next.count-baseline;const progress=Math.min(target,Math.max(0,qualified-baseline));return <section className="friends-next-milestone" aria-label="Next referral milestone">
              <div className="friends-milestone-top"><div><span>NEXT MILESTONE</span><strong>{next.count.toLocaleString()} qualified friends</strong></div><b>{next.tonbyt.toLocaleString()} TONBYT</b></div>
              <div className="friends-milestone-progress"><span style={{width:Math.min(100,(progress/Math.max(1,target))*100)+"%"}}/></div>
              <small>{progress.toLocaleString()} of {target.toLocaleString()} referrals to this milestone · +{next.bytPoints.toLocaleString()} BYT Points</small>
            </section>;})()}

            <section className="friends-invite-panel" aria-label="Invite friends">
              <div className="friends-panel-heading"><span className="friends-panel-icon"><TonbytIcon name="share" size={17}/></span><div><strong>Bring friends to TONBYT</strong></div></div>
              {referralShareUrl&&<div className="friends-link-preview"><span>{referralShareUrl}</span><button type="button" onClick={()=>{void navigator.clipboard.writeText(referralShareUrl);}} aria-label="Copy referral link"><TonbytIcon name="share" size={15}/></button></div>}
              <button className="primary-button referral-invite-button" type="button" disabled={taskBusy==="referral-share"} onClick={()=>void createReferralShareLink()}><TonbytIcon name="share" size={17}/>Invite friends <span>→</span></button>
            </section>

            {isCodeRushDev && gramPreviewError && !gramPreview && <p className="gram-campaign-load-error" role="status">Campaign rewards are temporarily unavailable. <button type="button" onClick={() => void refreshFriendsPage()}>Try again</button></p>}
            {isCodeRushDev && gramPreview&&(()=>{const qualified=Number(gramPreview.referralStats?.fullyQualified??0);const standardUnlocked=qualified>=5;const milestones=gramPreview.rules?.milestones??[];const paidMilestones=milestones.filter((item:any)=>item.reward>0);const next=paidMilestones.find((item:any)=>item.count>qualified)??paidMilestones.slice(-1)[0];const allReached=qualified>=Number(paidMilestones.slice(-1)[0]?.count??1000);const target=Number(next?.count??1000);const previous=paidMilestones.filter((item:any)=>item.count<target&&item.count<=qualified).slice(-1)[0];const baseline=allReached?0:Number(previous?.count??0);const targetProgress=allReached?target:target-baseline;const progressValue=allReached?target:Math.min(targetProgress,Math.max(0,qualified-baseline));const reward=Number(next?.reward??0);return <section className="gram-campaign-strip" aria-label="GRAM campaigns">
              <button type="button" className="gram-campaign-card gram-campaign-referral" onClick={()=>setActiveGramCampaign("referral")}><span className="gram-campaign-icon"><img src="/brand/gram.svg" alt="Gram"/></span><span className="gram-campaign-copy"><strong>Earn GRAM for every referral</strong><small>{gramPreview.referralCampaign?.joinedAt?"Campaign active":standardUnlocked?"Ready to activate":"Unlock at 5 qualified referrals"}</small><span className="gram-card-progress"><i style={{width:Math.min(100,qualified/5*100)+"%"}}/></span><small className="gram-card-progress-label">{Math.min(qualified,5)} / 5 qualified referrals</small></span><span className="gram-campaign-action">{gramPreview.referralCampaign?.joinedAt?<CheckCircle2 size={17}/>:<LockKeyhole size={17}/>}<b>{gramPreview.referralCampaign?.joinedAt?"Active":standardUnlocked?"Ready":"Locked"}</b><span className="gram-campaign-cta">View campaign <span aria-hidden="true">→</span></span></span></button>
              <button type="button" className="gram-campaign-card gram-campaign-milestones" onClick={()=>setActiveGramCampaign("milestones")}><span className="gram-campaign-icon"><img src="/brand/gram.svg" alt="Gram"/></span><span className="gram-campaign-copy"><strong>Referral milestones</strong><small>{allReached?"All milestones reached":<>Next: {target.toLocaleString()} referrals · <span className="gram-inline-amount"><img src="/brand/gram.svg" alt=""/>{reward} GRAM</span></>}</small><span className="gram-card-progress"><i style={{width:Math.min(100,progressValue/Math.max(1,targetProgress)*100)+"%"}}/></span><small className="gram-card-progress-label">{progressValue.toLocaleString()} / {targetProgress.toLocaleString()} {allReached?"milestone referrals completed":"referrals to next reward"}</small></span><span className="gram-campaign-action"><LockKeyhole size={17}/><b>Milestones</b><span className="gram-campaign-cta">View rewards <span aria-hidden="true">→</span></span></span></button>
             </section>;})()}

            <div className="friends-overview" aria-label="Referral overview">
              <div><span>Invited</span><strong>{referralData?.summary?.invitations ?? 0}</strong></div>
              <div><span>Joined</span><strong>{referralData?.summary?.joined ?? 0}</strong></div>
              <div><span>Qualified</span><strong>{referralData?.summary?.qualified ?? 0}</strong></div>
              <div><span>Pending</span><strong>{referralData?.summary?.pending ?? 0}</strong></div>
            </div>

            <section className="friends-earnings-panel" aria-label="Referral earnings">
              <div className="friends-earnings-heading"><span>INVITATION REWARDS</span><small>PER FULLY QUALIFIED FRIEND</small></div>
              <div className="friends-earnings-total">
                <div><strong>{((referralData?.stages?.qualified?.tonbyt ?? 0)+(referralData?.stages?.first_activation?.tonbyt ?? 0)+(referralData?.stages?.active_referral?.tonbyt ?? 0)).toLocaleString()}</strong><span>TONBYT</span></div>
                <i>+</i>
                <div><strong>{((referralData?.stages?.qualified?.bytPoints ?? 0)+(referralData?.stages?.first_activation?.bytPoints ?? 0)+(referralData?.stages?.active_referral?.bytPoints ?? 0)).toLocaleString()}</strong><span>BYT POINTS</span></div>
              </div>
              <div className="friends-earnings-steps">
                <div><b><TonbytIcon name="identity" size={16}/></b><span>Joins &amp; discovers their identity</span></div>
                <div><b><TonbytIcon name="core" size={16}/></b><span>Activates TONBYT Core</span></div>
                <div><b><TonbytIcon name="clock" size={16}/></b><span>Returns and completes an activity within 7 days</span></div>
              </div>
            </section>

            <section className="friends-commission-panel" aria-label="Ongoing referral commission">
              <div className="friends-commission-topline"><span className="friends-panel-icon"><TonbytIcon name="core" size={17}/></span><span>KEEP YOUR COMMUNITY ACTIVE</span></div>
              <div className="friends-commission-hero"><strong>{((referralData?.commissionRate ?? 0.08)*100).toLocaleString()}%</strong><span>ONGOING CORE COMMISSION</span></div>
              <p>Earn 8% of eligible TONBYT Core rewards collected by each direct friend you invite.</p>
              <div className="friends-commission-earned"><span>Your total Core commission</span><strong>{(referralData?.summary?.commissionTonbyt ?? 0).toLocaleString()} TONBYT</strong></div>
            </section>


            <details className="friends-disclosure">
              <summary><span>Referral milestones</span><small>{referralData?.milestones?.filter((m:any)=>m.claimed).length??0} achieved</small></summary>
              {(referralData?.milestones??[]).map((m:any)=><div className={"friends-milestone-row "+(m.claimed?"is-achieved":"")} key={m.count}><span><TonbytIcon name={m.claimed?"check":"referrals"} size={14}/>{m.count.toLocaleString()} qualified friends</span><strong>{m.tonbyt.toLocaleString()} TONBYT · {m.bytPoints.toLocaleString()} BYT Points</strong></div>)}
            </details>

            <section className="friends-list-section">
              <div className="friends-section-heading"><div><span>YOUR NETWORK</span><h3>My friends</h3></div><strong>{referralData?.summary?.joined??0}</strong></div>
              {(referralData?.referrals??[]).slice(0,10).map((row:any)=><div className="friends-member-row" key={row.id}><span className="friends-member-avatar"><TonbytIcon name="profile" size={15}/></span><span className="friends-member-name">{row.display_name||(row.username?"@"+row.username:"TONBYT member")}<small>{row.qualified_at?"Identity discovered":row.attribution_status==="attributed"?"Joined TONBYT":"Invitation pending"}</small></span><strong className={"friends-member-status "+(row.active_at?"is-active":"")}>{row.active_at?"Active":row.first_core_activated_at?"Activated":row.qualified_at?"Qualified":row.attribution_status==="attributed"?"Joined":"Pending"}</strong></div>)}
              {(referralData?.referrals??[]).length===0&&<div className="referral-empty-state"><TonbytIcon name="referrals" size={20}/><p className="participation-disclaimer">Your invited friends will appear here.</p></div>}
            </section>


            <details className="friends-disclosure friends-ranking-disclosure">
              <summary><span>Weekly referral ranking</span><small>Top 10</small></summary>
              {(referralData?.weeklyLeaderboard??[]).slice(0,10).map((row:any)=><div className="friends-rank-row" key={row.userId}><span>#{row.rank} · {row.name}</span><strong>{row.total} qualified</strong></div>)}
              {(referralData?.weeklyLeaderboard??[]).length===0&&<p className="participation-disclaimer">The ranking updates as friends qualify.</p>}
            </details>
            </div>
          </section>
          <section className="founders-page" id="founders-tab" aria-labelledby="founders-title" style={friendsView==="marketing"?{display:"none"}:undefined}>
            <header className="founders-masthead">
              <h2 id="founders-title">TONBYT Founder Whitelist Pass</h2>
            </header>
            <div className="founders-journey-intro" role="note" aria-label="Your path to Founder status">
              <strong>Your Founder journey starts here</strong>
              <span>Complete the steps below and build your qualified network to unlock Founder status and rewards.</span>
            </div>
            <section className="founders-countdown-panel" aria-label="Whitelist countdown">
              <div className="founders-countdown-heading"><span>WHITELIST COUNTDOWN</span></div>
              {(()=>{const start=foundersData?.campaign?.startsAt?parseCampaignTimestamp(foundersData.campaign.startsAt):null;const end=foundersData?.campaign?.endsAt?parseCampaignTimestamp(foundersData.campaign.endsAt):null;const target=start&&foundersCountdownNow<start?start:end;const seconds=target?Math.max(0,Math.floor((target-foundersCountdownNow)/1000)):14*86400;const parts=[Math.floor(seconds/86400),Math.floor(seconds%86400/3600),Math.floor(seconds%3600/60),seconds%60];return <div className="founders-digital-clock">{parts.map((value,index)=><React.Fragment key={index}>{index>0&&<span className="founders-clock-separator">:</span>}<div className="founders-clock-unit"><FounderClockDigits value={String(value).padStart(2,"0")}/><small>{["DAYS","HOURS","MINS","SECS"][index]}</small></div></React.Fragment>)}</div>;})()}
             </section>

            <section className="founders-progress-section" aria-label="Your Founder Journey">
              {(()=>{const tiers=(foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required);const current=foundersData?.qualifiedReferrals??0;const reached=tiers.filter((tier:any)=>current>=tier.qualified_referrals_required);const currentTier=reached[reached.length-1];const next=tiers.find((tier:any)=>tier.qualified_referrals_required>current);const currentTierIndex=tiers.findIndex((tier:any)=>tier.tier_key===currentTier?.tier_key);const previousTarget=next?(currentTier?.qualified_referrals_required??0):(currentTierIndex>0?tiers[currentTierIndex-1].qualified_referrals_required:0);const target=next?.qualified_referrals_required??currentTier?.qualified_referrals_required??tiers[tiers.length-1]?.qualified_referrals_required??3;const targetProgress=Math.max(1,target-previousTarget);const progressValue=next?Math.min(targetProgress,Math.max(0,current-previousTarget)):targetProgress;const progress=next?Math.max(0,Math.min(100,Math.round(progressValue/targetProgress*100))):100;const rewardTier=next??currentTier;const currentName=currentTier?.display_name??"Aspiring Founder";const tierCrown=(tier:any)=>{if(!tier)return null;const key=String(tier.tier_key);const palette=key==="early_supporter"?["#F8FBFF","#DDE4EA","#AAB5C0","#737F8A"]:key==="growth_supporter"?["#FFE0C2","#D89A69","#A65F35","#713D26"]:["#FFF4C5","#F3D477","#C18A2D","#805018"];const gradientId="founders-metal-"+key;return <span className={"founders-tier-crown founders-metal-"+key} aria-hidden="true"><svg viewBox="0 0 28 25"><defs><linearGradient id={gradientId} x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={palette[0]}/><stop offset=".28" stopColor={palette[1]}/><stop offset=".62" stopColor={palette[2]}/><stop offset="1" stopColor={palette[3]}/></linearGradient><linearGradient id={gradientId+"-shine"} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".68"/><stop offset=".48" stopColor="#FFFFFF" stopOpacity=".08"/><stop offset="1" stopColor="#FFFFFF" stopOpacity=".42"/></linearGradient></defs><path d="M2.1 5.2 8.1 9.8 13.9 1.9 19.8 9.8 25.9 5.2 23.2 21.1H4.8L2.1 5.2Z" fill={"url(#"+gradientId+")"} stroke={palette[3]} strokeWidth=".8" strokeLinejoin="round"/><path d="m3.2 6.7 5 4 5.7-7.4 5.7 7.4 5-4" fill="none" stroke={"url(#"+gradientId+"-shine)"} strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 18.8h18" stroke={palette[3]} strokeOpacity=".75" strokeWidth="1.15" strokeLinecap="round"/><path d="M6 22.1h16" stroke={palette[1]} strokeWidth="1.3" strokeLinecap="round"/></svg></span>;};return <><div className="founders-journey-heading"><span className="founders-overline">YOUR FOUNDER JOURNEY</span></div><div className="founders-journey-progress-card founders-journey-compact">
                <div className="founders-journey-level-head">
                  <div className="founders-journey-current"><span>CURRENT</span><strong>{tierCrown(currentTier)}{currentName}</strong></div>
                  <div className="founders-journey-target"><span>NEXT</span><strong>{tierCrown(next)}{next?.display_name??"All tiers reached"}</strong></div>
                </div>
                <div className="founders-journey-progress-meta"><span>Qualified referrals</span><strong>{progressValue.toLocaleString()} / {targetProgress.toLocaleString()}</strong></div>
                <div className="founders-journey-track" role="progressbar" aria-label="Qualified referral progress to next Founder level" aria-valuemin={0} aria-valuemax={targetProgress} aria-valuenow={progressValue}><span style={{width:progress+"%"}}/></div>
                {rewardTier&&<div className="founders-journey-reward founders-journey-reward-compact"><span className="founders-reward-short-label">REWARD</span><strong>{rewardTier.tonbyt_reward.toLocaleString()} TONBYT</strong><span>+ {rewardTier.byt_points_reward.toLocaleString()} BYT Points</span></div>}
              </div></>;})()}
            </section>

            <section className="founders-checklist-section">
              <div className="founders-section-heading"><div><span>YOUR ACTION CHECKLIST</span><h3>Complete these steps to qualify</h3></div><strong>{[foundersData?.requirements?.identityDiscovery,foundersData?.requirements?.officialChannel,foundersData?.requirements?.tonWallet,foundersData?.requirements?.referralRequirement].filter(Boolean).length} / 4 done</strong></div>
              <div className="founders-action-list">
                <article className={"founders-action-row "+(foundersData?.requirements?.identityDiscovery?"is-complete":"")}><span className="founders-action-icon"><TonbytIcon name="identity" size={17}/></span><span className="founders-action-copy"><strong>Discover your TONBYT identity</strong><small>Unlock your TONBYT identity</small></span>{foundersData?.requirements?.identityDiscovery?<span className="founders-action-done" aria-label="Completed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#20A464"/><path d="m6.8 12.3 3.3 3.3 7.2-7.4" fill="none" stroke="#F8F4E8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg></span>:<button type="button" className="founders-action-button" onClick={()=>setActiveTab("profile")}>Discover</button>}</article>
                <article className={"founders-action-row "+(foundersData?.requirements?.officialChannel?"is-complete":"")}><span className="founders-action-icon"><TonbytIcon name="referrals" size={17}/></span><span className="founders-action-copy"><strong>Join the official TONBYT channel</strong><small>Stay connected to official updates</small></span>{foundersData?.requirements?.officialChannel?<span className="founders-action-done" aria-label="Completed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#20A464"/><path d="m6.8 12.3 3.3 3.3 7.2-7.4" fill="none" stroke="#F8F4E8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg></span>:<a className="founders-action-button" href="https://t.me/tonbytoffcial" target="_blank" rel="noreferrer">Join</a>}</article>
                <article className={"founders-action-row founders-wallet-row "+(foundersData?.requirements?.tonWallet?"is-complete":"")}><span className="founders-action-icon founders-gram-mark" aria-hidden="true"><img src="/brand/gram.svg" alt="" /></span><span className="founders-action-copy"><strong>Connect your TON wallet</strong><small>{foundersData?.requirements?.tonWallet?"Wallet verified":wallet?(walletVerificationFailed?"Wallet connected · verification needed":"Verifying wallet…"):"Required for qualification"}</small></span>{foundersData?.requirements?.tonWallet?<span className="founders-action-done" aria-label="Completed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#20A464"/><path d="m6.8 12.3 3.3 3.3 7.2-7.4" fill="none" stroke="#F8F4E8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg></span>:wallet&&!walletVerificationFailed?<span className="founders-wallet-verifying" role="status">Verifying…</span>:<button type="button" className="founders-gram-connect" onClick={()=>void openTonWalletPicker()}><span>{wallet?"Reconnect":"Connect"}</span></button>}</article>
                <article className={"founders-action-row founders-referral-row "+(foundersData?.requirements?.referralRequirement?"is-complete":"")}><span className="founders-action-icon"><TonbytIcon name="referrals" size={17}/></span><span className="founders-action-copy"><strong>Invite qualified friends</strong><small>{Math.min(foundersData?.qualifiedReferrals??0,((foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required)[0]?.qualified_referrals_required??3)).toLocaleString()} / {((foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required)[0]?.qualified_referrals_required??3).toLocaleString()} referrals</small><span className="founders-referral-progress" role="progressbar" aria-label="Qualified friend referrals" aria-valuemin={0} aria-valuemax={(foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required)[0]?.qualified_referrals_required??3} aria-valuenow={Math.min(foundersData?.qualifiedReferrals??0,(foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required)[0]?.qualified_referrals_required??3)}><span style={{width:Math.min(100,((foundersData?.qualifiedReferrals??0)/Math.max(1,(foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required)[0]?.qualified_referrals_required??3))*100)+"%"}}/></span></span>{foundersData?.requirements?.referralRequirement?<span className="founders-action-done" aria-label="Completed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#20A464"/><path d="m6.8 12.3 3.3 3.3 7.2-7.4" fill="none" stroke="#F8F4E8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg></span>:<button type="button" className="founders-action-button" disabled={shareActionBusy} onClick={()=>void createReferralShareLink()}>Invite</button>}</article>
              </div>
            </section>

            {(foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).length>0&&<section className="founders-tiers-section"><div className="founders-section-heading"><div><span>FOUNDER MILESTONES</span><h3>Unlock your next reward</h3></div><strong>{foundersData.tiers.filter((tier:any)=>tier.enabled).length} tiers</strong></div>{(()=>{const tiers=(foundersData?.tiers??[]).filter((tier:any)=>tier.enabled).sort((a:any,b:any)=>a.qualified_referrals_required-b.qualified_referrals_required);const current=foundersData?.qualifiedReferrals??0;const reached=tiers.filter((tier:any)=>current>=tier.qualified_referrals_required);const currentTier=reached[reached.length-1];const next=tiers.find((tier:any)=>tier.qualified_referrals_required>current);const tierCrown=(tier:any)=>{if(!tier)return null;const key=String(tier.tier_key);const palette=key==="early_supporter"?["#F8FBFF","#DDE4EA","#AAB5C0","#737F8A"]:key==="growth_supporter"?["#FFE0C2","#D89A69","#A65F35","#713D26"]:["#FFF4C5","#F3D477","#C18A2D","#805018"];const gradientId="founders-metal-"+key;return <span className={"founders-tier-crown founders-metal-"+key} aria-hidden="true"><svg viewBox="0 0 28 25"><defs><linearGradient id={gradientId} x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={palette[0]}/><stop offset=".28" stopColor={palette[1]}/><stop offset=".62" stopColor={palette[2]}/><stop offset="1" stopColor={palette[3]}/></linearGradient><linearGradient id={gradientId+"-shine"} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".68"/><stop offset=".48" stopColor="#FFFFFF" stopOpacity=".08"/><stop offset="1" stopColor="#FFFFFF" stopOpacity=".42"/></linearGradient></defs><path d="M2.1 5.2 8.1 9.8 13.9 1.9 19.8 9.8 25.9 5.2 23.2 21.1H4.8L2.1 5.2Z" fill={"url(#"+gradientId+")"} stroke={palette[3]} strokeWidth=".8" strokeLinejoin="round"/><path d="m3.2 6.7 5 4 5.7-7.4 5.7 7.4 5-4" fill="none" stroke={"url(#"+gradientId+"-shine)"} strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 18.8h18" stroke={palette[3]} strokeOpacity=".75" strokeWidth="1.15" strokeLinecap="round"/><path d="M6 22.1h16" stroke={palette[1]} strokeWidth="1.3" strokeLinecap="round"/></svg></span>;};return tiers.map((tier:any,index:number)=>{const previous=index>0?tiers[index-1].qualified_referrals_required:0;const complete=current>=tier.qualified_referrals_required;const isCurrent=!!currentTier&&currentTier.tier_key===tier.tier_key;const isNext=!!next&&next.tier_key===tier.tier_key;const segment=Math.max(0,tier.qualified_referrals_required-previous);const progress=complete?100:Math.max(0,Math.min(100,Math.round((current-previous)/Math.max(1,segment)*100)));return <div className={"founders-tier-row "+(complete?"is-unlocked":"")+(isCurrent?" is-current-tier":"")+(isNext?" is-next-tier":"")} key={tier.tier_key}><div className="founders-tier-topline">{tierCrown(tier)}<span className="founders-tier-copy"><strong>{tier.display_name}</strong><small>Target: {tier.qualified_referrals_required.toLocaleString()} qualified friends</small><small className="founders-tier-benefit">{tier.tier_key==="early_supporter"?"Founding status, early access and 7% more allocation":tier.tier_key==="growth_supporter"?"Higher-tier campaigns, events, early access and 15% more allocation":"Ambassador recognition, priority access and 27% more allocation"}</small></span><span className={"founders-tier-state "+(complete?"is-complete":isNext?"is-next":"is-locked")}>{complete?(isCurrent?"YOUR TIER":"UNLOCKED"):isNext?"NEXT MISSION":"LOCKED"}</span></div><div className="founders-tier-progress-track" role="progressbar" aria-label={tier.display_name+" progress"} aria-valuemin={0} aria-valuemax={tier.qualified_referrals_required} aria-valuenow={Math.min(current,tier.qualified_referrals_required)}><span style={{width:progress+"%"}}/></div><div className="founders-tier-bottomline"><span>{complete?"REWARD UNLOCKED":isNext?Math.max(0,tier.qualified_referrals_required-current).toLocaleString()+" more to unlock":"Keep building your network"}</span><strong className="founders-tier-reward">{tier.tonbyt_reward.toLocaleString()} TONBYT<small>+ {tier.byt_points_reward.toLocaleString()} BYT Points</small></strong></div></div>;});})()}</section>}



            {foundersData?.review&&<section className="founders-review-panel"><span>QUALIFICATION REVIEW</span><strong>{foundersData.review.status.replaceAll("_"," ")}</strong>{foundersData.review.review_reason&&<p>{foundersData.review.review_reason}</p>}</section>}
            {foundersData?.canRequestReview&&<button className="primary-button founders-review-button" type="button" disabled={foundersBusy} onClick={()=>void requestFoundersQualification()}>{foundersBusy?"Submitting…":"Submit my Founders qualification"} <span>→</span></button>}
            {!foundersData?.campaign?.open&&<p className="founders-closed-note">The Founders campaign is currently closed. Your progress will remain here.</p>}
            <button type="button" onClick={()=>setFoundersLaunchOpen(true)} aria-label="Explore TONBYT launch and token distribution" style={{display:"block",width:"100%",margin:"22px 0 8px",padding:"16px 16px 14px",textAlign:"left",color:"#F7F9FC",background:"linear-gradient(120deg,#102334 0%,#142D40 48%,#102131 100%)",border:"1px solid rgba(105,157,194,.36)",borderRadius:18,cursor:"pointer",position:"relative",overflow:"hidden"}}>
              <span style={{position:"absolute",right:-24,top:-42,width:150,height:150,borderRadius:"50%",border:"1px solid rgba(126,174,207,.12)",boxShadow:"0 0 0 16px rgba(126,174,207,.025),0 0 0 32px rgba(126,174,207,.02)"}}/>
              <span style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,position:"relative"}}>
                <span style={{display:"flex",alignItems:"center",gap:9}}><span style={{width:32,height:32,display:"grid",placeItems:"center",borderRadius:"50%",background:"#D6A43A"}}><img src="/brand/tonbyt-logo-white.png" alt="" style={{width:21,height:21,objectFit:"contain"}}/></span><span style={{display:"grid",gap:2}}><strong style={{fontSize:11,letterSpacing:1.4}}>THE TONBYT LAUNCH</strong><small style={{fontSize:9,color:"#AFC3D3",letterSpacing:1.2}}>OUR NEXT MILESTONE</small></span></span>
                <span aria-hidden="true" style={{fontSize:20,color:"#B9D2E4"}}>↗</span>
              </span>
              <span style={{display:"flex",alignItems:"end",justifyContent:"space-between",gap:10,marginTop:17,position:"relative"}}>
                <span><strong style={{display:"block",fontSize:23,fontWeight:850,letterSpacing:"-.6px"}}>27.01.2027</strong><small style={{display:"block",marginTop:4,fontSize:9,color:"#AFC3D3",letterSpacing:1.2}}>LISTING ON TON</small></span>
                <span style={{textAlign:"right"}}><strong style={{display:"block",fontSize:16,fontWeight:800}}>6B</strong><small style={{display:"block",fontSize:9,color:"#AFC3D3",letterSpacing:1}}>TOTAL SUPPLY</small></span>
              </span>
              <span style={{display:"flex",height:7,overflow:"hidden",gap:3,borderRadius:99,marginTop:15,background:"#263C4D",position:"relative"}}><span style={{width:"60%",background:"#D6A43A"}}/><span style={{width:"20%",background:"#318BE8"}}/><span style={{width:"13%",background:"#28A66A"}}/><span style={{width:"7%",background:"#A45ACB"}}/></span>
              <span style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginTop:10,position:"relative"}}><strong style={{fontSize:11}}>60% COMMUNITY</strong><small style={{fontSize:9,color:"#C3D4E1",letterSpacing:1}}>VIEW TOKEN BLUEPRINT →</small></span>
            </button>
            {foundersLaunchOpen&&<div role="dialog" aria-modal="true" aria-label="TONBYT token launch details" style={{position:"fixed",inset:0,zIndex:300,overflowY:"auto",overscrollBehavior:"contain",background:"#0D1925",color:"#F7F9FC",padding:"max(18px,env(safe-area-inset-top)) 18px max(28px,env(safe-area-inset-bottom))"}}>
              <div style={{maxWidth:560,margin:"0 auto",paddingTop:8}}>
                <button type="button" onClick={()=>setFoundersLaunchOpen(false)} style={{display:"inline-flex",alignItems:"center",gap:8,padding:"8px 0",border:0,background:"transparent",color:"#DCE8F1",fontSize:14,fontWeight:650,cursor:"pointer"}}><span aria-hidden="true" style={{fontSize:22}}>‹</span> BACK TO FOUNDERS</button>
                <header style={{textAlign:"center",padding:"25px 8px 22px"}}>
                  <span style={{display:"inline-grid",placeItems:"center",width:72,height:72,borderRadius:"50%",background:"#D6A43A",boxShadow:"0 0 0 5px rgba(214,164,58,.10)"}}><img src="/brand/tonbyt-logo-white.png" alt="TONBYT" style={{width:47,height:47,objectFit:"contain"}}/></span>
                  <p style={{margin:"18px 0 7px",fontSize:10,fontWeight:750,letterSpacing:2,color:"#AFC3D3"}}>THE TONBYT TOKEN</p>
                  <h2 style={{margin:0,fontSize:29,lineHeight:1.1,fontWeight:850,letterSpacing:"-.8px"}}>A community-built future.</h2>
                  <p style={{margin:"9px 0 0",fontSize:13,color:"#B5C6D4"}}>One ecosystem. Shared momentum.</p>
                </header>
                <section style={{padding:18,borderRadius:20,background:"linear-gradient(145deg,#19364C,#132738)",border:"1px solid rgba(114,169,207,.35)"}}>
                  <span style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><span style={{fontSize:10,fontWeight:750,letterSpacing:1.4,color:"#AFC3D3"}}>OFFICIAL TON LISTING</span><span style={{fontSize:10,fontWeight:750,color:"#F0C76B",letterSpacing:1}}>27 JAN 2027</span></span>
                  <strong style={{display:"block",marginTop:12,fontSize:27,lineHeight:1.1}}>{(()=>{const ms=Math.max(0,new Date(2027,0,27).getTime()-foundersCountdownNow);const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000),sec=Math.floor(ms%60000/1000);return d>0?d+"d "+String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(sec).padStart(2,"0"):String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(sec).padStart(2,"0");})()}</strong>
                  <small style={{display:"block",marginTop:6,color:"#AFC3D3",fontSize:11}}>Countdown to TON network listing</small>
                </section>
                <section style={{marginTop:14,padding:"16px 18px",borderRadius:20,background:"linear-gradient(115deg,#142536,#1A3042)",border:"1px solid rgba(114,169,207,.24)"}}>
                  <span style={{fontSize:10,fontWeight:750,letterSpacing:1.5,color:"#AFC3D3"}}>TOTAL TOKEN SUPPLY</span>
                  <div style={{display:"flex",alignItems:"center",gap:12,marginTop:9}}>
                    <span style={{width:42,height:42,flex:"0 0 auto",display:"grid",placeItems:"center",borderRadius:"50%",background:"#D6A43A"}}><img src="/brand/tonbyt-logo-white.png" alt="" style={{width:29,height:29,objectFit:"contain"}}/></span>
                    <span style={{minWidth:0}}><strong style={{display:"block",fontSize:27,lineHeight:1.1,fontWeight:850,fontVariantNumeric:"tabular-nums",letterSpacing:"-.5px"}}>6,000,000,000</strong><span style={{display:"block",marginTop:4,fontSize:11,color:"#AFC3D3",letterSpacing:1}}>TONBYT</span></span>
                  </div>
                </section>
                <section style={{marginTop:14,padding:18,borderRadius:20,background:"#142536",border:"1px solid rgba(114,169,207,.24)"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:16}}><strong style={{fontSize:14}}>Where every token goes</strong><span style={{fontSize:9,color:"#AFC3D3",letterSpacing:1}}>ALLOCATION MAP</span></div>
                  <div style={{display:"grid",gridTemplateColumns:"minmax(112px, .9fr) minmax(0,1.1fr)",alignItems:"center",gap:15}}>
                    <div style={{width:"100%",maxWidth:176,aspectRatio:"1",margin:"0 auto",borderRadius:"50%",background:"conic-gradient(#D6A43A 0% 60%,#318BE8 60% 80%,#28A66A 80% 93%,#A45ACB 93% 100%)",display:"grid",placeItems:"center",position:"relative"}}>
                      <div style={{width:"66%",height:"66%",borderRadius:"50%",background:"#142536",display:"grid",placeItems:"center",alignContent:"center",gap:3,border:"1px solid rgba(174,204,225,.15)"}}>
                        <img src="/brand/tonbyt-logo-white.png" alt="" style={{width:31,height:31,objectFit:"contain"}}/>
                        <strong style={{fontSize:13,letterSpacing:".2px"}}>100%</strong>
                        <small style={{fontSize:8,color:"#AFC3D3",letterSpacing:1}}>SUPPLY</small>
                      </div>
                    </div>
                    <div style={{display:"grid",gap:13}}>
                      {([{name:"Community",pct:60,tokens:"3.6B",color:"#D6A43A"},{name:"Liquidity",pct:20,tokens:"1.2B",color:"#318BE8"},{name:"Ecosystem",pct:13,tokens:"780M",color:"#28A66A"},{name:"Team",pct:7,tokens:"420M",color:"#A45ACB"}] as const).map(item=><div key={item.name} style={{display:"grid",gap:4}}>
                        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:5}}><span style={{display:"flex",alignItems:"center",gap:6,minWidth:0}}><span style={{width:8,height:8,flex:"0 0 auto",borderRadius:2,background:item.color}}/><strong style={{fontSize:11,fontWeight:650}}>{item.name}</strong></span><strong style={{fontSize:14,fontVariantNumeric:"tabular-nums"}}>{item.pct}%</strong></div>
                        <div style={{height:4,background:"#26394A",borderRadius:9,overflow:"hidden"}}><div style={{height:"100%",width:item.pct+"%",background:item.color,borderRadius:9}}/></div>
                        <small style={{fontSize:9,color:"#AFC3D3",fontVariantNumeric:"tabular-nums"}}>{item.tokens} TONBYT</small>
                      </div>)}
                    </div>
                  </div>
                  <div style={{marginTop:18,paddingTop:12,borderTop:"1px solid rgba(181,201,217,.13)",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><span style={{fontSize:10,color:"#AFC3D3",letterSpacing:1}}>TOTAL ALLOCATION</span><strong style={{fontSize:13}}>6,000,000,000 TONBYT</strong></div>
                </section>
                <p style={{margin:"16px 4px 0",fontSize:10,lineHeight:1.5,color:"#8FA5B7",textAlign:"center"}}>Planned listing date and token distribution as announced by TONBYT.</p>
              </div>
            </div>}

          </section>
          <section className="tasks-page" id="tasks-tab" aria-labelledby="tasks-title">
            <h2 className="tasks-page-title" id="tasks-title">Tasks</h2>{isCodeRushDev && gramPreview&&<button type="button" className="gram-campaign-hotspot" onClick={()=>setActiveGramCampaign("milestones")}><img src="/brand/gram.svg" alt=""/> Earn GRAM through referrals <span>Explore →</span></button>}
            {user?.username?.toLowerCase()==="coderushdev"&&<nav className="tonbyt-home-switch tasks-vault-switch" data-interface="tasks-vault-switch" aria-label="Tasks and Gift Box">
              <button type="button" className={taskSection==="tasks"?"is-active":""} aria-pressed={taskSection==="tasks"} onClick={()=>setTaskSection("tasks")}><TonbytIcon name="tasks" size={15}/>Tasks <span>{tasks.filter(task=>!['social_instagram','social_facebook','social_youtube','social_tiktok'].includes(task.task_key)).length}</span></button>
              <button type="button" className={taskSection==="vault"?"is-active":""} aria-pressed={taskSection==="vault"} onClick={()=>setTaskSection("vault")}><TonbytIcon name="vault" size={15}/>Gift Box <span className="gift-box-active-count" aria-label={`${(mysteryBoxes?.catalogue?.tiers??[]).filter((tier:any)=>tier.enabled===1).length} active Gift Box types`}>{(mysteryBoxes?.catalogue?.tiers??[]).filter((tier:any)=>tier.enabled===1).length}</span></button>
            </nav>}
            {taskSection==="tasks"&&<div className="tasks-view-panel">
              {tasks.filter(task=>!['social_instagram','social_facebook','social_youtube','social_tiktok'].includes(task.task_key)).length===0?<div className="tasks-empty"><TonbytIcon name="sparkles" size={24}/><strong>No tasks available right now</strong><p>New opportunities will appear here when they are active.</p></div>:<div className="tasks-clean-list">{tasks.filter(task=>task.category!=="special"&&!['social_instagram','social_facebook','social_youtube','social_tiktok'].includes(task.task_key)).map(task=>{
                const completed=task.status==="reward_credited"||task.status==="completed"||task.status==="verified";
                const waiting=["pending","under_review","submitted","started","approved"].includes(task.status);
                const rewardTonbyt=["add_tonbyt_to_telegram_name","first_identity_share","first_referral_share"].includes(task.task_key)?task.tonbyt_reward:Math.round(task.tonbyt_reward*.95);
                const rewardPoints=["add_tonbyt_to_telegram_name","first_identity_share","first_referral_share"].includes(task.task_key)?task.byt_points_reward:Math.round(task.byt_points_reward*.95);
                const rewardLabel=rewardTonbyt.toLocaleString()+" TONBYT"+(rewardPoints>0?" + "+rewardPoints.toLocaleString()+" BYT Points":"");
                const currentTelegramName=[user?.first_name,user?.last_name].filter(Boolean).join(" ").trim()||user?.display_name||"Your name";
                const hasRequiredTelegramSuffix=/TONBYT/i.test(currentTelegramName);
                const actionLabel=task.task_key==="add_tonbyt_to_telegram_name"?"Verify":task.task_key==="first_identity_share"?"Share":task.task_key==="first_referral_share"?"Share":(task.task_key==="social_telegram_group"||task.task_key==="join_official_channel")?"Join":task.task_key==="social_youtube"?"Subscribe":"Follow";
                return <article className={"tonbyt-booster-level task-list-row "+(completed?"is-achieved":waiting?"is-current":"is-target")} key={task.id}>
                  <div className="task-reward-column" aria-label={"Reward: "+rewardLabel}><strong>{rewardTonbyt.toLocaleString()}</strong><span>TONBYT</span>{rewardPoints>0&&<small>+{rewardPoints.toLocaleString()} BP</small>}</div>
                  <div className="task-middle-column">
                    <strong>{({first_identity_share:"Share your TONBYT identity with friends",first_referral_share:"Share your TONBYT referral with friends",add_tonbyt_to_telegram_name:"Add TONBYT to your name",social_telegram_group:"Join the TONBYT community",join_official_channel:"Join the TONBYT official channel",social_facebook:"Follow on Facebook",social_instagram:"Follow on Instagram",social_youtube:"Subscribe on YouTube",social_tiktok:"Follow on TikTok"} as Record<string,string>)[task.task_key]??task.title}</strong>
                    
                    {["first_identity_share","first_referral_share"].includes(task.task_key)&&!completed&&<small className="task-inline-status is-current">{task.share_completed??0} of {task.share_required??(task.task_key==="first_identity_share"?4:3)} shares completed</small>}
                    {completed&&<small className="task-inline-status is-achieved">Completed</small>}
                    {waiting&&!completed&&<small className="task-inline-status is-current">{task.status==="approved"?"Ready to claim":"In progress"}</small>}
                    {task.status==="rejected"&&task.review_reason&&<small className="task-inline-status is-rejected">{task.review_reason}</small>}
                  </div>
                  <div className="task-action-column">
                    {completed?<span className="task-done-mark" aria-label="Completed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="m7.2 12.2 3.1 3.1 6.7-7" fill="none" stroke="#F8F4E8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>:task.status==="approved"&&task.task_key!=="join_official_channel"?<span className="task-done-mark">Claimed</span>:task.task_key==="add_tonbyt_to_telegram_name"&&(task.status==="available"||task.status==="started")?<button className="primary-button" type="button" disabled={taskBusy===task.id} onClick={()=>void (task.status==="started"||hasRequiredTelegramSuffix?verifyTelegramProfileName(task):addTonbytToTelegramName(task))}>{taskBusy===task.id?"Please wait…":task.status==="started"||hasRequiredTelegramSuffix?"Verify":"Add"}</button>:task.task_key==="first_identity_share"&&(task.status==="available"||task.status==="started")?<button className="primary-button" type="button" disabled={busy} onClick={()=>void createIdentityShare("full")}>Share</button>:task.task_key==="first_referral_share"&&(task.status==="available"||task.status==="started")?<button className="primary-button" type="button" disabled={taskBusy===task.id} onClick={()=>void createReferralShareLink(task)}>Share</button>:task.task_key==="join_official_channel"&&task.status==="available"?<a href={task.destination_url??"https://t.me/tonbytoffcial"} target="_blank" rel="noreferrer" className="primary-button social-task-action" onClick={()=>void startTask(task)}>{taskBusy===task.id?"Please wait…":"Join"}</a>:task.task_key==="join_official_channel"&&task.status==="started"?<button className="primary-button" type="button" disabled={taskBusy===task.id} onClick={()=>void verifyTelegramChannel(task)}>{taskBusy===task.id?"Checking…":"Verify"}</button>:task.task_key==="join_official_channel"&&task.status==="approved"?<button className="primary-button" type="button" disabled={taskBusy===task.id} onClick={()=>void claimTelegramChannelReward(task)}>{taskBusy===task.id?"Claiming…":"Claim"}</button>:(task.category==="social"&&task.destination_url&&task.status==="available")?<a href={task.destination_url} target="_blank" rel="noreferrer" className="primary-button social-task-action" onClick={()=>void startTask(task)}>{actionLabel}</a>:(task.category==="social"&&!task.destination_url)?null:waiting?<span className="task-waiting-label">Pending</span>:<span className="task-waiting-label">Completed</span>}
                  </div>
                  
                  {task.category==="social"&&(task.status==="started"||task.status==="rejected")&&<div className="task-submission"><textarea aria-label={"Evidence for "+task.title} value={taskDrafts[task.id]??""} onChange={e=>setTaskDrafts(old=>({...old,[task.id]:e.target.value}))} placeholder="Paste your public profile link."/><button className="primary-button" type="button" disabled={taskBusy===task.id||(taskDrafts[task.id]??"").trim().length<8} onClick={()=>void submitTask(task)}>Submit</button></div>}
                </article>;
              })}</div>}
              
              
              {challenges.filter(challenge=>challenge.challenge_type==="weekly").slice(0,1).map(challenge=>{
                const completedObjectives=challenge.objectives.filter(objective=>objective.complete).length;
                const totalObjectives=challenge.objectives.length;
                const progressPercent=totalObjectives?Math.round(completedObjectives/totalObjectives*100):0;
                const rewardTonbyt=Math.round(challenge.tonbyt_reward*.95);
                const rewardPoints=Math.round(challenge.byt_points_reward*.95);
                const daysRemaining=Math.max(0,Math.ceil((parseCampaignTimestamp(challenge.ends_at)-Date.now())/86400000));
                return <section className="challenge-section" aria-label="Weekly challenge" key={challenge.id}>
                  <div className="challenge-section-heading"><div><span className="challenge-section-kicker">EXTRA WAY TO EARN</span><h3>Weekly challenge</h3></div></div>
                  <article className="challenge-card">
                    <div className="challenge-card-top">
                      <div className="challenge-card-title">
                        <span className="challenge-period">7-DAY CHALLENGE <i/> {daysRemaining} {daysRemaining===1?"DAY":"DAYS"} LEFT</span>
                        <h4>{challenge.title}</h4>
                        <p>{challenge.description||"Complete the goals below during this weekly challenge to earn your reward."}</p>
                      </div>
                      <div className="challenge-reward-pill" aria-label={rewardTonbyt.toLocaleString()+" TONBYT plus "+rewardPoints.toLocaleString()+" BYT Points"}>
                        <strong>{rewardTonbyt.toLocaleString()} <small>TONBYT</small></strong><span>+ {rewardPoints.toLocaleString()} BYT Points</span>
                      </div>
                    </div>
                    <div className="challenge-progress-summary">
                      <div><strong>Your progress</strong><span>{completedObjectives} of {totalObjectives} goals complete</span></div>
                      <div className="challenge-progress challenge-progress--overall" role="progressbar" aria-label="Weekly challenge progress" aria-valuemin={0} aria-valuemax={totalObjectives} aria-valuenow={completedObjectives}><span style={{width:progressPercent+"%"}}/></div>
                    </div>
                    <div className="challenge-objectives-heading"><strong>What you need to do</strong><span>{totalObjectives} goals</span></div>
                    <div className="challenge-objectives">
                      {challenge.objectives.map((objective,index)=>{
                        const objectiveProgress=Math.min(100,Math.round(objective.completed_count/objective.required_count*100));
                        return <div className={"challenge-objective "+(objective.complete?"is-complete":"")} key={objective.id}>
                          <span className="challenge-objective-number">{objective.complete?<CheckCircle2 size={16}/>:String(index+1).padStart(2,"0")}</span>
                          <div className="challenge-objective-content">
                            <div className="challenge-objective-line"><strong>{objective.title}</strong><span>{Math.min(objective.completed_count,objective.required_count)}/{objective.required_count}</span></div>
                            {objective.description&&<p>{objective.description}</p>}
                            <div className="challenge-progress challenge-progress--objective" role="progressbar" aria-label={objective.title} aria-valuemin={0} aria-valuemax={objective.required_count} aria-valuenow={Math.min(objective.completed_count,objective.required_count)}><span style={{width:objectiveProgress+"%"}}/></div>
                          </div>
                          {objective.complete&&<span className="challenge-objective-done">DONE</span>}
                        </div>;
                      })}
                    </div>
                    <button className="primary-button challenge-claim-button" type="button" disabled={!challenge.claimable||challenge.claimed||challengeBusy===challenge.id} onClick={()=>void claimChallenge(challenge)}>
                      {challengeBusy===challenge.id?"Claiming…":challenge.claimed?"Reward claimed":challenge.claimable?"Claim your reward":"Complete all goals to claim"}
                    </button>
                    <p className="challenge-claim-hint">{challenge.claimed?"Your weekly reward has already been claimed.":challenge.claimable?"All goals complete — your reward is ready.":"Your reward unlocks automatically when every goal is complete."}</p>
                  </article>
                </section>;
              })}
            </div>}
            {user?.username?.toLowerCase()==="coderushdev"&&taskSection==="vault"&&<div className="tasks-vault-view">
              <div className="tasks-section-intro"><div><p className="eyebrow">MYSTERY GIFT BOXES</p><h3>Gift Boxes</h3><p>Pick a box. Unwrap your TONBYT reward.</p></div><span className="tasks-points-balance">{(mysteryBoxes?.bytPoints??0).toLocaleString()} BP</span></div>
              {(!mysteryBoxes?.catalogue?.tiers?.length)&&<div className="tasks-empty"><TonbytIcon name="vault" size={24}/><strong>The Mystery Vault is being prepared</strong><p>Gift Boxes will appear here when available.</p></div>}
              <div className="vault-tier-grid">{(mysteryBoxes?.catalogue?.tiers??[]).map((tier:any)=>{
                const locked=tier.tier_key==="premium"||tier.tier_key==="elite";
                const affordable=(mysteryBoxes?.bytPoints??0)>=tier.price_byt_points;
                const legalReady=Boolean(mysteryBoxes?.catalogue?.legalReviewed||mysteryBoxes?.testMode);
                return <article className={`vault-tier-card vault-tier-${({basic:"spark",plus:"pulse",premium:"orbit",elite:"nova"} as Record<string,string>)[tier.tier_key]??"spark"}${locked?" is-locked":""}`} key={tier.tier_key} aria-disabled={locked||undefined}>
                  <TonbytFeatureArt variant="vault" tier={({basic:"spark",plus:"pulse",premium:"orbit",elite:"nova"} as Record<string,"spark"|"pulse"|"orbit"|"nova">)[tier.tier_key]??"spark"}/>
                  <strong className="vault-tier-name">{tier.display_name}</strong>
                  {locked?<div className="vault-tier-locked-label"><LockKeyhole size={17}/><span>Coming soon</span></div>:<><p className="vault-tier-price">{tier.price_byt_points.toLocaleString()} <span>BYT Points</span></p>
                    <button className="primary-button vault-open-button" type="button" disabled={boxBusy||!legalReady} onClick={()=>{if(!affordable){setBpShortfallTier({name:tier.display_name,price:tier.price_byt_points,balance:mysteryBoxes?.bytPoints??0});return;}void purchaseVaultBox(tier);}}>{boxBusy?"Opening…":legalReady?"Open "+tier.display_name:"Coming soon"}</button></>}
                </article>;
              })}</div>
              {(mysteryBoxes?.purchases??[]).filter((purchase:any)=>purchase.status==="sealed").map((purchase:any)=><div className="vault-sealed-purchase" key={purchase.id}><span>{(mysteryBoxes?.catalogue?.tiers??[]).find((tier:any)=>tier.tier_key===purchase.tier_key)?.display_name??"Gift Box"} · Ready to unwrap</span><button type="button" onClick={()=>{const tier=(mysteryBoxes?.catalogue?.tiers??[]).find((item:any)=>item.tier_key===purchase.tier_key);if(tier)setVaultPurchase({purchase,tier});}}>Unwrap</button></div>)}
              <h4 className="vault-history-heading">Your recent openings</h4>
              {(mysteryBoxes?.history??[]).length>0?(mysteryBoxes?.history??[]).slice(0,5).map((opening:any)=><div className="participation-detail vault-history-row" key={opening.id}><span className="vault-history-label"><TonbytIcon name={opening.outcome_key==="boost"?"core":"vault"} size={16}/><span>{({basic:"Spark Vault",plus:"Pulse Vault",premium:"Orbit Vault",elite:"Nova Vault"} as Record<string,string>)[opening.tier_key]??opening.tier_key} · {opening.outcome_key.replaceAll("_"," ")}</span></span><strong>{opening.prize_tonbyt?opening.prize_tonbyt.toLocaleString()+" TONBYT":opening.boost_percentage+"% boost"}</strong></div>):<div className="vault-history-empty"><TonbytIcon name="clock" size={18}/><span>Your Vault history will appear here.</span></div>}
              <p className="participation-disclaimer">{mysteryBoxes?.testMode?"Development testing mode is enabled. This does not constitute legal approval for a public launch.":"Chance-based rewards remain subject to the project’s legal and regulatory launch review."}</p>
            </div>}
          </section>
                    <section className="rank-page" id="leaderboard-tab" aria-labelledby="leaderboard-title">
            <div className="rank-page-heading">
              <div className="visual-section-heading page-title-heading"><h2 id="leaderboard-title">Rank</h2></div>
              {isCodeRushDev && gramPreview&&<button type="button" className="gram-campaign-hotspot" onClick={()=>setActiveGramCampaign("milestones")}><img src="/brand/gram.svg" alt=""/> Earn milestone GRAM <span>Explore →</span></button>}
              <p className="rank-refresh-note">Updates every 24 hours{leaderboard.refreshedAt? ` · Updated ${new Date(leaderboard.refreshedAt).toLocaleDateString(undefined,{day:"numeric",month:"short"})}` : ""}</p>
            </div>
            <section className="rank-personal-panel" aria-label="Your rank">
              {leaderboard.current?.photoUrl?<img className="rank-personal-avatar" src={leaderboard.current.photoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event:any)=>{event.currentTarget.onerror=null;event.currentTarget.src="/brand/default-avatar.svg";}}/>:<img className="rank-personal-avatar" src="/brand/default-avatar.svg" alt="" loading="lazy"/>}
              <div className="rank-personal-copy">
                <span className="rank-eyebrow">YOUR RANK</span>
                <strong className="rank-personal-number">{leaderboard.current?.rank ? "#"+leaderboard.current.rank : "—"}</strong>
                <small>{leaderboard.current ? leaderboard.current.tasksCount.toLocaleString()+" tasks · "+leaderboard.current.referralsCount.toLocaleString()+" referrals" : "Complete tasks and bring in referrals to rank"}</small>
              </div>
              {!leaderboard.current&&<button className="rank-action-link" type="button" onClick={()=>setActiveTab("tasks")}>View tasks <ChevronRight size={14}/></button>}
            </section>
            <section className="rank-podium-section" aria-labelledby="rank-podium-title">
              <div className="rank-section-heading"><h3 id="rank-podium-title">TOP 3</h3><span>LEADING MEMBERS</span></div>
              <div className={"rank-podium"+(leaderboard.rows.length===0?" is-empty":"")}>
                {([leaderboard.rows[1]??null,leaderboard.rows[0]??null,leaderboard.rows[2]??null] as any[]).map((row:any,index:number)=>{
                  const place=[2,1,3][index];
                  const suffix=place===1?"st":place===2?"nd":"rd";
                  const initials=row?.displayName?.trim()?.split(/\s+/).slice(0,2).map((part:string)=>part[0]).join("").toUpperCase()??"";
                  return <div className={"rank-podium-column rank-podium-column--"+place+(row?"":" is-vacant")} key={place}>
                    <div className="rank-podium-member">
                      <span className="rank-podium-medal">{place}</span>
                      {row?<img className="rank-podium-avatar" src={row.photoUrl||"/brand/default-avatar.svg"} alt={row.displayName+" profile"} loading="lazy" referrerPolicy="no-referrer" onError={(event:any)=>{event.currentTarget.onerror=null;event.currentTarget.src="/brand/default-avatar.svg";}}/>:<span className="rank-podium-avatar rank-podium-avatar--empty">—</span>}
                      <strong>{row?row.displayName:"Open"}</strong>
                      <small>{row?row.tasksCount.toLocaleString()+(row.isDemo?"*":"")+" tasks · "+row.referralsCount.toLocaleString()+(row.isDemo?"*":"")+" referrals":" "}</small>
                    </div>
                    <div className="rank-podium-base"><strong>{place}</strong><span>{suffix}</span></div>
                  </div>;
                })}
              </div>
              {leaderboard.rows.length===0&&<div className="rank-first-entry"><span>Be the first on the podium.</span><button type="button" onClick={()=>setActiveTab("tasks")}>Start now <ChevronRight size={14}/></button></div>}
            </section>
            <section className="rank-board-panel" aria-labelledby="community-rank-title">
              <div className="rank-board-heading"><h3 id="community-rank-title">TOP 100</h3><strong>{leaderboard.total.toLocaleString()} <small>members</small></strong></div>
              <div className="rank-board-list">
                {leaderboard.rows.slice(3,leaderboardVisible).map((row:any)=><div className="rank-member-row" key={row.rank}>
                  <span className="rank-member-position">#{row.rank}</span>
                  <img className="rank-member-avatar" src={row.photoUrl||"/brand/default-avatar.svg"} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event:any)=>{event.currentTarget.onerror=null;event.currentTarget.src="/brand/default-avatar.svg";}}/>
                  <span className="rank-member-name">{row.displayName}</span>
                  <strong><span className="rank-member-metrics"><span>{row.tasksCount.toLocaleString()}{row.isDemo?"*":""} <small>tasks</small></span><span>{row.referralsCount.toLocaleString()}{row.isDemo?"*":""} <small>referrals</small></span></span></strong>
                </div>)}
                {leaderboard.rows.length===0&&<div className="rank-empty-state">The leaderboard will appear here.</div>}
                {leaderboard.rows.length>0&&leaderboard.rows.length<=3&&<div className="rank-empty-state">More ranked members will appear here.</div>}
              </div>
              
              {leaderboard.rows.length>10&&<div className="rank-pagination"><span>{Math.min(leaderboardVisible,leaderboard.rows.length)} of {Math.min(100,leaderboard.rows.length)}</span>{leaderboardVisible<50&&leaderboard.rows.length>leaderboardVisible&&<button type="button" onClick={()=>setLeaderboardVisible(v=>Math.min(50,v+10))}>View more <ChevronRight size={15}/></button>}{leaderboardVisible>=50&&leaderboardVisible<100&&leaderboard.rows.length>leaderboardVisible&&<button type="button" onClick={()=>setLeaderboardVisible(100)}>View top 100 <ChevronRight size={15}/></button>}{leaderboardVisible>=100&&<span className="rank-limit-note">TOP 100</span>}</div>}
            </section>
</section>
          {activeTab === "home" && (
            <>
            <section className="home-balance-strip" aria-label={isCodeRushDev ? "Your TONBYT, BYT Points and GRAM balances" : "Your TONBYT and BYT Points balance"} aria-busy={!rewards}
              style={{display:"grid",gridTemplateColumns:isCodeRushDev?"42px minmax(0,1fr) auto":"42px minmax(0,1fr)",gridTemplateRows:"auto auto auto",alignItems:"center",columnGap:9,rowGap:2,minHeight:62,margin:"0 0 4px",padding:"1px 3px 2px",width:"100%",boxSizing:"border-box"}}>
              <span className="home-balance-label" style={{gridColumn:"1 / -1",gridRow:1,display:"block",color:"#AAB8C8",fontSize:11,lineHeight:1.1,fontWeight:650,letterSpacing:"1.45px",textTransform:"uppercase",marginBottom:3}}>BALANCE</span>
              <span className="home-balance-coin" aria-hidden="true"
                style={{gridColumn:1,gridRow:"2 / span 2",display:"grid",placeItems:"center",width:34,height:34,borderRadius:"50%",overflow:"hidden",background:"#D6A43A",border:"none",boxShadow:"none"}}>
                <img src="/brand/tonbyt-logo-white.png" alt="" style={{display:"block",width:21,height:21,objectFit:"contain",filter:"none"}} />
              </span>
              <strong className="home-balance-main" style={{gridColumn:2,gridRow:2,display:"block",color:"#F8F7F2",fontSize:30,lineHeight:1,fontWeight:820,letterSpacing:"-.8px",fontVariantNumeric:"tabular-nums"}}>{rewards ? rewards.balances.TONBYT.toLocaleString() : "—"}</strong>
              <span className="home-balance-points" style={{gridColumn:2,gridRow:3,display:"flex",alignItems:"baseline",gap:5,color:"#DCE5EF",fontSize:12,lineHeight:1.15}}>
                <strong style={{color:"#EAF3FC",fontSize:13,fontWeight:750,fontVariantNumeric:"tabular-nums"}}>{rewards ? rewards.balances.BYT_POINTS.toLocaleString() : "—"}</strong>
                <span style={{color:"#D5DDE7",fontSize:11,fontWeight:550}}>BYT Points</span>
              </span>
              {isCodeRushDev && <span className="home-balance-gram" aria-label={"GRAM balance: "+(gramBalance??0)+" GRAM"} style={{gridColumn:3,gridRow:"2 / span 2",display:"flex",alignItems:"center",justifyContent:"flex-end",gap:5,whiteSpace:"nowrap",paddingLeft:5}}>
                <img src="/brand/gram.svg" alt="" style={{width:22,height:22,objectFit:"contain"}}/>
                <span style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:2}}>
                  <strong style={{color:"#F3F8FC",fontSize:15,lineHeight:1.1,fontWeight:800,fontVariantNumeric:"tabular-nums"}}>{gramBalance===null?"—":gramBalance.toLocaleString(undefined,{maximumFractionDigits:4})}</strong>
                  <small style={{color:"#AFC3D3",fontSize:9,fontWeight:750,letterSpacing:".5px"}}>GRAM</small>
                </span>
              </span>}
            </section>
            {isCodeRushDev && <button type="button" className="gram-withdraw-trigger" onClick={()=>setWithdrawTimelineOpen(true)}><LockKeyhole size={16}/><span>Withdraw</span><small>Not available yet</small></button>}
            </>
          )}
          {activeTab === "home" && isCodeRushDev && gramPreview&&<button type="button" className="gram-campaign-hotspot" onClick={()=>setActiveGramCampaign("referral")}><img src="/brand/gram.svg" alt=""/> Earn GRAM with friends <span>Explore →</span></button>}
          {activeTab === "home" && core && <nav className="tonbyt-home-switch" aria-label="Core sections">
            <button type="button" className={homeSection==="core"?"is-active":""} aria-pressed={homeSection==="core"} onClick={()=>setHomeSection("core")}>TONBYT Core</button>
            <button type="button" className={homeSection==="boosters"?"is-active":""} aria-pressed={homeSection==="boosters"} onClick={()=>setHomeSection("boosters")}>Boosters</button>
          </nav>}
          {activeTab === "home" && homeSection === "core" && checkins && (
            <section className="participation-card checkin-card checkin-card--compact" id="checkin-tab" aria-labelledby="checkin-title">
              <div className="checkin-compact-heading"><h2 id="checkin-title">Daily check-in</h2><span>{checkins.currentStreak} day streak</span></div>
              <div className="checkin-compact-body">
                <div className="checkin-rewards-strip">
                  {checkins.schedule.map((day) => {
                    const hasBonus = day.bytPoints > 0;
                    return (
                      <div className={"checkin-day " + day.status + (hasBonus ? " checkin-day--bonus" : "")} key={day.day} aria-label={"Day " + day.day + ": " + day.tonbyt + " TBYT" + (day.bytPoints ? " and " + day.bytPoints + " BP" : "")}>
                        <span className={"checkin-day-label" + (hasBonus ? " checkin-day-label--crown" : "")}>{hasBonus ? <TonbytIcon name="founders" size={13}/> : day.status === "completed" ? <TonbytIcon name="check" size={9}/> : null}{hasBonus ? null : "D" + day.day}</span>
                        <strong>+{day.tonbyt}</strong>
                        <small>TBYT</small>
                        {hasBonus ? <em>+{day.bytPoints} BP</em> : null}
                      </div>
                    );
                  })}
                </div>
                {(() => {
                  const nextDay = checkins.schedule.find((day) => day.day === ((checkins.currentStreak % 7) + 1)) ?? checkins.schedule[0];
                  const bonus = nextDay.bytPoints > 0;
                  const unlockAt = checkins.nextClaimAt ? Date.parse(checkins.nextClaimAt) : null;
                  const startedAt = checkins.cooldownStartedAt ? Date.parse(checkins.cooldownStartedAt) : null;
                  const remaining = unlockAt === null ? 0 : Math.max(0, unlockAt - clock);
                  const progress = unlockAt === null || startedAt === null ? 100 : Math.min(100, Math.max(0, ((clock - startedAt) / 86_400_000) * 100));
                  const hours = Math.floor(remaining / 3_600_000);
                  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
                  const seconds = Math.floor((remaining % 60_000) / 1000);
                  const timerText = String(hours).padStart(2,"0") + ":" + String(minutes).padStart(2,"0") + ":" + String(seconds).padStart(2,"0");
                  return (
                    <button className={"primary-button checkin-compact-button" + (bonus ? " checkin-compact-button--gold" : "") + (checkins.canClaim ? " is-claimable" : " is-counting")} type="button" disabled={checkinBusy || !checkins.canClaim} onClick={() => void claimCheckin()} aria-label={checkins.canClaim ? "Today's check-in reward: +" + nextDay.tonbyt + " TONBYT" : "Next check-in available in " + timerText}>
                      {!checkins.canClaim && <span className="checkin-liquid" style={{height: progress + "%"}} aria-hidden="true"><span className="checkin-liquid-wave checkin-liquid-wave--back"/><span className="checkin-liquid-wave checkin-liquid-wave--front"/></span>}
                      {checkins.canClaim ? (
                        <>
                          <span className="checkin-button-copy"><strong>Today's check-in</strong><small>+{nextDay.tonbyt} TONBYT{bonus ? " · +" + nextDay.bytPoints + " BYT Points" : ""}</small></span>
                        </>
                      ) : (
                        <span className="checkin-button-copy checkin-button-copy--countdown"><strong>{checkins.lastCheckinDate===checkins.today?"Completed today":"Next check-in"}</strong><small>Available in {timerText}</small></span>
                      )}
                    </button>
                  );
                })()}
              </div>
            </section>
          )}
          {activeTab === "home" && core && homeSection === "core" && (
            <section className="tonbyt-core-redesign" id="core-tab" aria-labelledby="tonbyt-core-title">
              <div className="tonbyt-core-heading">
                <div className="tonbyt-core-heading-copy"><span className="tonbyt-core-kicker" id="tonbyt-core-title">TONBYT CORE</span><span className="tonbyt-core-level-label">{core.level} level</span>
                  {core.boost?.percentage ? <span className="tonbyt-core-boost-pill">+{core.boost.percentage}% Boost</span> : null}</div>
                <div className="tonbyt-core-heading-actions">
                  <span className={"tonbyt-core-status " + (core.canCollect ? "is-ready" : core.cycle ? "is-active" : "is-idle")}>{core.canCollect ? "READY TO COLLECT" : core.cycle ? "ACTIVE CYCLE" : "READY TO ACTIVATE"}</span>
                </div>
              </div>
              <CoreGramLiquid progress={coreProgressPercent} level={core.level} />
              <div className="tonbyt-core-countdown">
                <svg className="tonbyt-core-clock" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19.5"/><path d="M24 12.5v12h11"/></svg>
                <div><strong>{new Date(coreRemainingSeconds * 1000).toISOString().slice(11,19)}</strong><span>Time to next cycle</span></div>
              </div>
              <div className="tonbyt-core-earnings">
                <div className="tonbyt-core-gold-coins" aria-hidden="true"><i/><i/><i/></div>
                <div className="tonbyt-core-earnings-content">
                  <div className="tonbyt-core-earnings-heading"><span>TONBYT Earned</span><strong>{core.accumulated.toLocaleString()} / {core.ratePerCycle.toLocaleString()}</strong></div>
                  <div className="tonbyt-core-progress" role="progressbar" aria-label="Current Core cycle progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(coreProgressPercent)}><span style={{width:coreProgressPercent+"%"}}/></div>
                  <div className="tonbyt-core-earnings-meta"><span>{core.ratePerCycle.toLocaleString()} TONBYT per cycle</span><span>{core.cycle ? (core.canCollect ? "Cycle complete" : "Cycle in progress") : "8-hour cycle"}</span></div>
                </div>
              </div>
              <p className="tonbyt-core-encouragement">Keep checking in to earn more <strong>TONBYT!</strong></p>
              {core.canCollect ? <button className="primary-button tonbyt-core-action" type="button" disabled={coreBusy} onClick={() => void collectCoreCycle()}>{coreBusy ? "Collecting…" : "Collect " + core.ratePerCycle.toLocaleString() + " TONBYT"} <span>→</span></button> : !core.cycle ? <button className="primary-button tonbyt-core-action" type="button" disabled={coreBusy || !identity?.combinedTitle?.value} onClick={() => void activateCoreCycle()}>{coreBusy ? "Activating…" : "Activate Core"} <span>→</span></button> : <p className="tonbyt-core-running-note">Your reward remains safe until collection.</p>}
            </section>
          )}
          {activeTab === "home" && core && homeSection === "boosters" && (() => {
            const levels = [
              {name:"Starter",checks:0,tasks:0,referrals:0,requirement:"Onboarding · Identity · First activation",benefit:"Core access"},
              {name:"Active",displayName:"ActiV",checks:7,tasks:5,referrals:0,requirement:"7 check-ins · 5 tasks",benefit:"More missions and boosts"},
              {name:"Advanced",checks:14,tasks:15,referrals:3,requirement:"14 check-ins · 15 tasks · 3 referrals",benefit:"Advanced challenges"},
              {name:"Elite",checks:30,tasks:30,referrals:10,requirement:"30 check-ins · 30 tasks · 10 referrals",benefit:"Higher-tier rewards"},
              {name:"Master",checks:60,tasks:60,referrals:25,requirement:"60 check-ins · 60 tasks · 25 referrals",benefit:"Premium campaigns"},
              {name:"Legend / OG",checks:0,tasks:0,referrals:1000,requirement:"1,000 activated referrals",benefit:"Ambassador access"}
            ];
            const matchedLevelIndex=levels.findIndex(level=>level.name===core.level);
            const currentIndex=matchedLevelIndex<0?0:matchedLevelIndex;
            const targetIndex=Math.min(levels.length-1,currentIndex+1);
            const current=levels[currentIndex];
            const target=levels[targetIndex];
            const checkins=core.progress?.checkins??0;
            const tasks=core.progress?.qualifyingTasks??0;
            const referrals=core.progress?.verifiedDirectReferrals??0;
            const requirements=targetIndex===5?[{label:"Activated, verified direct referrals",current:referrals,target:1000}]:[
              ...(target.checks?[{label:"Verified check-ins",current:checkins,target:target.checks}]:[]),
              ...(target.tasks?[{label:"Qualifying tasks",current:tasks,target:target.tasks}]:[]),
              ...(target.referrals?[{label:"Verified direct referrals",current:referrals,target:target.referrals}]:[])
            ];
            const percent=requirements.length?Math.round(requirements.reduce((sum,item)=>sum+Math.min(100,item.current/item.target*100),0)/requirements.length):100;
            return <section className="tonbyt-boosters-panel" aria-label="Level progression">
              <div className="tonbyt-booster-level-head">
                <div><span>YOUR CURRENT LEVEL</span><strong>{current.displayName||current.name} <i>CURRENT LEVEL</i></strong></div>
                <div className="tonbyt-booster-next"><span>YOUR TARGET LEVEL</span><strong>{targetIndex===currentIndex? "ALL LEVELS COMPLETED":(target.displayName||target.name)}</strong></div>
              </div>
              {targetIndex!==currentIndex&&<>
                <div className="tonbyt-booster-action"><strong>YOUR MISSION: REACH {(target.displayName||target.name).toUpperCase()}</strong></div>
                <div className="tonbyt-booster-progress-meta"><span>Progress towards {target.displayName||target.name}</span><b>{percent}%</b></div>
                <div className="tonbyt-booster-progress" role="progressbar" aria-label={"Progress towards "+(target.displayName||target.name)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{width:percent+"%"}}/></div>
                <div className="tonbyt-booster-requirements">{requirements.map(item=><div key={item.label}><span>{item.label}</span><b>{Math.min(item.current,item.target).toLocaleString()} / {item.target.toLocaleString()}</b></div>)}</div>
              </>}
              <div className="tonbyt-booster-level-list">
                {levels.map((level,index)=>{
                  const achieved=index<=currentIndex;
                  const isCurrent=index===currentIndex;
                  const isTarget=index===targetIndex&&targetIndex!==currentIndex;
                  const locked=index>targetIndex;
                  const progressItems=[...(level.checks?[checkins/level.checks]:[]),...(level.tasks?[tasks/level.tasks]:[]),...(level.referrals?[referrals/level.referrals]:[])];
                  const levelPercent=progressItems.length?Math.round(progressItems.reduce((sum,value)=>sum+Math.min(1,value),0)/progressItems.length*100):100;
                  return <article key={level.name} className={"tonbyt-booster-level "+(achieved?"is-achieved":isCurrent?"is-current":isTarget?"is-target":"is-locked")}>
                    <div className="tonbyt-booster-level-title"><span className={"tonbyt-booster-state "+(achieved?"is-complete":locked?"is-locked": "is-unlocked")} aria-label={achieved?"Completed":locked?"Locked":"Unlocked"}>{achieved?<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="m7.2 12.2 3.1 3.1 6.7-7" fill="none" stroke="#F8F4E8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>:locked?<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>:<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M8 10V7a4 4 0 0 1 7.5-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>}</span><strong>{level.displayName||level.name}</strong><small>{achieved?"COMPLETED":isCurrent?"CURRENT LEVEL":isTarget?"YOUR TARGET":"LOCKED"}</small></div>
                    <p>{level.requirement}</p>
                    <div className="tonbyt-level-unlock"><span>LEVEL BENEFIT</span><strong>{level.benefit}</strong></div>
                    {isTarget&&<div className="tonbyt-booster-mini-progress"><span style={{width:levelPercent+"%"}}/></div>}
                  </article>;
                })}
              </div>
              
            </section>;
          })()}
          {core && (
            <section className="participation-card" id="auto-claim-tab" aria-labelledby="auto-claim-title">
              <div className="participation-card-heading"><div><p className="eyebrow">AUTOMATION</p><h2 id="auto-claim-title">Auto-Claim Assistant</h2></div><span className="participation-status">{autoClaimActive ? "ACTIVE" : "OPTIONAL"}</span></div>
              {autoClaimActive ? <p className="participation-disclaimer">Auto-Claim runs until {new Date(autoClaimActive.expires_at.replace(" ","T")+"Z").toLocaleString()}. It collects completed cycles and starts the next eligible cycle automatically.</p> : <>
                <p className="participation-disclaimer">Keep Core running automatically with BYT Points.</p><details className="info-disclosure"><summary><TonbytIcon name="help" size={14}/>How Auto-Claim works</summary><p>Auto-Claim collects completed cycles and starts the next eligible cycle while the pass is active. It does not increase your cycle rate.</p></details>
                <div className="auto-claim-options">
                  {autoClaimPricing.map((option) => <button key={option.durationDays} type="button" disabled={coreBusy || !option.bytPointsCost || (rewards?.balances.BYT_POINTS ?? 0) < (option.bytPointsCost ?? 0)} onClick={() => void purchaseAutoClaim(option.durationDays)}>
                    <strong>{option.durationDays} day{option.durationDays===1?"":"s"}</strong><span>{option.bytPointsCost ? option.bytPointsCost.toLocaleString()+" BYT Points" : "Price not set"}</span>
                  </button>)}
                </div>
                <p className="participation-disclaimer">Available BYT Points: {(rewards?.balances.BYT_POINTS ?? 0).toLocaleString()}. Pricing is set by TONBYT Admin.</p>
              </>}
            </section>
          )}
          {rewards && (
            <section className="participation-card" id="rewards-tab" aria-labelledby="rewards-title">
              <div className="participation-card-heading"><div><p className="eyebrow">YOUR INITIAL REWARDS</p><h2 id="rewards-title">Reward balances</h2></div><span className="participation-status">LIVE BALANCE</span></div>
              <div className="participation-grid">
                <div><strong>{rewards.balances.TONBYT.toLocaleString()}</strong><span>TONBYT</span></div>
                <div><strong>{rewards.balances.BYT_POINTS.toLocaleString()}</strong><span>BYT Points</span></div>
              </div>
              {isCodeRushDev && gramPreview&&<div className="gram-total-balance" aria-label="Total GRAM rewards balance"><img src="/brand/gram.svg" alt="Gram logo"/><strong>{gramPreview.balance.toLocaleString(undefined,{maximumFractionDigits:9})}</strong><span>GRAM</span></div>}
              <details className="info-disclosure"><summary><TonbytIcon name="help" size={14}/>Initial reward details</summary><p>Initial rewards follow the TONBYT Master Blueprint, page 6. Onboarding: 48 TONBYT. Identity Discovery: 238 TONBYT + 24 BYT Points. Each qualifying reward is credited once.</p></details>
            </section>
          )}
          <button className="profile-summary" onClick={() => { setNotice(""); setError(""); setScreen("profile"); }}>
            <div className="profile-avatar">{initials}</div>
            <div className="profile-summary-copy"><span>YOUR PROFILE</span><strong>{displayName}</strong><small>{user.username ? "@" + user.username : "Telegram account connected"}</small></div>
            <span className="chevron">›</span>
          </button>
          {identity && (
            <section className="identity-card" id="identity-tab" aria-labelledby="identity-title">
              <TonbytMotionIllustration variant="journey" />
              <div className="participation-card-heading">
                <div className="visual-section-heading"><TonbytIcon name="sparkles" size={19}/><div><p className="eyebrow">TELEGRAM IDENTITY DISCOVERY</p><h2 id="identity-title">Your Seniority</h2></div></div>
                <span className="participation-status">{identity.seniority.status === "estimated" ? "ID ESTIMATE" : "PENDING"}</span>
              </div>
              {identity.seniority.estimate ? (
                <>
                  <div className="participation-tenure">
                    <span className="participation-metric">{identity.seniority.estimate.estimatedAgeMonths}</span>
                    <span className="participation-metric-label">estimated months on Telegram</span>
                  </div>
                  <div className="participation-detail"><span>Estimated account start</span><strong>{new Date(identity.seniority.estimate.estimatedRegistrationDate).toLocaleDateString(undefined,{month:"short",year:"numeric"})}</strong></div>
                  <details className="info-disclosure"><summary><TonbytIcon name="help" size={14}/>About this estimate</summary><p>Based on your Telegram user ID, not a date verified by Telegram. Confidence is low and the estimate has not been independently calibrated. Eligibility: {identity.eligibility.status.replaceAll("_"," ")}.</p></details>
                </>
              ) : (
                <p className="participation-disclaimer">{identity.seniority.reason}</p>
              )}
              {identity.combinedTitle?.value && <div className="participation-detail"><span>Your combined identity</span><strong>{identity.combinedTitle.value}</strong></div>}
              {identity.activity && <div className="participation-detail"><span>Telegram profile-footprint estimate</span><strong>{identity.activity.category} · {identity.activity.score}/100</strong></div>}
              {identity.activity && <details className="info-disclosure"><summary><TonbytIcon name="help" size={14}/>How Activity is estimated</summary><p>{identity.activity.explanation} Confidence: {identity.activity.confidence}. Percentiles are withheld until TONBYT has a representative comparison cohort.</p></details>}
            </section>
          )}
          <section className="identity-history" id="identity-history-tab" aria-labelledby="identity-history-title">
            <div className="activity-timeline-heading"><div><p className="eyebrow">YOUR IDENTITY</p><h2 id="identity-history-title">Identity history</h2></div><span>{identityHistory.length} RESULTS</span></div>
            {identityHistory.length > 0 ? identityHistory.map((item) => (
              <div className="identity-history-row" key={item.id}>
                <div><strong>{item.combined_title ?? "Identity result"}</strong><small>{item.seniority_category ?? "Seniority pending"} · {item.activity_category ?? "Activity pending"}</small></div>
                <time>{new Date(item.calculated_at.replace(" ","T") + (item.calculated_at.includes("Z") ? "" : "Z")).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}</time>
              </div>
            )) : (
              <p className="participation-disclaimer">Your identity result will appear here when ready.</p>
            )}
            <div className="identity-share-controls">
              <p>Identity-card sharing preferences</p>
              <label className="consent-toggle"><input type="checkbox" checked={shareConsent} disabled={busy} onChange={event => void updateShareConsent(event.target.checked)} /> I agree to share my identity card via a trackable link.</label>
              <div className="identity-share-buttons">
                <button type="button" disabled={!shareConsent || busy || identityHistory.length === 0} onClick={() => void createIdentityShare("full")}>Share full card</button>
                <button type="button" disabled={!shareConsent || busy || identityHistory.length === 0} onClick={() => void createIdentityShare("simplified")}>Share simplified card</button>
              </div>

            </div>
          </section>
          {participation && (
            <section className="participation-card" id="participation-tab" aria-labelledby="participation-title">
              <div className="participation-card-heading">
                <div><p className="eyebrow">YOUR TONBYT JOURNEY</p><h2 id="participation-title">Platform participation</h2></div>
                <span className="participation-status">TONBYT-OBSERVED</span>
              </div>
              <div className="participation-tenure">
                <span className="participation-metric">{participation.tonbytTenure.days === null ? "—" : participation.tonbytTenure.days}</span>
                <span className="participation-metric-label">days as a TONBYT member</span>
              </div>
              <div className="participation-detail"><span>Member since</span><strong>{new Date(participation.tonbytTenure.firstSeenAt.replace(" ","T")+"Z").toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}</strong></div>
              <div className="participation-grid">
                <div><strong>{participation.engagementEventsLast7Days}</strong><span>Events · 7 days</span></div>
                <div><strong>{participation.engagementEventsLast30Days}</strong><span>Events · 30 days</span></div>
                <div><strong>{participation.activeDaysLast30Days}</strong><span>Active days · 30 days</span></div>
              </div>
              <div className="participation-detail"><span>Lifetime confirmed events</span><strong>{participation.totalEngagementEvents}</strong></div>
              <details className="info-disclosure"><summary><TonbytIcon name="help" size={14}/>About participation data</summary><p>This covers your activity inside TONBYT, not Telegram-wide Activity. Only server-confirmed platform events count. {participation.windows}</p></details>
            </section>
          )}
          {activityEvents.length > 0 && (
            <section className="activity-timeline" id="activity-timeline-tab" aria-labelledby="activity-timeline-title">
              <div className="activity-timeline-heading"><div><p className="eyebrow">YOUR JOURNEY</p><h2 id="activity-timeline-title">Participation history</h2></div><span>RECENT</span></div>
              {activityEvents.map((event, index) => (
                <div className="activity-timeline-row" key={event.event_type + event.occurred_at + index}>
                  <span className="activity-timeline-dot" />
                  <div><strong>{event.event_type === "account_created" ? "Joined TONBYT" : event.event_type === "onboarding_completed" ? "Completed profile setup" : event.event_type.replaceAll("_", " ")}</strong><small>{new Date(event.occurred_at.replace(" ","T") + (event.occurred_at.includes("Z") ? "" : "Z")).toLocaleString(undefined,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"})}</small></div>
                </div>
              ))}
            </section>
          )}
          <section className="participation-card" id="support-tab" aria-labelledby="support-title">
            <div className="participation-card-heading"><div><p className="eyebrow">MEMBER CARE</p><h2 id="support-title">Help & support</h2></div></div>
            <p className="participation-disclaimer">Need help? Send our team a private support request.</p>
            <form className="profile-form" onSubmit={submitSupportCase}>
              <label htmlFor="support-category">Request category</label>
              <select id="support-category" value={supportCategory} onChange={event=>setSupportCategory(event.target.value)}>
                <option value="account">Account</option><option value="reward">Reward or balance</option><option value="task">Task</option><option value="referral">Referral</option><option value="vault">Mystery Vault</option><option value="other">Other</option>
              </select>
              <label htmlFor="support-subject">Subject</label>
              <input id="support-subject" value={supportSubject} maxLength={120} onChange={event=>setSupportSubject(event.target.value)} minLength={4} required placeholder="Briefly describe the issue" />
              <label htmlFor="support-description">Details</label>
              <textarea id="support-description" value={supportDescription} onChange={event=>setSupportDescription(event.target.value)} minLength={10} maxLength={3000} required rows={4} placeholder="Tell us what happened and what you need help with" />
              <button className="primary-button" type="submit" disabled={supportBusy||supportSubject.trim().length<4||supportDescription.trim().length<10}>{supportBusy?"Submitting…":"Submit support request"} <span>→</span></button>
            </form>
            {supportCases.length>0&&<><h3>Your recent requests</h3>{supportCases.map(item=><div className="participation-detail" key={item.id}><span>{item.subject}</span><strong>{item.status.replaceAll("_"," ")}</strong>{item.resolution&&<p>{item.resolution}</p>}</div>)}</>}
            {error&&<p className="form-error" role="alert">{error}</p>}
          </section>
          <section className="next-card">
            <div className="next-card-icon">✧</div>
            <div><p className="eyebrow">UP NEXT</p><h2>Your TONBYT experience</h2><p>Your profile is ready.</p></div>
          </section>
        </>
      )}

      {screen === "home" && user && (
        <>
          {isCodeRushDev && activeGramCampaign&&gramPreview&&(()=>{
            const key=activeGramCampaign;
            const pool=gramPreview.pools?.find((item:any)=>item.key===key);
            const claimed=Number(pool?.claimed??0),allocated=Number(pool?.allocated??0),remaining=Number(pool?.remaining??0);
            const poolProgress=allocated>0?Math.max(0,Math.min(100,claimed/allocated*100)):0;
            const qualified=Number(gramPreview.referralStats?.fullyQualified??0);
            const milestones=gramPreview.rules?.milestones??[];
            const paidMilestones=milestones.filter((item:any)=>item.reward>0);
            const next=paidMilestones.find((item:any)=>item.count>qualified)??paidMilestones.slice(-1)[0];
            const allReached=qualified>=Number(paidMilestones.slice(-1)[0]?.count??1000);
            const target=Number(next?.count??1000),reward=Number(next?.reward??0);
            const previous=paidMilestones.filter((item:any)=>item.count<target&&item.count<=qualified).slice(-1)[0];
            const baseline=allReached?0:Number(previous?.count??0);
            const targetProgress=allReached?target:target-baseline;
            const progressValue=allReached?target:Math.min(targetProgress,Math.max(0,qualified-baseline));
            const unlocked=qualified>=5;
            const personalTarget=key==="referral"?5:target;
            const personalProgress=key==="referral"?Math.min(100,qualified/personalTarget*100):Math.min(100,progressValue/Math.max(1,targetProgress)*100);
            const title=key==="referral"?"Earn GRAM for every referral":"Referral milestones";
            const description=key==="referral"?"Unlock this campaign with 5 qualified referrals. Then earn GRAM as additional friends complete Founder requirements.":"Reach each referral target to unlock its GRAM bonus. Only fully qualified friends count.";
            return <section className="gram-campaign-page" role="dialog" aria-modal="true" aria-labelledby="gram-campaign-page-title">
              <header className="gram-campaign-page-header"><button type="button" onClick={()=>setActiveGramCampaign(null)} aria-label="Back to Friends"><span>←</span> Friends</button><img src="/brand/gram.svg" alt="Gram logo"/></header>
              <div className="gram-campaign-page-hero"><span className="gram-campaign-page-kicker">GRAM CAMPAIGN</span><h2 id="gram-campaign-page-title">{title}</h2><p>{description}</p><div className="gram-campaign-page-reward"><img src="/brand/gram.svg" alt=""/> <strong>{key==="referral"?"0.025–0.05":reward.toLocaleString()} GRAM</strong><span>{key==="referral"?"per eligible referred friend":"next milestone reward"}</span></div></div>
              <section className="gram-campaign-pool-hero" aria-label="Campaign reward pool"><span>REWARD POOL</span><strong><img src="/brand/gram.svg" alt=""/>{remaining.toLocaleString(undefined,{maximumFractionDigits:4})} <small>GRAM</small></strong><div className="gram-campaign-pool-hero-meta"><span><img src="/brand/gram.svg" alt=""/>{allocated.toLocaleString(undefined,{maximumFractionDigits:4})} total</span><span><img src="/brand/gram.svg" alt=""/>{claimed.toLocaleString(undefined,{maximumFractionDigits:4})} claimed</span></div><div className="gram-campaign-progress-track" role="progressbar" aria-label="GRAM claimed from campaign pool" aria-valuemin={0} aria-valuemax={allocated} aria-valuenow={claimed}><i style={{width:poolProgress+"%"}}/></div><small className="gram-pool-remaining-label">Remaining in this pool</small></section>
              {key==="referral"?<section className="gram-campaign-page-section"><div className="gram-campaign-personal-heading"><h3>Your unlock progress</h3><strong>{Math.min(qualified,5)} / 5</strong></div><div className="gram-campaign-progress-track gram-campaign-personal-track" role="progressbar" aria-label="Qualified referrals required to unlock referral rewards" aria-valuemin={0} aria-valuemax={5} aria-valuenow={Math.min(5,qualified)}><i style={{width:personalProgress+"%"}}/></div><p className="gram-campaign-personal-progress">{gramPreview.referralCampaign?.joinedAt?"Your GRAM referral campaign is active. Keep inviting friends to earn rewards.":unlocked?"Requirement complete! Tap the button below to activate your GRAM rewards.":"You need "+Math.max(0,5-qualified)+" more qualified "+(5-qualified===1?"referral":"referrals")+" to unlock this campaign."}</p><div className="gram-campaign-rule"><strong><img src="/brand/gram.svg" alt=""/> 0.025 GRAM</strong><span>When a referred friend completes 3 of 4 Founder requirements.</span></div><div className="gram-campaign-rule"><strong><img src="/brand/gram.svg" alt=""/> 0.05 GRAM</strong><span>When a referred friend completes all 4 Founder requirements.</span></div><button className={"primary-button gram-campaign-page-cta gram-campaign-unlock"+(unlocked?" is-unlocked":"")} type="button" disabled={!unlocked||(!gramPreview.referralCampaign?.joinedAt&&gramJoinBusy)} onClick={()=>{if(gramPreview.referralCampaign?.joinedAt){setActiveGramCampaign(null);setActiveTab("referrals");void createReferralShareLink();}else{void joinGramReferralCampaign();}}}>{gramPreview.referralCampaign?.joinedAt?<><CheckCircle2 size={17}/> Invite More Friends</>:unlocked?(gramJoinBusy?"Activating your rewards…":<><LockKeyhole size={17}/> Unlock My GRAM Rewards</>):<><LockKeyhole size={17}/> {5-qualified} More Referrals Needed</>}</button></section>:<section className="gram-campaign-page-section"><div className="gram-campaign-personal-heading"><h3>{allReached?"Milestones completed":"Next milestone"}</h3><strong>{progressValue.toLocaleString()} / {targetProgress.toLocaleString()}</strong></div><div className="gram-campaign-progress-track gram-campaign-personal-track" role="progressbar" aria-label="Qualified referrals towards next GRAM milestone" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(target,qualified)}><i style={{width:personalProgress+"%"}}/></div><p className="gram-campaign-personal-progress">{allReached?"All listed milestones reached.":"You need "+Math.max(0,targetProgress-progressValue)+" more qualified "+(targetProgress-progressValue===1?"referral":"referrals")+" to reach "+target.toLocaleString()+" total referrals and unlock "+reward+" GRAM."}</p><h3 className="gram-campaign-list-heading">All milestones</h3><div className="gram-campaign-milestone-list">{milestones.map((item:any)=>{const reached=qualified>=item.count;const current=!reached&&item.count===target;return <div className={(reached?"is-reached ":"")+(current?"is-current":"")} key={item.count}><span>{reached?<CheckCircle2 size={14}/>:<LockKeyhole size={13}/>} {item.count.toLocaleString()} qualified friends</span><strong><img src="/brand/gram.svg" alt=""/> {item.reward} GRAM</strong><small>{reached?(item.reward>0?"Unlocked":"Checkpoint reached"):current?"Next to unlock":"Locked"}</small></div>;})}</div></section>}
              <button className="primary-button gram-campaign-page-cta" type="button" onClick={()=>{setActiveGramCampaign(null);setActiveTab("referrals");void createReferralShareLink();}}>Invite friends <span>→</span></button>
            </section>;
          })()}
        <nav className="main-tab-nav" aria-label="Main navigation">
          {([["home","Home","home"],["tasks","Tasks","tasks"],["referrals","Friends","referrals"],["leaderboard","Rank","leaderboard"],["founders","Founders","founders"]] as const).map(([key,label,icon])=><button key={key} type="button" className={activeTab===key?"active":""} aria-current={activeTab===key?"page":undefined} onClick={()=>{setActiveTab(key);setNotice("");setError("");if(key==="founders")void refreshFoundersData();}}><TonbytIcon name={icon} size={17}/><span>{label}</span></button>)}
        </nav>
        </>
      )}

      {screen === "profile" && user && (
        <section className="profile-page">
          <button className="back-link" onClick={() => { setEditing(false); setError(""); setNotice(""); setScreen("home"); }}>← Back to home</button>
          <div className="profile-hero">
            <div className="profile-avatar profile-avatar-large"><span>{initials}</span>{user.photo_url&&<img src={user.photo_url} alt={displayName+" profile"} referrerPolicy="no-referrer" />}</div>
            <p className="eyebrow profile-member-label"><TonbytIcon name="profile" size={13}/>TONBYT MEMBER</p>
            <h1>{displayName}</h1>
            <p className="supporting-copy">{user.username ? "@" + user.username : "Connected with Telegram"}</p>
          </div>
          <div className="details-card">
            <div className="details-heading"><div className="visual-section-heading"><TonbytIcon name="profile" size={17}/><div><p className="eyebrow">ACCOUNT DETAILS</p><h2>Your profile</h2></div></div><button className="text-button" onClick={() => { setName(user.display_name ?? ""); setEditing(!editing); setError(""); setNotice(""); }}>{editing ? "Cancel" : "Edit"}</button></div>
            {editing ? (
              <form className="profile-form edit-form" onSubmit={saveProfile}>
                <label htmlFor="edit-display-name">Display name</label>
                <input id="edit-display-name" autoFocus value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
                <span className="field-hint">2–40 characters.</span>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="primary-button" disabled={busy || name.trim().length < 2}>{busy ? "Saving…" : "Save changes"} <span>→</span></button>
              </form>
            ) : (
              <div className="detail-row"><span>Display name</span><strong>{displayName}</strong></div>
            )}
            <div className="detail-row"><span>Telegram first name</span><strong>{user.first_name}</strong></div>
            <div className="detail-row"><span>Username</span><strong>{user.username ? "@" + user.username : "Not set"}</strong></div>
            <div className="detail-row"><span>Language</span><strong>{user.language_code?.toUpperCase() || "Not provided"}</strong></div>
            <div className="detail-row"><span>Member since</span><strong>{new Date(user.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</strong></div>
            <p className="profile-data-note">TONBYT uses approximate country information and basic device and browser categories to understand community growth. We do not store your raw IP address or collect GPS location.</p>
          </div>
          {notice && <div className="success-banner" role="status">✓ {notice}</div>}
        </section>
      )}

      {withdrawTimelineOpen && isCodeRushDev && <div className="core-activation-backdrop" role="presentation" onClick={()=>setWithdrawTimelineOpen(false)}>
        <section className="core-activation-modal gram-withdraw-modal" role="dialog" aria-modal="true" aria-labelledby="gram-withdraw-title" onClick={event=>event.stopPropagation()}>
          <button className="reward-celebration-close" type="button" aria-label="Close withdrawal timeline" onClick={()=>setWithdrawTimelineOpen(false)}><X size={17}/></button>
          <div className="gram-withdraw-lock"><LockKeyhole size={27}/></div>
          <span className="core-activation-kicker">GRAM DISTRIBUTION TIMELINE</span>
          <h2 id="gram-withdraw-title">Your GRAM is secured</h2>
          <p className="core-activation-lead">Withdrawals are locked for now. Here are the scheduled TONBYT allocation, GRAM withdrawal and TONBYT token listing dates.</p>
          <div className="gram-withdraw-events">
            <div className="gram-withdraw-event"><span className="gram-withdraw-event-icon"><CalendarDays size={18}/></span><div><strong>TONBYT allocation to eligible wallets</strong><small>{formatGramEventDate(gramDistributionDate)} · one day before listing</small></div><b>01</b></div>
            <div className="gram-withdraw-event gram-withdraw-event--locked"><span className="gram-withdraw-event-icon"><LockKeyhole size={18}/></span><div><strong>GRAM withdrawals</strong><small>{formatGramEventDate(gramDistributionDate)} · scheduled for the day before listing</small></div><b><LockKeyhole size={15}/></b></div>
            <div className="gram-withdraw-event"><span className="gram-withdraw-event-icon"><CalendarDays size={18}/></span><div><strong>TONBYT token listing</strong><small>{formatGramEventDate(gramListingDate)}</small></div><b>03</b></div>
          </div>
          <p className="gram-withdraw-reassurance">Your earned GRAM remains recorded in your in-app balance. No wallet transfer is required at this stage.</p>
          <button className="primary-button core-activation-confirm" type="button" onClick={()=>setWithdrawTimelineOpen(false)}>Close</button>
        </section>
      </div>}
      {bpShortfallTier&&<div className="vault-purchase-backdrop" role="presentation" onClick={()=>setBpShortfallTier(null)}>
        <section className="vault-purchase-modal bp-shortfall-modal" role="dialog" aria-modal="true" aria-labelledby="bp-shortfall-title" onClick={event=>event.stopPropagation()}>
          <button className="reward-celebration-close" type="button" aria-label="Close BP Points information" onClick={()=>setBpShortfallTier(null)}><X size={17}/></button>
          <span className="reward-celebration-kicker">BP POINTS NEEDED</span>
          <div className="bp-shortfall-icon"><LockKeyhole size={25}/></div>
          <h2 id="bp-shortfall-title">Not enough BP Points</h2>
          <p>You need {bpShortfallTier.price.toLocaleString()} BP Points to open {bpShortfallTier.name}. Your balance is {bpShortfallTier.balance.toLocaleString()} BP.</p>
          <p>Earn more BP Points through daily check-ins and eligible Tasks, then come back to open your box.</p>
          <button className="primary-button vault-unwrap-button" type="button" onClick={()=>{setBpShortfallTier(null);setTaskSection("tasks");setActiveTab("tasks");}}>View Tasks</button>
        </section>
      </div>}
      {vaultPurchase&&<div className="vault-purchase-backdrop" role="presentation">
        <section className="vault-purchase-modal" role="dialog" aria-modal="true" aria-labelledby="vault-purchase-title">
          <button className="reward-celebration-close" type="button" aria-label="Close purchase confirmation" onClick={()=>setVaultPurchase(null)}><X size={17}/></button>
          <span className="reward-celebration-kicker">PURCHASE SUCCESSFUL</span>
          <div className="vault-purchase-art"><TonbytFeatureArt variant="vault" tier={({basic:"spark",plus:"pulse",premium:"orbit",elite:"nova"} as Record<string,"spark"|"pulse"|"orbit"|"nova">)[vaultPurchase.tier.tier_key]??"spark"}/></div>
          <h2 id="vault-purchase-title">{vaultPurchase.tier.display_name}</h2>
          <p>Your Gift Box is ready. Unwrap it to reveal your reward.</p>
          <button className="primary-button vault-unwrap-button" type="button" disabled={unwrapBusy} onClick={()=>void unwrapVaultBox()}>{unwrapBusy?"Unwrapping…":<>Unwrap <Gift size={16}/></>}</button>
        </section>
      </div>}
      {celebration&&<RewardCelebration key={celebration.id} data={celebration} onClose={()=>setCelebration(null)}/>}
      {profileNameHelpOpen&&<div className="core-activation-backdrop" role="presentation" onClick={()=>setProfileNameHelpOpen(false)}>
        <section className="core-activation-modal profile-name-help-modal" role="dialog" aria-modal="true" aria-labelledby="profile-name-help-title" onClick={event=>event.stopPropagation()}>
          <button className="reward-celebration-close" type="button" aria-label="Close instructions" onClick={()=>setProfileNameHelpOpen(false)}><X size={17}/></button>
          <span className="core-activation-kicker">TELEGRAM PROFILE NAME</span>
          <h2 id="profile-name-help-title">Add TONBYT to your name</h2>
          <p className="core-activation-lead">Edit your Telegram profile and add TONBYT to your first or last name. Save, return here, and tap Verify.</p>
          <label className="profile-name-suggestion-label" htmlFor="profile-name-suggestion">Suggested first name</label>
          <input id="profile-name-suggestion" className="profile-name-suggestion" readOnly value={[user?.first_name,"TONBYT"].filter(Boolean).join(" ")} onFocus={event=>event.currentTarget.select()} />
          <button className="primary-button core-activation-confirm" type="button" onClick={()=>void copyTelegramNameSuggestion()}>{profileNameCopyStatus==="Copied"?"Copied":"Copy suggested name"}</button>
          {profileNameCopyStatus&&profileNameCopyStatus!=="Copied"&&<p className="profile-name-copy-status" role="status">{profileNameCopyStatus}</p>}
          <button className="text-button profile-name-help-done" type="button" onClick={()=>setProfileNameHelpOpen(false)}>Close</button>
        </section>
      </div>}
      {coreActivationNotice&&<div className="core-activation-backdrop" role="presentation" onClick={()=>setCoreActivationNotice(false)}>
        <section className="core-activation-modal" role="dialog" aria-modal="true" aria-labelledby="core-activation-title" onClick={event=>event.stopPropagation()}>
          <button className="reward-celebration-close" type="button" aria-label="Close cycle activation notice" onClick={()=>setCoreActivationNotice(false)}><X size={17}/></button>
          <div className="core-activation-icon"><CheckCircle2 size={31} strokeWidth={1.8}/><span><i/><i/><i/></span></div>
          <span className="core-activation-kicker">TONBYT CORE · CYCLE ACTIVE</span>
          <h2 id="core-activation-title">Your Core cycle is live</h2>
          <p className="core-activation-lead">Your 8-hour earning cycle has started successfully.</p>
          <div className="core-activation-duration"><Clock3 size={17}/><span><strong>08:00:00</strong><small>Cycle duration</small></span><b>ACTIVE</b></div>
          <p className="core-activation-detail">Your TONBYT reward is now accumulating. Come back when the cycle is complete to collect it.</p>
          <button className="primary-button core-activation-confirm" type="button" onClick={()=>setCoreActivationNotice(false)}>Got it <span>→</span></button>
        </section>
      </div>}
      {walletPickerOpen&&<div className="tonbyt-wallet-picker-backdrop" role="presentation" onClick={()=>setWalletPickerOpen(false)}>
        <section className="tonbyt-wallet-picker" role="dialog" aria-modal="true" aria-labelledby="tonbyt-wallet-picker-title" onClick={event=>event.stopPropagation()}>
          <button className="reward-celebration-close" type="button" aria-label="Close wallet picker" onClick={()=>setWalletPickerOpen(false)}><X size={17}/></button>
          <span className="tonbyt-wallet-picker-kicker">TON CONNECT</span>
          <h2 id="tonbyt-wallet-picker-title">Choose your TON wallet</h2>
          <p>Connect securely using any supported wallet.</p>
          <div className="tonbyt-wallet-picker-list">
            {walletPickerLoading&&<span className="tonbyt-wallet-picker-message">Loading wallets…</span>}
            {!walletPickerLoading&&walletOptions.map(item=><button className="tonbyt-wallet-option" type="button" key={item.appName} onClick={()=>void selectTonWallet(item.appName)}>
              <img src={item.imageUrl} alt="" loading="lazy"/><span>{item.name}</span><ChevronRight size={17}/>
            </button>)}
            {walletPickerError&&<span className="tonbyt-wallet-picker-message" role="status">{walletPickerError}</span>}
          </div>
        </section>
      </div>}
      {shareDialog&&<div className="tonbyt-share-backdrop" role="presentation" onClick={()=>{if(!shareActionBusy){setShareDialog(null);setStoryAwaitingConfirmation(false);}}}>
        <section className="tonbyt-share-modal" role="dialog" aria-modal="true" aria-labelledby="tonbyt-share-title" onClick={event=>event.stopPropagation()}>
          <button className="reward-celebration-close" type="button" aria-label="Close sharing options" onClick={()=>{setShareDialog(null);setStoryAwaitingConfirmation(false);setExternalSharePickerOpen(false);}}><X size={17}/></button>
          <div className="tonbyt-share-brand"><img src="/brand/tonbyt-logo-white.png" alt=""/><strong>TONBYT</strong></div>
          <span className="tonbyt-share-kicker">{shareActionBusy?"GETTING YOUR SHARE READY":"READY TO SHARE"}</span>
          <h2 id="tonbyt-share-title">{shareDialog.kind==="identity"?<>Share your TONBYT<br/>identity with friends</>:shareDialog.kind==="founders"?"Share Founders invitation":<>Share your TONBYT<br/>referral with friends</>}</h2>
          <p>{shareDialog.kind==="identity"?"Show your Telegram identity and invite others to discover theirs.":"Invite friends to discover TONBYT and join your community."}</p>
          {shareDialog.taskKey&&<div className="tonbyt-share-task-progress" aria-live="polite">
            <div><strong>{shareTaskProgress.completed} of {shareTaskProgress.required} shares completed</strong><span>{shareDialog.taskKey==="first_identity_share"?"+125 TONBYT reward":"+95 TONBYT reward"}</span></div>
            <div className="tonbyt-share-progress-track" role="progressbar" aria-label="Required shares completed" aria-valuemin={0} aria-valuemax={shareTaskProgress.required} aria-valuenow={shareTaskProgress.completed}><span style={{width:(shareTaskProgress.required?shareTaskProgress.completed/shareTaskProgress.required*100:0)+"%"}}/></div>
            <small>{shareTaskProgress.required-shareTaskProgress.completed===0?"All sharing methods completed. Your reward is ready.":"Complete every sharing method below to unlock your reward."}</small>
          </div>}
          <div className="tonbyt-share-options-wrap">
            <div className="tonbyt-share-options" aria-busy={shareActionBusy}>
              {shareDialog.taskKey!=="first_referral_share"&&<button type="button" disabled={shareActionBusy||shareTaskProgress.methods.includes("status")} onClick={()=>void chooseShareDestination("story")}><span className="tonbyt-share-option-icon"><Camera size={21}/></span><span><strong>Telegram Story / Status</strong><small>{shareTaskProgress.methods.includes("status")?"Completed":"Post your card to your Story"}</small></span>{shareTaskProgress.methods.includes("status")?<CheckCircle2 size={18}/>:<ChevronRight size={18}/>}</button>}
              <button type="button" disabled={shareActionBusy||shareTaskProgress.methods.includes("contacts")} onClick={()=>void chooseShareDestination("contacts")}><span className="tonbyt-share-option-icon"><Send size={21}/></span><span><strong>Telegram contacts</strong><small>{shareTaskProgress.methods.includes("contacts")?"Completed":"Send to a person in Telegram"}</small></span>{shareTaskProgress.methods.includes("contacts")?<CheckCircle2 size={18}/>:<ChevronRight size={18}/>}</button>
              <button type="button" disabled={shareActionBusy||shareTaskProgress.methods.includes("groups")} onClick={()=>void chooseShareDestination("groups")}><span className="tonbyt-share-option-icon"><Users size={21}/></span><span><strong>Telegram groups or channels</strong><small>{shareTaskProgress.methods.includes("groups")?"Completed":"Choose a group or channel in Telegram"}</small></span>{shareTaskProgress.methods.includes("groups")?<CheckCircle2 size={18}/>:<ChevronRight size={18}/>}</button>
              <button type="button" disabled={shareActionBusy||shareTaskProgress.methods.includes("external")} onClick={()=>void chooseShareDestination("external")}><span className="tonbyt-share-option-icon"><Share2 size={21}/></span><span><strong>Other social platforms</strong><small>{shareTaskProgress.methods.includes("external")?"Completed":"Share using apps on your device"}</small></span>{shareTaskProgress.methods.includes("external")?<CheckCircle2 size={18}/>:<ChevronRight size={18}/>}</button>
            </div>
            {shareActionBusy&&<div className="tonbyt-share-loading" role="status" aria-live="polite">
              <img src="/brand/tonbyt-logo-white.png" alt="TONBYT"/>
              <strong>{shareProgress}</strong>
            </div>}
          </div>
          {shareDialog.taskKey!=="first_referral_share"&&storyAwaitingConfirmation&&<div className="tonbyt-share-confirm"><p>Once your Story is published, come back and confirm it.</p><button className="primary-button" type="button" disabled={shareActionBusy} onClick={()=>void confirmStoryPublished()}>{shareActionBusy?"Confirming…":"I've posted my Story"}</button></div>}
          {externalSharePickerOpen&&<div className="tonbyt-social-picker-backdrop" role="presentation" onClick={()=>setExternalSharePickerOpen(false)}>
            <section className="tonbyt-social-picker-modal" role="dialog" aria-modal="true" aria-labelledby="tonbyt-social-picker-title" onClick={event=>event.stopPropagation()}>
              <div className="tonbyt-social-picker-heading"><div><span>SHARE YOUR CARD</span><strong id="tonbyt-social-picker-title">Choose a platform</strong></div><button type="button" onClick={()=>setExternalSharePickerOpen(false)} aria-label="Close platform chooser"><X size={18}/></button></div>
              <div className="tonbyt-social-picker-grid">
                <button type="button" disabled={shareActionBusy} onClick={()=>void shareToExternalPlatform("whatsapp")}><span className="tonbyt-social-brand whatsapp"><SocialBrandIcon platform="whatsapp"/></span><strong>WhatsApp</strong></button>
                <button type="button" disabled={shareActionBusy} onClick={()=>void shareToExternalPlatform("facebook")}><span className="tonbyt-social-brand facebook"><SocialBrandIcon platform="facebook"/></span><strong>Facebook</strong></button>
                <button type="button" disabled={shareActionBusy} onClick={()=>void shareToExternalPlatform("instagram")}><span className="tonbyt-social-brand instagram"><SocialBrandIcon platform="instagram"/></span><strong>Instagram</strong></button>
                <button type="button" disabled={shareActionBusy} onClick={()=>void shareToExternalPlatform("x")}><span className="tonbyt-social-brand x"><SocialBrandIcon platform="x"/></span><strong>X</strong></button>
              </div>
              <p>Select a platform to continue sharing your TONBYT identity card.</p>
            </section>
          </div>}
          {externalAwaitingConfirmation&&<div className="tonbyt-share-confirm"><p>After completing your share in the selected app, return here to confirm it.</p><button className="primary-button" type="button" disabled={shareActionBusy} onClick={()=>void confirmExternalShare()}>{shareActionBusy?"Confirming…":"I've shared my card"}</button></div>}
          {error&&<p className="tonbyt-share-error" role="alert">{error}</p>}
        </section>
      </div>}
      <footer className="app-footer">MADE FOR THE TON COMMUNITY <span>•</span> TONBYT</footer>
    </main>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  try {
    ReactDOM.createRoot(rootElement).render(<TonbytErrorBoundary><React.StrictMode><TonConnectUIProvider manifestUrl={window.location.origin + "/tonconnect-manifest.json"}><App /></TonConnectUIProvider></React.StrictMode></TonbytErrorBoundary>);
  } catch (error) {
    reportTonbytClientDiagnostic({ kind: "root_mount_error", message: error instanceof Error ? error.message : "Root mount failed", stack: error instanceof Error ? error.stack : "" });
    rootElement.textContent = "TONBYT could not start. Please close and reopen the Mini App.";
  }
} else {
  reportTonbytClientDiagnostic({ kind: "missing_root_element", message: "The root element was not found." });
}

// Home wallet refinements: compact gold TONBYT coin and tighter balance-to-switch spacing.
