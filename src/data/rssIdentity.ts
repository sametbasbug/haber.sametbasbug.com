// The original feed used the .dev permalink as its GUID. Keep that exact
// value as an opaque identifier so reader subscriptions do not replay stories.
export function stableFeedGuid(site: string, slug: string): string {
  const origin = new URL(site).origin;
  const idOrigin = ['https://haber.sametbasbug.com', 'https://haber.sametbasbug.dev'].includes(origin)
    ? 'https://haber.sametbasbug.dev' : origin;
  const id = new URL('/' + encodeURIComponent(slug) + '/', idOrigin).href.replaceAll('&', '&amp;');
  return '<guid isPermaLink="false">' + id + '</guid>';
}
