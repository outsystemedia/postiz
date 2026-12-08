import { META_GRAPH_API_VERSION } from '@gitroom/nestjs-libraries/integrations/social/facebook.provider';

const graph = (path: string) =>
  `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${path}`;

/**
 * DesignerPRO: every Facebook Page the person can publish to.
 *
 * `/me/accounts` only lists Pages where the person has a direct Page role.
 * Pages they reach through a business portfolio (an agency assigned to its
 * own or to its clients' Pages in Business Suite) are missing there, so the
 * portfolios' owned_pages and client_pages are read as well
 * (business_management). A Page listed more than once keeps the entry that
 * carries a Page token.
 */
export async function fetchMetaPages(
  accessToken: string,
  fields: string
): Promise<any[]> {
  const pages = new Map<string, any>();

  const collect = async (startUrl: string) => {
    let url: string | undefined = startUrl;
    while (url) {
      const response: any = await (await fetch(url)).json();
      for (const page of response?.data ?? []) {
        const id = String(page.id);
        const known = pages.get(id);
        if (!known || (!known.access_token && page.access_token)) {
          pages.set(id, page);
        }
      }
      url = response?.paging?.next;
    }
  };

  await collect(
    graph(`me/accounts?fields=${fields}&limit=100&access_token=${accessToken}`)
  );

  try {
    let businessesUrl: string | undefined = graph(
      `me/businesses?fields=id&limit=100&access_token=${accessToken}`
    );
    while (businessesUrl) {
      const businesses: any = await (await fetch(businessesUrl)).json();
      for (const business of businesses?.data ?? []) {
        for (const edge of ['owned_pages', 'client_pages']) {
          try {
            await collect(
              graph(
                `${business.id}/${edge}?fields=${fields}&limit=100&access_token=${accessToken}`
              )
            );
          } catch {
            // one portfolio failing must not hide the others
          }
        }
      }
      businessesUrl = businesses?.paging?.next;
    }
  } catch {
    // without business_management only the direct Pages are listed
  }

  return [...pages.values()];
}
