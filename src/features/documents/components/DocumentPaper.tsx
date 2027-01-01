import { apiUrl } from '../../../services/http/request';
import type { ReactNode, Ref } from 'react';

export function DocumentPaper({
  className,
  paperRef,
  watermark,
  watermarkEnabled,
  watermarkOpacity,
  watermarkSize,
  children,
}: {
  className: string;
  paperRef?: Ref<HTMLElement>;
  watermark?: string;
  watermarkEnabled?: boolean;
  watermarkOpacity?: number;
  watermarkSize?: number;
  children: ReactNode;
}) {
  return (
    <article ref={paperRef} className={'document-paper ' + className}>
      {watermarkEnabled !== false && (
        <img
          className="document-watermark"
          src={
            watermark?.startsWith('/api/branding/assets/')
              ? apiUrl(watermark.slice(4))
              : (watermark ?? '/logo/Antique%20gold%20capture%20symbol-1.png')
          }
          alt=""
          style={
            {
              opacity: watermarkOpacity,
              ...(watermarkSize !== undefined && {
                '--watermark-screen': watermarkSize + '%',
                '--watermark-print': watermarkSize * 2.1 + 'mm',
              }),
            } as React.CSSProperties
          }
        />
      )}
      {children}
    </article>
  );
}
