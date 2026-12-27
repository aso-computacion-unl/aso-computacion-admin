/** Shared constants of the local UI audit harness. Nothing here reads the environment. */

export const ADMIN_URL = "http://localhost:3000";
export const LANDING_URL = "http://localhost:4321";

/** The forum member the minted session belongs to (a row that `npm run seed:demo` creates). */
export const FORUM_MEMBER_EMAIL = "demo1@unl.edu.ec";

export const OUTPUT_DIR = "test-results/ui-audit";

export const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export type ViewportName = "desktop" | "phone";

export interface Variant {
  viewport: ViewportName;
  width: number;
  height: number;
}

export const DESKTOP: Variant = { viewport: "desktop", width: 1440, height: 900 };

export const VARIANTS: readonly Variant[] = [
  DESKTOP,
  { viewport: "phone", width: 390, height: 844 },
];

export type Area = "admin" | "forum" | "landing";
export type Auth = "none" | "admin" | "forum";

export interface Target {
  area: Area;
  /** File-name stem and manifest name. */
  name: string;
  /** Absolute URL. */
  url: string;
  auth: Auth;
  /** A status other than 200 that is the point of the screen (a not-found page). */
  expectStatus?: number;
  notes?: string;
}

export interface Capture {
  area: Area;
  name: string;
  url: string;
  finalUrl: string;
  viewport: ViewportName;
  file: string;
  status: number;
  consoleErrors: string[];
  horizontalOverflow: boolean;
  notes: string[];
}
