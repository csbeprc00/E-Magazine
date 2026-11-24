import "server-only";
import { cache } from "react";
import { prisma } from "./db";

/** Logo shown when no logo is uploaded in Settings: the BEPRC emblem (same as i2elf.eprc.gov.bd). */
export const DEFAULT_LOGO = "/beprc-emblem.png";

export const SETTING_DEFAULTS = {
  siteTitleBn: "এনার্জাইজড বাংলাদেশ — বিইপিআরসি ই-নিউজলেটার",
  siteTitleEn: "Energized Bangladesh — BEPRC e-Newsletter",
  orgNameBn: "বাংলাদেশ জ্বালানি ও বিদ্যুৎ গবেষণা কাউন্সিল (বিইপিআরসি)",
  orgNameEn: "Bangladesh Energy and Power Research Council (BEPRC)",
  taglineBn: "",
  taglineEn: "",
  editorialBoardBn: "",
  editorialBoardEn: "",
  mainSiteUrl: "https://eprc.gov.bd",
  logoUrl: "",
  contactEmail: "",
  contactPhone: "",
  addressBn: "",
  addressEn: "",
  facebookUrl: "",
  youtubeUrl: "",
  linkedinUrl: "",
  subscribeEnabled: "1",
  showMostRead: "1",
  footerBn: "",
  footerEn: "",
  colorPrimary: "#00A63E",
  colorPrimaryDark: "#008532",
  colorAccent: "#ED3131",
  // search engines
  googleVerification: "",
  bingVerification: "",
  seoKeywords: "BEPRC, Bangladesh energy, power sector, renewable energy, energy research, easybike, electric vehicle, solar, LNG, gas, energy newsletter",
};

export type Settings = typeof SETTING_DEFAULTS;
export type SettingKey = keyof Settings;
export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];

/** All settings, merged over defaults. Cached per request. */
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await prisma.setting.findMany();
  const result: Settings = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    if (row.key in result) result[row.key as SettingKey] = row.value;
  }
  return result;
});

export function safeColor(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}
