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
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|dist)/' },
    parser: 'swc',
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.json'],
    },
  },
};
