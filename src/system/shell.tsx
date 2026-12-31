import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Announcer, Button, Dialog, IconButton } from './components';
import { BrandMark, Icon } from './icons';
import type { IconName } from './icons';
import type { MarkName } from './marks';
import { Notifications } from './motion';

/* ---------- Theme: light unless the person chooses dark ---------- */

const KEY = 'j2pro-theme';
type Theme = 'light' | 'dark';

export function initTheme() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* storage can be blocked; light still works */
  }
  document.documentElement.dataset.theme = saved === 'dark' ? 'dark' : 'light';
}

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* same as above */
    }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

/** True at or above the given width. Used where the layout, and not only its style, has to change. */
export function useWide(min: string) {
  const query = `(min-width: ${min})`;
  return useSyncExternalStore(
    (fn) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', fn);
      return () => m.removeEventListener('change', fn);
    },
    () => window.matchMedia(query).matches,
  );
}

/* ---------- Shell ---------- */

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  current: boolean;
  count?: number;
}

export interface ShellProps {
  name: string;
  /** Repository name on GitHub. It also picks the app's mark. */
  slug: MarkName;
  /** One sentence: what this is and who it is for. */
  purpose: string;
  /** Three things to try, in order. */
  tryThis: readonly string[];
  limits: readonly string[];
  nav?: readonly NavItem[];
  aboutExtra?: ReactNode;
  /** The line above the header that says what the data is. Change it when the app isn't about health. */
  notice?: string;
  /** Where the app's case study is. Use false when there isn't one yet. */
  caseStudy?: string | false;
  children: ReactNode;
}

export function Shell({
  name,
  slug,
  purpose,
  tryThis,
  limits,
  nav,
  aboutExtra,
  notice = 'Demonstration with made-up data. Not for clinical use.',
  caseStudy = 'https://j2pro.net/portfolio/#/case-study?slug=one-system-five-jobs',
  children,
}: ShellProps) {
  const [theme, toggle] = useTheme();
  const [about, setAbout] = useState(false);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <Announcer>
      <Notifications>
        <a
          className="skip"
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('main')?.focus();
          }}
        >
          Skip to main content
        </a>
        <aside className="shell-strip" aria-label="About the data">
          {notice}
        </aside>
        <header className="shell-head">
          <div className="shell-wrap shell-head__in">
            <a className="shell-brand" href="#/">
              <BrandMark name={slug} />
              <span>
                <b>{name}</b>
                <small>by j2pro</small>
              </span>
            </a>
            {nav && nav.length > 0 && (
              <nav className="shell-nav" aria-label="Main">
                {nav.map((n) => (
                  <a key={n.href} href={n.href} aria-current={n.current ? 'page' : undefined}>
                    <Icon name={n.icon} />
                    <span>
                      {n.label}
                      {n.count !== undefined && <span className="num"> ({n.count})</span>}
                    </span>
                  </a>
                ))}
              </nav>
            )}
            <div className="shell-actions">
              <IconButton
                icon={theme === 'dark' ? 'sun' : 'moon'}
                label={`Use ${next} theme`}
                tip={`Switches to the ${next} theme and remembers it`}
                onClick={toggle}
              />
              <IconButton
                icon="info"
                label="About this prototype"
                tip="What this is, what to try, and its limits"
                onClick={() => setAbout(true)}
              />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="shell-wrap">
          {children}
        </main>
        <footer className="shell-foot">
          <div className="shell-wrap shell-foot__in">
            <p>
              {name} is a prototype by Julian Gutierrez, built with the J2Pro design system. All
              people, records and results are made up.
            </p>
            {caseStudy && (
              <a href={caseStudy}>
                <Icon name="note" size="s" />
                Case study
              </a>
            )}
            <a href={`https://github.com/j2project/${slug}`}>
              <Icon name="code" size="s" />
              Code on GitHub
            </a>
            <a href="https://j2pro.net/portfolio/">
              <Icon name="arrowRight" size="s" />
              j2pro.net
            </a>
          </div>
        </footer>
        <Dialog
          title={`About ${name}`}
          icon="info"
          open={about}
          onClose={() => setAbout(false)}
          footer={
            <Button
              variant="primary"
              tip="Closes this and goes back to the prototype"
              onClick={() => setAbout(false)}
            >
              Start exploring
            </Button>
          }
        >
          <p>{purpose}</p>
          <div className="stack stack--s">
            <h3>What to try</h3>
            <ol className="about-list">
              {tryThis.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </div>
          {aboutExtra}
          <div className="stack stack--s">
            <h3>Limits</h3>
            <ul className="about-list">
              {limits.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </Dialog>
      </Notifications>
    </Announcer>
  );
}
