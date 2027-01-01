import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoadingRows } from '../../../components/ui/loading/LoadingSkeleton';
import { PageTitle as StudioTitle } from '../../../components/ui/ContextIcon';
export function PageTitle({
  title,
  detail,
}: {
  title: string;
  detail?: string;
}) {
  return (
    <header className="cms-page-title">
      <StudioTitle>{title}</StudioTitle>
      {detail && <p className="text-muted">{detail}</p>}
    </header>
  );
}
export function Primary(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className="btn primary" />;
}
export function Feedback({
  read,
  children,
}: {
  read: { loading: boolean; error?: string; retry: () => void };
  children?: ReactNode;
}) {
  if (read.loading)
    return (
      <LoadingRows
        label="Loading website content…"
        columns={['2fr', '1fr', '1fr']}
      />
    );
  if (read.error)
    return (
      <div className="cms-alert" role="alert">
        <p>{read.error}</p>
        <button className="btn" type="button" onClick={read.retry}>
          Try again
        </button>
      </div>
    );
  return children;
}
