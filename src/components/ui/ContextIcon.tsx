import type { ReactNode } from 'react';
import WorkspaceIcon, { type WorkspaceIconName } from './WorkspaceIcon';
import type { ContextTone } from '../../app/layouts/studioContext';
import '../../app/layouts/studio-context.css';

export function ContextIcon({
  icon,
  tone,
  className = '',
}: {
  icon: WorkspaceIconName;
  tone?: ContextTone;
  className?: string;
}) {
  return (
    <span
      className={'context-icon ' + className}
      data-tone={tone}
      aria-hidden="true"
    >
      <WorkspaceIcon name={icon} />
    </span>
  );
}

export function PageTitle({
  icon,
  id,
  children,
  className = '',
}: {
  icon?: WorkspaceIconName;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h1
      id={id}
      className={'studio-icon-heading studio-page-title ' + className}
    >
      {icon && <ContextIcon icon={icon} />}
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </h1>
  );
}
