import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addPhrase, beginDictation, editDictated, finishDictation, movedCaret, movedSelection, textAround, type Dictated } from '../../shared/prompt-dictation.js';

/** What the field holds, with what was dictated between brackets. */
const marked = (d: Dictated) => `${d.text.slice(0, d.start)}[${d.text.slice(d.start, d.end)}]${d.text.slice(d.end)}`;

/** A dictation begun at `|`, or on a field never focused when there is none, with these phrases in. */
function dictate(field: string, ...phrases: string[]): Dictated {
  const at = field.indexOf('|');
  return phrases.reduce(addPhrase, beginDictation(field.replace('|', ''), at < 0 ? null : at));
}

describe('prompt dictation: where the phrases go', () => {
  it('puts a phrase at the cursor, apart from the text beside it', () => {
    const d = dictate('Arregla el login.| Haz un commit.', 'añade un test');

    assert.equal(d.text, 'Arregla el login. añade un test Haz un commit.');
  });

  it('puts it after the text of a field never focused', () => {
    assert.equal(dictate('Revisa el issue.', 'empieza por el servidor').text, 'Revisa el issue. empieza por el servidor');
  });

  it('adds a space on each side only where there is none, and none at the edges of the field or beside a line break', () => {
    assert.equal(marked(dictate('|', 'hola')), '[hola]');
    assert.equal(marked(dictate('ab|cd', 'hola')), 'ab [hola] cd');
    assert.equal(marked(dictate('ab |cd', 'hola')), 'ab [hola] cd');
    assert.equal(marked(dictate('ab\n|\ncd', 'hola')), 'ab\n[hola]\ncd');
    assert.equal(marked(dictate('|cd', 'hola')), '[hola] cd');
  });

  it('puts each phrase after the one before, and all of them are what was dictated', () => {
    const d = dictate('Arregla el login.| Haz un commit.', 'añade un test', 'y pásalo');

    assert.equal(marked(d), 'Arregla el login. [añade un test y pásalo] Haz un commit.');
  });

  it('leaves the field as it is for an empty phrase', () => {
    assert.equal(marked(dictate('ab|cd', '  ')), 'ab[]cd');
  });
});

describe('prompt dictation: what is written meanwhile', () => {
  const heard = () => dictate('Antes.| Después.', 'lo dictado');

  it('moves what was dictated when the owner writes before it', () => {
    const d = editDictated(heard(), 'Ojo: Antes. lo dictado Después.');

    assert.equal(marked(d), 'Ojo: Antes. [lo dictado] Después.');
    assert.equal(d.touched, false);
    assert.equal(addPhrase(d, 'y más').text, 'Ojo: Antes. lo dictado y más Después.');
  });

  it('keeps what was dictated where it is when the owner writes after it', () => {
    const d = editDictated(heard(), 'Antes. lo dictado Después. Y un commit.');

    assert.equal(marked(d), 'Antes. [lo dictado] Después. Y un commit.');
    assert.equal(d.touched, false);
  });

  it('says that what was dictated was changed, and goes on after it', () => {
    for (const [changed, next] of [
      ['Antes. lo  dictado Después.', 'Antes. lo  dictado y más Después.'],
      ['Antes. lo dictad Después.', 'Antes. lo dictad y más Después.'],
      ['Antes. Después.', 'Antes. y más Después.'],
      ['Nada', 'Nada y más'],
    ]) {
      const d = editDictated(heard(), changed);

      assert.equal(d.touched, true, changed);
      assert.equal(addPhrase(d, 'y más').text, next);
    }
  });

  it('stays changed when the owner writes elsewhere afterwards', () => {
    const d = editDictated(editDictated(heard(), 'Antes. lo dicho Después.'), 'Ojo: Antes. lo dicho Después.');

    assert.equal(d.touched, true);
  });

  it('takes a repeated character at an edge as written beside what was dictated, not in it', () => {
    const before = editDictated(dictate('|', 'hola'), 'hhola');
    const after = editDictated(dictate('|', 'sí'), 'síí');
    const both = editDictated(dictate('|', 'aa'), 'aaa');
    const erased = editDictated(dictate('ya |', 'ya'), 'ya');

    assert.deepEqual([before, after, both, erased].map(marked), ['h[hola]', '[sí]í', '[aa]a', '[ya]']);
    assert.deepEqual([before, after, both, erased].map((d) => d.touched), [false, false, false, false]);
  });

  it('puts the first phrase after what the owner writes at the cursor before it arrives', () => {
    const d = addPhrase(editDictated(dictate('ab| cd'), 'abX cd'), 'hola');

    assert.equal(marked(d), 'abX [hola] cd');
    assert.equal(d.touched, false);
  });

  it('does not count a change made before the first phrase as one of what was dictated', () => {
    const emptied = editDictated(dictate('Arregla el |login.'), '');
    const done = finishDictation(addPhrase(emptied, 'uno dos tres cuatro cinco seis'), 'Uno y seis.');

    assert.equal(emptied.touched, false);
    assert.equal(done.text, 'Uno y seis.');
    // Once changed it stays so, also with the phrases erased.
    assert.equal(editDictated(editDictated(dictate('a| b', 'uno'), 'a b'), '').touched, true);
  });

  it('puts the phrases after a text that fills the field late', () => {
    const d = addPhrase(editDictated(dictate(''), 'El texto de la tarea.'), 'sigue');

    assert.equal(marked(d), 'El texto de la tarea. [sigue]');
  });
});

