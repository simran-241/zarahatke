/**
 * Original sticker art as SVG strings: React renders them inline and the scorecard paints the same
 * strings on a canvas. All icons sit on a 64 x 64 grid with a 3px ink outline.
 */
const I = "#21172B", C = "#FFF5DC", L = "#BBA0FF", G = "#D4F66B", P = "#FF9BC5", Y = "#FFCF48", O = "#FF8B3D", R = "#E23D74";

const g = (inner: string) =>
  `<g fill="none" stroke="${I}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;

export const ICONS: Record<string, string> = {
  mango: g(`<path fill="${Y}" d="M44 15c10 6 13 19 7 30S30 60 19 53 6 34 14 25c8-8 18-4 22-9 2-3 5-3 8-1Z"/><path stroke="none" fill="${O}" d="M50 30c2 10-4 20-14 24-7 3-14 1-18-3 12 2 27-4 32-21Z"/><path d="M40 16c0-5 1-8 4-11"/><path fill="${G}" d="M43 9c6-6 13-5 16-2-4 5-10 6-16 2Z"/><path stroke="${C}" d="M19 32c2-3 5-4 8-4"/>`),
  kulhad: g(`<path d="M24 14c-4-4 3-6 0-10M34 14c-4-4 3-6 0-10M44 14c-4-4 3-6 0-10" stroke-width="2.5"/><path fill="${O}" d="M11 22h42l-7 35c-.5 2-2 3-4 3H22c-2 0-3.500-1-4-3Z"/><path stroke="none" fill="#D9652A" d="M42 24h9l-7 33h-9Z"/><ellipse cx="32" cy="22" rx="21" ry="6" fill="#8A4B2A"/><path stroke="${C}" d="M20 34l2 12"/><path d="M15 41h34"/>`),
  rickshaw: g(`<path fill="${Y}" d="M8 24C10 13 17 9 28 9h12c8 0 12 5 14 13l2 8H8Z"/><path fill="${G}" d="M7 30h50l2 8c1 6-1 11-5 11H10c-4 0-6-3-6-8Z"/><path fill="${C}" d="M36 15h6c5 0 7 3 8 8l1 7H36Z"/><path fill="${I}" d="M15 16h13v14H12c0-6 1-11 3-14Z"/><path d="M7 38h51" stroke-width="2.500"/><circle cx="16" cy="51" r="7.500" fill="${I}"/><circle cx="16" cy="51" r="2.500" fill="${C}" stroke="none"/><circle cx="48" cy="51" r="7.500" fill="${I}"/><circle cx="48" cy="51" r="2.500" fill="${C}" stroke="none"/><circle cx="55" cy="35" r="2.500" fill="${C}"/>`),
  anaar: g(`<path stroke="${R}" stroke-width="4" d="M32 34C31 24 24 14 14 13M32 34c0-12 0-20 0-29M32 34c1-10 8-20 18-21"/><path stroke="${Y}" stroke-width="4" d="M31 34c-3-6-10-11-19-9M33 34c3-6 10-11 19-9M31 33c-2-10-5-16-9-23M33 33c2-10 5-16 9-23"/><path fill="${P}" d="M32 34c5 0 6 5 8 11l4 15H20l4-15c2-6 3-11 8-11Z"/><path fill="${Y}" stroke-width="2.500" d="M23 48h18l2 6H21Z"/>`),
  gem: g(`<path fill="#8EE7F0" d="M18 12h28l12 15-26 30L6 27Z"/><path fill="${C}" stroke="none" d="M20 14h11l-8 12H10Z"/><path fill="#58C4D6" stroke="none" d="M41 27h14L33 53Z"/><path d="M6 27h52M22 27l10 30 10-30-10-15-10 15" stroke-width="2.500"/><path d="M54 6v8M50 10h8M8 44v6M5 47h6" stroke="${I}" stroke-width="2.500"/>`),
  crown: g(`<path fill="${Y}" d="M8 20l12 11L32 9l12 22 12-11-5 30H13Z"/><path stroke="none" fill="${O}" d="M46 31l8-8-4 26h-9Z"/><path fill="${R}" d="M12 48h40v8H12Z"/><circle cx="32" cy="38" r="4.500" fill="${P}"/><circle cx="8" cy="18" r="3.500" fill="${G}"/><circle cx="56" cy="18" r="3.500" fill="${G}"/><circle cx="32" cy="8" r="3.500" fill="${G}"/>`),
  nosignal: g(`<path d="M24 14L16 4M40 14l8-10"/><rect x="6" y="14" width="52" height="40" rx="6" fill="${P}"/><rect x="12" y="20" width="32" height="28" rx="5" fill="${I}"/><path stroke="${C}" d="M21 28l14 12M35 28L21 40"/><circle cx="51" cy="26" r="2.500" fill="${Y}"/><circle cx="51" cy="35" r="2.500" fill="${Y}"/><path d="M16 54v5M48 54v5"/>`),
  lens: g(`<path stroke-width="8" d="M42 42l14 14"/><path stroke="${O}" stroke-width="3" d="M43 43l12 12"/><circle cx="27" cy="27" r="19" fill="${C}"/><path d="M21 22c1-8 13-7 12 1-1 5-6 5-6 10M27 39v.1"/>`),
  bulb: g(`<path fill="#7C6B8C" d="M32 5c12 0 20 9 20 20 0 9-7 13-9 21H21c-2-8-9-12-9-21C12 14 20 5 32 5Z"/><path fill="${C}" d="M22 46h20v7c0 3-3 6-6 6h-8c-3 0-6-3-6-6Z"/><path d="M22 52h20M26 46l-3-16 5 4 4-6 4 6 5-4-3 16" stroke-width="2.500"/>`),
  tv: g(`<path d="M27 15L17 3M37 15L47 3"/><circle cx="17" cy="4" r="2.500" fill="${R}"/><circle cx="47" cy="4" r="2.500" fill="${R}"/><rect x="5" y="15" width="54" height="40" rx="7" fill="${Y}"/><rect x="11" y="21" width="34" height="28" rx="6" fill="${I}"/><path stroke="${G}" d="M20 30v3M35 30v3M20 40c4 4 11 4 15 0"/><circle cx="52" cy="27" r="2.500" fill="${P}"/><circle cx="52" cy="36" r="2.500" fill="${P}"/><path d="M15 55v5M49 55v5"/>`),
  cassette: g(`<rect x="4" y="13" width="56" height="39" rx="5" fill="${L}"/><rect x="10" y="19" width="44" height="21" rx="3" fill="${C}"/><path d="M14 24h36" stroke="${R}"/><rect x="16" y="28" width="32" height="9" rx="4.500" fill="${I}"/><circle cx="22" cy="32.500" r="2.500" fill="${C}" stroke="none"/><circle cx="42" cy="32.500" r="2.500" fill="${C}" stroke="none"/><path fill="${Y}" d="M18 52l3-8h22l3 8Z"/>`),
  tiffin: g(`<path d="M16 22C16 5 48 5 48 22" stroke-width="4"/><path fill="${C}" d="M14 22h36v5H14Z"/><rect x="12" y="25" width="40" height="11" rx="3" fill="${P}"/><rect x="12" y="36" width="40" height="11" rx="3" fill="${C}"/><rect x="12" y="47" width="40" height="11" rx="3" fill="${L}"/><path d="M18 30.500h8M18 41.500h8M18 52.500h8" stroke-width="2.500"/><path d="M32 22v36" stroke-width="4"/>`),
  ticket: g(`<path fill="${P}" d="M5 19h54v9c-5 0-5 9 0 9v9H5v-9c5 0 5-9 0-9Z"/><path d="M42 19v27" stroke-dasharray="1 5"/><path fill="${Y}" stroke-width="2.500" d="M24 24l2.500 5.500 6 .5-4.500 4 1.500 6-5.500-3-5.500 3 1.500-6-4.500-4 6-.5Z"/>`),
  bolt: g(`<path fill="${Y}" d="M37 4L12 36h16l-5 24 29-34H35Z"/>`),
  shield: g(`<path fill="${L}" d="M32 5l23 8c1 22-6 37-23 46C15 50 8 35 9 13Z"/><path stroke="${C}" stroke-width="5" d="M21 31l8 9 15-17"/>`),
  check: g(`<path fill="${G}" d="M32 4l7 6 9-1 3 9 8 5-3 9 3 9-8 5-3 9-9-1-7 6-7-6-9 1-3-9-8-5 3-9-3-9 8-5 3-9 9 1Z"/><path stroke-width="5" d="M20 32l9 9 16-17"/>`),
  diya: g(`<path fill="${Y}" d="M32 5c9 11 10 17 7 23-2 4-12 4-14 0-3-6-2-12 7-23Z"/><path stroke="none" fill="${O}" d="M32 15c4 6 5 9 3 12-1 2-5 2-6 0-2-3-1-6 3-12Z"/><path fill="${O}" d="M4 32c10 5 46 5 56 0-1 16-12 26-28 26S5 48 4 32Z"/><path stroke="${C}" stroke-width="2.500" stroke-dasharray="1 6" d="M13 43c10 5 28 5 38 0"/>`),
  calendar: g(`<rect x="8" y="12" width="48" height="46" rx="4" fill="${C}"/><path fill="${R}" d="M8 16c0-3 1-4 4-4h40c3 0 4 1 4 4v10H8Z"/><path d="M20 6v11M44 6v11" stroke-width="4"/><path stroke-width="5" d="M23 34h16L30 51"/>`),
  throne: g(`<path fill="${R}" d="M16 8c8 5 24 5 32 0v30H16Z"/><path fill="${Y}" d="M10 28h8v12h28V28h8v22H10Z"/><path fill="${L}" d="M18 36h28v8H18Z"/><path d="M14 50v9M50 50v9" stroke-width="4"/><circle cx="32" cy="20" r="4.500" fill="${Y}"/>`),
  phone: g(`<path fill="${R}" d="M6 24c2-20 50-20 52 0l-1 6H43l-2-9H23l-2 9H7Z"/><path fill="${P}" d="M20 26h24l9 20c2 6 0 11-5 11H16c-5 0-7-5-5-11Z"/><circle cx="32" cy="42" r="9" fill="${C}"/><circle cx="32" cy="42" r="2" fill="${I}"/>`),
  crowd: g(`<circle cx="14" cy="24" r="8" fill="${P}"/><circle cx="50" cy="24" r="8" fill="${L}"/><path fill="${P}" d="M3 54c0-12 5-18 11-18s11 6 11 18Z"/><path fill="${L}" d="M39 54c0-12 5-18 11-18s11 6 11 18Z"/><circle cx="32" cy="19" r="10" fill="${Y}"/><path fill="${Y}" d="M17 58c0-16 7-24 15-24s15 8 15 24Z"/><path d="M28 18v1M36 18v1M28 23c3 2 5 2 8 0" stroke-width="2.500"/>`),
  swap: g(`<rect x="6" y="8" width="32" height="42" rx="4" fill="${L}" transform="rotate(-8 22 29)"/><rect x="25" y="13" width="32" height="42" rx="4" fill="${G}" transform="rotate(7 41 34)"/><path stroke-width="4" d="M34 35c1-8 12-9 14-2M49 26v8h-8M49 41c-2 7-12 8-15 2"/>`),
  stop: g(`<path fill="${R}" d="M21 5h22l16 16v22L43 59H21L5 43V21Z"/><path stroke="${C}" stroke-width="4.500" d="M23 34V19M30 32V15M37 32V17M43 35V23M23 34c-5-6-9-1-6 3 5 8 8 12 16 12s11-5 10-14"/>`),
  double: g(`<path fill="${O}" d="M32 3l7 11 12-5-1 13 12 5-9 9 6 12-13 0-4 12-10-8-11 8-3-13-13-2 7-11L3 23l13-3 1-13 11 6Z"/><path stroke="${C}" stroke-width="5" d="M17 26l11 13M28 26L17 39M35 29c1-6 11-5 10 1-1 4-9 5-10 10h11"/>`),
  finger: g(`<path fill="${Y}" d="M32 4v6M12 12l4 5M52 12l-4 5M6 30h6M52 30h6" stroke-width="4"/><path fill="${O}" d="M27 60V46c-8 0-12-4-12-11 0-4 3-6 6-5l6 3V20c0-6 9-6 9 0v11c8 0 14 2 14 9 0 6-2 10-5 12v8Z"/><path d="M36 31v6M43 33v5" stroke-width="2.500"/>`),
  megaphone: g(`<path fill="${R}" d="M8 25h12l28-15v42L20 38H8Z"/><path fill="${Y}" d="M14 38h9l4 18h-9Z"/><path d="M54 24c4 4 4 10 0 14" stroke-width="4"/>`),
  chairs: g(`<path fill="${L}" d="M6 10h20v24H6Z"/><path fill="${P}" d="M4 32h26v8H4ZM38 32h22v8H36Z"/><path fill="${G}" d="M38 10h20v24H38Z"/><path d="M8 40v18M26 40v18M40 40v18M57 40v18M32 58h1" stroke-width="4"/>`),
  trophy: g(`<path d="M18 14H6c0 12 5 18 14 19M46 14h12c0 12-5 18-14 19"/><path fill="${Y}" d="M16 7h32c0 20-4 32-16 32S16 27 16 7Z"/><path stroke="none" fill="${O}" d="M38 9h8c0 16-3 25-11 28 3-8 4-16 3-28Z"/><path d="M32 39v9"/><path fill="${R}" d="M18 48h28v10H18Z"/>`),
  college: g(`<path fill="${P}" d="M32 6l28 13H4Z"/><path fill="${C}" d="M8 22h48v32H8Z"/><path d="M17 26v24M27 26v24M37 26v24M47 26v24" stroke-width="4"/><path fill="${Y}" d="M4 52h56v7H4Z"/>`),
  loop: g(`<rect x="5" y="16" width="54" height="34" rx="6" fill="${G}"/><circle cx="21" cy="33" r="9" fill="${C}"/><circle cx="43" cy="33" r="9" fill="${C}"/><circle cx="21" cy="33" r="2.500" fill="${I}"/><circle cx="43" cy="33" r="2.500" fill="${I}"/><path d="M21 24h22"/><path fill="${O}" d="M10 8h10v8H10ZM25 8h10v8H25Z"/>`),
};

export const LIFELINE_ICON: Record<string, string> = {
  janta: "crowd", dost: "phone", ishara: "finger", palat: "swap", ruko: "stop", double: "double",
};

export type Mood = "happy" | "wow" | "think" | "shock" | "sad" | "love" | "static" | "off";

const FACES: Record<Mood, string> = {
  happy: `<path d="M70 92v14M124 92v14" stroke-width="9"/><path d="M76 134c14 12 28 12 42 0"/>`,
  wow: `<path d="M56 104c6-16 22-16 28 0M110 104c6-16 22-16 28 0"/><path fill="${R}" d="M80 130h34c0 26-34 26-34 0Z"/>`,
  think: `<path d="M70 96v12M124 90v12" stroke-width="9"/><path d="M110 78l24-6M80 138h30"/>`,
  shock: `<circle cx="70" cy="98" r="12"/><circle cx="124" cy="98" r="12"/><ellipse cx="97" cy="140" rx="8" ry="10"/>`,
  sad: `<path d="M70 96v12M124 96v12" stroke-width="9"/><path d="M78 146c12-12 26-12 38 0M54 82l22-8M140 82l-22-8"/>`,
  love: `<path fill="${P}" stroke="${P}" d="M70 112c-26-18-10-32 0-20 10-12 26 2 0 20ZM124 112c-26-18-10-32 0-20 10-12 26 2 0 20Z"/><path d="M76 134c14 12 28 12 42 0"/>`,
  static: `<g stroke="none"><path fill="${C}" d="M38 66h17v92H38z"/><path fill="${Y}" d="M55 66h17v92H55z"/><path fill="#8EE7F0" d="M72 66h17v92H72z"/><path fill="${G}" d="M89 66h17v92H89z"/><path fill="${P}" d="M106 66h17v92h-17z"/><path fill="${R}" d="M123 66h17v92h-17z"/><path fill="${L}" d="M140 66h17v92h-17z"/></g>`,
  off: `<circle cx="97" cy="112" r="4" fill="${C}"/>`,
};

/** Dabba Ji, the host: a CRT television in a bandhgala. */
export function dabbaSvg(mood: Mood = "happy"): string {
  const moustache = mood === "static" || mood === "off" ? "" :
    `<path stroke="${C}" stroke-width="6" d="M97 122c-10-8-22-6-30 0-6 5-14 3-15-4M97 122c10-8 22-6 30 0 6 5 14 3 15-4"/>`;
  return `<g fill="none" stroke="${I}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
