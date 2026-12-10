export type TonbytShareCardData = {
  kind: "identity" | "founders";
  displayName: string;
  telegramName?: string;
  telegramUsername?: string;
  title: string;
  subtitle: string;
  metricOneLabel: string;
  metricOneValue: string;
  metricTwoLabel: string;
  metricTwoValue: string;
  metricOneDetail?: string;
  metricTwoDetail?: string;
  footer: string;
  referralUrl?: string;
};

const escapeXml = (value: string) => value.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
}[char] ?? char));

let brandLogoPromise: Promise<string> | null = null;
const shareCardCache = new Map<string, Promise<File>>();
const storyCardCache = new Map<string, Promise<File>>();

async function loadBrandLogo(): Promise<string> {
  if (!brandLogoPromise) {
    brandLogoPromise = (async () => {
      const response = await fetch("/brand/tonbyt-logo-white.png", { cache: "force-cache" });
      if (!response.ok) throw new Error("The TONBYT brand logo could not be loaded.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, Math.min(bytes.length, offset + 0x8000)));
      }
      return "data:image/png;base64," + btoa(binary);
    })().catch(error => {
      brandLogoPromise = null;
      throw error;
    });
  }
  return brandLogoPromise;
}

export function preloadTonbytShareAssets(): Promise<string> {
  return loadBrandLogo();
}

