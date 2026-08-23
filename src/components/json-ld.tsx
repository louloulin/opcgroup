import { siteConfig } from "@/lib/metadata";

/**
 * JSON-LD structured data components. Server-rendered as <script> tags.
 * Pick the right shape per page:
 *  - <OrganizationJsonLd /> — root layout (Organization)
 *  - <WebsiteJsonLd /> — root layout (WebSite with SearchAction)
 *  - <BreadcrumbJsonLd items={[{name,url}]} /> — secondary pages
 *  - <ItemListJsonLd name items /> — listing pages (communities, products, news)
 */

interface BaseProps {
  id?: string;
}

export function OrganizationJsonLd({ id = "org" }: BaseProps) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteConfig.url}#organization`,
    name: siteConfig.name,
    alternateName: siteConfig.shortName,
    url: siteConfig.url,
    description: siteConfig.description,
    logo: `${siteConfig.url}/icon-512.png`,
    sameAs: [
      "https://github.com/lumosaigroup/opcgroup",
    ],
  };
  return <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export function WebsiteJsonLd({ id = "website" }: BaseProps) {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteConfig.url}#website`,
    name: siteConfig.name,
    url: siteConfig.url,
    inLanguage: "zh-CN",
    publisher: { "@id": `${siteConfig.url}#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteConfig.url}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
  return <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

interface BreadcrumbItem { name: string; url: string }

export function BreadcrumbJsonLd({ items, id = "breadcrumb" }: { items: BreadcrumbItem[]; id?: string }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: it.name,
      item: it.url.startsWith("http") ? it.url : `${siteConfig.url}${it.url}`,
    })),
  };
  return <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

interface ListItem { name: string; url: string; description?: string }

export function ItemListJsonLd({
  name,
  description,
  items,
  id = "itemlist",
}: {
  name: string;
  description?: string;
  items: ListItem[];
  id?: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    description,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 20).map((it, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      url: it.url.startsWith("http") ? it.url : `${siteConfig.url}${it.url}`,
      name: it.name,
      description: it.description,
    })),
  };
  return <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export function ArticleJsonLd({
  title,
  description,
  url,
  datePublished,
  author,
  image,
  id = "article",
}: {
  title: string;
  description: string;
  url: string;
  datePublished: string;
  author?: string;
  image?: string;
  id?: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    image: image ? [image] : undefined,
    datePublished,
    author: author ? { "@type": "Person", name: author } : { "@type": "Organization", name: siteConfig.name },
    publisher: {
      "@type": "Organization",
      "@id": `${siteConfig.url}#organization`,
      name: siteConfig.name,
      logo: { "@type": "ImageObject", url: `${siteConfig.url}/icon-512.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url.startsWith("http") ? url : `${siteConfig.url}${url}` },
  };
  return <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
