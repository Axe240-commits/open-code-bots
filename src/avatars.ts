export type AvatarMotion = "float" | "orbit" | "pulse" | "rise" | "spin" | "flow" | "scan";

export type AvatarDef = {
  id: string;
  name: string;
  accent: string;
  motion: AvatarMotion;
  /** Static fallback shown when WebGL2 is unavailable or the user prefers reduced motion. */
  svg: string;
  /** Transparent artwork used to sample particle targets and colors. */
  particles: string;
};

function badge(accent: string, label: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40" role="img" aria-label="${label}"><rect x="1" y="1" width="38" height="38" rx="10" fill="#11151e"/><rect x="1" y="1" width="38" height="38" rx="10" fill="${accent}" fill-opacity="0.10"/><circle cx="33" cy="7" r="13" fill="${accent}" fill-opacity="0.12"/><rect x="1.5" y="1.5" width="37" height="37" rx="9.5" stroke="${accent}" stroke-opacity="0.55"/>${body}</svg>`;
}

function particlesSvg(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="80" height="80"><g>${body}</g></svg>`;
}

function define(id: string, name: string, accent: string, motion: AvatarMotion, body: string): AvatarDef {
  return {
    id,
    name,
    accent,
    motion,
    svg: badge(accent, name, body),
    particles: particlesSvg(body),
  };
}

export const AVATARS: AvatarDef[] = [
  define(
    "spark",
    "Funke",
    "#7aa2ff",
    "pulse",
    `<path d="M20 7.5l2.9 8.1 8.1 2.9-8.1 2.9-2.9 8.1-2.9-8.1-8.1-2.9 8.1-2.9L20 7.5Z" fill="#7aa2ff"/><path d="M20 13.5l1.4 4.1 4.1 1.4-4.1 1.4-1.4 4.1-1.4-4.1-4.1-1.4 4.1-1.4 1.4-4.1Z" fill="#dbe7ff" fill-opacity="0.85"/><circle cx="29.5" cy="12" r="2" fill="#bfd3ff"/><circle cx="10.5" cy="28.5" r="1.6" fill="#7aa2ff"/>`,
  ),
  define(
    "researcher",
    "Recherche",
    "#4fb3ff",
    "orbit",
    `<circle cx="18" cy="18" r="8.5" fill="#102a43" stroke="#7cc4ff" stroke-width="2.4"/><ellipse cx="18" cy="18" rx="3.6" ry="7.5" stroke="#a5d8ff" stroke-width="1.2"/><path d="M9.8 18h16.4M11.5 13.5h13M11.5 22.5h13" stroke="#a5d8ff" stroke-width="1.1" stroke-linecap="round"/><path d="M24.5 24.5l7 7" stroke="#7cc4ff" stroke-width="3" stroke-linecap="round"/><circle cx="30" cy="12" r="2" fill="#ffd166"/>`,
  ),
  define(
    "reviewer",
    "Review",
    "#f59e0b",
    "scan",
    `<path d="M6.5 20C10.5 14.2 15 11.5 20 11.5S29.5 14.2 33.5 20C29.5 25.8 25 28.5 20 28.5S10.5 25.8 6.5 20Z" fill="#332708" stroke="#fbbf24" stroke-width="2"/><circle cx="20" cy="20" r="4.6" fill="#fbbf24"/><circle cx="20" cy="20" r="2" fill="#11151e"/><circle cx="30" cy="30" r="5.5" fill="#22c55e" stroke="#11151e" stroke-width="1.5"/><path d="M27.6 30.1l1.7 1.7 3.1-3.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  define(
    "reporter",
    "Bericht",
    "#34d399",
    "rise",
    `<rect x="8.5" y="8" width="23" height="25" rx="4" fill="#0f2a22" stroke="#34d399" stroke-width="2"/><rect x="14.5" y="5.5" width="11" height="5" rx="2" fill="#34d399"/><rect x="12.5" y="21.5" width="3.5" height="7" rx="1" fill="#6ee7b7"/><rect x="18.2" y="16.5" width="3.5" height="12" rx="1" fill="#34d399"/><rect x="23.9" y="19" width="3.5" height="9.5" rx="1" fill="#a7f3d0"/>`,
  ),
  define(
    "scribe",
    "Doku",
    "#a78bfa",
    "flow",
    `<rect x="8.5" y="7" width="18" height="26" rx="3.5" fill="#21183a" stroke="#a78bfa" stroke-width="2"/><path d="M12.5 14h10M12.5 19h8M12.5 24h5.5" stroke="#c4b5fd" stroke-width="1.8" stroke-linecap="round"/><path d="M22 31l1.6-5 8.2-8.2 3.4 3.4-8.2 8.2L22 31Z" fill="#fbbf24" stroke="#b45309" stroke-width="1"/><path d="M29.8 19.8l3.4 3.4" stroke="#b45309" stroke-width="1"/>`,
  ),
  define(
    "watcher",
    "Beobachter",
    "#fb7185",
    "orbit",
    `<path d="M6.5 20C10.5 14 15 11.5 20 11.5S29.5 14 33.5 20C29.5 26 25 28.5 20 28.5S10.5 26 6.5 20Z" fill="#351220" stroke="#fb7185" stroke-width="2"/><circle cx="20" cy="20" r="4.8" fill="#fb7185"/><circle cx="20" cy="20" r="2.1" fill="#11151e"/><circle cx="21.8" cy="18.2" r="1" fill="#fff"/><path d="M29 9.5a6.5 6.5 0 0 1 4 4" stroke="#fda4af" stroke-width="1.8" stroke-linecap="round"/><circle cx="27.5" cy="8.5" r="1.7" fill="#fda4af"/>`,
  ),
  define(
    "tester",
    "Tests",
    "#22c55e",
    "rise",
    `<path d="M16.5 7.5h7v8.2l5.8 10.6a4.2 4.2 0 0 1-3.7 6.2H14.4a4.2 4.2 0 0 1-3.7-6.2l5.8-10.6V7.5Z" fill="#0e2a1d" stroke="#4ade80" stroke-width="2"/><path d="M13.2 25.5h13.6l1.7 3.1a2.5 2.5 0 0 1-2.2 3.7h-12a2.5 2.5 0 0 1-2.2-3.7l1.1-3.1Z" fill="#22c55e" fill-opacity="0.7"/><circle cx="17" cy="27.5" r="1.3" fill="#dcfce7"/><circle cx="22.5" cy="29" r="1" fill="#dcfce7"/><circle cx="30.5" cy="9.5" r="5" fill="#22c55e" stroke="#11151e" stroke-width="1.5"/><path d="M28.2 9.6l1.6 1.6 3-3.2" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  define(
    "debugger",
    "Bug-Jagd",
    "#ef4444",
    "float",
    `<path d="M16 8l3 4M24 8l-3 4" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/><ellipse cx="20" cy="23" rx="7.5" ry="9" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.5"/><circle cx="20" cy="14" r="4.5" fill="#fca5a5"/><circle cx="18.4" cy="13.6" r="1" fill="#11151e"/><circle cx="21.6" cy="13.6" r="1" fill="#11151e"/><path d="M20 18.5v8M15.5 20h9" stroke="#7f1d1d" stroke-width="1.3" stroke-linecap="round"/><path d="M12.5 18l-3-2M12.5 23h-3.5M13 28l-3 2M27.5 18l3-2M27.5 23h3.5M27 28l3 2" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>`,
  ),
  define(
    "refactorer",
    "Aufräumen",
    "#06b6d4",
    "flow",
    `<path d="M24.5 9.5l-8 13" stroke="#fbbf24" stroke-width="2.8" stroke-linecap="round"/><path d="M12 23.5l9.5 3.2-2.2 8.3-9.4-2.6 2.1-8.9Z" fill="#67e8f9" stroke="#0891b2" stroke-width="1.5"/><path d="M15 27l5 1.6M14 30.5l5 1.5" stroke="#0e7490" stroke-width="1.2" stroke-linecap="round"/><path d="M29 22l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z" fill="#cffafe"/><circle cx="30" cy="12.5" r="1.5" fill="#67e8f9"/>`,
  ),
  define(
    "guardian",
    "Sicherheit",
    "#f97316",
    "pulse",
    `<path d="M20 5.5l11 4v9.2c0 7.2-5.2 12.4-11 15.3-5.8-2.9-11-8.1-11-15.3V9.5l11-4Z" fill="#2a1608" stroke="#fb923c" stroke-width="2"/><path d="M14.2 20.3l3.8 3.8 7.8-8" stroke="#fdba74" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="26.5" width="4" height="3" rx="1" fill="#fdba74" fill-opacity="0.5"/>`,
  ),
  define(
    "releaser",
    "Release",
    "#8b5cf6",
    "rise",
    `<path d="M20 6.5l11.5 5.2v15.6L20 33.5 8.5 27.3V11.7L20 6.5Z" fill="#1d1636" stroke="#a78bfa" stroke-width="2"/><path d="M8.8 11.9L20 17.2l11.2-5.3M20 17.2v16" stroke="#c4b5fd" stroke-width="1.4" stroke-linejoin="round"/><path d="M20 27.5v-8.2M16.5 22.5l3.5-3.5 3.5 3.5" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="9.5" r="2" fill="#c4b5fd"/>`,
  ),
  define(
    "leader",
    "Lead",
    "#d97706",
    "pulse",
    `<path d="M8 29l-2.2-14 8.2 5.5L20 10l6 10.5 8.2-5.5L32 29H8Z" fill="#d97706" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/><rect x="8" y="29" width="24" height="4" rx="1.8" fill="#92400e" stroke="#fbbf24" stroke-width="1.3"/><circle cx="20" cy="22" r="2" fill="#fef3c7"/><circle cx="13.2" cy="25" r="1.4" fill="#fde68a"/><circle cx="26.8" cy="25" r="1.4" fill="#fde68a"/>`,
  ),
  define(
    "explainer",
    "Erklären",
    "#38bdf8",
    "float",
    `<path d="M6.5 12.5a6 6 0 0 1 6-6h15a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H17.5l-6.5 5v-5h-0.5a4 4 0 0 1-4-4v-10Z" fill="#0b2030" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="16.5" r="5" fill="#fde68a" stroke="#f59e0b" stroke-width="1.4"/><rect x="18" y="21" width="4" height="2.4" rx="1" fill="#fbbf24"/><path d="M20 8.8v1.6M13.4 11.2l1.2 1.2M26.6 11.2l-1.2 1.2" stroke="#fde68a" stroke-width="1.4" stroke-linecap="round"/>`,
  ),
  define(
    "analyst",
    "Daten",
    "#eab308",
    "spin",
    `<circle cx="20" cy="20.5" r="10.5" fill="#2a2208" stroke="#eab308" stroke-width="2"/><path d="M20 20.5V10a10.5 10.5 0 0 1 10.5 10.5H20Z" fill="#fde047"/><path d="M20 20.5l7 7.4" stroke="#eab308" stroke-width="1.4" stroke-linecap="round"/><circle cx="20" cy="20.5" r="2" fill="#fef9c3"/>`,
  ),
  define(
    "coder",
    "Code",
    "#60a5fa",
    "scan",
    `<rect x="6.5" y="10" width="27" height="18" rx="3" fill="#101e2e" stroke="#60a5fa" stroke-width="2"/><path d="M16.5 15l-4 4 4 4M23.5 15l4 4-4 4" stroke="#93c5fd" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 31.5h16" stroke="#60a5fa" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  define(
    "writer",
    "Text",
    "#f472b6",
    "flow",
    `<rect x="8.5" y="6.5" width="19" height="27" rx="3" fill="#2a1624" stroke="#f472b6" stroke-width="2"/><path d="M12.5 13h9M12.5 18h7M12.5 23h4.5" stroke="#fbcfe8" stroke-width="1.7" stroke-linecap="round"/><path d="M22 32c3.5-1.5 6.5-5.5 8.5-11 1.8 2 2.4 5 1 8-1.5 3-4.5 5-8 5.5L22 32Z" fill="#f472b6" stroke="#be185d" stroke-width="1.1" stroke-linejoin="round"/><path d="M31.5 16l-8.5 10" stroke="#fce7f3" stroke-width="1.2" stroke-linecap="round"/>`,
  ),
  define(
    "planner",
    "Planung",
    "#818cf8",
    "pulse",
    `<rect x="7" y="9.5" width="26" height="24" rx="4" fill="#151b2b" stroke="#818cf8" stroke-width="2"/><path d="M7 16h26" stroke="#818cf8" stroke-width="1.6"/><rect x="12" y="6.5" width="3" height="6" rx="1.5" fill="#a5b4fc"/><rect x="25" y="6.5" width="3" height="6" rx="1.5" fill="#a5b4fc"/><path d="M14 24.5l4 4 8-8" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  define(
    "owl",
    "Eule",
    "#f59e0b",
    "float",
    `<ellipse cx="20" cy="22" rx="10" ry="11" fill="#32240c" stroke="#f59e0b" stroke-width="2"/><path d="M11 12.5l-1.5-5 5 2.8M29 12.5l1.5-5-5 2.8" fill="#d97706" stroke="#fbbf24" stroke-width="1.2" stroke-linejoin="round"/><circle cx="15.8" cy="19.5" r="4" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.2"/><circle cx="24.2" cy="19.5" r="4" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.2"/><circle cx="16.3" cy="19.8" r="1.8" fill="#1f2937"/><circle cx="23.7" cy="19.8" r="1.8" fill="#1f2937"/><path d="M20 22.5l-2.2 2.7h4.4L20 22.5Z" fill="#fb923c"/><path d="M15.5 28.5c1.5 2.5 3 3.5 4.5 3.5s3-1 4.5-3.5" stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
  ),
];

export const AVATAR_MAP: Record<string, AvatarDef> = Object.fromEntries(AVATARS.map((avatar) => [avatar.id, avatar]));

export const AVATAR_MOTION_MODE: Record<AvatarMotion, number> = {
  float: 0,
  orbit: 1,
  pulse: 2,
  rise: 3,
  spin: 4,
  flow: 5,
  scan: 6,
};

export function avatarDef(id: string | null | undefined): AvatarDef | undefined {
  if (!id) return undefined;
  return AVATAR_MAP[id];
}

export function avatarSvg(id: string | null | undefined): string | undefined {
  return avatarDef(id)?.svg;
}

export function avatarName(id: string | null | undefined): string | undefined {
  return avatarDef(id)?.name;
}
