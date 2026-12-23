const SEO_DESCRIPTION =
  'Discover verified homestays, cottages and mountain stays in Dharamshala, McLeod Ganj and Himachal Pradesh.';

export function applyWebSeo(): void {
  if (typeof document === 'undefined') return;

  document.title = 'StayFinder | Dharamshala & Himachal Stays';
  document.documentElement.lang = 'en-IN';

  let description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!description) {
    description = document.createElement('meta');
    description.name = 'description';
    document.head.appendChild(description);
  }
  description.content = SEO_DESCRIPTION;
}