<path d="M88 268v34M132 268v34" stroke-width="16"/>
<path fill="${R}" d="M94 298v16H56c-10 0-12-9-4-11 8-1 14-1 20-6ZM126 298v16h38c10 0 12-9 4-11-8-1-14-1-20-6Z"/>
<path d="M66 204c-22 10-32 30-26 50" stroke-width="26"/><path stroke="${L}" stroke-width="15" d="M66 204c-22 10-32 30-26 50"/>
<path d="M154 204c22-2 34-14 40-34" stroke-width="26"/><path stroke="${L}" stroke-width="15" d="M154 204c22-2 34-14 40-34"/>
<circle cx="41" cy="258" r="13" fill="${C}"/><path fill="${I}" d="M196 164l-6-34h20l-4 34Z"/><circle cx="200" cy="122" r="15" fill="${Y}"/><circle cx="197" cy="166" r="13" fill="${C}"/>
<path fill="${L}" d="M68 190h84l12 84H56Z"/><path d="M110 196v76" stroke-width="4"/><path fill="${C}" d="M92 186h36v14H92Z"/>
<g fill="${Y}" stroke-width="3"><circle cx="110" cy="214" r="4.500"/><circle cx="110" cy="232" r="4.500"/><circle cx="110" cy="250" r="4.500"/></g><path fill="${P}" stroke-width="4" d="M128 214h16l-4 12h-9Z"/>
<path d="M92 42L66 8M128 42l28-36"/><circle cx="65" cy="9" r="8" fill="${P}"/><circle cx="157" cy="8" r="8" fill="${P}"/>
<rect x="18" y="40" width="184" height="146" rx="26" fill="${Y}"/><path stroke="none" fill="${O}" d="M176 43c16 1 23 10 23 24v92c0 15-8 24-24 24H45c-9 0-16-3-20-9 60 6 140 6 151-12 6-12 3-90 0-119Z"/>
<rect x="30" y="56" width="136" height="112" rx="24" fill="${I}"/>
<clipPath id="dj-screen"><rect x="35" y="61" width="126" height="102" rx="20"/></clipPath><g clip-path="url(#dj-screen)" stroke="${G}" stroke-width="7">${FACES[mood]}${moustache}</g>
<path stroke="${C}" stroke-width="4" opacity=".55" d="M46 88c1-12 7-18 18-19"/>
<circle cx="184" cy="78" r="8" fill="${P}"/><circle cx="184" cy="104" r="8" fill="${C}"/><path stroke-width="4" d="M178 128h12M178 138h12M178 148h12"/></g>`;
}

export const svgDocument = (inner: string, viewBox: string, width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">${inner}</svg>`;