describe('prompt dictation: the cleaned text', () => {
  it('replaces what was dictated and nothing else', () => {
    const d = finishDictation(dictate('Arregla el login.|', 'eh pues añade, no, espera, quita el test'), 'Quita el test.');

    assert.equal(d.text, 'Arregla el login. Quita el test.');
    assert.equal(finishDictation(dictate('A.| Z.', 'uno', 'dos'), 'Uno y dos.').text, 'A. Uno y dos. Z.');
    assert.equal(finishDictation(editDictated(editDictated(dictate('|', 'uno'), 'Ojo: uno'), 'Ojo: uno, y ya'), ' Uno. ').text, 'Ojo: Uno., y ya');
  });

  it('leaves the phrases when the owner changed them, or when there is no clean text', () => {
    const changed = editDictated(dictate('|', 'uno dos'), 'uno tres');

    assert.equal(finishDictation(changed, 'Uno y dos.').text, 'uno tres');
    assert.equal(finishDictation(dictate('|', 'uno dos'), '').text, 'uno dos');
    assert.equal(finishDictation(dictate('|', 'uno dos'), null).text, 'uno dos');
  });

  it('adds the clean text where the dictation was when no phrase came before it', () => {
    assert.equal(finishDictation(dictate('ab|cd'), 'Hola.').text, 'ab Hola. cd');
  });
});

describe('prompt dictation: the cursor and the context', () => {
  it('keeps the cursor where the owner has it, and moves it with the text when it was at the end of what was dictated', () => {
    const empty = dictate('Antes.| Después.');
    const one = addPhrase(empty, 'uno');
    const clean = finishDictation(one, 'Uno, muy limpio.');

    assert.equal(movedCaret(empty, one, 6), one.end);
    assert.equal(movedCaret(empty, one, 2), 2);
    assert.equal(movedCaret(empty, one, empty.text.length), one.text.length);
    assert.equal(movedCaret(one, clean, one.end), clean.end);
    assert.equal(movedCaret(one, clean, one.start), one.start);
    assert.equal(movedCaret(one, clean, one.text.length), clean.text.length);
  });

  it('keeps a cursor inside the replaced phrases inside the clean text', () => {
    const d = dictate('|', 'una frase muy larga');

    assert.equal(movedCaret(d, finishDictation(d, 'Corta.'), 12), 6);
  });

  /** The text selected in `after`, with `text` selected in `before`. */
  const kept = (before: Dictated, after: Dictated, text: string, clean = false) => {
    const start = before.text.indexOf(text);
    const now = movedSelection(before, after, { start, end: start + text.length }, clean);
    return after.text.slice(now.start, now.end);
  };

  it('keeps in a selection the text it had when a phrase goes in, and lets none of the phrase in', () => {
    const empty = dictate('Arregla el login.|');
    const one = addPhrase(empty, 'y los tests');
    const middle = dictate('Antes.| Después.', 'uno');
    const more = addPhrase(middle, 'dos');

    assert.equal(kept(empty, one, 'el login.'), 'el login.');
    assert.equal(kept(one, addPhrase(one, 'ya'), 'y los tests'), 'y los tests');
    assert.equal(kept(middle, more, 'Antes. uno'), 'Antes. uno');
    assert.equal(kept(middle, more, ' Después.'), ' Después.');
    // A phrase in the middle of a selection: it keeps what it had before it.
    assert.equal(kept(middle, more, 'uno Después'), 'uno');
  });

  it('keeps a selection off any clean text, also one that only adds to what was dictated, unless it held all it replaces', () => {
    const d = dictate('Antes.| Después.', 'eh quita el test');
    for (const clean of ['Quita, por favor, el último test.', 'Quita.', 'eh quita el test.']) {
      const done = finishDictation(d, clean);

      assert.equal(kept(d, done, 'Antes.', true), 'Antes.', clean);
      assert.equal(kept(d, done, 'Después.', true), 'Después.', clean);
      assert.equal(kept(d, done, 'eh quita el test', true), clean);
      assert.equal(kept(d, done, d.text, true), done.text);
      assert.equal(kept(d, done, 'tes. eh quita', true), 'tes. ', clean);
      assert.equal(kept(d, done, 'el test Desp', true), ' Desp', clean);
      // Nothing of what it had is left: a cursor after the clean text.
      const inside = d.text.indexOf('quita');
      assert.deepEqual(movedSelection(d, done, { start: inside, end: inside + 5 }, true), { start: done.end, end: done.end }, clean);
    }
  });

  it('moves a cursor as a cursor', () => {
    const empty = dictate('Antes.| Después.');
    const one = addPhrase(empty, 'uno');

    assert.deepEqual(movedSelection(empty, one, { start: 6, end: 6 }, false), { start: one.end, end: one.end });
  });

  it('gives the text of the field without what was dictated, to spell names as it does', () => {
    assert.equal(textAround(dictate('En my-app.| Y en shop.', 'revisa')), 'En my-app.  Y en shop.');
  });
});
