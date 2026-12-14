export type LaunchPreviewProfile = { name: string; avatar: string };

const names = [
  "Amara Vale",
  "Kai Mercer",
  "Zara Quinn",
  "Noah Ellis",
  "Mila Rowan",
  "Eli Brooks",
  "Nia Carter",
  "Leo Hayes",
  "Ava Sinclair",
  "Jude Parker",
  "Imani Reed",
  "Theo Bennett",
  "Lena Rivers",
  "Ezra Cole",
  "Sofia Lane",
  "Mason Grey",
  "Talia James",
  "Arlo Finch",
  "Maya Ellis",
  "Finn Archer",
  "Naomi Blake",
  "Rory Wells",
  "Aisha Monroe",
  "Luca Hayes",
  "Freya Stone",
  "Dante Miles",
  "Iris Bennett",
  "Kian Rhodes",
  "Selah Brooks",
  "Owen Hart",
  "Yara Collins",
  "Micah West",
  "Elena Frost",
  "Jasper King",
  "Sanaa Rivers",
  "Remy Clarke",
  "Anaya Bell",
  "Caleb Ford",
  "Zuri Morgan",
  "Ethan Vale",
  "Layla Pierce",
  "Asher Dean",
  "Mira Solis",
  "Theo Banks",
  "Ari Lennox",
  "Nolan Cruz",
  "Esme Hart",
  "Idris Lane",
  "Cleo James",
  "Malik Rowan"
];
const palettes = [["#153C58","#55B9E8","#F0C5A2","#352A36"],["#173B50","#83D5C4","#A86E4E","#201D2C"],["#283C66","#A9A4F4","#E5B68E","#33263B"],["#234D63","#F0C46E","#B87955","#29212B"],["#183D52","#F18C9A","#EBC7A7","#4A3040"]];

function makeAvatar(seed: number): string {
  const [background, accent, skin, hair] = palettes[seed % palettes.length];
  const hairStyle = seed % 4;
  const faceX = 48 + (seed % 5) - 2;
  const eyeY = 48 + (seed % 3);
  const hairPath = hairStyle === 0
    ? "M25 48C23 24 36 13 49 13c17 0 27 13 25 34l-7-9-5-12c-8 8-22 11-36 10z"
    : hairStyle === 1
    ? "M23 48C20 24 35 12 49 12c19 0 29 16 25 37l-8-5c-2-14-9-19-18-19-10 0-17 6-19 19z"
    : hairStyle === 2
    ? "M24 48C21 24 35 10 50 12c18 1 27 15 24 37l-8-8c-4-9-8-11-15-11-8 0-15 4-20 14z"
    : "M24 48C22 23 36 12 50 12c17 0 27 14 24 37l-8-7-4-14c-9 8-22 11-36 10z";
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="'+background+'"/><stop offset="1" stop-color="#0B1D2C"/></linearGradient><linearGradient id="shirt" x2="0" y2="1"><stop stop-color="'+accent+'"/><stop offset="1" stop-color="'+background+'"/></linearGradient></defs><rect width="96" height="96" rx="48" fill="url(#bg)"/><circle cx="48" cy="42" r="31" fill="'+accent+'" opacity=".12"/><path d="M13 96c2-19 15-29 35-29s33 10 35 29" fill="url(#shirt)"/><path d="M'+(faceX-10)+' 61l10 12 10-12" fill="none" stroke="'+skin+'" stroke-width="5" stroke-linecap="round"/><ellipse cx="'+faceX+'" cy="46" rx="19" ry="23" fill="'+skin+'"/><path d="'+hairPath+'" fill="'+hair+'"/><path d="M'+(faceX-8)+' '+eyeY+'h3m10 0h3" stroke="#30232A" stroke-width="2.3" stroke-linecap="round"/><path d="M44 58q4 3 8 0" fill="none" stroke="#9C5E59" stroke-width="1.8" stroke-linecap="round"/><circle cx="48" cy="84" r="3" fill="#EAF7FF" opacity=".7"/></svg>';
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

export const launchPreviewProfiles: LaunchPreviewProfile[] = names.map((name, index) => ({ name, avatar: makeAvatar(index) }));
