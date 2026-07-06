import { Helmet } from "react-helmet-async";

const SITE = "https://aetherion-oracle.com";

type Props = {
  title: string;
  description: string;
  path: string;
  ogTitle?: string;
  ogDescription?: string;
  /** Emit <meta name="robots" content="noindex,nofollow"> — for private/internal routes. */
  noIndex?: boolean;
};

export function PageHead({ title, description, path, ogTitle, ogDescription, noIndex }: Props) {
  const url = `${SITE}${path}`;
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noIndex && <meta name="robots" content="noindex,nofollow" />}
      <link rel="canonical" href={url} />
      <meta property="og:title" content={ogTitle ?? title} />
      <meta property="og:description" content={ogDescription ?? description} />
      <meta property="og:url" content={url} />
      <meta name="twitter:title" content={ogTitle ?? title} />
      <meta name="twitter:description" content={ogDescription ?? description} />
    </Helmet>
  );
}

