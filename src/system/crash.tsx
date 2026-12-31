import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button, StateMessage } from './components';

interface Props {
  children: ReactNode;
}

/**
 * Put this around the whole app. If a screen breaks while it is being drawn, people get a message and a way out instead of an empty page.
 * It has to be a class, because React has no hook for this. A mistake inside a click or a timer doesn't come here.
 */
export class CrashScreen extends Component<Props, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="shell-wrap">
        <div role="alert">
          <StateMessage
            level={2}
            icon="stopped"
            tone="stopped"
            title="This page stopped working"
            action={
              <Button
                variant="primary"
                icon="refresh"
                tip="Loads the page again and starts from the beginning"
                onClick={() => window.location.reload()}
              >
                Load the page again
              </Button>
            }
          >
            Something went wrong on our side. What you did on this page is lost, and nothing was
            sent.
          </StateMessage>
        </div>
      </main>
    );
  }
}
