import fs from 'fs';
import path from 'path';
import os from 'os';

export const CONFIG_DIR = path.join(os.homedir(), '.nps');
export const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

export function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function saveConfig(config) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function patchConfig(patch) {
  const config = loadConfig();
  saveConfig({ ...config, ...patch });
  return config;
}

export function getConfiguredPort(dir) {
  const config = loadConfig();
  const map = config.ports || {};
  return map[dir] ?? null;
}

export function setConfiguredPort(dir, port) {
  const config = loadConfig();
  saveConfig({ ...config, ports: { ...(config.ports || {}), [dir]: port } });
}

const UI_OPTIONS = new Set(['web', 'tui']);

export function getDefaultUi() {
  const ui = loadConfig().defaultUi;
  return UI_OPTIONS.has(ui) ? ui : 'web';
}

export function setDefaultUi(ui) {
  if (!UI_OPTIONS.has(ui)) return null;
  patchConfig({ defaultUi: ui });
  return ui;
}
