import { reportBrowserError } from '../../services/http/browserErrors';
import { Button } from '../../components/ui/controls/Fields';
import { Component, Suspense, type ReactNode } from 'react';
import { Panel } from '../../components/ui/ui';

export function RouteLoading() {
  return (
    <div className="studio-route-loading" role="status">
      <span className="sr-only">Loading this page…</span>
      <div className="studio-skeleton-title" aria-hidden="true" />
      <div className="studio-skeleton-panel" aria-hidden="true">
        <div />
        <div />
        <div />
      </div>
    </div>
  );
}

export class StudioRouteBoundary extends Component<
  { pathname: string; children: ReactNode },
  { pathname: string; failed: boolean }
> {
  state = { pathname: this.props.pathname, failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    { pathname }: { pathname: string },
    state: { pathname: string },
  ) {
    return pathname === state.pathname ? null : { pathname, failed: false };
  }

  componentDidCatch() {
    reportBrowserError('render');
  }

  render() {
    if (this.state.failed) {
      return (
        <Panel title="This Studio page could not load">
          <p role="alert">Check your connection or choose another page.</p>
          <Button className="btn" onClick={() => window.location.reload()}>
            Reload Studio
          </Button>
        </Panel>
      );
    }
    return (
      <Suspense fallback={<RouteLoading />}>{this.props.children}</Suspense>
    );
  }
}
