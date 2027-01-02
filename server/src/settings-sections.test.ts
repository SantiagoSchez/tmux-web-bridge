import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sectionValue, settingsBlocks, type SectionFacts } from '../../shared/settings-sections.js';

const ids = (password: boolean) => settingsBlocks(password).map((b) => b.sections.map((s) => s.id));

test('without a password login the settings have no account section and no empty block', () => {
  const blocks = settingsBlocks(false);
  assert.ok(!ids(false).flat().includes('account'));
  assert.ok(blocks.every((b) => b.sections.length > 0));
  assert.deepEqual(ids(false).at(-1), ['about']);
});

test('with a password login the account section is the last one', () => {
  assert.deepEqual(ids(true).at(-1), ['about', 'account']);
});

test('the agent messages section follows the dictation, in the second block, and the automations have none', () => {
  assert.deepEqual(ids(false)[1], ['machines', 'folders', 'claude', 'agy', 'openspec', 'dictation', 'agents']);
  assert.equal(settingsBlocks(false)[1].sections.at(-1)?.label, 'Mensajes entre agentes');
});

test('«Antigravity» is the section right after «Claude Code»', () => {
  const second = settingsBlocks(false)[1].sections;
  const claude = second.findIndex((s) => s.id === 'claude');
  assert.deepEqual(second[claude + 1], { id: 'agy', label: 'Antigravity' });
});

test('the connectors block ends with «Tokens de acceso», after the extension, and no section is the status route', () => {
  const connectors = settingsBlocks(false).find((b) => b.title === 'Conectores')?.sections;
  assert.deepEqual(connectors, [
    { id: 'trello', label: 'Trello' },
    { id: 'github', label: 'GitHub' },
    { id: 'extension', label: 'Extensión' },
    { id: 'tokens', label: 'Tokens de acceso' },
  ]);
  const all = settingsBlocks(true).flatMap((b) => b.sections);
  assert.ok(!all.some((s) => (s.id as string) === 'status' || s.label === 'Ruta de estado'));
});

test('«OpenSpec» sits in the second block between «Antigravity» and «Dictado»', () => {
  const second = settingsBlocks(false)[1].sections;
  const agy = second.findIndex((s) => s.id === 'agy');
  assert.deepEqual(second[agy + 1], { id: 'openspec', label: 'OpenSpec' });
  assert.equal(second[agy + 2].id, 'dictation');
});

const facts: SectionFacts = { theme: 'dark', machines: 3, dictation: true, openspec: true, version: '1.42.2', latest: null, agentRules: 2 };

test('the appearance row shows the theme', () => {
  assert.equal(sectionValue('appearance', facts), 'Oscuro');
  assert.equal(sectionValue('appearance', { ...facts, theme: 'light' }), 'Claro');
  assert.equal(sectionValue('appearance', { ...facts, theme: 'system' }), 'Sistema');
});

test('the machines row shows how many machines the hub has, once known', () => {
  assert.equal(sectionValue('machines', facts), '3');
  assert.equal(sectionValue('machines', { ...facts, machines: 0 }), '0');
  assert.equal(sectionValue('machines', { ...facts, machines: null }), null);
});

test('the dictation row says whether dictation is on, once known', () => {
  assert.equal(sectionValue('dictation', facts), 'Activado');
  assert.equal(sectionValue('dictation', { ...facts, dictation: false }), 'Desactivado');
  assert.equal(sectionValue('dictation', { ...facts, dictation: null }), null);
});

test('the OpenSpec row says whether OpenSpec is on, once known', () => {
  assert.equal(sectionValue('openspec', facts), 'Activado');
  assert.equal(sectionValue('openspec', { ...facts, openspec: false }), 'Desactivado');
  assert.equal(sectionValue('openspec', { ...facts, openspec: null }), null);
});

test("the about row shows the hub's version, or the newer release", () => {
  assert.equal(sectionValue('about', facts), '1.42.2');
  assert.equal(sectionValue('about', { ...facts, latest: '1.43.0' }), 'Nueva: 1.43.0');
  assert.equal(sectionValue('about', { ...facts, latest: '1.42.2' }), '1.42.2');
  assert.equal(sectionValue('about', { ...facts, latest: '1.41.0' }), '1.42.2');
  assert.equal(sectionValue('about', { ...facts, version: null }), null);
});

test('the agent messages row shows how many space rules there are, once known', () => {
  assert.equal(sectionValue('agents', facts), '2');
  assert.equal(sectionValue('agents', { ...facts, agentRules: 1 }), '1');
  assert.equal(sectionValue('agents', { ...facts, agentRules: 0 }), 'Ninguna');
  assert.equal(sectionValue('agents', { ...facts, agentRules: null }), null);
});

test('a section with nothing to sum up shows no value', () => {
  assert.equal(sectionValue('notifications', facts), null);
  assert.equal(sectionValue('claude', facts), null);
});
