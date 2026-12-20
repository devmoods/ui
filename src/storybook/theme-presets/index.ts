import {
  artDeco,
  bauhaus,
  bauhausDark,
  broadsheet,
  broadsheetDark,
  grimoire,
  grimoireDark,
  herbarium,
  herbariumDark,
  risograph,
  risographDark,
  ukiyoE,
  ukiyoEDark,
} from './craft';
import {
  melonSoda,
  melonSodaDark,
  pitLane,
  pitLaneDark,
  porcelain,
  porcelainDark,
  starChart,
  starChartDark,
} from './illustrated';
import { ios, iosDark } from './ios';
import {
  arcade,
  frutigerAero,
  frutigerAeroDark,
  gameboy,
  gameboyDark,
  lcars,
  memphis,
  memphisDark,
  seventies,
  seventiesDark,
  vaporwave,
  vaporwaveDark,
} from './retro';
import {
  abyss,
  acid,
  chalkboard,
  dieter,
  dieterDark,
  magma,
  notebook,
  notebookDark,
  solarized,
  solarizedDark,
} from './studio';

import { type Theme } from '../../theme';

export const presetThemes = {
  ios,
  'pit-lane': pitLane,
  porcelain,
  'melon-soda': melonSoda,
  'star-chart': starChart,
  lcars,
  gameboy,
  arcade,
  vaporwave,
  'frutiger-aero': frutigerAero,
  seventies,
  memphis,
  risograph,
  bauhaus,
  'art-deco': artDeco,
  'ukiyo-e': ukiyoE,
  broadsheet,
  grimoire,
  herbarium,
  dieter,
  notebook,
  chalkboard,
  acid,
  abyss,
  magma,
  solarized,
};

export type PresetThemeKey = keyof typeof presetThemes;

export const presetThemeKeys = Object.keys(presetThemes) as PresetThemeKey[];

export const presetDarkThemes: Partial<Record<PresetThemeKey, Theme>> = {
  ios: iosDark,
  'pit-lane': pitLaneDark,
  porcelain: porcelainDark,
  'melon-soda': melonSodaDark,
  'star-chart': starChartDark,
  gameboy: gameboyDark,
  vaporwave: vaporwaveDark,
  'frutiger-aero': frutigerAeroDark,
  seventies: seventiesDark,
  memphis: memphisDark,
  risograph: risographDark,
  bauhaus: bauhausDark,
  'ukiyo-e': ukiyoEDark,
  broadsheet: broadsheetDark,
  grimoire: grimoireDark,
  herbarium: herbariumDark,
  dieter: dieterDark,
  notebook: notebookDark,
  solarized: solarizedDark,
};
