import { MASCOT_COLUMNS, MASCOT_ROWS, mascotLabel, mascotPose, type MascotState } from '../../../shared/mascots';
import type { PaneState } from '../../../shared/types';
import { prefs } from '../prefs';

// An agent's state drawn as its mascot (shared/mascots.ts): one inline SVG whose four frames the stylesheet
// shows in turn (.mascot-frame), so it moves with no timer, no render and no request.

/**
 * The drawing's box: a square whose side is the grid's columns plus the one a mark may reach past them (17), or
 * its rows from the top of a mark to the feet (14) when those are more, with the drawing centred in it, so that
 * the mascot takes a square space wherever the panel puts it.
 */
const COLS = MASCOT_COLUMNS + 1;
const ROWS = MASCOT_ROWS.bottom - MASCOT_ROWS.top;
const SIDE = Math.max(COLS, ROWS);
const VIEW_BOX = `${-(SIDE - COLS) / 2} ${MASCOT_ROWS.top - (SIDE - ROWS) / 2} ${SIDE} ${SIDE}`;

/** What each state shows with the mascots turned off (Ajustes › Apariencia): the emojis the panel and the kit drew before the mascots. */
const EMOJI: Record<MascotState, string> = { question: '🙋', attention: '💬', done: '✅', busy: '🔨', idle: '🤖' };

/**
 * The mascot of `agent` (Claude Code's Clawd when it is none or unknown) in a state, as an image named
 * «<agent>: <state>», or, with the mascots off on this device (`prefs.mascots`), the state's emoji in the same
 * square box with the same name. Its box is a square whose side follows the text it sits in (`height` in `em`,
 * see styles.css). The mark (`?`, `!`, `✓`, `z`, the hammer) takes the state's colour (`--state-color`, which the
 * SVG's own `mascot-<state>` class sets as `.state-<state>` does, so it holds wherever the icon is drawn); the
 * body keeps the agent's colours.
 */
export function Mascot({ agent, state }: { agent?: string | null; state: MascotState }) {
  if (!prefs.value.mascots)
    return (
      <span class={`mascot mascot-emoji mascot-${state}`} role="img" aria-label={mascotLabel(agent, state)}>
        <span class="mascot-glyph" aria-hidden="true">
          {EMOJI[state]}
        </span>
      </span>
    );
  const pose = mascotPose(agent, state);
  return (
    <svg class={`mascot mascot-${state}`} viewBox={VIEW_BOX} role="img" aria-label={mascotLabel(agent, state)} shape-rendering="crispEdges">
      {pose.frames.map((frame, i) => (
        <g key={i} class="mascot-frame" style={`--i:${i}`}>
          {[...frame.body, ...frame.eyes].map((r, j) => (
            <rect key={j} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />
          ))}
          <g class="mascot-mark">
            {frame.mark.map((r, j) => (
              <rect key={j} x={r.x} y={r.y} width={r.w} height={r.h} />
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}

/**
 * What the panel shows for a pane's, window's or space's state, where the hub's emoji used to be: the agent's
 * mascot for the five agent states, the hub's own `icon` (📡) for ssh, and nothing for no state.
 */
export function StateIcon({ agent, state, icon }: { agent?: string | null; state: PaneState | null | undefined; icon: string }) {
  if (!state) return null;
  return state === 'ssh' ? <>{icon}</> : <Mascot agent={agent} state={state} />;
}
