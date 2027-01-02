// Boundaries between the layers: each one may import shared/, and none imports another
// layer's code. Run by the "boundaries" check of .claude/ka.json.
const LAYERS = ['server', 'web', 'browser-extension', 'stream-deck-plugin'];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    ...LAYERS.map((layer) => ({
      name: `${layer}-imports-another-layer`,
      comment: `${layer}/ may import shared/ and its own modules, never the code of another layer.`,
      severity: 'error',
      from: { path: `^${layer}/` },
      to: { path: `^(${LAYERS.filter((other) => other !== layer).join('|')})/` },
    })),
    {
      name: 'shared-imports-a-layer',
      comment: 'shared/ holds what the layers share, so it imports none of them.',
      severity: 'error',
      from: { path: '^shared/' },
      to: { path: `^(${LAYERS.join('|')})/` },
    },
    {
      name: 'launch-dialog-reaches-the-panel-session-or-storage',
      comment:
        "The dialog's page (web/launch-dialog.html) has no session and stores nothing, and its one connection is a dictation's socket, opened with the permit its client hands over: nothing it imports, through any chain, may reach the panel's modules that have a session or storage.",
      severity: 'error',
      from: { path: '^web/src/launch-dialog/' },
      to: { path: '^web/src/(api|ws|auth|router|notices|prefsStore)\\.ts$', reachable: true },
    },
    {
      name: 'voice-library-outside-the-voice-process',
      comment: 'Only server/src/speech-worker.ts loads sherpa-onnx: in the hub, its memory makes every command the hub starts slow.',
      severity: 'error',
      from: { pathNot: '^server/src/speech-worker\\.ts$' },
      to: { path: '(^|/)sherpa-onnx-node(/|$)' },
    },
    {
      name: 'voice-process-imported',
      comment: 'server/src/speech-worker.ts is a process of its own, forked by speech-process.ts: importing it loads the voice library in the importer.',
      severity: 'error',
      from: {},
      to: { path: '^server/src/speech-worker\\.ts$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Packages stay in the graph, so a rule can name one; doNotFollow keeps the tool from reading inside.
    exclude: { path: '(^|/)dist/' },
    parser: 'swc',
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.json'],
    },
  },
};
