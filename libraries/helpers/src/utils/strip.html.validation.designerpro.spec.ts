// DesignerPRO addition — keep inline article images through the worker's HTML formatter.
// Upstream (v2.26+) gates inline images on the provider's `inlineImages()`;
// WordPress opts in, so the worker passes `inlineImages = true` for it.
import { stripHtmlValidation } from './strip.html.validation';

describe('stripHtmlValidation — DesignerPRO inline media', () => {
  it('preserves only safe src and alt attributes on inline images for HTML providers', () => {
    const result = stripHtmlValidation(
      'html',
      '<p>Before</p><img src="https://postiz.example/uploads/article.jpg" alt="Article image" data-media-id="internal-id" class="wide" onerror="alert(1)"><img src="javascript:alert(1)" alt="Unsafe"><p>After</p>',
      false,
      false,
      false,
      undefined,
      true
    );

    expect(result).toContain(
      '<img src="https://postiz.example/uploads/article.jpg" alt="Article image">'
    );
    expect(result).not.toContain('data-media-id');
    expect(result).not.toContain('class="wide"');
    expect(result).not.toContain('onerror');
    expect(result).not.toContain('javascript:');
    expect(result).toContain('<p>After</p>');
  });

  it('drops images for HTML providers that do not opt in', () => {
    const result = stripHtmlValidation(
      'html',
      '<p>Text</p><img src="https://postiz.example/uploads/a.jpg" alt="a">'
    );
    expect(result).not.toContain('<img');
  });

  it('keeps article structure (lists, quotes, emphasis, captioned figures) for article providers', () => {
    const html =
      '<ol><li>First</li><li>Second</li></ol><blockquote>A real quote</blockquote><p><em>Note</em></p>' +
      '<figure class="post-image"><img src="https://postiz.example/uploads/a.jpg" alt="A street"><figcaption>Photo: <a href="https://commons.wikimedia.org/x">Wikimedia</a></figcaption></figure>';
    const result = stripHtmlValidation('html', html, false, false, false, undefined, true);

    expect(result).toContain('<ol><li>First</li><li>Second</li></ol>');
    expect(result).toContain('<blockquote>A real quote</blockquote>');
    expect(result).toContain('<em>Note</em>');
    expect(result).toContain(
      '<figure class="post-image"><img src="https://postiz.example/uploads/a.jpg" alt="A street"><figcaption>Photo: <a href="https://commons.wikimedia.org/x">Wikimedia</a></figcaption></figure>'
    );
  });

  it('still drops article-only tags for HTML providers without inline images (Telegram)', () => {
    const result = stripHtmlValidation(
      'html',
      '<ol><li>One</li></ol><blockquote>Quote</blockquote><figure><figcaption>Cap</figcaption></figure>'
    );
    expect(result).not.toMatch(/<(ol|blockquote|figure|figcaption)\b/);
    expect(result).toContain('<li>One</li>');
  });
});
