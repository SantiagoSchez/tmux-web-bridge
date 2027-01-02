// Preloaded by startHub's `voice`: a dictation with no model. The voice process is faked at the edge
// of Dictation: ready at once, downloading nothing, and hearing a phrase in each block of audio,
// named after its first sample.

import { Dictation } from '../dictation.js';

Object.defineProperty(Dictation.prototype, 'info', { get: () => ({ state: 'ready', llm: 'unset' }) });
Dictation.prototype.setEnabled = () => {};
Dictation.prototype.openSpeech = ({ phrase }) => ({
  audio: (pcm) => phrase(`oído ${pcm[0]}`),
  stop: async () => {},
  close: () => {},
});
