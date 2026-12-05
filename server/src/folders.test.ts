import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withoutFolder } from '../../shared/folders.js';
import type { SavedFolder } from '../../shared/types.js';

const shop: SavedFolder = { name: 'shop', path: '/home/me/shop' };
const projects: SavedFolder = { name: 'proyectos', path: '/home/me/proyectos', subfolders: true };
const dotfiles: SavedFolder = { name: 'dotfiles', path: '/home/me/dotfiles' };

test('removing a folder drops its entry and keeps the others in order', () => {
  assert.deepEqual(withoutFolder([shop, projects, dotfiles], '/home/me/proyectos', true), [shop, dotfiles]);
  assert.deepEqual(withoutFolder([shop, projects, dotfiles], '/home/me/dotfiles', false), [shop, projects]);
});

test('a path added on its own and with its subfolders: only the entry asked for goes', () => {
  const alone: SavedFolder = { name: 'proyectos-solo', path: '/home/me/proyectos' };
  assert.deepEqual(withoutFolder([projects, alone], '/home/me/proyectos', false), [projects]);
  assert.deepEqual(withoutFolder([projects, alone], '/home/me/proyectos', true), [alone]);
});

test('a folder no longer in the list gives null', () => {
  assert.equal(withoutFolder([shop, dotfiles], '/home/me/proyectos', true), null);
  assert.equal(withoutFolder([shop, projects], '/home/me/proyectos', false), null);
  assert.equal(withoutFolder([], '/home/me/shop', false), null);
});
