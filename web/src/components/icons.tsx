// Minimal stroke icons (24px grid, currentColor).
import type { JSX } from 'preact';
import { fileType, type FileType } from '../../../shared/file-types';

function Svg({ children, size = 20 }: { children: JSX.Element | JSX.Element[]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** The search: the magnifier of the list's top bar and of the window's «⋯». */
export const IconSearch = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <path d="M16.2 16.2 21 21" />
  </Svg>
);
export const IconUsers = () => (
  <Svg>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
    <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.4c1.9.8 3 2.9 3 5.6" />
  </Svg>
);
export const IconGear = () => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Svg>
);
export const IconGrid = () => (
  <Svg>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
  </Svg>
);
export const IconBack = () => (
  <Svg size={22}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const IconMore = () => (
  <Svg>
    <circle cx="5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="19" cy="12" r="1.2" fill="currentColor" />
  </Svg>
);
/** Down to the very end: a double chevron, apart from the page up arrow above it. */
export const IconEnd = () => (
  <Svg>
    <path d="M6 6l6 6 6-6M6 13l6 6 6-6" />
  </Svg>
);
export const IconPageUp = () => (
  <Svg>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Svg>
);
export const IconPageDown = () => (
  <Svg>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </Svg>
);
export const IconPlus = () => (
  <Svg size={18}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
/** «Automatizaciones»: an alarm clock (face and hands, two bells on top, two feet). */
export const IconScheduled = () => (
  <Svg size={18}>
    <circle cx="12" cy="13" r="7" />
    <path d="M12 9.5V13l2.5 1.5M3.5 7.5a3.5 3.5 0 0 1 4-4M20.5 7.5a3.5 3.5 0 0 0-4-4M7.2 18.6 5.5 21M16.8 18.6l1.7 2.4" />
  </Svg>
);
/** The top bar's bell: push notifications go out. */
export const IconBell = () => (
  <Svg>
    <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 21a2 2 0 0 0 4 0" />
  </Svg>
);
/** An envelope: the messages between agents. */
export const IconMessage = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
  </Svg>
);
/** The bell crossed out: push notifications are muted. */
export const IconBellOff = () => (
  <Svg>
    <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 21a2 2 0 0 0 4 0M3 3l18 18" />
  </Svg>
);
/** A narrow chevron: more of what the button beside it does. */
export const IconChevronDown = () => (
  <Svg size={16}>
    <path d="M6 9l6 6 6-6" />
  </Svg>
);
/** Two ticks, one over the other, as what a chat has read: «Marcar como leída» on a card of «Agentes». */
export const IconCheckDouble = () => (
  <Svg>
    <path d="M18 6 7 17l-5-5" />
    <path d="m22 10-7.5 7.5L13 16" />
  </Svg>
);
/** An eye struck through: hide (a board or a repository of the explorer of «Agentes»). */
export const IconEyeOff = () => (
  <Svg size={16}>
    <path d="M10.6 5.1A9.9 9.9 0 0 1 12 5c5 0 9 4.5 10 7a14 14 0 0 1-2.6 3.6M6.6 6.6C4.3 8 2.7 10.2 2 12c1 2.5 5 7 10 7 1.9 0 3.6-.6 5.1-1.5" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    <path d="M3 3l18 18" />
  </Svg>
);
/** Two arrows apart: open a card or an issue whole (the explorer of «Agentes»). */
export const IconExpand = () => (
  <Svg size={16}>
    <path d="M14 4h6v6M10 20H4v-6" />
    <path d="M20 4l-7 7M4 20l7-7" />
  </Svg>
);
export const IconClose = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
export const IconCheck = () => (
  <Svg size={18}>
    <path d="M4.5 12.5l5 5 10-11" />
  </Svg>
);
/** «Permitir siempre»: a shield with a tick. */
export const IconShieldCheck = () => (
  <Svg size={18}>
    <path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.1-7.5 9.5-4.4-1.4-7.5-4.9-7.5-9.5V6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </Svg>
);
/** A handle to drag a row by. */
export const IconGrip = () => (
  <Svg>
    <circle cx="9" cy="6" r="1" />
    <circle cx="15" cy="6" r="1" />
    <circle cx="9" cy="12" r="1" />
    <circle cx="15" cy="12" r="1" />
    <circle cx="9" cy="18" r="1" />
    <circle cx="15" cy="18" r="1" />
  </Svg>
);
/** A family of agents: one above, and those it opened under it. */
export const IconFamily = () => (
  <Svg size={14}>
    <rect x="3" y="3" width="8" height="6" rx="1.5" />
    <rect x="13" y="15" width="8" height="6" rx="1.5" />
    <path d="M7 9v7a2 2 0 0 0 2 2h4" />
  </Svg>
);
/** «Separar»: a link broken in two. */
export const IconSeparate = () => (
  <Svg>
    <path d="M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 0 10h-2M12 3v3M12 18v3" />
  </Svg>
);
/** A git branch, as in the detailed list of spaces. */
export const IconBranch = () => (
  <Svg size={13}>
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="6" r="2.5" />
    <path d="M6 3v12.5M18 8.5a9 9 0 0 1-9 9" />
  </Svg>
);
/** A git worktree: a folder with a branch in it. */
export const IconWorktree = () => (
  <Svg size={13}>
    <path d="M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.7.9l.8 1.2a2 2 0 0 0 1.7.9H20a2 2 0 0 1 2 2v4" />
    <circle cx="14" cy="13" r="1.8" />
    <circle cx="20" cy="18" r="1.8" />
    <path d="M14 15v6M18.2 18H17a3 3 0 0 1-3-3" />
  </Svg>
);
/**
 * A robot's head, with its antenna, ears and eyes: the «Agentes» board. The classes are what the
 * button of the top bar moves (styles.css); the glow of the antenna's ball shows nowhere else.
 */
export const IconAgents = () => (
  <Svg>
    <rect x="5" y="8" width="14" height="12" rx="4" />
    <path d="M12 8V5M2 13v3M22 13v3" />
    <circle class="robot-lamp" cx="12" cy="4" r="3.5" fill="currentColor" stroke="none" opacity="0" />
    <circle cx="12" cy="4" r="1" />
    <circle class="robot-eye" cx="9.3" cy="14" r="0.6" fill="currentColor" />
    <circle class="robot-eye" cx="14.7" cy="14" r="0.6" fill="currentColor" />
  </Svg>
);
/** A kanban board: the Trello drawer. */
export const IconBoard = () => (
  <Svg>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
    <path d="M8 7.5v8M12 7.5v4M16 7.5v6" />
  </Svg>
);
/** A pulse line: the activity. */
export const IconActivity = () => (
  <Svg>
    <path d="M3 12h4l3-8 4 16 3-8h4" />
  </Svg>
);
/** Two arrows in a circle: read or load again. */
export const IconReload = () => (
  <Svg>
    <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
    <path d="M4 3.5V8h4.5" />
    <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
    <path d="M20 20.5V16h-4.5" />
  </Svg>
);
export const IconFileDiff = () => (
  <Svg>
    <path d="M14.5 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7.5z" />
    <path d="M14 2.5v5.5h5.5" />
    <path d="M9.5 11.5h5M12 9v5M9.5 17.5h5" />
  </Svg>
);
export const IconFolder = () => (
  <Svg>
    <path d="M3 6.5a2 2 0 0 1 2-2h4.2l2 2.5H19a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Svg>
);
/** «Abrir carpeta» of a row of «Archivos»: a folder with an arrow leaving it, to the file manager. */
export const IconReveal = () => (
  <Svg>
    <path d="M21 12.5v4.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h4.2l2 2.5H13" />
    <path d="M13.5 13.5 21 6M16 5.5h5.5V11" />
  </Svg>
);
/** A crosshair: back to the project's own folder in the tree of «Archivos». */
export const IconLocate = () => (
  <Svg>
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="1.6" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
  </Svg>
);
export const IconSidebar = () => (
  <Svg>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M9 4v16" />
  </Svg>
);
/** The «Notas» tab: three dots in the blue, green and orange of the scratchpads (PADS in Scratchpads.tsx). */
export const IconNotes = () => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6.5" cy="7.5" r="4.5" fill="var(--blue)" />
    <circle cx="17.5" cy="7.5" r="4.5" fill="var(--green)" />
    <circle cx="12" cy="17" r="4.5" fill="var(--peach)" />
  </svg>
);
/** The «Archivos» tab: a folder with two files hanging from it. */
export const IconFileTree = () => (
  <Svg>
    <path d="M3 4.5a1.5 1.5 0 0 1 1.5-1.5h3l1.5 2h4.5a1.5 1.5 0 0 1 1.5 1.5V8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 3 8z" />
    <path d="M6 9.5v9a1.5 1.5 0 0 0 1.5 1.5H11M6 13.5h5" />
    <rect x="13" y="11.5" width="8" height="4" rx="1.2" />
    <rect x="13" y="18" width="8" height="4" rx="1.2" />
  </Svg>
);
/** «Nuevo fichero»: a page with a plus. */
export const IconNewFile = () => (
  <Svg>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M12 11v6M9 14h6" />
  </Svg>
);
/** A terminal: a prompt and a cursor in a screen. The window's own tab, «tmux». */
export const IconTerminal = () => (
  <Svg>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 9l3 3-3 3M13 15h4" />
  </Svg>
);
/** «Ajustar líneas»: a line that runs to the edge and comes back under itself. */
export const IconWrap = () => (
  <Svg>
    <path d="M4 6h16M4 12h13a3 3 0 0 1 0 6h-4M4 18h5" />
    <path d="M15 16l-2 2 2 2" />
  </Svg>
);
/** A chevron pointing right, turned down by CSS while what it opens is open. */
export const IconChevronRight = () => (
  <Svg size={14}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);
