// The dictation's microphone capture (web/src/dictation.ts): hands every block of samples the
// microphone gives, at the device's own rate, to the page, which downsamples them to 16 kHz and
// sends them to the hub. Plain JavaScript served as is, like sw.js: an AudioWorklet loads a URL.
class DictationCapture extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    // A copy: the audio thread reuses the block it lends.
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}

registerProcessor('dictation-capture', DictationCapture);
