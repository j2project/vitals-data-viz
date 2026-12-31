/**
 * How things move. Three rules, the same in every app:
 * 1. Screens and panels glide. They never bounce.
 * 2. Only news bounces: a notification, or something finished. So a bounce always means "this just happened".
 * 3. A wait is shown only when there is one, and it says what is happening.
 * People who ask their device for less motion get the same content with no movement and no staged wait.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { flushSync } from 'react-dom';
import { Button, IconButton, TONE_ICON, useAnnounce } from './components';
import type { Tone } from './components';
import { Icon } from './icons';
import type { IconName } from './icons';

export const calm = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs a change of screen as one smooth movement where the browser can, and as a plain change where it can't. */
export function glide(change: () => void) {
  if (typeof document.startViewTransition !== 'function' || calm()) {
    change();
    return;
  }
  const t = document.startViewTransition(() => flushSync(change));
  // A second change can cut the first one short. That is fine, and not an error.
  t.ready.catch(() => undefined);
  t.finished.catch(() => undefined);
}

/* ---------- Hash routes, so an app runs from any folder on any static server ---------- */

const read = () => window.location.hash.replace(/^#\/?/, '');
let route: string | undefined;
const watchers = new Set<() => void>();
const onHash = () => {
  if (read() !== route)
    glide(() => {
      route = read();
      watchers.forEach((w) => w());
    });
};
const subscribe = (w: () => void) => {
  if (watchers.size === 0) window.addEventListener('hashchange', onHash);
  watchers.add(w);
  return () => {
    watchers.delete(w);
    if (watchers.size === 0) {
      window.removeEventListener('hashchange', onHash);
      route = undefined;
    }
  };
};
export const useRoute = () => useSyncExternalStore(subscribe, () => (route ??= read()));

/** Moves focus and the scroll position to the new page, the way a full page load would. */
export function useFreshPage(page: string) {
  const last = useRef(page);
  useEffect(() => {
    if (last.current === page) return;
    last.current = page;
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [page]);
}

/**
 * A decision often removes the button that was just pressed, and focus would fall back to the top of the page.
 * This moves it to the closest place that still makes sense: the surrounding [data-keep] element, or the first match below.
 * Choose places to read, not buttons to press, so holding Enter can't approve two things in a row.
 */
export function useKeepFocus(area: RefObject<HTMLElement | null>, places: readonly string[] = []) {
  const inside = useRef(false);
  const keep = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const track = (e: Event) => {
      const el =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>('button, a, input, textarea, summary, [tabindex]')
          : null;
      inside.current = el !== null && (area.current?.contains(el) ?? false);
      if (inside.current) keep.current = el?.closest<HTMLElement>('[data-keep]') ?? null;
    };
    document.addEventListener('focusin', track);
    document.addEventListener('pointerdown', track);
    return () => {
      document.removeEventListener('focusin', track);
      document.removeEventListener('pointerdown', track);
    };
  }, [area]);
  useEffect(() => {
    if (!inside.current || document.activeElement !== document.body) return;
    const options = [
      keep.current?.isConnected ? keep.current : null,
      ...places.map((p) => area.current?.querySelector<HTMLElement>(p) ?? null),
    ];
    for (const el of options) {
      el?.focus({ preventScroll: true });
      if (el && document.activeElement === el) return;
    }
  });
}

/** The browser tab says where you are, and how much is waiting. */
export function usePageTitle(app: string, page?: string, waiting = 0) {
  useEffect(() => {
    document.title = `${waiting > 0 ? `(${waiting}) ` : ''}${page ? `${page} | ` : ''}${app}`;
  }, [app, page, waiting]);
}

/* ---------- The assistant at work ---------- */

export interface Work {
  steps: readonly string[];
  at: number;
}

export function useWork() {
  const [work, setWork] = useState<Work | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    setWork(null);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = useCallback((steps: readonly string[], done: () => void) => {
    clearTimeout(timer.current);
    if (calm()) {
      done();
      return;
    }
    const tick = (at: number) => {
      if (at >= steps.length) {
        setWork(null);
        done();
        return;
      }
      setWork({ steps, at });
      timer.current = setTimeout(() => tick(at + 1), 620);
    };
    tick(0);
  }, []);
  return { work, run, cancel };
}

