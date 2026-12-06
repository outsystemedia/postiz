// DesignerPRO addition — regression coverage for inline article images.
// Since v2.26 the sanitizer is upstream's own (it allows safe <img>); this
// keeps guarding the behaviour DesignerPRO's WordPress articles rely on,
// against the real DOMPurify.
import { sanitizePostContent } from './sanitize.post.content';

describe('sanitizePostContent — DesignerPRO inline media', () => {
  it('keeps safe inline images and strips unsafe markup', () => {
    const content = sanitizePostContent(
      '<p>Intro</p><img src="https://postiz.example/uploads/article.jpg" alt="Article image" onerror="alert(1)"><img src="javascript:alert(1)" alt="Unsafe">'
    );

    expect(content).toContain('<p>Intro</p>');
    expect(content).toContain(
      'src="https://postiz.example/uploads/article.jpg"'
    );
    expect(content).toContain('alt="Article image"');
    expect(content).not.toContain('onerror');
    expect(content).not.toContain('javascript:');
  });
});
