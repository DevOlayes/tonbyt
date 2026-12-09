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

export async function createTonbytShareCard(data: TonbytShareCardData): Promise<File> {
  const name = escapeXml(data.displayName.trim().slice(0, 32) || "TONBYT Member");
  const title = escapeXml(data.title.slice(0, 48));
  const subtitle = escapeXml(data.subtitle.slice(0, 100));
  const firstLabel = escapeXml(data.metricOneLabel.slice(0, 24));
  const firstValue = escapeXml(data.metricOneValue.slice(0, 42));
  const secondLabel = escapeXml(data.metricTwoLabel.slice(0, 24));
  const secondValue = escapeXml(data.metricTwoValue.slice(0, 42));
  const firstDetail = escapeXml((data.metricOneDetail ?? "").slice(0, 36));
  const secondDetail = escapeXml((data.metricTwoDetail ?? "").slice(0, 36));
  const footer = escapeXml(data.footer.slice(0, 90));
  const isFounders = data.kind === "founders";
  const accent = isFounders ? "#79D7C5" : "#75C8FF";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102D45"/><stop offset=".52" stop-color="#0A1B2B"/><stop offset="1" stop-color="#06121F"/></linearGradient>
      <linearGradient id="panel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3298F0" stop-opacity=".34"/><stop offset="1" stop-color="#1AAE8A" stop-opacity=".13"/></linearGradient>
      <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="#3298F0"/></linearGradient>
      <filter id="glow"><feGaussianBlur stdDeviation="42"/></filter>
    </defs>
    <rect width="1200" height="630" rx="34" fill="url(#bg)"/>
    <circle cx="1040" cy="75" r="190" fill="#3298F0" opacity=".18" filter="url(#glow)"/>
    <circle cx="160" cy="610" r="180" fill="#1AAE8A" opacity=".16" filter="url(#glow)"/>
    <rect x="34" y="34" width="1132" height="562" rx="28" fill="url(#panel)" stroke="#9BD9FF" stroke-opacity=".23" stroke-width="2"/>
    <path d="M76 152 H1124" stroke="#BFE7FF" stroke-opacity=".18"/>
    <text x="82" y="105" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="36" font-weight="700" letter-spacing="2">TONBYT</text>
    <text x="1118" y="102" text-anchor="end" fill="#BBD7EA" font-family="Arial,sans-serif" font-size="20" letter-spacing="3">${isFounders ? "FOUNDING WHITELIST" : "IDENTITY DISCOVERY"}</text>
    <text x="82" y="211" fill="#B9D7EB" font-family="Arial,sans-serif" font-size="22">PERSONALISED FOR</text>
    <text x="82" y="270" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="46" font-weight="700">${name}</text>
    <text x="82" y="354" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="58" font-weight="700">${title}</text>
    <text x="82" y="397" fill="#C5D9E8" font-family="Arial,sans-serif" font-size="24">${subtitle}</text>
    <rect x="82" y="444" width="492" height="102" rx="18" fill="#071827" fill-opacity=".56" stroke="#B8E4FF" stroke-opacity=".18"/>
    <rect x="596" y="444" width="522" height="102" rx="18" fill="#071827" fill-opacity=".56" stroke="#B8E4FF" stroke-opacity=".18"/>
    <text x="110" y="483" fill="#AFC8DB" font-family="Arial,sans-serif" font-size="18" letter-spacing="1">${firstLabel}</text>
    <text x="110" y="520" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="27" font-weight="700">${firstValue}</text>
    <text x="110" y="550" fill="#AFC8DB" font-family="Arial,sans-serif" font-size="18">${firstDetail}</text>
    <text x="624" y="483" fill="#AFC8DB" font-family="Arial,sans-serif" font-size="18" letter-spacing="1">${secondLabel}</text>
    <text x="624" y="520" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="27" font-weight="700">${secondValue}</text>
    <text x="624" y="550" fill="#AFC8DB" font-family="Arial,sans-serif" font-size="18">${secondDetail}</text>
    <rect x="82" y="570" width="180" height="5" rx="3" fill="url(#shine)"/>
    <text x="1118" y="578" text-anchor="end" fill="#BBD7EA" font-family="Arial,sans-serif" font-size="17">${footer}</text>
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
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Unable to export the TONBYT share card.")), "image/jpeg", 0.94));
    return new File([png], isFounders ? "tonbyt-founding-invitation.jpg" : "tonbyt-identity-card.jpg", { type: "image/jpeg" });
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
