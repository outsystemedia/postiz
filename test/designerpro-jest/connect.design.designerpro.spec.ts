// DesignerPRO addition — not upstream Postiz code.
//
// The window that connects a channel is restyled by one scoped stylesheet
// that matches upstream's own Tailwind classes, and shown in the language
// DesignerPRO passes to /designerpro/connect-language. These checks fail when
// an upstream merge changes something that stylesheet or those texts rely on,
// so the merge itself brings them up to date. Rendering is not tested here.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import * as ts from 'typescript';
import {
  CONNECT_LANGUAGE_PATH,
  CONNECT_LANGUAGE_READY,
  connectLanguage,
  connectLanguageCookie,
  connectLanguagePage,
} from '../../apps/frontend/src/app/designerpro/connect-language/connect.language';

const ROOT = join(__dirname, '..', '..');
const LOCALES = 'libraries/react-shared-libraries/src/translation/locales';
const SOCIAL = 'apps/frontend/src/app/(app)/integrations/social';
const STYLESHEET = `${SOCIAL}/designerpro.connect.css`;

// Every file whose markup the stylesheet matches
const STYLED = [
  'apps/frontend/src/components/launches/continue.integration.tsx',
  'apps/frontend/src/components/launches/connect.link.tsx',
  'apps/frontend/src/components/new-launch/providers/continue-provider',
  'libraries/react-shared-libraries/src/form/button.tsx',
];

// The screens a DesignerPRO customer reads
const SCREENS = [
  'apps/frontend/src/components/launches/continue.integration.tsx',
  'apps/frontend/src/components/new-launch/providers/continue-provider',
];

// The languages of DesignerPRO besides English, which the defaults cover
const DESIGNERPRO_LOCALES = ['pt', 'es'];

const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const listFiles = (path: string): string[] =>
  statSync(join(ROOT, path)).isDirectory()
    ? readdirSync(join(ROOT, path)).flatMap((name) =>
        listFiles(`${path}/${name}`)
      )
    : [path];

const stringsOf = (path: string): string[] => {
  const source = ts.createSourceFile(
    path,
    read(path),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const strings: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      strings.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return strings;
};

// The translation keys a screen reads: t('key', ...) and the pickers'
// `key`, `titleKey` and `titleMultipleKey` settings
const keysOf = (path: string): string[] => {
  const source = ts.createSourceFile(
    path,
    read(path),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const keys: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 't' &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      keys.push(node.arguments[0].text);
    }
    if (
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      ['key', 'titleKey', 'titleMultipleKey'].includes(node.name.text) &&
      ts.isStringLiteralLike(node.initializer)
    ) {
      keys.push(node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return keys;
};

describe('DesignerPRO connect window design', () => {
  const css = read(STYLESHEET);
  const matched = [...css.matchAll(/\[class~='([^']+)'\]/g)].map(
    ([, name]) => name
  );
  const classes = new Set(
    STYLED.flatMap(listFiles)
      .filter((path) => /\.tsx?$/.test(path))
      .flatMap(stringsOf)
      .flatMap((text) => text.split(/\s+/))
  );

  it('matches classes of the upstream screens', () => {
    expect(matched.length).toBeGreaterThan(20);
  });

  it.each([...new Set(matched)])(
    'the class %s still exists in the connect screens',
    (name) => {
      expect(classes.has(name)).toBe(true);
    }
  );

  it('scopes every rule to the connect window', () => {
    const selectors = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@keyframes[^{]+\{[^{}]*\{[^}]*\}\s*\}/g, '')
      .replace(/@media[^{]+\{/g, '')
      .match(/[^{}]+(?=\{)/g)!
      // the commas between selectors, not those inside :is(...)
      .flatMap((group) => group.split(/,(?![^(]*\))/))
      .map((selector) => selector.trim())
      .filter(Boolean);
    expect(
      selectors.filter(
        (selector) => !selector.startsWith('.designerpro-connect')
      )
    ).toEqual([]);
  });

  it('wraps the screens, loads the stylesheet and shows the logo', () => {
    const layout = read(`${SOCIAL}/layout.tsx`);
    expect(layout).toContain("import './designerpro.connect.css'");
    expect(layout).toContain('className={`designerpro-connect ');
    expect(layout).toContain('/designerpro/designerpro-logo.svg');
    for (const file of ['designerpro-logo.svg', 'inter-latin-400-700.woff2']) {
      expect(
        statSync(join(ROOT, 'apps/frontend/public/designerpro', file)).size
      ).toBeGreaterThan(0);
    }
  });

  it('lets signed-out customers reach the page and files of the window', () => {
    expect(read('apps/frontend/src/proxy.ts')).toContain(
      "nextUrl.pathname.startsWith('/designerpro/')"
    );
    expect(CONNECT_LANGUAGE_PATH.startsWith('/designerpro/')).toBe(true);
  });
});

describe('DesignerPRO connect window language', () => {
  const used = [...new Set(SCREENS.flatMap(listFiles).flatMap(keysOf))];

  it('reads the keys of the screens', () => {
    expect(used).toEqual(
      expect.arrayContaining(['adding_channel', 'channel_connected', 'save'])
    );
  });

  it.each(DESIGNERPRO_LOCALES)(
    'every text of the connect screens is translated in %s',
    (locale) => {
      const translations = JSON.parse(
        read(`${LOCALES}/${locale}/translation.json`)
      );
      expect(used.filter((key) => !translations[key])).toEqual([]);
    }
  );

  it.each([
    ['pt-BR', 'pt'],
    ['pt', 'pt'],
    ['PT_br', 'pt'],
    ['es', 'es'],
    ['en', 'en'],
    [' en-US ', 'en'],
  ])('maps the DesignerPRO language %p to %p', (value, language) => {
    expect(connectLanguage(value)).toBe(language);
  });

  it.each([null, undefined, '', 'xx', 'pt;x=1', '../en', '<script>'])(
    'ignores the language %p',
    (value) => {
      expect(connectLanguage(value)).toBeNull();
    }
  );

  it('stores the language for the whole service, for a year', () => {
    expect(connectLanguageCookie('pt', true)).toBe(
      'i18next=pt; Path=/; Max-Age=31536000; SameSite=Lax; Secure'
    );
    expect(connectLanguageCookie('es', false)).toBe(
      'i18next=es; Path=/; Max-Age=31536000; SameSite=Lax'
    );
  });

  it.each([
    ['pt', 'Abrindo a conexão'],
    ['es', 'Abriendo la conexión'],
    ['en', 'Opening the connection'],
    ['de', 'Opening the connection'],
  ])('writes the %s page in its language', (language, title) => {
    const page = connectLanguagePage(language);
    expect(page).toContain(`<html lang="${language}">`);
    expect(page).toContain(`<h1>${title}</h1>`);
    expect(page).toContain(CONNECT_LANGUAGE_READY);
    expect(page).not.toMatch(/postiz/i);
  });

  it('only tells the opener it is ready, and sends the window nowhere', () => {
    const page = connectLanguagePage('pt');
    expect(page).not.toMatch(/location|href=["']http|<meta[^>]+refresh/i);
  });
});
