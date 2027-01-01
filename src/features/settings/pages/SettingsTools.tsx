import {
  QuotationSetup,
  type SetupSection,
} from '../../quotations/pages/QuotationSetup';
import { Equipment } from '../../bookings/pages/Equipment';
import { QuotationConfiguration } from '../../quotations/components/QuotationConfiguration';
import { useQuotationsAvailability } from '../../quotations/hooks/useQuotationStatus';
import { EstimateCatalog } from '../../estimates/pages/EstimateCatalog';
import { useStructuredAvailability } from '../../estimates/hooks/useStructuredEstimate';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

function Tool({
  title,
  children,
  direct = false,
}: {
  title: string;
  children: ReactNode;
  direct?: boolean;
}) {
  const [opened, setOpened] = useState(direct);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!direct || !ref.current) return;
    ref.current.open = true;
    const frame = requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [direct]);
  return (
    <details
      ref={ref}
      className="min-w-0 border-t border-line pt-3"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="cursor-pointer py-2 font-semibold">{title}</summary>
      {opened && children}
    </details>
  );
}
export default function SettingsTools({ category }: { category: string }) {
  const { search, state } = useLocation();
  const tool = new URLSearchParams(search).get('tool');
  const direct = tool === 'estimate-defaults' || tool === 'quotation-policies';
  const [selected, setSelected] = useState<{
    tool: string | null;
    section: SetupSection;
  }>();
  const setup =
    selected?.tool === tool
      ? selected.section
      : tool === 'quotation-policies'
        ? 'policies'
        : 'defaults';
  const returnTo =
    typeof state?.returnTo === 'string' &&
    state.returnTo.startsWith('/estimates/')
      ? state.returnTo
      : undefined;
  const backLabel = returnTo?.startsWith('/estimates/packages')
    ? 'Return to package'
    : 'Return to estimate';
  const quotationStatus = useQuotationsAvailability();
  const structuredStatus = useStructuredAvailability();
  const quotations = quotationStatus === 'enabled';
  const structured = structuredStatus === 'enabled';
  return (
    <>
      {category === 'documents' && (
        <Tool title="Quotation setup" direct={direct}>
          {returnTo && (
            <Link
              to={returnTo}
              className="mb-3 inline-flex min-h-9 items-center text-sm font-semibold text-accent underline"
            >
              {backLabel}
            </Link>
          )}
          <QuotationSetup
            section={setup}
            onSection={(section) => setSelected({ tool, section })}
            catalogue={structured}
          />
        </Tool>
      )}
      {category === 'quotations' &&
        (structured ? (
          <EstimateCatalog initial="proposal" />
        ) : (
          <p role="status">
            {structuredStatus === 'loading'
              ? 'Checking structured estimate availability…'
              : structuredStatus === 'disabled'
                ? 'Structured estimates are disabled in this workspace.'
                : 'Studio could not check structured estimate availability.'}
          </p>
        ))}
      {category === 'quotations' &&
        quotationStatus !== 'enabled' &&
        quotationStatus !== 'loading' && (
          <p role="status">
            {quotationStatus === 'disabled'
              ? 'Quotation rendering is disabled in this workspace.'
              : 'Studio could not check quotation rendering availability.'}
          </p>
        )}
      {category === 'quotations' && quotations && (
        <Tool title="Quotation Policies" direct={tool === 'quotation-policies'}>
          {returnTo && tool === 'quotation-policies' && (
            <Link
              to={returnTo}
              className="mb-3 inline-flex min-h-9 items-center text-sm font-semibold text-accent underline"
            >
              {backLabel}
            </Link>
          )}
          <QuotationConfiguration />
        </Tool>
      )}
      {category === 'packages' && structured && (
        <Tool title="Estimation Catalogue">
          <EstimateCatalog />
        </Tool>
      )}
      {category === 'packages' && quotations && (
        <Tool title="Equipment">
          <Equipment />
        </Tool>
      )}
    </>
  );
}
