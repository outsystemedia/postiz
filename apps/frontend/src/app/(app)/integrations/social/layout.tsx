// DesignerPRO addition — not upstream Postiz code.
//
// DesignerPRO customers only see this service in the window that connects a
// channel. This layout dresses that window in DesignerPRO's design system:
// the wrapper class scopes `designerpro.connect.css` to these screens, so the
// rest of the app keeps the upstream look. The screens themselves (texts,
// logic, requests) are upstream code and are not changed by this layout.
import { Metadata } from 'next';
import localFont from 'next/font/local';
import { ReactNode } from 'react';
import './designerpro.connect.css';
import { DesignerproClientOnly } from './designerpro.client.only';

// without a title the browser tab shows the raw URL
export const metadata: Metadata = {
  title: 'DesignerPRO',
};

// Inter, as on designerpro.app; the same file serves
// /designerpro/connect-language
const designerproFont = localFont({
  src: '../../../../../public/designerpro/inter-latin-400-700.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--designerpro-font',
});

export default async function IntegrationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className={`designerpro-connect ${designerproFont.variable}`}>
      <header className="designerpro-connect__header">
        <img
          className="designerpro-connect__logo"
          src="/designerpro/designerpro-logo.svg"
          alt="DesignerPRO"
          width={2564}
          height={427}
        />
      </header>
      <main className="designerpro-connect__main">
        <DesignerproClientOnly>{children}</DesignerproClientOnly>
      </main>
    </div>
  );
}
