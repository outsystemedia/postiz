import { fetchMetaPages } from './meta.pages';

const respond = (body: unknown) =>
  Promise.resolve({ json: () => Promise.resolve(body) } as Response);

describe('fetchMetaPages', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('adds the Pages of every business portfolio to the direct Pages', async () => {
    const calls: string[] = [];
    global.fetch = jest.fn((input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/me/accounts')) {
        return respond({
          data: [
            { id: '1', name: 'Direct', access_token: 'a' },
            { id: '3', name: 'Shared, no token here' },
          ],
        });
      }
      if (url.includes('/me/businesses')) {
        return respond({ data: [{ id: 'b1' }, { id: 'b2' }] });
      }
      if (url.includes('/b1/owned_pages')) {
        return respond({
          data: [{ id: '2', name: 'Portfolio', access_token: 'b' }],
          paging: {
            next: 'https://graph.facebook.com/v25.0/b1/owned_pages?after=x',
          },
        });
      }
      if (url.includes('after=x')) {
        return respond({
          data: [{ id: '3', name: 'Shared', access_token: 'c' }],
        });
      }
      if (url.includes('/b2/')) {
        return respond({ error: { message: 'no access' } });
      }
      return respond({ data: [] });
    }) as unknown as typeof fetch;

    const pages = await fetchMetaPages('token', 'id,name,access_token');

    expect(pages.map((p) => [p.id, p.access_token])).toEqual([
      ['1', 'a'],
      ['3', 'c'],
      ['2', 'b'],
    ]);
    expect(calls.some((u) => u.includes('/b1/client_pages'))).toBe(true);
  });

  it('still returns the direct Pages without business_management', async () => {
    global.fetch = jest.fn((input: RequestInfo | URL) =>
      String(input).includes('/me/accounts')
        ? respond({ data: [{ id: '1', access_token: 'a' }] })
        : respond({ error: { message: '(#100) Missing Permission' } })
    ) as unknown as typeof fetch;

    await expect(fetchMetaPages('token', 'id')).resolves.toEqual([
      { id: '1', access_token: 'a' },
    ]);
  });
});
