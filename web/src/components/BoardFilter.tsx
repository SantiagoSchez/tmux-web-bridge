import { projectChoices, projectName, repoKey } from '../../../shared/board';
import { tasks } from '../state';
import { boardFilter } from '../taskBoard';
import { IconClose } from './icons';
import { Select } from './Select';

// What the «Agentes» board shows one of at a time (design D13): a project, chosen here, or a family,
// chosen on its cards. Either replaces the other.

/** A family's name: the window of the agent at its top, or as those it opened keep it. */
function familyName(root: string): string {
  const top = tasks.value.find((t) => t.id === root);
  return top?.window?.windowName ?? tasks.value.find((t) => t.parent?.task === root)?.parent!.windowName ?? top?.origin.title ?? '';
}

/** What the board is filtered to, in words; empty with no filter. */
export function filterName(): string {
  const filter = boardFilter.value;
  if (!filter) return '';
  return filter.kind === 'family' ? `Familia de ${familyName(filter.root)}` : projectName(filter.repo);
}

/** The header's choice of project, when the cards are of two or more, and the button that shows every card again. */
export function BoardFilterBar() {
  const filter = boardFilter.value;
  const repos = projectChoices(tasks.value);
  const choice = repos.length > 0;
  if (!choice && !filter) return null;
  return (
    <div class="tb-filter">
      {choice && (
        <Select
          class="text-input tb-project"
          name="Proyecto"
          // The choice of the filter's repository, which may now be listed under another spelling.
          value={(filter?.kind === 'project' && repos.find((repo) => repoKey(repo) === repoKey(filter.repo))) || ''}
          options={[{ value: '', label: 'Todos los proyectos' }, ...repos.map((repo) => ({ value: repo, label: projectName(repo) }))]}
          onChange={(repo) => (boardFilter.value = repo ? { kind: 'project', repo } : null)}
        />
      )}
      {filter && (
        <button type="button" class="btn btn-small tb-unfilter" aria-label={filter.kind === 'family' ? `${filterName()}: quitar el filtro` : undefined} onClick={() => (boardFilter.value = null)}>
          <span>{filter.kind === 'family' ? filterName() : 'Ver todo'}</span>
          <IconClose />
        </button>
      )}
    </div>
  );
}
