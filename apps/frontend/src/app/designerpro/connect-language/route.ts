// DesignerPRO addition — not upstream Postiz code.
// GET /designerpro/connect-language?lng=pt — see connect.language.ts.
import { fallbackLng } from '@gitroom/react/translation/i18n.config';
import {
  connectLanguage,
  connectLanguageCookie,
  connectLanguagePage,
} from './connect.language';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const language = connectLanguage(
    new URL(request.url).searchParams.get('lng')
  );
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
  });
  // An unknown or missing language leaves the cookie as it was
  if (language) {
    headers.append(
      'Set-Cookie',
      connectLanguageCookie(
        language,
        (process.env.FRONTEND_URL || '').startsWith('https://')
      )
    );
  }
  return new Response(connectLanguagePage(language || fallbackLng), {
    headers,
  });
}
