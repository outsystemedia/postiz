import { Metadata } from 'next';
import { ReactNode } from 'react';

// DesignerPRO addition: without a title the browser tab shows the raw URL
export const metadata: Metadata = {
  title: 'DesignerPRO',
};

export default async function IntegrationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="bg-[#0B0A0A] flex flex-1 min-h-screen w-screen">
      {children}
    </div>
  );
}
