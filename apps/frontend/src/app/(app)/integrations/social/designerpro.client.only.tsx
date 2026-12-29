'use client';
// DesignerPRO addition — not upstream Postiz code.
//
// On the server, i18next does not read the `i18next` cookie, so every
// server-rendered text comes out in English and React re-renders it in the
// customer's language on the client, logging a hydration error. The connect
// screens fetch everything they show from the browser anyway, so they are only
// rendered there, after a neutral spinner with no text.
import { ReactNode, useEffect, useState } from 'react';

export const DesignerproClientOnly = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <div className="designerpro-connect__pending" aria-busy="true">
        <span className="designerpro-connect__spinner" />
      </div>
    );
  }
  return <>{children}</>;
};
