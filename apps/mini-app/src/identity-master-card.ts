import type { TonbytShareCardData } from "./share-card";

let masterPromise: Promise<HTMLImageElement> | null = null;
async function masterImage(): Promise<HTMLImageElement> {
  if (!masterPromise) masterPromise = (async () => {
    const response = await fetch("/brand/tonbyt-identity-master-clean.png", { cache: "force-cache" });
    if (!response.ok) throw new Error("The approved TONBYT identity artwork could not be loaded.");
    const image = new Image(); image.decoding = "async";
    image.src = URL.createObjectURL(await response.blob()); await image.decode(); return image;
  })().catch(error => { masterPromise = null; throw error; });
  return masterPromise;
}
async function avatarImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    const image = new Image();
    // The authenticated avatar endpoint returns a data URL. Setting crossOrigin
    // on data: URLs can make otherwise valid Telegram profile images fail to decode.
    if (/^https?:\/\//i.test(url)) {
      image.crossOrigin = "anonymous";
      image.referrerPolicy = "no-referrer";
    }
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } catch {
    return null;
  }
}
function fit(ctx: CanvasRenderingContext2D, value: string, width: number, size: number, min = 18, weight = 700, family = "Arial,sans-serif") {
  for (let n = size; n >= min; n -= 2) { ctx.font = `${weight} ${n}px ${family}`; if (ctx.measureText(value).width <= width) break; }
}
async function renderCard(data: TonbytShareCardData): Promise<HTMLCanvasElement> {
  const [master, avatar] = await Promise.all([masterImage(), avatarImage(data.telegramPhotoUrl)]);
  const canvas = document.createElement("canvas"); canvas.width = 1536; canvas.height = 1024;
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Image rendering is unavailable on this device.");
  ctx.drawImage(master, 0, 0, 1536, 1024);
  const name = (data.telegramName?.trim() || data.displayName.trim() || "TONBYT Member").slice(0, 28);
  const handle = data.telegramUsername?.trim() ? "@" + data.telegramUsername.trim().replace(/^@/, "").slice(0, 30) : "TELEGRAM MEMBER";
  // Replace only the portrait placeholder in the approved artwork; retain its frame.
  if (avatar) {
    ctx.save(); ctx.beginPath(); ctx.arc(222, 326, 70, 0, Math.PI * 2); ctx.clip();
    const scale = Math.max(140 / avatar.naturalWidth, 140 / avatar.naturalHeight), sw = 140 / scale, sh = 140 / scale;
    ctx.drawImage(avatar, (avatar.naturalWidth-sw)/2, (avatar.naturalHeight-sh)/2, sw, sh, 152, 256, 140, 140); ctx.restore();
  }
  ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#F4FAFF";
  fit(ctx, name, 590, 58, 30); ctx.fillText(name, 394, 310);
  ctx.font = "600 36px Arial,sans-serif"; ctx.fillStyle = "#48BFFF"; ctx.fillText(handle, 394, 370);
  // The master artwork intentionally leaves a clear headline slot beneath the crown.
  // Recreate the approved premium headline there; never write into either metric panel.
  const headline = (data.title?.trim() || "THE TELEGRAM LEGENDARY ELITE").toLocaleUpperCase("en-US");
  ctx.save();
  // Keep the complete identity title above the artwork's fixed subtitle.
  // Condensed bold typography lets the all-caps title remain prominent on one line.
  fit(ctx, headline, 1320, 96, 68, 900, "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif");
  const headlineWidth = ctx.measureText(headline).width;
  const headlineGradient = ctx.createLinearGradient(768 - headlineWidth / 2, 0, 768 + headlineWidth / 2, 0);
  headlineGradient.addColorStop(0, "#F7FBFF");
  headlineGradient.addColorStop(.48, "#EAF8FF");
  headlineGradient.addColorStop(.72, "#64E4FF");
  headlineGradient.addColorStop(1, "#08BFFF");
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,174,255,.62)";
  ctx.shadowBlur = 22;
  ctx.fillStyle = headlineGradient;
  ctx.fillText(headline, 768, 635);
  ctx.restore();
  // Account Tenure and Telegram Activity remain untouched artwork: icon + label only.
  return canvas;
}
async function jpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Unable to export the TONBYT identity card.")), "image/jpeg", quality));
}
export async function renderIdentityLandscape(data: TonbytShareCardData): Promise<File> {
  const blob = await jpeg(await renderCard(data), .94);
  return new File([blob], "tonbyt-identity-card.jpg", { type: "image/jpeg" });
}
export async function renderIdentityStory(data: TonbytShareCardData): Promise<File> {
  const card = await renderCard(data);
  const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Image rendering is unavailable on this device.");
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920); bg.addColorStop(0, "#03142C"); bg.addColorStop(.55, "#020B1D"); bg.addColorStop(1, "#061B38");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1920);
  ctx.shadowColor = "rgba(0,145,255,.34)"; ctx.shadowBlur = 34;
  // Preserve the complete approved landscape design without stretching or cropping it.
  ctx.drawImage(card, 30, 430, 1020, 680); ctx.shadowBlur = 0;
  ctx.textAlign = "center"; ctx.fillStyle = "#F4FAFF"; ctx.font = "700 48px Arial,sans-serif";
  ctx.fillText("WHAT'S YOUR TELEGRAM IDENTITY?", 540, 1280);
  ctx.fillStyle = "#8CCEFF"; ctx.font = "30px Arial,sans-serif"; ctx.fillText("Discover yours on TONBYT", 540, 1340);
  const blob = await jpeg(canvas, .92);
  if (blob.size > 1_450_000) throw new Error("The TONBYT Story image is too large to share. Please try again.");
  return new File([blob], "tonbyt-identity-story.jpg", { type: "image/jpeg" });
}