/** The sidebar on the right (the scratchpads). */
export const IconSidebarRight = () => (
  <Svg>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M15 4v16" />
  </Svg>
);
/** Into the terminal: an arrow onto a prompt line. */
export const IconPaste = () => (
  <Svg size={18}>
    <path d="M4 12h11M11 7.5l4.5 4.5-4.5 4.5" />
    <path d="M20 5v14" />
  </Svg>
);
export const IconPin = () => (
  <Svg size={18}>
    <path d="M9 3.5h6M10 3.5v6.2l-3 3.3h10l-3-3.3V3.5M12 13v7.5" />
  </Svg>
);
export const IconTrash = () => (
  <Svg size={18}>
    <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
  </Svg>
);

// The board's actions (taskActions.tsx).

/** «Limpiar»: a broom, since the bin is «Quitar». */
export const IconBroom = () => (
  <Svg size={18}>
    <path d="M20 4l-7 7M9.5 9.5l5 5L9 21c-3.2-.6-5.4-2.8-6-6zM6.5 14.5 10 18" />
  </Svg>
);

/** «Ejecutar ya». */
export const IconPlay = () => (
  <Svg size={18}>
    <path d="M7 4.5v15l12-7.5z" />
  </Svg>
);
/** «A la cola»: a list with one more at its end. */
export const IconQueue = () => (
  <Svg size={18}>
    <path d="M4 6h16M4 12h10M4 18h7M18 14v7M14.5 17.5h7" />
  </Svg>
);
export const IconSend = () => (
  <Svg size={18}>
    <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z" />
  </Svg>
);
/** A copy of something over it. */
export const IconDuplicate = () => (
  <Svg size={18}>
    <path d="M9 9h11v11H9zM9 15H4V4h11v5" />
  </Svg>
);
export const IconPencil = () => (
  <Svg size={18}>
    <path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5 17.5 10" />
  </Svg>
);
/** A link that opens outside the panel. */
export const IconOpenOutside = () => (
  <Svg size={18}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Svg>
);
/** Back where it was: a task of Done to Doing. */
export const IconUndo = () => (
  <Svg size={18}>
    <path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" />
  </Svg>
);
export const IconPrevious = () => (
  <Svg>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const IconNext = () => (
  <Svg>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);
export const IconPause = () => (
  <Svg size={18}>
    <path d="M8 5v14M16 5v14" />
  </Svg>
);

// A file's type (shared/file-types.ts): the page of IconFileDiff with a mark of its kind. TypeIcon
// draws it in its type's colour, the page lightly filled (`.type-page`).
const Page = () => (
  <>
    <path class="type-page" d="M14.5 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7.5z" />
    <path d="M14 2.5v5.5h5.5" />
  </>
);
export const IconFile = () => (
  <Svg>
    <Page />
  </Svg>
);
export const IconFileImage = () => (
  <Svg>
    <Page />
    <circle cx="9.5" cy="12" r="1.2" />
    <path d="M7.5 18.5l3-3 2.5 2.5 1.5-1.5 2 2" />
  </Svg>
);
export const IconFileVideo = () => (
  <Svg>
    <Page />
    <path d="M10 11.5v6l5-3z" />
  </Svg>
);
export const IconFileAudio = () => (
  <Svg>
    <Page />
    <path d="M11 17v-5.5l4.5-1.5v5.5" />
    <circle cx="9.75" cy="17" r="1.25" />
    <circle cx="14.25" cy="15.5" r="1.25" />
  </Svg>
);
export const IconFilePdf = () => (
  <Svg>
    <Page />
    <rect x="7.5" y="12.5" width="9" height="4.5" rx="1" />
  </Svg>
);
export const IconFileMarkdown = () => (
  <Svg>
    <Page />
    <path d="M7.5 17.5v-5l2 2.5 2-2.5v5" />
    <path d="M15 12.5v5M13.25 15.75L15 17.5l1.75-1.75" />
  </Svg>
);
export const IconFileCode = () => (
  <Svg>
    <Page />
    <path d="M10 12l-2.5 2.75L10 17.5M14 12l2.5 2.75L14 17.5" />
  </Svg>
);
export const IconFileArchive = () => (
  <Svg>
    <Page />
    <path d="M10 5h1.5M11.5 7.5H13M10 10h1.5" />
    <rect x="10" y="12.5" width="3" height="4" rx="1" />
  </Svg>
);

const BY_TYPE: Record<FileType, () => JSX.Element> = {
  image: IconFileImage,
  video: IconFileVideo,
  audio: IconFileAudio,
  pdf: IconFilePdf,
  markdown: IconFileMarkdown,
  code: IconFileCode,
  archive: IconFileArchive,
  file: IconFile,
};

/** The icon of a file's type, by its name or its path. */
export function FileTypeIcon({ name }: { name: string }) {
  return <TypeIcon type={fileType(name)} />;
}

/** The icon of a file's type in its type's colour of the theme (`.type-<type>` in styles.css), when the type is already known. */
export function TypeIcon({ type }: { type: FileType }) {
  const Icon = BY_TYPE[type];
  return (
    <span class={`type-icon type-${type}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

// The sections of «Ajustes», one each (the list on the phone, the column on a computer).

/** A palette: Ajustes › Apariencia. */
export const IconPalette = () => (
  <Svg>
    <path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z" />
    <circle cx="7.5" cy="11.5" r="1" />
    <circle cx="10.5" cy="7.5" r="1" />
    <circle cx="15.5" cy="8.5" r="1" />
  </Svg>
);
/** A keyboard: Ajustes › Atajos. */
export const IconKeyboard = () => (
  <Svg>
    <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
    <path d="M6.5 9.5h.01M10 9.5h.01M14 9.5h.01M17.5 9.5h.01M6.5 13h.01M17.5 13h.01M10 13h4M8 15.5h8" />
  </Svg>
);
/** A row of keys: Ajustes › Teclas, the phone's key bar. */
export const IconKeyRow = () => (
  <Svg>
    <rect x="2.5" y="8" width="5.5" height="8" rx="1.5" />
    <rect x="9.25" y="8" width="5.5" height="8" rx="1.5" />
    <rect x="16" y="8" width="5.5" height="8" rx="1.5" />
  </Svg>
);
/** A machine: Ajustes › Máquinas. */
export const IconMachine = () => (
  <Svg>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </Svg>
);
/** Code brackets: Ajustes › Claude Code. */
export const IconCode = () => (
  <Svg>
    <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />
  </Svg>
);
/** A four-pointed spark: Ajustes › Antigravity. */
export const IconSpark = () => (
  <Svg>
    <path d="M12 3c.6 4.6 2.4 8.4 9 9-6.6.6-8.4 4.4-9 9-.6-4.6-2.4-8.4-9-9 6.6-.6 8.4-4.4 9-9z" />
  </Svg>
);
/** A microphone: Ajustes › Dictado. */
export const IconMic = () => (
  <Svg>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </Svg>
);
/** A square with a tick, as «☑»: Ajustes › OpenSpec. */
export const IconSquareCheck = () => (
  <Svg>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="m8.5 12.5 2.5 2.5 4.5-5" />
  </Svg>
);
/** A puzzle piece: Ajustes › Extensión. */
export const IconPuzzle = () => (
  <Svg>
    <path d="M10 4.5a2 2 0 1 1 4 0V6h3.5a1.5 1.5 0 0 1 1.5 1.5V11h-1.5a2 2 0 1 0 0 4H19v3.5a1.5 1.5 0 0 1-1.5 1.5H14v-1.5a2 2 0 1 0-4 0V20H6.5A1.5 1.5 0 0 1 5 18.5V15h1.5a2 2 0 1 0 0-4H5V7.5A1.5 1.5 0 0 1 6.5 6H10z" />
  </Svg>
);
/** A key: Ajustes › Tokens de acceso. */
export const IconKey = () => (
  <Svg>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l9-9M16 7l3 3M14 9l2 2" />
  </Svg>
);
/** An «i» in a circle: Ajustes › Acerca de twb. */
export const IconInfo = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.5h.01" />
  </Svg>
);
/** A person: Ajustes › Cuenta. */
export const IconPerson = () => (
  <Svg>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 21c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7" />
  </Svg>
);
/** An arrow out of a door: «Cerrar sesión». */
export const IconLogout = () => (
  <Svg>
    <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />
  </Svg>
);
/** A git branch, full size: Ajustes › GitHub. */
export const IconGit = () => (
  <Svg>
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="18" cy="8" r="2.5" />
    <path d="M6 8.5v7M18 10.5a6 6 0 0 1-6 6H8.5" />
  </Svg>
);
/** The links of a task: a GitHub issue, a Trello card and a pull request open, merged or closed. */
export const IconIssue = () => (
  <Svg size={14}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
  </Svg>
);
export const IconCard = () => (
  <Svg size={14}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
    <path d="M8 8v8M16 8v5" />
  </Svg>
);
export const IconPullRequest = () => (
  <Svg size={14}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-3m2-2.5L11.5 6 14 8.5" />
  </Svg>
);
export const IconPullMerged = () => (
  <Svg size={14}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="12" r="2.5" />
    <path d="M6 8.5v7M7.5 8c2 3 4.5 4 8 4" />
  </Svg>
);
export const IconPullClosed = () => (
  <Svg size={14}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M6 8.5v7M18 11v4.5M15.5 3.5l5 5M20.5 3.5l-5 5" />
  </Svg>
);
