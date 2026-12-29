import { linkRow, type TaskLinkItem } from '../../../shared/task-links';
import type { BoardTask } from '../../../shared/types';
import { IconCard, IconIssue, IconMessage, IconPullClosed, IconPullMerged, IconPullRequest } from './icons';

// The links of a task to its issue, card, email and pull requests, on its card and its detail.

/** A pull request's icon tells its state, which its name says too; one with no state known is drawn as open, without the colour. */
function LinkIcon({ kind, state }: Pick<TaskLinkItem, 'kind' | 'state'>) {
  if (kind === 'issue') return <IconIssue />;
  if (kind === 'card') return <IconCard />;
  if (kind === 'mail') return <IconMessage />;
  if (state === 'merged') return <IconPullMerged />;
  if (state === 'closed') return <IconPullClosed />;
  return <IconPullRequest />;
}

/** Nothing, and no room for it, when the task has no link. */
export function TaskLinks({ t }: { t: BoardTask }) {
  const links = linkRow(t);
  if (!links.length) return null;
  return (
    <ul class="tb-links">
      {links.map((l) => (
        <li key={l.url}>
          <a class={`tb-link ${l.kind} ${l.state ?? ''}`} href={l.url} target="_blank" rel="noopener noreferrer" aria-label={l.label} title={l.label}>
            <LinkIcon kind={l.kind} state={l.state} />
            <span>{l.text}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
