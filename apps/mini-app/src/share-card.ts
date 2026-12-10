import { renderIdentityLandscape, renderIdentityStory } from "./identity-master-card";
export type TonbytShareCardData = {
  kind: "identity" | "founders";
  displayName: string;
  telegramName?: string;
  telegramUsername?: string;
  telegramPhotoUrl?: string;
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
  if (data.kind === "identity") return renderIdentityLandscape(data);
  const [logo] = await Promise.all([loadBrandLogo()]);
  const name = escapeXml((data.telegramName?.trim() || data.displayName.trim()).slice(0, 32) || "TONBYT Member");
  const rawUsername = data.telegramUsername?.trim().replace(/^@/, "").slice(0, 32) || "";
  const ownerHandle = escapeXml(rawUsername ? "@" + rawUsername : "TELEGRAM MEMBER");
  const title = escapeXml(data.title.slice(0, 48));
  const identityTitle = escapeXml(data.title.replace(/^Telegram\s+/i, "").slice(0, 28));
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
      <text x="108" y="448" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="16" font-weight="700" letter-spacing="2">ACCOUNT TENURE</text>
      <text x="108" y="486" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="29" font-weight="800">${firstValue}</text>
      <text x="108" y="509" fill="#8FB5CE" font-family="Arial,sans-serif" font-size="16">${firstDetail}</text>
      <text x="628" y="448" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="16" font-weight="700" letter-spacing="2">TELEGRAM ACTIVITY</text>
      <text x="628" y="486" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="29" font-weight="800">${secondValue}</text>
      <text x="628" y="509" fill="#8FB5CE" font-family="Arial,sans-serif" font-size="16">${secondDetail}</text>
      <rect x="78" y="552" width="220" height="5" rx="3" fill="url(#accent)"/>
      <text x="1120" y="563" text-anchor="end" fill="#9DBBD0" font-family="Arial,sans-serif" font-size="15">${footer}</text>
    </g>
  </svg>`; })() : (() => { return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1536" height="1024" viewBox="0 0 1536 1024">
<defs>
 <linearGradient id="cardBg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#031B46"/><stop offset=".48" stop-color="#031333"/><stop offset="1" stop-color="#061D4B"/></linearGradient>
 <linearGradient id="cardRim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#00D7FF"/><stop offset=".45" stop-color="#087BFF"/><stop offset=".78" stop-color="#24C8FF"/><stop offset="1" stop-color="#FFE09A"/></linearGradient>
 <linearGradient id="electric" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#087BFF"/><stop offset=".5" stop-color="#16D5FF"/><stop offset="1" stop-color="#078BFF"/></linearGradient>
 <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#8B5B20"/><stop offset=".48" stop-color="#FFE5A0"/><stop offset="1" stop-color="#A66A24"/></linearGradient>
 <linearGradient id="tileBg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#08264E"/><stop offset="1" stop-color="#041A3B"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#087BFF" stop-opacity=".42"/><stop offset="1" stop-color="#087BFF" stop-opacity="0"/></radialGradient>
 <filter id="neon"><feGaussianBlur stdDeviation="12"/></filter>
 <clipPath id="clip"><rect x="42" y="62" width="1452" height="900" rx="76"/></clipPath>
</defs>
<rect width="1536" height="1024" fill="#020B1D"/>
<rect x="42" y="62" width="1452" height="900" rx="76" fill="url(#cardBg)"/>
<g clip-path="url(#clip)">
 <circle cx="1210" cy="170" r="470" fill="url(#halo)"/>
 <path d="M560 50h410L410 610H0V500ZM900 50h180L520 610H340Z" fill="#168BFF" opacity=".055"/>
 <path d="M1010 55C1200 180 1280 330 1550 420M1060 55C1250 180 1330 330 1600 420" fill="none" stroke="#2CBFFF" stroke-opacity=".14" stroke-width="3"/>
 <path d="M50 430l110-110h240M1490 550l-110 110h-240" fill="none" stroke="#0E8FFF" stroke-opacity=".45" stroke-width="3"/>
 <path d="M60 330h10m-5-5v10M1460 750h10m-5-5v10M240 850h10m-5-5v10" stroke="#1CBFFF" stroke-width="3" opacity=".55"/>
 <text x="1110" y="500" fill="#0A5AA8" opacity=".2" font-family="Arial,sans-serif" font-size="540" font-weight="900">T</text>
 <rect x="43" y="63" width="1450" height="898" rx="75" fill="none" stroke="url(#cardRim)" stroke-width="6"/>
 <rect x="58" y="78" width="1420" height="868" rx="63" fill="none" stroke="#B8EFFF" stroke-opacity=".15" stroke-width="2"/>
 <path d="M126 218h1285" stroke="#1489E8" stroke-opacity=".55" stroke-width="2"/>
 <image x="118" y="102" width="116" height="92" preserveAspectRatio="xMidYMid meet" href="${logo}" xlink:href="${logo}"/>
 <path d="M276 108v82" stroke="#6CDFFF" stroke-width="4"/>
 <text x="316" y="178" fill="#F3FAFF" font-family="Arial,sans-serif" font-size="66" font-weight="800" letter-spacing="7">TONBYT</text>
 <text x="1260" y="163" text-anchor="end" fill="#E4F5FF" font-family="Arial,sans-serif" font-size="31" font-weight="700" letter-spacing="3">TELEGRAM IDENTITY</text>
 <path d="M1294 108v82" stroke="#6CDFFF" stroke-width="4"/>
 <path d="M1410 100l39 16 37-16v50c0 44-28 71-56 87-28-16-56-43-56-87v-50Z" fill="none" stroke="#22C9FF" stroke-width="7"/>
 <path d="M1389 151l25 24 46-54" fill="none" stroke="#31D8FF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
 <circle cx="222" cy="326" r="86" fill="#05234C" stroke="#10C8FF" stroke-width="8"/>
 <circle cx="222" cy="298" r="28" fill="#9DEBFF"/>
 <path d="M164 383c9-40 31-59 58-59s49 19 58 59" fill="#9DEBFF"/>
 <path d="M340 260v132" stroke="#65D8FF" stroke-width="4"/>
 <text x="390" y="318" fill="#F7FBFF" font-family="Arial,sans-serif" font-size="62" font-weight="700">${name}</text>
 <text x="392" y="382" fill="#39BFFF" font-family="Arial,sans-serif" font-size="48" font-weight="600">${ownerHandle}</text>
 <path d="M260 500h470" stroke="url(#gold)" stroke-width="7"/><path d="M805 500h470" stroke="url(#gold)" stroke-width="7"/>
 <path d="M768 444l20 31 31-11-14 35 28 24-38 3-13 34-18-32-37-3 27-25-10-35 32 14Z" fill="#FFD66E" stroke="#FFF0B5" stroke-width="2"/>
 <text x="768" y="635" text-anchor="middle" fill="#F6FAFF" font-family="Arial,sans-serif" font-size="116" font-weight="900" letter-spacing="5">${identityTitle}</text>
 <text x="768" y="695" text-anchor="middle" fill="#91BDEB" font-family="Arial,sans-serif" font-size="34" font-weight="700" letter-spacing="16">YOUR TELEGRAM IDENTITY</text>
 <path d="M265 676h205M1065 676h205" stroke="#63BDEB" stroke-width="5"/>
 <rect x="270" y="754" width="470" height="158" rx="38" fill="url(#tileBg)" stroke="#087FE8" stroke-width="4"/>
 <rect x="796" y="754" width="470" height="158" rx="38" fill="url(#tileBg)" stroke="#087FE8" stroke-width="4"/>
 <g transform="translate(330 786)" fill="none" stroke="#20BFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="8" width="88" height="88" rx="13"/><path d="M22 0v24M66 0v24M0 37h88M61 72a21 21 0 1 0 42 0a21 21 0 1 0-42 0M82 72l0-14M82 72l12 8"/></g>
 <path d="M465 780v106" stroke="#63D9FF" stroke-width="4"/>
 <text x="505" y="825" fill="#C8E8FF" font-family="Arial,sans-serif" font-size="28" font-weight="700" letter-spacing="3">ACCOUNT TENURE</text>
 <text x="505" y="878" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="40" font-weight="800">${firstValue}</text>
 <g transform="translate(842 820)" fill="none" stroke="#20BFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M0 32h30l22-48 31 96 26-48h47"/></g>
 <path d="M1010 780v106" stroke="#63D9FF" stroke-width="4"/>
 <text x="1050" y="825" fill="#C8E8FF" font-family="Arial,sans-serif" font-size="28" font-weight="700" letter-spacing="3">TELEGRAM ACTIVITY</text>
 <text x="1050" y="878" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="40" font-weight="800">${secondValue}</text>
 <path d="M280 930h250M1006 930h250" stroke="url(#electric)" stroke-width="5" stroke-linecap="round"/>
 <text x="768" y="949" text-anchor="middle" fill="#EAF8FF" font-family="Arial,sans-serif" font-size="39" font-weight="800" letter-spacing="13">DISCOVER YOURS</text>
 <path d="M1108 925l26 24-26 24M1120 949h-52" fill="none" stroke="#1ABFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
</g></svg>`; })()
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = objectUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 1600;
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


