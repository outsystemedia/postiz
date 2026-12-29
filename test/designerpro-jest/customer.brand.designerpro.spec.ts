// DesignerPRO addition — not upstream Postiz code.
//
// DesignerPRO customers only see this service in the window that connects a
// channel. This keeps the upstream product name and icon out of that window,
// and out of the publishing errors DesignerPRO relays, after upstream merges.
// Comments, identifiers and translation keys are not checked.
import { createHash } from 'crypto';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import * as ts from 'typescript';

const ROOT = join(__dirname, '..', '..');
const LOCALES = 'libraries/react-shared-libraries/src/translation/locales';
const UPSTREAM_NAME = /\bPostiz\b/;

const CONNECT_SCREENS = [
  'apps/frontend/src/app/(app)/integrations/social',
  'apps/frontend/src/components/launches/continue.integration.tsx',
  'apps/frontend/src/components/new-launch/providers/continue-provider',
  'apps/frontend/src/app/designerpro',
];

const RELAYED_ERRORS = [
  'apps/backend/src/api/routes/no.auth.integrations.controller.ts',
  'libraries/nestjs-libraries/src/integrations/social/facebook.provider.ts',
  'libraries/nestjs-libraries/src/integrations/social/instagram.provider.ts',
  'libraries/nestjs-libraries/src/integrations/social/threads.provider.ts',
];

const listFiles = (path: string): string[] =>
  statSync(join(ROOT, path)).isDirectory()
    ? readdirSync(join(ROOT, path)).flatMap((name) =>
        listFiles(`${path}/${name}`)
      )
    : [path];

const textsOf = (path: string): string[] => {
  const source = ts.createSourceFile(
    path,
    readFileSync(join(ROOT, path), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const texts: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      texts.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return texts;
};

describe('DesignerPRO customer-facing brand', () => {
  const screens = CONNECT_SCREENS.flatMap(listFiles);

  it.each([...screens, ...RELAYED_ERRORS])('%s has no upstream name', (path) => {
    expect(textsOf(path).filter((text) => UPSTREAM_NAME.test(text))).toEqual(
      []
    );
  });

  it.each(readdirSync(join(ROOT, LOCALES)))(
    'the %s texts of the connect screens have no upstream name',
    (locale) => {
      const translations = JSON.parse(
        readFileSync(join(ROOT, LOCALES, locale, 'translation.json'), 'utf8')
      );
      const used = new Set(screens.flatMap(textsOf));
      expect(used.has('back_to_postiz')).toBe(true);
      expect(
        [...used].filter((key) => UPSTREAM_NAME.test(translations[key] ?? ''))
      ).toEqual([]);
    }
  );

  it('serves the DesignerPRO icon', () => {
    const icon = readFileSync(join(ROOT, 'apps/frontend/public/favicon.ico'));
    expect(createHash('sha256').update(icon).digest('hex')).toBe(
      'b254f5328387dac3a09a13ca5f48b95c60e65a7db55b36108a7e80a6f79f3563'
    );
  });
});
