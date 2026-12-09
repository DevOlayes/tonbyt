export type TonbytShareCardData = {
  kind: "identity" | "founders";
  displayName: string;
  title: string;
  subtitle: string;
  metricOneLabel: string;
  metricOneValue: string;
  metricTwoLabel: string;
  metricTwoValue: string;
  metricOneDetail?: string;
  metricTwoDetail?: string;
  footer: string;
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
  const name = escapeXml(data.displayName.trim().slice(0, 32) || "TONBYT Member");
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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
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
  </svg>`;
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


async function renderTonbytStoryCard(data: TonbytShareCardData): Promise<File> {
  const [logo] = await Promise.all([loadBrandLogo()]);
  const esc = (value: string, max: number) => escapeXml(value.slice(0,max));
  const name=esc(data.displayName.trim()||"TONBYT Member",32);
  const title=esc(data.title,42);
  const subtitle=esc(data.subtitle,100);
  const firstLabel=esc(data.metricOneLabel,26), firstValue=esc(data.metricOneValue,42);
  const secondLabel=esc(data.metricTwoLabel,26), secondValue=esc(data.metricTwoValue,42);
  const firstDetail=esc(data.metricOneDetail??"",42), secondDetail=esc(data.metricTwoDetail??"",42);
  const footer=esc(data.footer,90);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1920" viewBox="0 0 1080 1920">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102F49"/><stop offset=".52" stop-color="#101F32"/><stop offset="1" stop-color="#07121F"/></linearGradient>
      <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#61C6FF"/><stop offset=".55" stop-color="#328FEA"/><stop offset="1" stop-color="#42D6B4"/></linearGradient>
      <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#244B68"/><stop offset="1" stop-color="#142A40"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#37A9F4" stop-opacity=".42"/><stop offset="1" stop-color="#37A9F4" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1080" height="1920" fill="url(#bg)"/>
    <circle cx="920" cy="260" r="460" fill="url(#glow)"/><circle cx="120" cy="1650" r="360" fill="#19B99B" opacity=".1"/>
    <rect x="34" y="34" width="1012" height="1852" rx="54" fill="none" stroke="url(#edge)" stroke-width="3" stroke-opacity=".8"/>
    <image x="94" y="118" width="94" height="94" preserveAspectRatio="xMidYMid meet" href="${logo}" xlink:href="${logo}"/>
    <text x="218" y="183" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="56" font-weight="800" letter-spacing="7">TONBYT</text>
    <text x="96" y="420" fill="#6FCBFF" font-family="Arial,sans-serif" font-size="25" font-weight="700" letter-spacing="6">TELEGRAM IDENTITY DISCOVERY</text>
    <text x="96" y="540" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="25" font-weight="700" letter-spacing="4">PERSONALISED FOR</text>
    <text x="96" y="625" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="62" font-weight="800">${name}</text>
    <text x="96" y="830" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="70" font-weight="800">${title}</text>
    <text x="100" y="900" fill="#BBD3E4" font-family="Arial,sans-serif" font-size="29">${subtitle}</text>
    <rect x="96" y="1050" width="888" height="235" rx="34" fill="url(#tile)" stroke="#9DDCFF" stroke-opacity=".25" stroke-width="2"/>
    <rect x="96" y="1320" width="888" height="235" rx="34" fill="url(#tile)" stroke="#9DDCFF" stroke-opacity=".25" stroke-width="2"/>
    <rect x="96" y="1050" width="8" height="235" rx="4" fill="#62B8FF"/><rect x="96" y="1320" width="8" height="235" rx="4" fill="#42D6B4"/>
    <text x="142" y="1120" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="3">${firstLabel}</text>
    <text x="142" y="1200" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="45" font-weight="800">${firstValue}</text>
    <text x="142" y="1245" fill="#8FB5CE" font-family="Arial,sans-serif" font-size="24">${firstDetail}</text>
    <text x="142" y="1390" fill="#A7C6DC" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="3">${secondLabel}</text>
    <text x="142" y="1470" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="45" font-weight="800">${secondValue}</text>
    <text x="142" y="1515" fill="#8FB5CE" font-family="Arial,sans-serif" font-size="24">${secondDetail}</text>
    <rect x="96" y="1690" width="300" height="8" rx="4" fill="#62B8FF"/>
    <text x="984" y="1780" text-anchor="end" fill="#9DBBD0" font-family="Arial,sans-serif" font-size="22">${footer}</text>
    <text x="96" y="1815" fill="#7899B0" font-family="Arial,sans-serif" font-size="19">DISCOVER YOUR TELEGRAM IDENTITY WITH TONBYT</text>
  </svg>`;
  const objectUrl=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
  try {
    const image=new Image(); image.decoding="async"; image.src=objectUrl; await image.decode();
    const canvas=document.createElement("canvas"); canvas.width=1080; canvas.height=1920;
    const context=canvas.getContext("2d"); if(!context) throw new Error("Image rendering is unavailable on this device.");
    context.drawImage(image,0,0,1080,1920);
    const jpeg=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Unable to export the TONBYT Story card.")),"image/jpeg",.9));
    if(jpeg.size>1_450_000) throw new Error("The TONBYT Story image is too large to share. Please try again.");
    return new File([jpeg],"tonbyt-identity-story.jpg",{type:"image/jpeg"});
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
