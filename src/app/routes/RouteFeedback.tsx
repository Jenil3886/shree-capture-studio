import { reportBrowserError } from '../../services/http/browserErrors';
import { Button } from '../../components/ui/controls/Fields';
import { Component, Suspense, type ReactNode } from 'react';
import { Panel } from '../../components/ui/ui';

import { RouteLoading } from './RouteLoading';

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
