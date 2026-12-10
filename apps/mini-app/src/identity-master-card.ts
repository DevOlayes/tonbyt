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
  try { const image = new Image(); image.crossOrigin = "anonymous"; image.referrerPolicy = "no-referrer"; image.src = url; await image.decode(); return image; }
  catch { return null; }
}
function fit(ctx: CanvasRenderingContext2D, value: string, width: number, size: number, min = 18) {
  for (let n = size; n >= min; n -= 2) { ctx.font = `700 ${n}px Arial,sans-serif`; if (ctx.measureText(value).width <= width) break; }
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
    ctx.save(); ctx.beginPath(); ctx.arc(216, 320, 68, 0, Math.PI * 2); ctx.clip();
    const scale = Math.max(136 / avatar.naturalWidth, 136 / avatar.naturalHeight), sw = 136 / scale, sh = 136 / scale;
    ctx.drawImage(avatar, (avatar.naturalWidth-sw)/2, (avatar.naturalHeight-sh)/2, sw, sh, 148, 252, 136, 136); ctx.restore();
  }
  ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#F4FAFF";
  fit(ctx, name, 590, 58, 30); ctx.fillText(name, 394, 310);
  ctx.font = "600 36px Arial,sans-serif"; ctx.fillStyle = "#48BFFF"; ctx.fillText(handle, 394, 370);
  const title = (data.title.trim() || "Your Telegram Identity").slice(0, 42);
  ctx.textAlign = "center"; ctx.fillStyle = "#F5FAFF"; fit(ctx, title, 1130, 76, 34); ctx.fillText(title, 768, 565);
  ctx.textAlign = "left"; ctx.fillStyle = "#D7ECFF"; ctx.font = "700 23px Arial,sans-serif";
  ctx.fillText(data.metricOneLabel.toUpperCase().slice(0, 24), 340, 748);
  ctx.fillText(data.metricTwoLabel.toUpperCase().slice(0, 24), 1008, 748);
  ctx.fillStyle = "#FFFFFF";
  const first = data.metricOneValue.slice(0, 32), second = data.metricTwoValue.slice(0, 32);
  fit(ctx, first, 360, 31, 19); ctx.fillText(first, 340, 790);
  fit(ctx, second, 360, 31, 19); ctx.fillText(second, 1008, 790);
  if (data.metricOneDetail) { ctx.font = "18px Arial,sans-serif"; ctx.fillStyle = "#8FCBF0"; ctx.fillText(data.metricOneDetail.slice(0, 34), 340, 813); }
  if (data.metricTwoDetail) { ctx.font = "18px Arial,sans-serif"; ctx.fillStyle = "#8FCBF0"; ctx.fillText(data.metricTwoDetail.slice(0, 34), 1008, 813); }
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
