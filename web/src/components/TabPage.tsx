import type { ComponentChildren } from 'preact';

/**
 * A tab of the window as a page: a bar with its title, the line under it and its actions,
 * over a body that scrolls on its own (`fill`: a body that lays out its own scrolling, the explorer's).
 */
export function TabPage(props: { title: string; subtitle?: string; actions?: ComponentChildren; class?: string; fill?: boolean; children: ComponentChildren }) {
  const { title, subtitle, actions, fill, children } = props;
  return (
    <div class={`tab-page ${props.class ?? ''}`}>
      <div class="tab-page-head">
        <div class="tab-page-text">
          <h2>{title}</h2>
          {subtitle && <p class="dim small">{subtitle}</p>}
        </div>
        {actions && <div class="file-actions">{actions}</div>}
      </div>
      <div class={`tab-page-body ${fill ? 'fill' : ''}`}>{children}</div>
    </div>
  );
}
