import { MASCOT_COLUMNS, MASCOT_ROWS, mascotLabel, mascotPose, type MascotState } from '../../../shared/mascots';
import type { PaneState } from '../../../shared/types';

// An agent's state drawn as its mascot (shared/mascots.ts): one inline SVG whose four frames the stylesheet
// shows in turn (.mascot-frame), so it moves with no timer, no render and no request.

/** The grid's columns, plus the one a mark may reach past them, and its rows from the top of a mark to the feet. */
const VIEW_BOX = `0 ${MASCOT_ROWS.top} ${MASCOT_COLUMNS + 1} ${MASCOT_ROWS.bottom - MASCOT_ROWS.top}`;

/**
 * The mascot of `agent` (Claude Code's Clawd when it is none or unknown) in a state, as an image named
 * «<agent>: <state>». Its size follows the text it sits in (`height` in `em`, see styles.css). The
 * mark (`?`, `!`, `✓`, `z`, the hammer) takes the text's colour, so it reads on both themes.
 */
export function Mascot({ agent, state }: { agent?: string | null; state: MascotState }) {
  const pose = mascotPose(agent, state);
  return (
    <svg class={`mascot mascot-${state}`} viewBox={VIEW_BOX} role="img" aria-label={mascotLabel(agent, state)} shape-rendering="crispEdges">
      {pose.frames.map((frame, i) => (
        <g key={i} class="mascot-frame" style={`--i:${i}`}>
          {[...frame.body, ...frame.eyes].map((r, j) => (
            <rect key={j} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />
          ))}
          <g fill="currentColor">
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
