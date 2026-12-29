// DesignerPRO addition — not upstream Postiz code.
//
// The window that connects a channel shows this service's screens in the
// language of the `i18next` cookie (see `app/(app)/layout.tsx`), and falls
// back to English without it. DesignerPRO opens that window on this page
// first, with its user's language: the page stores the cookie, tells
// DesignerPRO it is ready, and DesignerPRO sends the window on to the
// platform's sign-in. The platform then comes back to
// /integrations/social/:provider, which reads the cookie.
//
// The page redirects nowhere by itself and reads nothing but `lng`.
import {
  cookieName,
  fallbackLng,
  languages,
} from '@gitroom/react/translation/i18n.config';

export const CONNECT_LANGUAGE_PATH = '/designerpro/connect-language';

// What DesignerPRO waits for before it moves the window on
export const CONNECT_LANGUAGE_READY = 'designerpro:connect-language-ready';

const ONE_YEAR = 60 * 60 * 24 * 365;

// "pt-BR", "pt" or "PT" give "pt"; anything this service has no locale for
// gives null
export const connectLanguage = (value: string | null | undefined) => {
  const code = String(value || '')
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
  return languages.includes(code) ? code : null;
};

export const connectLanguageCookie = (language: string, secure: boolean) =>
  `${cookieName}=${language}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${
    secure ? '; Secure' : ''
  }`;

const TEXTS: Record<string, { title: string; body: string }> = {
  pt: {
    title: 'Abrindo a conexão',
    body: 'Em instantes você vai entrar na rede social para autorizar a DesignerPRO.',
  },
  es: {
    title: 'Abriendo la conexión',
    body: 'En unos instantes iniciarás sesión en la red social para autorizar a DesignerPRO.',
  },
  en: {
    title: 'Opening the connection',
    body: 'In a moment you will sign in to the social network to authorize DesignerPRO.',
  },
};

export const connectLanguagePage = (language: string) => {
  const text = TEXTS[language] || TEXTS[fallbackLng];
  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>DesignerPRO</title>
<link rel="icon" href="/favicon.ico" sizes="any">
<style>
  @font-face {
    font-family: 'Inter'; font-style: normal; font-weight: 400 700; font-display: swap;
    src: url('/designerpro/inter-latin-400-700.woff2') format('woff2');
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    display: flex; flex-direction: column; min-height: 100vh;
    background: #ffffff; color: #1a1a1a;
    font-family: 'Inter', ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  header {
    display: flex; align-items: center; justify-content: center;
    height: 56px; border-bottom: 1px solid #ebebeb;
  }
  header img { display: block; height: 20px; width: auto; }
  main {
    flex: 1; display: flex; align-items: center; justify-content: center;
    padding: 24px; text-align: center;
    background-image: radial-gradient(rgba(26, 26, 26, 0.07) 1px, transparent 1px);
    background-size: 16px 16px; background-position: center;
  }
  h1 { margin: 0 0 12px; font-size: 26px; line-height: 1.15; font-weight: 500; letter-spacing: -0.03em; }
  p { margin: 0 auto; max-width: 400px; font-size: 16px; line-height: 1.5; color: #737373; }
  .spinner {
    width: 40px; height: 40px; margin: 32px auto 0; border-radius: 50%;
    border: 3px solid #ff2780; border-top-color: transparent;
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
</head>
<body>
<header><img src="/designerpro/designerpro-logo.svg" alt="DesignerPRO" width="2564" height="427"></header>
<main>
  <div>
    <h1>${text.title}</h1>
    <p>${text.body}</p>
    <div class="spinner" role="status" aria-label="${text.title}"></div>
  </div>
</main>
<script>
  try {
    if (window.opener) {
      window.opener.postMessage({ type: '${CONNECT_LANGUAGE_READY}' }, '*');
    }
  } catch (e) {}
</script>
</body>
</html>
`;
};
