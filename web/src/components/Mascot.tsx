import { MASCOT_FRAMES, MASCOT_GRID, mascotLabel, mascotPose, mascotRestLabel, mascotRestPose, particleAt, type MascotState, type Particle, type Shape } from '../../../shared/mascots';
import type { PaneInfo, PaneState } from '../../../shared/types';
import { holdsAgent } from '../../../shared/vocabulary';
import { prefs } from '../prefs';
import { IconTerminal } from './icons';

// An agent's state drawn as its mascot (shared/mascots.ts): one inline SVG whose four frames the stylesheet
// shows in turn at the state's tempo (.mascot-frame, stepped), with the motion of the whole figure, the ring,
// the bubble and the particles in CSS too, so it moves with no timer, no render and no request. The poses say
// what is drawn; the stylesheet's keyframes (`mascot-*`) say how it moves, and are written out from the
// motions the poses hold (the figure's and the camera's are its own).

const VIEW_BOX = `0 0 ${MASCOT_GRID} ${MASCOT_GRID}`;

/** The theme's colour of each token the poses carry (see styles.css). */
const TOKEN_CLASS: Record<string, string> = { '@state': 'px-state', '@ink': 'px-ink', '@shadow': 'px-shadow', '@spark': 'px-spark', '@drop': 'px-drop', '@limb': 'px-limb' };

const Pixels = ({ shapes }: { shapes: readonly Shape[] }) => (
  <>
    {shapes.map((r, i) => (TOKEN_CLASS[r.fill] ? <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} class={TOKEN_CLASS[r.fill]} /> : <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />))}
  </>
);

/** A particle's own variables: where it starts, how far it goes, when in the cycle it starts. The kind's keyframes (`mascot-<kind>`) use them. */
const particleStyle = (p: Particle): string =>
  `--x:${p.x};--y:${p.y};--dx:${p.dx ?? 0};--dy:${p.dy ?? 0};--up:${p.up ?? 0};--slow:${p.slow};--delay:${p.delay};--shift:${p.t0 === undefined ? 0 : p.t0 - 0.5}`;

/** The states of a pane, and `rest`: the mascot standing awake (see `mascotRestPose`), for where no pane is in a state, as in the agent selector. */
export type MascotPoseName = MascotState | 'rest';

/** What each state shows with the mascots turned off (Ajustes › Apariencia): the emojis the panel and the kit drew before the mascots. */
const EMOJI: Record<MascotPoseName, string> = { question: '🙋', attention: '💬', done: '✅', busy: '🔨', idle: '🤖', rest: '🤖' };

/** A mascot's accessible name: its agent's, and its state's when it has one. */
const labelOf = (agent: string | null | undefined, state: MascotPoseName): string => (state === 'rest' ? mascotRestLabel(agent) : mascotLabel(agent, state));

/**
 * The mascot of `agent` (Claude Code's Clawd when it is none or unknown) in a state, as an image named
 * «<agent>: <state>», or, with the mascots off on this device (`prefs.mascots`), the state's emoji in the same
 * square box with the same name. Its box is a square whose side follows the text it sits in (`height` in `em`,
 * see styles.css). The bubble and the particles that take the state's colour use `--state-color`, which the
 * SVG's own `mascot-<state>` class sets as `.state-<state>` does, so it holds wherever the icon is drawn; the
 * body keeps the agent's colours, in the `palette` of the space it belongs to (1, the original ones, where it
 * belongs to none). The state `rest` is no pane's state: the mascot stands awake, named by its agent alone.
 * With `still` it shows the pose's still frame, as with reduced motion.
 */
export function Mascot({ agent, state, palette = 1, still = false }: { agent?: string | null; state: MascotPoseName; palette?: number; still?: boolean }) {
  if (!prefs.value.mascots)
    return (
      <span class={`mascot mascot-emoji mascot-${state}`} role="img" aria-label={labelOf(agent, state)}>
        <span class="mascot-glyph" aria-hidden="true">
          {EMOJI[state]}
        </span>
      </span>
    );
  const pose = state === 'rest' ? mascotRestPose(agent, palette) : mascotPose(agent, state, palette);
  // With reduced motion: the pose's still frame, and its particles where they are at its moment.
  const stillAt = (pose.still + 0.5) / MASCOT_FRAMES;
  // Keyed by what the pose is made of: when a pane changes state while it is on screen, Preact would keep this SVG
  // and its frames would run on the clock of the first mount while the particles and the bubble, whose animations
  // changed, started theirs at the change (the sparks flew with the hammer in the air). Another key mounts it anew,
  // so every motion of a pose starts together. The palette is not in the key: it only changes fills, which never
  // puts the frames out of step with the particles.
  return (
    <svg key={`${agent ?? ''}:${state}`} class={`mascot mascot-${state}${still ? ' mascot-frozen' : ''}`} viewBox={VIEW_BOX} style={`--d:${pose.tempo}ms`} role="img" aria-label={labelOf(agent, state)} shape-rendering="crispEdges">
      <g class="mascot-cam">
        {pose.ring && (
          <>
            <circle class="mascot-ring" cx="9" cy="12" r="6" />
            <circle class="mascot-ring mascot-ring-late" cx="9" cy="12" r="6" />
          </>
        )}
        <g class="mascot-fig">
          {pose.frames.map((frame, i) => (
            <g key={i} class={i === pose.still ? 'mascot-frame mascot-still' : 'mascot-frame'} style={`--i:${i}`}>
              <Pixels shapes={frame.body} />
              <Pixels shapes={frame.eyes} />
            </g>
          ))}
        </g>
        {pose.particles.map((p, i) => {
          const at = particleAt(p, stillAt);
          return (
            <g key={i}>
              <g class={`mascot-particle mascot-${p.kind}`} style={particleStyle(p)}>
                <Pixels shapes={p.shapes} />
              </g>
              {at.o > 0.3 && (
                <g class="mascot-fixed" transform={`translate(${at.x} ${at.y})`}>
                  <Pixels shapes={p.shapes} />
                </g>
              )}
            </g>
          );
        })}
      </g>
      {pose.bubble && (
        <g class="mascot-bubble" style={`transform-origin:${pose.bubble.origin.x}px ${pose.bubble.origin.y}px`}>
          <Pixels shapes={pose.bubble.shapes} />
        </g>
      )}
    </svg>
  );
}

/**
 * What the panel shows for a pane's, window's or space's state, where the hub's emoji used to be: the agent's
 * mascot for the five agent states, the hub's own `icon` (📡) for ssh, and nothing for no state.
 */
export function StateIcon({ agent, state, icon, palette }: { agent?: string | null; state: PaneState | null | undefined; icon: string; palette?: number }) {
  if (!state) return null;
  return state === 'ssh' ? <>{icon}</> : <Mascot agent={agent} state={state} palette={palette} />;
}

/**
 * A window's icon: its state's (`StateIcon`), or, in no state and with no agent in any of its `panes`, a
 * still terminal in a mascot's box. An agent with no state yet draws nothing, rather than a terminal
 * that would turn into its mascot a moment later.
 */
export function WindowIcon({ panes, ...drawn }: Parameters<typeof StateIcon>[0] & { panes: readonly PaneInfo[] }) {
  if (drawn.state) return <StateIcon {...drawn} />;
  if (holdsAgent(panes)) return null;
  return (
    <span class="mascot mascot-terminal" role="img" aria-label="Terminal">
      <IconTerminal />
    </span>
  );
}
