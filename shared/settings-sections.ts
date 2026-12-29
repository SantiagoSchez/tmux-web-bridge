// The sections of the panel's «Ajustes»: their blocks and order, which the phone's list
// and the computer's column share, and the short value each section's row shows.

import { newer } from './versions.js';

export type SettingsSectionId =
  | 'appearance'
  | 'notifications'
  | 'shortcuts'
  | 'keys'
  | 'machines'
  | 'folders'
  | 'claude'
  | 'agy'
  | 'openspec'
  | 'dictation'
  | 'automations'
  | 'agents'
  | 'trello'
  | 'github'
  | 'extension'
  | 'tokens'
  | 'about'
  | 'account';

export interface SettingsSection {
  id: SettingsSectionId;
  label: string;
}

/** A block of rows, with the title it shows above them, if any. */
export interface SettingsBlock {
  title: string | null;
  sections: SettingsSection[];
}

/** Every section, by topic: what the owner sees and touches first, then the machines, the services, the panel itself. */
export const SETTINGS_BLOCKS: SettingsBlock[] = [
  {
    title: null,
    sections: [
      { id: 'appearance', label: 'Apariencia' },
      { id: 'notifications', label: 'Notificaciones' },
      { id: 'shortcuts', label: 'Atajos' },
      { id: 'keys', label: 'Teclas' },
    ],
  },
  {
    title: null,
    sections: [
      { id: 'machines', label: 'Máquinas' },
      { id: 'folders', label: 'Carpetas' },
      { id: 'claude', label: 'Claude Code' },
      { id: 'agy', label: 'Antigravity' },
      { id: 'openspec', label: 'OpenSpec' },
      { id: 'dictation', label: 'Dictado' },
      { id: 'automations', label: 'Automatizaciones' },
      { id: 'agents', label: 'Mensajes entre agentes' },
    ],
  },
  {
    title: 'Conectores',
    sections: [
      { id: 'trello', label: 'Trello' },
      { id: 'github', label: 'GitHub' },
      { id: 'extension', label: 'Extensión' },
      { id: 'tokens', label: 'Tokens de acceso' },
    ],
  },
  {
    title: null,
    sections: [
      { id: 'about', label: 'Acerca de twb' },
      { id: 'account', label: 'Cuenta' },
    ],
  },
];

/** The blocks this login shows: «Cuenta» (its two-step verification and sessions) only with a password login. */
export function settingsBlocks(passwordLogin: boolean): SettingsBlock[] {
  return SETTINGS_BLOCKS.map((b) => ({ ...b, sections: b.sections.filter((s) => s.id !== 'account' || passwordLogin) })).filter((b) => b.sections.length > 0);
}

/** What a section's row sums up; null where the panel does not know it yet. */
export interface SectionFacts {
  /** This device's theme. */
  theme: 'dark' | 'light' | 'system';
  /** How many machines the hub has. */
  machines: number | null;
  /** Whether dictation is on for the hub. */
  dictation: boolean | null;
  /** Whether OpenSpec is on for the hub. */
  openspec: boolean | null;
  /** The running hub's version. */
  version: string | null;
  /** The last release found by the update check, if it is on. */
  latest: string | null;
  /** How many permissions «Mensajes entre agentes» lists: the rules between spaces and the orchestrators' teams. */
  agentRules: number | null;
}

const THEME_NAMES: Record<SectionFacts['theme'], string> = { dark: 'Oscuro', light: 'Claro', system: 'Sistema' };

/** The short value at the right of a section's row, or null for none. */
export function sectionValue(id: SettingsSectionId, facts: SectionFacts): string | null {
  switch (id) {
    case 'appearance':
      return THEME_NAMES[facts.theme];
    case 'machines':
      return facts.machines === null ? null : String(facts.machines);
    case 'agents':
      return facts.agentRules === null ? null : facts.agentRules === 0 ? 'Ninguna' : String(facts.agentRules);
    case 'openspec':
      return facts.openspec === null ? null : facts.openspec ? 'Activado' : 'Desactivado';
    case 'dictation':
      return facts.dictation === null ? null : facts.dictation ? 'Activado' : 'Desactivado';
    case 'about':
      if (!facts.version) return null;
      return facts.latest && newer(facts.latest, facts.version) ? `Nueva: ${facts.latest}` : facts.version;
    default:
      return null;
  }
}
