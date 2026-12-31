import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { Icon } from './icons';
import type { IconName } from './icons';

/**
 * What a color may mean. Each tone has one job in every app:
 * supported = evidence is there, check = look closer, person = a person's turn,
 * stopped = wrong or stopped, past = replaced or finished, plain = no status.
 */
export type Tone = 'supported' | 'check' | 'person' | 'stopped' | 'past' | 'plain';

export const TONE_ICON: Record<Tone, IconName> = {
  supported: 'supported',
  check: 'lookCloser',
  person: 'yourTurn',
  stopped: 'stopped',
  past: 'past',
  plain: 'info',
};

/* ---------- Tooltip ---------- */

/** The drawn tooltip. It uses the top layer, so nothing can clip it, and closes with Escape or a scroll. */
function TipLayer({
  anchor,
  text,
  onClose,
}: {
  anchor: HTMLElement;
  text: string;
  onClose: () => void;
}) {
  const tip = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = tip.current;
    if (!el) return;
    // Older browsers and the test page have no popover. The tip still shows there.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    el.showPopover?.();
    const r = anchor.getBoundingClientRect();
    const t = el.getBoundingClientRect();
    const noRoomAbove = r.top - t.height - 8 < 4;
    el.style.top = `${noRoomAbove ? r.bottom + 8 : r.top - t.height - 8}px`;
    el.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - t.width / 2, document.documentElement.clientWidth - t.width - 8))}px`;
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('scroll', onClose, { capture: true, passive: true });
    document.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', onClose, { capture: true });
      document.removeEventListener('keydown', key);
    };
  }, [anchor, onClose]);
  return (
    <span ref={tip} popover="manual" className="j-tip" aria-hidden="true">
      {text}
    </span>
  );
}

/** Shows on hover and keyboard focus. The text is always in the page for screen readers, and drawn only while open. */
export function useTip(text: string | undefined) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const hide = useCallback(() => setAnchor(null), []);
  return {
    show: (el: HTMLElement) => setAnchor(el),
    hide,
    props: {
      onPointerEnter: (e: { pointerType: string; currentTarget: HTMLElement }) => {
        if (e.pointerType !== 'touch') setAnchor(e.currentTarget);
      },
      onPointerLeave: hide,
      onFocus: (e: { currentTarget: HTMLElement }) => {
        if (e.currentTarget.matches(':focus-visible')) setAnchor(e.currentTarget);
      },
      onBlur: hide,
      'aria-describedby': text ? id : undefined,
    },
    node: text ? (
      <>
        <span id={id} hidden>
          {text}
        </span>
        {anchor && <TipLayer anchor={anchor} text={text} onClose={hide} />}
      </>
    ) : null,
  };
}

/* ---------- One press, one answer ---------- */

/** What the first click landed on. The keyboard counts as a first click too. */
let pressed: Element | null = null;
if (typeof document !== 'undefined')
  document.addEventListener(
    'click',
    (e) => {
      if (e.detail < 2)
        pressed =
          e.target instanceof Element
            ? (e.target.closest('button, a, input, label, summary, dialog') ?? e.target)
            : null;
    },
    true,
  );

/**
 * True for the second half of a double-click that began somewhere else.
 * The first half opened a dialog or swapped a button, and the second half landed on it. Nobody meant to press that.
 */
const carriedOver = (e: { detail: number; currentTarget: Element }) =>
  e.detail > 1 && !(pressed && e.currentTarget.contains(pressed));

/* ---------- Buttons ---------- */

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  /** What happens on click, in plain words. Required, so no button ships without an explanation. */
  tip: string;
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger' | 'danger-solid';
  icon?: IconName;
  iconEnd?: IconName;
  wide?: boolean;
  /** Keeps the button focusable and says why it can't be used yet. */
  blocked?: string | false | undefined;
}

export function Button({
  tip,
  variant = 'secondary',
  icon,
  iconEnd,
  wide,
  blocked,
  className = '',
  children,
  onClick,
  onFocus,
  onBlur,
  onPointerEnter,
  onPointerLeave,
  'aria-describedby': alsoDescribedBy,
  ...rest
}: ButtonProps) {
  const t = useTip(blocked || tip);
  return (
    <>
      <button
        type="button"
        {...rest}
        aria-describedby={
          [t.props['aria-describedby'], alsoDescribedBy].filter(Boolean).join(' ') || undefined
        }
        onFocus={(e) => {
          t.props.onFocus(e);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          t.props.onBlur();
          onBlur?.(e);
        }}
        onPointerEnter={(e) => {
          t.props.onPointerEnter(e);
          onPointerEnter?.(e);
        }}
        onPointerLeave={(e) => {
          t.props.onPointerLeave();
          onPointerLeave?.(e);
        }}
        className={`j-btn ${wide ? 'j-btn--wide' : ''} ${className}`}
        data-variant={variant}
        aria-disabled={blocked ? true : undefined}
        onClick={(e) => {
          if (carriedOver(e)) {
            e.preventDefault();
            return;
          }
          if (blocked) {
            e.preventDefault();
            t.show(e.currentTarget);
            return;
          }
          t.hide();
          onClick?.(e);
        }}
      >
        {icon && <Icon name={icon} size="s" />}
        {children}
        {iconEnd && <Icon name={iconEnd} size="s" className="j-icon--end" />}
      </button>
      {t.node}
    </>
  );
}

export function IconButton({
  label,
  icon,
  tip,
  variant = 'secondary',
  className = '',
  ...rest
}: Omit<ButtonProps, 'children' | 'iconEnd' | 'wide'> & { label: string; icon: IconName }) {
  return (
    <Button
      {...rest}
      tip={tip}
      variant={variant}
      aria-label={label}
      className={`j-btn--icon ${className}`}
    >
      <Icon name={icon} />
    </Button>
  );
}

/* ---------- Badge ---------- */

export interface BadgeProps {
  tone: Tone;
  icon?: IconName;
  /** With an explanation the badge becomes a button that shows it on hover, focus or tap. */
  tip?: string;
  children: ReactNode;
}

export function Badge({ tone, icon, tip, children }: BadgeProps) {
  const t = useTip(tip);
  const inner = (
    <>
      <Icon name={icon ?? TONE_ICON[tone]} size="s" />
      {children}
    </>
  );
  if (!tip)
    return (
      <span className="j-badge" data-tone={tone}>
        {inner}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className="j-badge"
        data-tone={tone}
        {...t.props}
        onClick={(e) => t.show(e.currentTarget)}
      >
        {inner}
      </button>
      {t.node}
    </>
  );
}

export function IconTile({
  icon,
  tone = 'plain',
  size = 'm',
}: {
  icon: IconName;
  tone?: Tone;
  size?: 'm' | 'l';
}) {
  return (
    <span className="j-tile" data-tone={tone} data-size={size}>
      <Icon name={icon} size={size === 'l' ? 'l' : 'm'} />
    </span>
  );
}

/* ---------- AI draft, evidence, uncertainty ---------- */

export type DraftState = 'draft' | 'checked' | 'rejected';
const DRAFT_WORDS: Record<DraftState, string> = {
  draft: 'AI draft, not checked yet',
  checked: 'Checked by you',
  rejected: 'You turned this down',
};

/** Dashed line: only the AI stands behind this. Solid line: a person does. */
export function Draft({
  state,
  label,
  actions,
  children,
}: {
  state: DraftState;
  label?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="j-draft" data-state={state}>
      <p className="j-draft__who">
        <Icon name={state === 'draft' ? 'assistant' : 'yourTurn'} size="s" />
        {label ?? DRAFT_WORDS[state]}
      </p>
      {children}
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Evidence({
  quote,
  source,
  date,
  tone = 'supported',
  onOpen,
}: {
  quote: ReactNode;
  source: string;
  date?: string;
  tone?: Tone;
  onOpen?: () => void;
}) {
  return (
    <figure className="j-evidence" data-tone={tone}>
      <blockquote>{quote}</blockquote>
      <figcaption>
        <span>
          {source}
          {date ? `, ${date}` : ''}
        </span>
        {onOpen && (
          <Button
            variant="quiet"
            icon="record"
            tip="Shows this passage in the full document"
            onClick={onOpen}
          >
            Open source
          </Button>
        )}
      </figcaption>
    </figure>
  );
}

/** A numbered link from a sentence to the record behind it. */
export function SourceMark({
  n,
  title,
  pressed,
  onOpen,
}: {
  n: number;
  title: string;
  pressed?: boolean;
  onOpen: () => void;
}) {
  const t = useTip(`Source ${n}: ${title}`);
  return (
    <>
      <button
        type="button"
        className="j-source"
        {...t.props}
        aria-describedby={undefined}
        aria-label={`Source ${n}: ${title}`}
        aria-pressed={pressed}
        onClick={() => {
          t.hide();
          onOpen();
        }}
      >
        {n}
      </button>
      {t.node}
    </>
  );
}

export function Unsure({
  title = 'Not sure about',
  items,
}: {
  title?: string;
  items: readonly string[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="stack stack--s">
      <h3>{title}</h3>
      <ul className="j-unsure">
        {items.map((i) => (
          <li key={i}>
            <Icon name="question" size="s" />
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Structure ---------- */

export function Heading({
  level,
  icon,
  tone,
  tile,
  sub,
  id,
  children,
}: {
  level: 1 | 2 | 3;
  icon?: IconName;
  tone?: Tone;
  /** Puts the drawing on a tinted tile. */ tile?: boolean;
  sub?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  const H = `h${level}` as const;
  return (
    <div className="j-head" data-tone={tone}>
      {icon &&
        (tile ? (
          <IconTile icon={icon} tone={tone ?? 'plain'} />
        ) : (
          <Icon name={icon} size={level === 3 ? 'm' : 'l'} />
        ))}
      <div>
        <H id={id}>{children}</H>
        {sub && <p className="small muted">{sub}</p>}
      </div>
    </div>
  );
}

export function Facts({
  items,
}: {
  items: readonly (readonly [label: string, value: ReactNode])[];
}) {
  return (
    <dl className="j-facts">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function More({
  icon,
  title,
  open,
  children,
}: {
  icon?: IconName;
  title: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="j-more" open={open}>
      <summary>
        {icon && <Icon name={icon} />}
        {title}
        <Icon name="chevron" size="s" className="j-more__chev" />
      </summary>
      <div>{children}</div>
    </details>
  );
}

export function Progress({ done, total, noun }: { done: number; total: number; noun: string }) {
  return (
    <div className="j-progress">
      <p className="small">
        <strong className="num">
          {done} of {total}
        </strong>{' '}
        {noun}
      </p>
      <div className="j-progress__bar" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} data-on={i < done || undefined} />
        ))}
      </div>
    </div>
  );
}

/** One line that matters, with its drawing. */
export function Note({
  tone,
  icon,
  children,
}: {
  tone: Tone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <p className="j-note" data-tone={tone}>
      <Icon name={icon ?? TONE_ICON[tone]} />
      {children}
    </p>
  );
}

/* ---------- Tabs ---------- */

export interface TabItem<K extends string> {
  key: K;
  label: string;
  icon?: IconName;
  count?: number;
  tone?: Tone;
  news?: string | undefined;
}

export function Tabs<K extends string>({
  label,
  items,
  value,
  onChange,
  idBase,
}: {
  label: string;
  items: readonly TabItem<K>[];
  value: K;
  onChange: (k: K) => void;
  idBase: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => {
    const i = items.findIndex((t) => t.key === value);
    const to =
      e.key === 'ArrowRight'
        ? i + 1
        : e.key === 'ArrowLeft'
          ? i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    const next = items[(to + items.length) % items.length];
    if (!next) return;
    onChange(next.key);
    box.current?.querySelector<HTMLElement>(`#${idBase}-tab-${next.key}`)?.focus();
  };
  return (
    <div
      className="j-tabs"
      role="tablist"
      aria-label={label}
      ref={box}
      onKeyDown={move}
      tabIndex={-1}
    >
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          id={`${idBase}-tab-${t.key}`}
          aria-selected={t.key === value}
          aria-controls={t.key === value ? `${idBase}-panel-${t.key}` : undefined}
          tabIndex={t.key === value ? 0 : -1}
          onClick={() => onChange(t.key)}
        >
          {t.icon && <Icon name={t.icon} size="s" />}
          {t.label}
          {t.count !== undefined && (
            <span className="j-count" data-tone={t.tone}>
              {t.count}
            </span>
          )}
          {t.news && (
            <span className="j-count" data-tone="person">
              {t.news}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({
  idBase,
  k,
  active,
  children,
  className,
}: {
  idBase: string;
  k: string;
  active: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idBase}-panel-${k}`}
      aria-labelledby={`${idBase}-tab-${k}`}
      hidden={!active}
      className={className}
    >
      {children}
    </div>
  );
}

/* ---------- Dialog ---------- */

/** Native dialog: focus stays inside, Escape closes it, and focus returns to the control that opened it. */
export function Dialog({
  title,
  icon,
  tone = 'plain',
  open,
  onClose,
  footer,
  children,
}: {
  title: string;
  icon?: IconName;
  tone?: Tone;
  open: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  // Closing before it leaves the page is what sends focus back to the control that opened it.
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d || !shown) return;
    if (open && !d.open) {
      // The test page has no showModal or close, so both have a plain way to do the same.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (d.showModal) d.showModal();
      else d.setAttribute('open', '');
    }
    if (open)
      return () => {
        if (d.open) {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          if (d.close) d.close();
          else d.removeAttribute('open');
        }
      };
    const t = setTimeout(() => setShown(false), 220);
    return () => clearTimeout(t);
  }, [open, shown]);
  if (!shown) return null;
  return (
    // The Close button and Escape do the same thing as a click on the backdrop.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      className="j-dialog"
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClickCapture={(e) => {
        // It fades for a moment after it closes. A click that still reaches it must not answer a second time.
        if (!open || carriedOver(e)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="j-dialog__head">
        {icon && <IconTile icon={icon} tone={tone} />}
        <h2 id={id}>{title}</h2>
        <IconButton
          label="Close"
          icon="close"
          tip="Closes this and goes back to where you were"
          variant="quiet"
          onClick={onClose}
        />
      </div>
      {/* Focusable so the keyboard can scroll it */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="j-dialog__body" tabIndex={0} role="region" aria-labelledby={id}>
        {children}
      </div>
      {footer && <div className="j-dialog__foot">{footer}</div>}
    </dialog>
  );
}

/* ---------- Fields and reasons ---------- */

/** Read out as soon as it appears. It sits inside the field, because a message outside an open dialog can go unheard. */
const FieldError = ({ id, text }: { id: string; text: string | undefined }) =>
  text ? (
    <p className="j-error" id={id} role="alert">
      <Icon name="stopped" size="s" />
      {text}
    </p>
  ) : null;

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  multiline,
  placeholder,
}: {
  label: string;
  hint?: string;
  error?: string | undefined;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  const shared = {
    id,
    value,
    placeholder,
    className: 'j-input',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': described,
  };
  return (
    <div className="j-field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="small muted" id={`${id}-h`}>
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea {...shared} rows={3} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          {...shared}
          type="text"
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <FieldError id={`${id}-e`} text={error} />
    </div>
  );
}

export function Choices<K extends string>({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: readonly { key: K; label: string; hint?: string }[];
  value: K | null;
  onChange: (k: K) => void;
  error?: string | undefined;
}) {
  const id = useId();
  return (
    <fieldset className="j-field" aria-describedby={error ? `${id}-e` : undefined}>
      <legend className="j-legend">{legend}</legend>
      <div className="j-choices">
        {options.map((o) => (
          <label key={o.key} className="j-choice">
            <input
              type="radio"
              name={id}
              value={o.key}
              checked={value === o.key}
              onChange={() => onChange(o.key)}
            />
            <span>
              {o.label}
              {o.hint && (
                <span className="small muted">
                  <br />
                  {o.hint}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={`${id}-e`} text={error} />
    </fieldset>
  );
}

/** Asks for a reason before a decision that disagrees, stops or changes something. */
export function ReasonDialog<K extends string>({
  open,
  title,
  icon = 'yourTurn',
  tone = 'person',
  intro,
  legend,
  options,
  submit,
  danger,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  icon?: IconName;
  tone?: Tone;
  intro?: ReactNode;
  legend: string;
  options: readonly { key: K; label: string; hint?: string }[];
  submit: string;
  danger?: boolean;
  onSubmit: (reason: K, note: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<K | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const reset = () => {
    setReason(null);
    setNote('');
    setError(undefined);
  };
  return (
    <Dialog
      title={title}
      icon={icon}
      tone={tone}
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <Button
            tip="Goes back without recording anything"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button
            tip="Records your decision with this reason"
            variant={danger ? 'danger-solid' : 'primary'}
            onClick={() => {
              if (!reason) {
                setError('Choose a reason first.');
                return;
              }
              onSubmit(reason, note.trim());
              reset();
            }}
          >
            {submit}
          </Button>
        </>
      }
    >
      {intro}
      <Choices
        legend={legend}
        options={options}
        value={reason}
        onChange={(r) => {
          setReason(r);
          setError(undefined);
        }}
        error={error}
      />
      <TextField label="Add a note (optional)" value={note} onChange={setNote} multiline />
    </Dialog>
  );
}

/* ---------- History, undo, announcements ---------- */

export interface TrailEntry {
  id: string;
  time: string;
  by: 'ai' | 'person' | 'system';
  who: string;
  text: ReactNode;
  tone?: Tone;
  icon?: IconName;
}

export function Trail({ entries }: { entries: readonly TrailEntry[] }) {
  return (
    <ol className="j-trail">
      {entries.map((e) => (
        <li key={e.id} data-by={e.by}>
          <span
            className="j-trail__dot"
            data-tone={e.tone ?? (e.by === 'person' ? 'person' : 'plain')}
          >
            <Icon
              name={
                e.icon ?? (e.by === 'person' ? 'yourTurn' : e.by === 'ai' ? 'assistant' : 'info')
              }
              size="s"
            />
          </span>
          <div>
            <p className="small muted">
              <span className="num">{e.time}</span> · {e.who}
            </p>
            <div>{e.text}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

const AnnounceContext = createContext<(text: string) => void>(() => undefined);
export const useAnnounce = () => useContext(AnnounceContext);

/** One polite live region for the whole app, so messages never talk over each other. */
export function Announcer({ children }: { children: ReactNode }) {
  const [text, setText] = useState('');
  const say = useCallback((t: string) => {
    setText('');
    requestAnimationFrame(() => setText(t));
  }, []);
  return (
    <AnnounceContext value={say}>
      {children}
      <p className="vh" role="status">
        {text}
      </p>
    </AnnounceContext>
  );
}

export function StateMessage({
  icon,
  tone = 'plain',
  title,
  level = 3,
  action,
  children,
}: {
  icon: IconName;
  tone?: Tone;
  title: string;
  level?: 2 | 3;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const H = `h${level}` as const;
  return (
    <div className="j-state">
      <IconTile icon={icon} tone={tone} size="l" />
      <H className="j-state__title">{title}</H>
      {children && <div className="j-state__text">{children}</div>}
      {action}
    </div>
  );
}

export function Skeleton({ label, lines = 5 }: { label: string; lines?: number }) {
  return (
    <div className="j-skeleton">
      <p className="small muted" role="status">
        {label}
      </p>
      {Array.from({ length: lines }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}