async function renderTonbytStoryCard(data: TonbytShareCardData): Promise<File> {
  if (data.kind === "identity") return renderIdentityStory(data);
  const [logo] = await Promise.all([loadBrandLogo()]);
  const esc = (value: string, max: number) => escapeXml(value.slice(0,max));
  const name=esc((data.telegramName?.trim()||data.displayName.trim())||"TONBYT Member",32);
  const rawUsername=data.telegramUsername?.trim().replace(/^@/,"").slice(0,32)||"";
  const ownerHandle=escapeXml(rawUsername?"@"+rawUsername:"TELEGRAM MEMBER");
  const title=esc(data.kind==="identity"?data.title.replace(/^Telegram\s+/i,""):data.title,42);
  const subtitle=esc(data.subtitle,100);
  const firstLabel=esc(data.metricOneLabel,26), firstValue=esc(data.metricOneValue,42);
  const secondLabel=esc(data.metricTwoLabel,26), secondValue=esc(data.metricTwoValue,42);
  const firstDetail=esc(data.metricOneDetail??"",42), secondDetail=esc(data.metricTwoDetail??"",42);
  const footer=esc(data.footer,90);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1920" viewBox="0 0 1080 1920">
<defs>
 <linearGradient id="portraitBg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#061B3B"/><stop offset=".52" stop-color="#03132C"/><stop offset="1" stop-color="#071D3D"/></linearGradient>
 <linearGradient id="portraitEdge"><stop stop-color="#18C5FF"/><stop offset=".5" stop-color="#087BEA"/><stop offset="1" stop-color="#70DFFF"/></linearGradient>
 <linearGradient id="portraitGold"><stop stop-color="#8A5A18"/><stop offset=".5" stop-color="#FFE49A"/><stop offset="1" stop-color="#B77A27"/></linearGradient>
 <linearGradient id="portraitTile" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#12345A"/><stop offset="1" stop-color="#071B36"/></linearGradient>
 <radialGradient id="portraitGlow"><stop stop-color="#078DFB" stop-opacity=".3"/><stop offset="1" stop-color="#078DFB" stop-opacity="0"/></radialGradient>
 <clipPath id="portraitClip"><rect x="28" y="28" width="1024" height="1864" rx="48"/></clipPath>
</defs>
<rect width="1080" height="1920" fill="url(#portraitBg)"/>
<g clip-path="url(#portraitClip)">
 <circle cx="880" cy="270" r="590" fill="url(#portraitGlow)"/>
 <path d="M500 -80h360L180 600h-200ZM900 -80h160L380 600H220Z" fill="#168BEB" opacity=".045"/>
 <path d="M740 80C920 220 980 420 1180 520M780 80C960 220 1020 420 1220 520" fill="none" stroke="#29B9FF" stroke-opacity=".14" stroke-width="3"/>
 <rect x="28" y="28" width="1024" height="1864" rx="48" fill="none" stroke="url(#portraitEdge)" stroke-width="4"/>
 <rect x="48" y="48" width="984" height="1824" rx="38" fill="none" stroke="#A6E8FF" stroke-opacity=".14" stroke-width="2"/>
 <image x="86" y="92" width="100" height="100" preserveAspectRatio="xMidYMid meet" href="${logo}" xlink:href="${logo}"/>
 <path d="M214 92v100" stroke="#45C9FF" stroke-width="3"/>
 <text x="250" y="158" fill="#F4FAFF" font-family="Arial,sans-serif" font-size="62" font-weight="800" letter-spacing="4">TONBYT</text>
 <text x="252" y="202" fill="#8ACAF0" font-family="Arial,sans-serif" font-size="18" font-weight="700" letter-spacing="4">TELEGRAM IDENTITY</text>
 <path d="M88 258h904" stroke="#168DE5" stroke-opacity=".5" stroke-width="2"/>
 <rect x="88" y="310" width="904" height="178" rx="30" fill="#0D2A4B" stroke="#168DE5" stroke-width="2"/>
 <circle cx="176" cy="399" r="52" fill="#06264C" stroke="#14B9FF" stroke-width="3"/>
 <circle cx="176" cy="381" r="16" fill="#8ADFFF"/><path d="M143 438c5-23 18-35 33-35s28 12 33 35" fill="#8ADFFF"/>
 <text x="260" y="372" fill="#9CCCEB" font-family="Arial,sans-serif" font-size="18" font-weight="700" letter-spacing="3">THIS IDENTITY BELONGS TO</text>
 <text x="260" y="425" fill="#F5FAFF" font-family="Arial,sans-serif" font-size="39" font-weight="700">${name}</text>
 <text x="260" y="460" fill="#35BFFF" font-family="Arial,sans-serif" font-size="25" font-weight="600">${ownerHandle}</text>
 <text x="92" y="590" fill="#8ACAF0" font-family="Arial,sans-serif" font-size="19" font-weight="700" letter-spacing="4">A PERSONAL SNAPSHOT OF YOUR TELEGRAM PRESENCE</text>
 <path d="M90 670h330" stroke="url(#portraitGold)" stroke-width="4"/><path d="M660 670h330" stroke="url(#portraitGold)" stroke-width="4"/>
 <path d="M520 625l20 28 25-10-11 29 23 19-31 2-11 28-14-27-31-3 22-20-8-29 26 12Z" fill="#F6CF70"/>
 <text x="540" y="800" text-anchor="middle" fill="#F7FBFF" font-family="Arial,sans-serif" font-size="58" font-weight="900">${title}</text>
 <text x="540" y="858" text-anchor="middle" fill="#9CCCEB" font-family="Arial,sans-serif" font-size="27">${subtitle}</text>
 <rect x="88" y="960" width="904" height="230" rx="32" fill="url(#portraitTile)" stroke="#078CEB" stroke-width="3"/>
 <g transform="translate(150 1030)" fill="none" stroke="#22BFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="12" width="76" height="76" rx="11"/><path d="M19 0v22M57 0v22M0 35h76M51 63l12 10 20-25"/></g>
 <text x="280" y="1040" fill="#9CCCEB" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="3">ACCOUNT TENURE</text>
 <text x="280" y="1105" fill="#F5FAFF" font-family="Arial,sans-serif" font-size="46" font-weight="800">${firstValue}</text>
 <text x="280" y="1150" fill="#8ACAF0" font-family="Arial,sans-serif" font-size="23">${firstDetail}</text>
 <rect x="88" y="1220" width="904" height="230" rx="32" fill="url(#portraitTile)" stroke="#078CEB" stroke-width="3"/>
 <g transform="translate(150 1300)" fill="none" stroke="#22BFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M0 38h20l16-36 22 72 19-36h34"/></g>
 <text x="280" y="1300" fill="#9CCCEB" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="3">TELEGRAM ACTIVITY</text>
 <text x="280" y="1365" fill="#F5FAFF" font-family="Arial,sans-serif" font-size="46" font-weight="800">${secondValue}</text>
 <text x="280" y="1410" fill="#8ACAF0" font-family="Arial,sans-serif" font-size="23">${secondDetail}</text>
 <path d="M90 1515h900" stroke="#168DE5" stroke-opacity=".5" stroke-width="2"/>
 <text x="540" y="1610" text-anchor="middle" fill="#F7FBFF" font-family="Arial,sans-serif" font-size="48" font-weight="800">What’s your Telegram identity?</text>
 <rect x="88" y="1680" width="904" height="112" rx="56" fill="#087FEA" stroke="#36C6FF" stroke-width="2"/>
 <text x="540" y="1750" text-anchor="middle" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="29" font-weight="800" letter-spacing="4">DISCOVER YOURS  →</text>
 <text x="540" y="1828" text-anchor="middle" fill="#9CCCEB" font-family="Arial,sans-serif" font-size="20" letter-spacing="2">${footer}</text>
</g></svg>`;  const objectUrl=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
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