/** Names each thing the assistant is doing. Never a bare spinner. */
export function WorkSteps({ work, title }: { work: Work; title: string }) {
  return (
    <div className="j-work">
      <p className="j-work__title" role="status">
        <Icon name="assistant" size="s" />
        {title}
      </p>
      <ol>
        {work.steps.map((s, i) => (
          <li key={s} data-state={i < work.at ? 'done' : i === work.at ? 'now' : 'next'}>
            <span className="j-work__dot" aria-hidden="true">
              {i < work.at && <Icon name="check" size="s" />}
            </span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Notifications ---------- */

export interface Notice {
  text: string;
  tone?: Tone;
  icon?: IconName;
  /** With Undo, the notification stays until it is closed. */
  undo?: () => void;
  /** Problems stay until they are closed too. */
  stay?: boolean;
}
interface Shown extends Notice {
  id: number;
  leaving?: boolean;
}

const NoticeContext = createContext<(n: Notice) => void>(() => undefined);
export const useNotify = () => useContext(NoticeContext);
const ClearContext = createContext<() => void>(() => undefined);
/** For starting over: old news shouldn't follow someone into a new case. */
export const useClearNotifications = () => useContext(ClearContext);
const LIFE = 6000;
const MOST = 2;

/** Makes room by dropping the oldest plain messages. Undo, problems and the newest message always stay. */
function makeRoom(list: readonly Shown[]): readonly Shown[] {
  const kept = [...list];
  while (kept.length > MOST) {
    const oldest = kept.findIndex((x, i) => !x.undo && !x.stay && i < kept.length - 1);
    if (oldest === -1) break;
    kept.splice(oldest, 1);
  }
  return kept;
}

function Toast({ n, onGone }: { n: Shown; onGone: (id: number) => void }) {
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = pointed || focused;
  const stays = Boolean(n.undo ?? n.stay);
  const { id } = n;
  useEffect(() => {
    if (stays || held || n.leaving) return;
    const t = setTimeout(() => onGone(id), LIFE);
    return () => clearTimeout(t);
  }, [stays, held, n.leaving, id, onGone]);
  const tone = n.tone ?? 'plain';
  return (
    // Pointing at a notification, or moving focus into it, keeps it open. Nothing here can be clicked except the buttons.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <li
      className="j-toast"
      data-tone={tone}
      data-leaving={n.leaving || undefined}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span className="j-toast__icon">
        <Icon name={n.icon ?? TONE_ICON[tone]} size="s" />
      </span>
      <span className="j-toast__text">{n.text}</span>
      {n.undo && (
        <Button
          variant="quiet"
          icon="undo"
          tip="Takes back this change"
          onClick={() => {
            // A message that is leaving is still there for a moment, and a double-click would undo twice.
            if (n.leaving) return;
            n.undo?.();
            onGone(id);
          }}
        >
          Undo
        </Button>
      )}
      <IconButton
        variant="quiet"
        icon="close"
        label="Dismiss notification"
        tip="Hides this message. The change stays"
        onClick={() => onGone(id)}
      />
    </li>
  );
}

/** Bottom center, within reach of a thumb. A new Undo replaces the last one, so Undo always means the latest change. */
export function Notifications({ children }: { children: ReactNode }) {
  const [list, setList] = useState<readonly Shown[]>([]);
  const next = useRef(1);
  const say = useAnnounce();
  const notify = useCallback(
    (n: Notice) => {
      const id = next.current++;
      setList((l) =>
        makeRoom([
          // A new Undo replaces the last one, and the same problem is shown once.
          ...l.filter((x) => !(n.undo && x.undo) && !(n.stay && x.text === n.text) && !x.leaving),
          { ...n, id },
        ]),
      );
      say(n.undo ? `${n.text} Undo is available.` : n.text);
    },
    [say],
  );
  const gone = useCallback((id: number) => {
    setList((l) => l.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), calm() ? 0 : 180);
  }, []);
  const clear = useCallback(() => setList([]), []);
  return (
    <ClearContext value={clear}>
      <NoticeContext value={notify}>
        {children}
        {list.length > 0 && (
          <section className="j-toasts" aria-label="Notifications">
            <ul>
              {list.map((n) => (
                <Toast key={n.id} n={n} onGone={gone} />
              ))}
            </ul>
          </section>
        )}
      </NoticeContext>
    </ClearContext>
  );
}

/* ---------- Where you are, and how it ends ---------- */

export interface StepItem {
  label: string;
  icon: IconName;
  tone?: Tone;
}

/** Where you are in a short sequence. Done steps keep their drawing and gain a check, so it reads without color. */
export function Steps({
  label,
  items,
  at,
}: {
  label: string;
  items: readonly StepItem[];
  at: number;
}) {
  return (
    <ol className="j-steps" aria-label={label}>
      {items.map((s, i) => (
        <li
          key={s.label}
          data-state={i < at ? 'done' : i === at ? 'now' : 'next'}
          data-tone={i === at ? (s.tone ?? 'person') : 'plain'}
          aria-current={i === at ? 'step' : undefined}
        >
          <span className="j-steps__dot">
            <Icon name={s.icon} size="s" />
            {i < at && (
              <span className="j-steps__check">
                <Icon name="check" size="s" />
              </span>
            )}
          </span>
          <span className="j-steps__label">
            {s.label}
            {i < at && <span className="vh"> (done)</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The end of a job: a check that draws itself, then what was decided and what happens next. */
export function Finish({
  title,
  children,
  recap,
  actions,
  level = 2,
  focus = true,
}: {
  title: string;
  children?: ReactNode;
  recap?: readonly (readonly [label: string, value: ReactNode])[];
  actions?: ReactNode;
  level?: 2 | 3;
  focus?: boolean;
}) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus) box.current?.focus({ preventScroll: true });
  }, [focus]);
  const H = `h${level}` as const;
  return (
    <section className="j-finish" ref={box} tabIndex={-1} aria-label={title}>
      <svg className="j-finish__mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <circle cx="32" cy="32" r="28" pathLength="1" />
        <path d="m20 33 8.500 8.500L45 24.500" pathLength="1" />
      </svg>
      <H>{title}</H>
      {children && <p className="j-finish__lede">{children}</p>}
      {recap && recap.length > 0 && (
        <dl className="j-finish__recap">
          {recap.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {actions && <div className="row">{actions}</div>}
    </section>
  );
}