async function renderTonbytShareCard(data: TonbytShareCardData): Promise<File> {
  const [logo] = await Promise.all([loadBrandLogo()]);
  const name = escapeXml((data.telegramName?.trim() || data.displayName.trim()).slice(0, 32) || "TONBYT Member");
  const rawUsername = data.telegramUsername?.trim().replace(/^@/, "").slice(0, 32) || "";
  const ownerHandle = escapeXml(rawUsername ? "@" + rawUsername : "TELEGRAM MEMBER");
  const title = escapeXml(data.title.slice(0, 48));
  const subtitle = escapeXml(data.subtitle.slice(0, 100));
  const firstLabel = escapeXml(data.metricOneLabel.slice(0, 26));
  const firstValue = escapeXml(data.metricOneValue.slice(0, 42));
  const secondLabel = escapeXml(data.metricTwoLabel.slice(0, 26));
  const secondValue = escapeXml(data.metricTwoValue.slice(0, 42));
  const firstDetail = escapeXml((data.metricOneDetail ?? "").slice(0, 42));
  const secondDetail = escapeXml((data.metricTwoDetail ?? "").slice(0, 42));
  const footer = escapeXml(data.footer.slice(0, 90));
  const isFounders = data.kind === "founders";
  const eyebrow = isFounders ? "FOUNDING WHITELIST" : "TELEGRAM IDENTITY DISCOVERY";
  const accent = isFounders ? "#63E6C2" : "#62B8FF";
  const svg = data.kind === "founders" ? ( () => { return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="background" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102F49"/><stop offset=".48" stop-color="#101F32"/><stop offset="1" stop-color="#07121F"/></linearGradient>
      <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#61C6FF"/><stop offset=".55" stop-color="#328FEA"/><stop offset="1" stop-color="#42D6B4"/></linearGradient>
      <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="#328FEA"/></linearGradient>
      <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#244B68" stop-opacity=".94"/><stop offset="1" stop-color="#142A40" stop-opacity=".96"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#37A9F4" stop-opacity=".42"/><stop offset="1" stop-color="#37A9F4" stop-opacity="0"/></radialGradient>
      <filter id="soft"><feGaussianBlur stdDeviation="38"/></filter>
      <clipPath id="clip"><rect x="26" y="26" width="1148" height="578" rx="34"/></clipPath>
    </defs>
    <rect width="1200" height="630" rx="42" fill="url(#background)"/>
    <g clip-path="url(#clip)">
      <circle cx="1065" cy="45" r="280" fill="url(#glow)"/>
      <circle cx="90" cy="620" r="250" fill="#19B99B" opacity=".12" filter="url(#soft)"/>
      <path d="M820 -30 C990 90 1020 230 1240 265" fill="none" stroke="#70CFFF" stroke-opacity=".13" stroke-width="2"/>
      <path d="M900 -20 C1070 100 1100 240 1320 275" fill="none" stroke="#70CFFF" stroke-opacity=".1" stroke-width="2"/>
      <path d="M-40 500 C180 410 300 470 470 650" fill="none" stroke="#42D6B4" stroke-opacity=".12" stroke-width="2"/>
      <rect x="26" y="26" width="1148" height="578" rx="34" fill="none" stroke="url(#edge)" stroke-opacity=".72" stroke-width="2.5"/>
      <rect x="46" y="46" width="1108" height="538" rx="25" fill="none" stroke="#D8F2FF" stroke-opacity=".1"/>
      <image x="76" y="62" width="62" height="62" preserveAspectRatio="xMidYMid meet" href="${logo}" xlink:href="${logo}"/>
      <text x="154" y="101" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="38" font-weight="800" letter-spacing="2">TONBYT</text>
      <text x="1120" y="93" text-anchor="end" fill="#9CC5DF" font-family="Arial,sans-serif" font-size="17" font-weight="700" letter-spacing="3">${eyebrow}</text>
      <rect x="76" y="142" width="1048" height="1" fill="#BFEAFF" opacity=".18"/>
      <text x="78" y="194" fill="#6FCBFF" font-family="Arial,sans-serif" font-size="19" font-weight="700" letter-spacing="4">PERSONALISED FOR</text>
      <text x="78" y="247" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="43" font-weight="700">${name}</text>
      <text x="78" y="331" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="57" font-weight="800">${title}</text>
      <text x="80" y="371" fill="#BBD3E4" font-family="Arial,sans-serif" font-size="22">${subtitle}</text>
      <rect x="78" y="411" width="500" height="112" rx="20" fill="url(#tile)" stroke="#9DDCFF" stroke-opacity=".22"/>
      <rect x="598" y="411" width="524" height="112" rx="20" fill="url(#tile)" stroke="#9DDCFF" stroke-opacity=".22"/>
      <rect x="78" y="411" width="5" height="112" rx="3" fill="#62B8FF"/>
      <rect x="598" y="411" width="5" height="112" rx="3" fill="#42D6B4"/>
      <text x="108" y="448" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="16" font-weight="700" letter-spacing="2">${firstLabel}</text>
      <text x="108" y="486" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="29" font-weight="800">${firstValue}</text>
      <text x="108" y="509" fill="#8FB5CE" font-family="Arial,sans-serif" font-size="16">${firstDetail}</text>
      <text x="628" y="448" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="16" font-weight="700" letter-spacing="2">${secondLabel}</text>
      <text x="628" y="486" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="29" font-weight="800">${secondValue}</text>
      <text x="628" y="509" fill="#8FB5CE" font-family="Arial,sans-serif" font-size="16">${secondDetail}</text>
      <rect x="78" y="552" width="220" height="5" rx="3" fill="url(#accent)"/>
      <text x="1120" y="563" text-anchor="end" fill="#9DBBD0" font-family="Arial,sans-serif" font-size="15">${footer}</text>
    </g>
  </svg>`; })() : (() => { return "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" width=\"1200\" height=\"630\" viewBox=\"0 0 1200 630\"><defs><linearGradient id=\"bg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#1D2A38\"/><stop offset=\".52\" stop-color=\"#151E27\"/><stop offset=\"1\" stop-color=\"#101923\"/></linearGradient><linearGradient id=\"frame\"><stop stop-color=\"#6AAAD8\"/><stop offset=\".55\" stop-color=\"#3298F0\" stop-opacity=\".65\"/><stop offset=\"1\" stop-color=\"#6AAAD8\" stop-opacity=\".25\"/></linearGradient><linearGradient id=\"tile\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#263747\"/><stop offset=\"1\" stop-color=\"#1D2733\"/></linearGradient><radialGradient id=\"glow\"><stop stop-color=\"#3298F0\" stop-opacity=\".22\"/><stop offset=\"1\" stop-color=\"#3298F0\" stop-opacity=\"0\"/></radialGradient><clipPath id=\"clip\"><rect x=\"24\" y=\"24\" width=\"1152\" height=\"582\" rx=\"34\"/></clipPath></defs><rect width=\"1200\" height=\"630\" rx=\"38\" fill=\"url(#bg)\"/><g clip-path=\"url(#clip)\"><circle cx=\"1040\" cy=\"70\" r=\"330\" fill=\"url(#glow)\"/><circle cx=\"1100\" cy=\"70\" r=\"215\" fill=\"none\" stroke=\"#6AAAD8\" stroke-opacity=\".09\" stroke-width=\"2\"/><circle cx=\"1100\" cy=\"70\" r=\"170\" fill=\"none\" stroke=\"#6AAAD8\" stroke-opacity=\".07\"/><path d=\"M720 -60C910 70 990 170 1240 210M780 -60C970 70 1050 170 1300 210M-70 540C160 450 270 500 420 690\" fill=\"none\" stroke=\"#6AAAD8\" stroke-opacity=\".09\" stroke-width=\"2\"/><path d=\"M850 0l12 12m-12 0 12-12M1030 250l9 9m-9 0 9-9M560 70l8 8m-8 0 8-8\" stroke=\"#8FC8F2\" stroke-opacity=\".3\" stroke-width=\"2\"/><rect x=\"24\" y=\"24\" width=\"1152\" height=\"582\" rx=\"34\" fill=\"none\" stroke=\"url(#frame)\" stroke-width=\"2\"/><rect x=\"38\" y=\"38\" width=\"1124\" height=\"554\" rx=\"26\" fill=\"none\" stroke=\"#F8F8F8\" stroke-opacity=\".055\"/><image x=\"72\" y=\"55\" width=\"58\" height=\"58\" preserveAspectRatio=\"xMidYMid meet\" href=\"{{logo}}\" xlink:href=\"{{logo}}\"/><text x=\"145\" y=\"94\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"34\" font-weight=\"800\" letter-spacing=\"2.5\">TONBYT</text><text x=\"145\" y=\"116\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"10\" font-weight=\"700\" letter-spacing=\"2\">IDENTITY DISCOVERY</text><rect x=\"755\" y=\"48\" width=\"370\" height=\"86\" rx=\"18\" fill=\"#222F3C\" stroke=\"#6AAAD8\" stroke-opacity=\".3\"/><circle cx=\"798\" cy=\"91\" r=\"25\" fill=\"#3298F0\" fill-opacity=\".17\" stroke=\"#6AAAD8\" stroke-opacity=\".52\"/><path d=\"M788 88a10 10 0 1 1 20 0a10 10 0 0 1-20 0M782 108c2-9 9-13 16-13s14 4 16 13\" fill=\"none\" stroke=\"#A8D5F5\" stroke-width=\"2.3\" stroke-linecap=\"round\"/><text x=\"838\" y=\"82\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"10\" font-weight=\"700\" letter-spacing=\"1.8\">CARD OWNER</text><text x=\"838\" y=\"108\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"19\" font-weight=\"700\">{{name}}</text><text x=\"1100\" y=\"108\" text-anchor=\"end\" fill=\"#8FC8F2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"13\" font-weight=\"600\">{{handle}}</text><text x=\"78\" y=\"196\" fill=\"#6AAAD8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"13\" font-weight=\"700\" letter-spacing=\"3\">{{eyebrow}}</text><text x=\"78\" y=\"270\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"54\" font-weight=\"800\" textLength=\"1040\" lengthAdjust=\"spacingAndGlyphs\">{{title}}</text><text x=\"80\" y=\"305\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"18\">{{subtitle}}</text><rect x=\"76\" y=\"340\" width=\"508\" height=\"126\" rx=\"20\" fill=\"url(#tile)\" stroke=\"#6AAAD8\" stroke-opacity=\".2\"/><rect x=\"600\" y=\"340\" width=\"524\" height=\"126\" rx=\"20\" fill=\"url(#tile)\" stroke=\"#6AAAD8\" stroke-opacity=\".2\"/><circle cx=\"119\" cy=\"393\" r=\"28\" fill=\"#3298F0\" fill-opacity=\".13\" stroke=\"#6AAAD8\" stroke-opacity=\".45\"/><path d=\"M119 380v14l10 7M101 374l-6-6m42 6 6-6\" fill=\"none\" stroke=\"#8FC8F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"643\" cy=\"393\" r=\"28\" fill=\"#3298F0\" fill-opacity=\".13\" stroke=\"#6AAAD8\" stroke-opacity=\".45\"/><path d=\"M625 395h6l5-13 8 24 6-13h11\" fill=\"none\" stroke=\"#8FC8F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><text x=\"164\" y=\"380\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"12\" font-weight=\"700\" letter-spacing=\"1.5\">{{firstLabel}}</text><text x=\"164\" y=\"417\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"25\" font-weight=\"750\" textLength=\"390\" lengthAdjust=\"spacingAndGlyphs\">{{firstValue}}</text><text x=\"164\" y=\"444\" fill=\"#8FB7D6\" font-family=\"Inter,Arial,sans-serif\" font-size=\"14\">{{firstDetail}}</text><text x=\"688\" y=\"380\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"12\" font-weight=\"700\" letter-spacing=\"1.5\">{{secondLabel}}</text><text x=\"688\" y=\"417\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"25\" font-weight=\"750\" textLength=\"390\" lengthAdjust=\"spacingAndGlyphs\">{{secondValue}}</text><text x=\"688\" y=\"444\" fill=\"#8FB7D6\" font-family=\"Inter,Arial,sans-serif\" font-size=\"14\">{{secondDetail}}</text><path d=\"M78 496h1044\" stroke=\"#6AAAD8\" stroke-opacity=\".16\"/><text x=\"78\" y=\"552\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"31\" font-weight=\"800\">{{question}}</text><text x=\"78\" y=\"580\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"13\" letter-spacing=\"1\">{{footer}}</text><rect x=\"855\" y=\"520\" width=\"267\" height=\"56\" rx=\"28\" fill=\"#3298F0\"/><text x=\"988\" y=\"554\" text-anchor=\"middle\" fill=\"#FFFFFF\" font-family=\"Inter,Arial,sans-serif\" font-size=\"15\" font-weight=\"800\" letter-spacing=\"1.2\">{{action}} ↗</text></g></svg>".replaceAll("{{logo}}",logo).replaceAll("{{name}}",name).replaceAll("{{handle}}",ownerHandle).replaceAll("{{eyebrow}}",eyebrow).replaceAll("{{title}}",title).replaceAll("{{subtitle}}",subtitle).replaceAll("{{firstLabel}}",firstLabel).replaceAll("{{firstValue}}",firstValue).replaceAll("{{firstDetail}}",firstDetail).replaceAll("{{secondLabel}}",secondLabel).replaceAll("{{secondValue}}",secondValue).replaceAll("{{secondDetail}}",secondDetail).replaceAll("{{question}}",isFounders?"Discover your place in TONBYT.":"What’s your Telegram identity?").replaceAll("{{footer}}",footer).replaceAll("{{action}}",isFounders?"JOIN THE COMMUNITY":"DISCOVER YOURS"); })()
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = objectUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 1260;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image rendering is unavailable on this device.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Unable to export the TONBYT share card.")), "image/jpeg", 0.96));
    return new File([jpeg], isFounders ? "tonbyt-founding-invitation.jpg" : "tonbyt-identity-card.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function shareTonbytCard(file: File, details: { title: string; text: string; url: string }): Promise<"shared" | "link_only" | "unavailable"> {
  if (typeof navigator.share !== "function") return "unavailable";
  try {
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      await navigator.share({ ...details, files: [file] });
      return "shared";
    }
    await navigator.share(details);
    return "link_only";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "unavailable";
    throw error;
  }
}

export async function tonbytShareCardBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}


async function renderAnimatedStory(svg:string):Promise<File|null>{
 if(typeof MediaRecorder==="undefined"||typeof HTMLCanvasElement.prototype.captureStream!=="function"||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return null;
 const mimeType=["video/mp4;codecs=avc1.42E01E","video/mp4"].find(type=>MediaRecorder.isTypeSupported(type));if(!mimeType)return null;
 const objectUrl=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));let stream:MediaStream|null=null,raf=0;
 try{const image=new Image();image.decoding="async";image.src=objectUrl;await image.decode();const canvas=document.createElement("canvas");canvas.width=720;canvas.height=1280;const ctx=canvas.getContext("2d");if(!ctx)return null;ctx.drawImage(image,0,0,720,1280);stream=canvas.captureStream(24);const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:620000});
 const result=new Promise<File|null>(resolve=>{const chunks:BlobPart[]=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>resolve(null);recorder.onstop=async()=>{try{const blob=new Blob(chunks,{type:"video/mp4"});if(!blob.size||blob.size>1450000){resolve(null);return;}const sig=new Uint8Array(await blob.slice(0,12).arrayBuffer());if(sig.length<8||String.fromCharCode(...sig.slice(4,8))!=="ftyp"){resolve(null);return;}resolve(new File([blob],"tonbyt-identity-story.mp4",{type:"video/mp4"}));}catch{resolve(null);}};});
 const started=performance.now(),duration=3600;recorder.start(200);const draw=(now:number)=>{const elapsed=now-started,p=Math.min(1,elapsed/duration);ctx.clearRect(0,0,720,1280);ctx.drawImage(image,0,0,720,1280);const x=-396+p*1512,g=ctx.createLinearGradient(x-100,0,x+100,1280);g.addColorStop(0,"rgba(50,152,240,0)");g.addColorStop(.5,"rgba(106,170,216,.17)");g.addColorStop(1,"rgba(50,152,240,0)");ctx.fillStyle=g;ctx.fillRect(0,0,720,1280);const pulse=.55+.35*Math.sin(p*Math.PI*2);ctx.globalAlpha=pulse;ctx.strokeStyle="rgba(143,200,242,.62)";ctx.lineWidth=2;ctx.beginPath();ctx.arc(619,269,13+pulse*4,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;if(elapsed>=duration){if(recorder.state!=="inactive")recorder.stop();return;}raf=requestAnimationFrame(draw);};raf=requestAnimationFrame(draw);return await result;
 }catch{return null;}finally{if(raf)cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());URL.revokeObjectURL(objectUrl);}
}

async function renderTonbytStoryCard(data: TonbytShareCardData): Promise<File> {
  const [logo] = await Promise.all([loadBrandLogo()]);
  const esc = (value: string, max: number) => escapeXml(value.slice(0,max));
  const name=esc((data.telegramName?.trim()||data.displayName.trim())||"TONBYT Member",32);
  const rawUsername=data.telegramUsername?.trim().replace(/^@/,"").slice(0,32)||"";
  const ownerHandle=escapeXml(rawUsername?"@"+rawUsername:"TELEGRAM MEMBER");
  const title=esc(data.title,42);
  const subtitle=esc(data.subtitle,100);
  const firstLabel=esc(data.metricOneLabel,26), firstValue=esc(data.metricOneValue,42);
  const secondLabel=esc(data.metricTwoLabel,26), secondValue=esc(data.metricTwoValue,42);
  const firstDetail=esc(data.metricOneDetail??"",42), secondDetail=esc(data.metricTwoDetail??"",42);
  const footer=esc(data.footer,90);
  const referralUrl=esc(data.referralUrl??"",100);
  const svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" width=\"1080\" height=\"1920\" viewBox=\"0 0 1080 1920\"><defs><linearGradient id=\"bg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#1D2A38\"/><stop offset=\".52\" stop-color=\"#151E27\"/><stop offset=\"1\" stop-color=\"#101923\"/></linearGradient><linearGradient id=\"frame\"><stop stop-color=\"#6AAAD8\"/><stop offset=\".55\" stop-color=\"#3298F0\" stop-opacity=\".65\"/><stop offset=\"1\" stop-color=\"#6AAAD8\" stop-opacity=\".25\"/></linearGradient><linearGradient id=\"tile\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#263747\"/><stop offset=\"1\" stop-color=\"#1D2733\"/></linearGradient><radialGradient id=\"glow\"><stop stop-color=\"#3298F0\" stop-opacity=\".22\"/><stop offset=\"1\" stop-color=\"#3298F0\" stop-opacity=\"0\"/></radialGradient><clipPath id=\"clip\"><rect x=\"28\" y=\"28\" width=\"1024\" height=\"1864\" rx=\"48\"/></clipPath></defs><rect width=\"1080\" height=\"1920\" fill=\"url(#bg)\"/><g clip-path=\"url(#clip)\"><circle cx=\"940\" cy=\"310\" r=\"510\" fill=\"url(#glow)\"/><circle cx=\"930\" cy=\"340\" r=\"330\" fill=\"none\" stroke=\"#6AAAD8\" stroke-opacity=\".08\" stroke-width=\"2\"/><circle cx=\"930\" cy=\"340\" r=\"270\" fill=\"none\" stroke=\"#6AAAD8\" stroke-opacity=\".06\"/><path d=\"M-120 1150C180 900 360 1060 600 1340S980 1650 1200 1470M-80 1190C220 940 400 1100 640 1380\" fill=\"none\" stroke=\"#6AAAD8\" stroke-opacity=\".08\" stroke-width=\"3\"/><path d=\"M760 90l15 15m-15 0 15-15M930 640l12 12m-12 0 12-12M190 1360l12 12m-12 0 12-12\" stroke=\"#8FC8F2\" stroke-opacity=\".3\" stroke-width=\"3\"/><rect x=\"28\" y=\"28\" width=\"1024\" height=\"1864\" rx=\"48\" fill=\"none\" stroke=\"url(#frame)\" stroke-width=\"3\"/><rect x=\"46\" y=\"46\" width=\"988\" height=\"1828\" rx=\"38\" fill=\"none\" stroke=\"#F8F8F8\" stroke-opacity=\".055\"/><image x=\"92\" y=\"142\" width=\"82\" height=\"82\" preserveAspectRatio=\"xMidYMid meet\" href=\"{{logo}}\"/><text x=\"196\" y=\"194\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"52\" font-weight=\"800\" letter-spacing=\"3\">TONBYT</text><text x=\"198\" y=\"230\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"15\" font-weight=\"700\" letter-spacing=\"3\">TELEGRAM IDENTITY DISCOVERY</text><rect x=\"88\" y=\"322\" width=\"904\" height=\"142\" rx=\"26\" fill=\"#222F3C\" stroke=\"#6AAAD8\" stroke-opacity=\".34\"/><circle cx=\"162\" cy=\"393\" r=\"39\" fill=\"#3298F0\" fill-opacity=\".17\" stroke=\"#6AAAD8\" stroke-opacity=\".55\"/><path d=\"M147 389a15 15 0 1 1 30 0a15 15 0 0 1-30 0M137 420c4-14 14-20 25-20s21 6 25 20\" fill=\"none\" stroke=\"#A8D5F5\" stroke-width=\"3\" stroke-linecap=\"round\"/><text x=\"224\" y=\"375\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"16\" font-weight=\"700\" letter-spacing=\"2.5\">THIS IDENTITY BELONGS TO</text><text x=\"224\" y=\"418\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"31\" font-weight=\"750\">{{name}}</text><text x=\"224\" y=\"445\" fill=\"#8FC8F2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"18\" font-weight=\"600\">{{handle}}</text><text x=\"92\" y=\"620\" fill=\"#6AAAD8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"18\" font-weight=\"700\" letter-spacing=\"4\">{{eyebrow}}</text><text x=\"88\" y=\"735\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"64\" font-weight=\"800\" textLength=\"904\" lengthAdjust=\"spacingAndGlyphs\">{{title}}</text><text x=\"92\" y=\"790\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"25\" textLength=\"890\" lengthAdjust=\"spacingAndGlyphs\">{{subtitle}}</text><rect x=\"88\" y=\"930\" width=\"904\" height=\"194\" rx=\"28\" fill=\"url(#tile)\" stroke=\"#6AAAD8\" stroke-opacity=\".24\"/><circle cx=\"168\" cy=\"1025\" r=\"28\" fill=\"#3298F0\" fill-opacity=\".13\" stroke=\"#6AAAD8\" stroke-opacity=\".45\"/><path d=\"M168 1012v14l10 7M150 1006l-6-6m42 6 6-6\" fill=\"none\" stroke=\"#8FC8F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><text x=\"238\" y=\"990\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"19\" font-weight=\"700\" letter-spacing=\"2.2\">{{firstLabel}}</text><text x=\"238\" y=\"1050\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"38\" font-weight=\"750\" textLength=\"690\" lengthAdjust=\"spacingAndGlyphs\">{{firstValue}}</text><text x=\"238\" y=\"1090\" fill=\"#8FB7D6\" font-family=\"Inter,Arial,sans-serif\" font-size=\"20\">{{firstDetail}}</text><rect x=\"88\" y=\"1160\" width=\"904\" height=\"194\" rx=\"28\" fill=\"url(#tile)\" stroke=\"#6AAAD8\" stroke-opacity=\".24\"/><circle cx=\"168\" cy=\"1255\" r=\"28\" fill=\"#3298F0\" fill-opacity=\".13\" stroke=\"#6AAAD8\" stroke-opacity=\".45\"/><path d=\"M150 1255h6l5-13 8 24 6-13h11\" fill=\"none\" stroke=\"#8FC8F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><text x=\"238\" y=\"1220\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"19\" font-weight=\"700\" letter-spacing=\"2.2\">{{secondLabel}}</text><text x=\"238\" y=\"1280\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"38\" font-weight=\"750\" textLength=\"690\" lengthAdjust=\"spacingAndGlyphs\">{{secondValue}}</text><text x=\"238\" y=\"1320\" fill=\"#8FB7D6\" font-family=\"Inter,Arial,sans-serif\" font-size=\"20\">{{secondDetail}}</text><path d=\"M92 1420h896\" stroke=\"#6AAAD8\" stroke-opacity=\".2\" stroke-width=\"2\"/><text x=\"92\" y=\"1535\" fill=\"#F8F8F8\" font-family=\"Inter,Arial,sans-serif\" font-size=\"51\" font-weight=\"800\" textLength=\"890\" lengthAdjust=\"spacingAndGlyphs\">{{question}}</text><rect x=\"88\" y=\"1600\" width=\"904\" height=\"86\" rx=\"43\" fill=\"#3298F0\"/><text x=\"540\" y=\"1655\" text-anchor=\"middle\" fill=\"#FFFFFF\" font-family=\"Inter,Arial,sans-serif\" font-size=\"23\" font-weight=\"800\" letter-spacing=\"2.5\">{{action}} ↗</text><text x=\"92\" y=\"1755\" fill=\"#9AA5B2\" font-family=\"Inter,Arial,sans-serif\" font-size=\"18\" letter-spacing=\"1.2\">{{footer}}</text>{{referral}}</g></svg>"
    .replaceAll("{{logo}}",logo).replaceAll("{{name}}",name).replaceAll("{{handle}}",ownerHandle)
    .replaceAll("{{eyebrow}}",data.kind==="founders"?"TONBYT FOUNDING COMMUNITY":"A PERSONAL SNAPSHOT OF YOUR TELEGRAM PRESENCE")
    .replaceAll("{{title}}",title).replaceAll("{{subtitle}}",subtitle).replaceAll("{{firstLabel}}",firstLabel).replaceAll("{{firstValue}}",firstValue).replaceAll("{{firstDetail}}",firstDetail)
    .replaceAll("{{secondLabel}}",secondLabel).replaceAll("{{secondValue}}",secondValue).replaceAll("{{secondDetail}}",secondDetail)
    .replaceAll("{{question}}",data.kind==="founders"?"Discover your place in TONBYT.":"What’s your Telegram identity?")
    .replaceAll("{{action}}",data.kind==="founders"?"JOIN THE COMMUNITY":"DISCOVER YOURS").replaceAll("{{footer}}",footer)
    .replaceAll("{{referral}}",referralUrl?'<text x="92" y="1815" fill="#8FC8F2" font-family="Inter,Arial,sans-serif" font-size="16" textLength="890" lengthAdjust="spacingAndGlyphs">'+referralUrl+'</text>':"");
  const animated=await renderAnimatedStory(svg);
  if(animated)return animated;
  const objectUrl=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
  try {
    const image=new Image(); image.decoding="async"; image.src=objectUrl; await image.decode();
    const canvas=document.createElement("canvas"); canvas.width=1080; canvas.height=1920;
    const context=canvas.getContext("2d"); if(!context) throw new Error("Image rendering is unavailable on this device.");
    context.drawImage(image,0,0,1080,1920);
    const jpeg=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Unable to export the TONBYT Story card.")),"image/jpeg",.9));
    if(jpeg.size>1_450_000) throw new Error("The TONBYT Story image is too large to share. Please try again.");
    return new File([jpeg],data.kind==="founders"?"tonbyt-founding-story.jpg":"tonbyt-identity-story.jpg",{type:"image/jpeg"});
  } finally { URL.revokeObjectURL(objectUrl); }
}

function cachedFile(cache: Map<string, Promise<File>>, data: TonbytShareCardData, render: (value: TonbytShareCardData) => Promise<File>): Promise<File> {
  const key = JSON.stringify(data);
  let pending = cache.get(key);
  if (!pending) {
    pending = render(data).catch(error => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
  }
  return pending;
}

export function createTonbytShareCard(data: TonbytShareCardData): Promise<File> {
  return cachedFile(shareCardCache, data, renderTonbytShareCard);
}

export function createTonbytStoryCard(data: TonbytShareCardData): Promise<File> {
  return cachedFile(storyCardCache, data, renderTonbytStoryCard);
}
