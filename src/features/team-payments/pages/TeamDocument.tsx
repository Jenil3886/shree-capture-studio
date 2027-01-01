import { LoadingProfile } from '../../../components/ui/loading/LoadingSkeleton';
import { printNamedDocument } from '../../documents/documentPrint';
import DocumentViewport from '../../documents/components/DocumentViewport';
import { DocumentPaper } from '../../documents/components/DocumentPaper';
import { DocumentHeader } from '../../documents/components/DocumentHeader';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { studioRequest } from '../../../services/http/api';
import { useQuery } from '../../../hooks/useQuery';
import { Button } from '../../../components/ui/controls/Fields';
import { price } from '../teamLedgerModel';

type Paper = {
  title: string;
  pdfFilename: string;
  issuedOn?: string;
  period?: string;
  references?: string[];
  number: string;
  studio: { name: string; email: string; contacts: string; address: string };
  brand?: {
    logo?: string;
    watermark?: string;
    watermarkEnabled?: boolean;
    watermarkOpacity?: number;
    watermarkSize?: number;
  };
  member: string;
  phone: string;
  date: string;
  method: string;
  rows: {
    label: string;
    amount: number;
    detail?: string;
    allocation?: boolean;
  }[];
  amount?: number;
  paid: number;
  approved: number;
  outstanding: number;
  credit: number;
  earned: number;
};

export function TeamDocument() {
  const { id } = useParams();
  const { data: d, error, loading } = useQuery<Paper>('team-payments/' + id);
  const [printError, setPrintError] = useState('');
  if (error) return <p role="alert">{error}</p>;
  if (!d || loading) return <LoadingProfile label="Loading team document…" />;
  return (
    <div className="min-w-0">
      <div className="print-hidden stack">
        <div className="actions">
          <Link to="/team-payments">← Team Payments</Link>
          <Button
            className="btn primary"
            onClick={async () => {
              setPrintError('');
              try {
                const paper = await studioRequest<Paper>('team-payments/' + id);
                await printNamedDocument(paper.pdfFilename);
              } catch {
                setPrintError(
                  'Could not prepare the document. Sign in again or retry.',
                );
              }
            }}
          >
            Print / Save PDF
          </Button>
        </div>
        {printError && <p role="alert">{printError}</p>}
        <p className="text-sm text-muted">
          Private member document. Save the PDF and attach it manually to the
          intended recipient’s conversation.
        </p>
      </div>
      <DocumentViewport key={id}>
        <DocumentPaper
          watermark={d.brand?.watermark}
          watermarkEnabled={d.brand?.watermarkEnabled}
          watermarkOpacity={d.brand?.watermarkOpacity}
          watermarkSize={d.brand?.watermarkSize}
          className="document-a4-paper mx-auto min-h-[1123px] w-[794px] bg-surface px-12 py-10 text-[13px] leading-relaxed text-ink shadow-md [overflow-wrap:anywhere]"
        >
          <DocumentHeader
            studioName={d.studio.name}
            logo={d.brand?.logo}
            title={d.title}
            number={d.number}
            date={d.issuedOn ?? d.date}
          />
          {!!d.references?.length && (
            <p className="mt-3 text-sm">
              References · {d.references.join(' · ')}
            </p>
          )}
          <div className="my-6 grid grid-cols-2 gap-6">
            <div>
              <p className="eyebrow">Team member</p>
              <h2>{d.member}</h2>
              {d.phone}
            </div>
            <div className="text-right">
              <strong>{d.studio.name}</strong>
              <p>{d.studio.address}</p>
              {d.studio.email}
            </div>
          </div>
          <p className="mb-3">
            {d.period
              ? 'Salary period · ' + d.period
              : d.method || 'Member account · All amounts in INR'}
          </p>
          <table className="w-full table-fixed text-left">
            <thead className="bg-surface-muted">
              <tr>
                <th className="p-2">Project / allocation</th>
                <th className="w-36 p-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {d.rows.map((r, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="p-2">
                    {r.label}
                    {r.detail && (
                      <p className="text-xs text-muted">{r.detail}</p>
                    )}
                  </td>
                  <td className="p-2 text-right tabular-nums">
                    {r.detail && (
                      <span className="block text-xs text-muted">
                        {r.allocation ? 'Net paid' : 'Earned'}
                      </span>
                    )}
                    {price(r.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="break-inside-avoid">
            {d.amount && (
              <h2 className="mt-4 text-right">
                {d.period ? 'Net paid for period' : 'Transfer'} ·{' '}
                {price(d.amount)}
              </h2>
            )}
            <p className="mt-6 font-semibold">Member balances at issue</p>
            <div className="my-2 grid grid-cols-5 gap-3 bg-surface-muted p-3">
              {Object.entries({
                Earned: d.earned,
                Approved: d.approved,
                'Net paid': d.paid,
                Advance: d.credit,
                Outstanding: d.outstanding,
              }).map(([k, v]) => (
                <div key={k}>
                  {k}
                  <p className="font-semibold">{price(v)}</p>
                </div>
              ))}
            </div>
            {d.title === 'Payment acknowledgement' && (
              <p className="my-10">
                Received by ________________________ Signature
                ____________________ Date __________
              </p>
            )}
            <footer className="mt-8 border-t border-line pt-3 text-center text-xs">
              <strong>{d.studio.name}</strong>
              <p>{d.studio.contacts}</p>
            </footer>
          </div>
        </DocumentPaper>
      </DocumentViewport>
    </div>
  );
}
