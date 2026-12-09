import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uploadName } from '../../shared/upload.js';

const uploadedAt = new Date('2026-10-17T19:05:12.345Z');

test('an uploaded file is named by the time, a tag and its own name, made safe for a shell and a prompt', () => {
  assert.equal(uploadName('captura.png', uploadedAt, '3fa2'), '20261017-190512-3fa2-captura.png');
  assert.equal(uploadName('C:\\Users\\me\\Informe final (v2).pdf', uploadedAt, '3fa2'), '20261017-190512-3fa2-Informe_final_v2_.pdf');
  assert.equal(uploadName('../../canción.mp3', uploadedAt, '3fa2'), '20261017-190512-3fa2-cancion.mp3');
  assert.equal(uploadName('.env', uploadedAt, '3fa2'), '20261017-190512-3fa2-env');
  assert.equal(uploadName(undefined, uploadedAt, '3fa2'), '20261017-190512-3fa2-fichero');
  assert.equal(uploadName(`${'a'.repeat(100)}.txt`, uploadedAt, '3fa2'), `20261017-190512-3fa2-${'a'.repeat(76)}.txt`);
});
