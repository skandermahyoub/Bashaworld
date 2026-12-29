/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Dynamic SEO, OpenGraph, Canonical & Schema.org JSON-LD Utilities
 * Powers search engine discoverability for storefront pages and Magazine/Blog articles.
 */

import { MagazineArticle } from '../types';

const DEFAULT_SEO = {
  title: 'عالم الباشا | تسوق الشيشة، الفيب، العطور، الزهور والحيوانات الأليفة في عدن',
  description:
    'وجهتك الأولى في عدن - خور مكسر للتسوق الفاخر: شيش كريستال، أجهزة فيب أصلية، دهن عود وعطور ملكية، باقات زهور وهدايا، ومستلزمات الحيوانات الأليفة مع توصيل سريع.',
  image: '/assets/images/hero_slide_welcome_1798544751667.jpg',
  keywords:
    'عالم الباشا, عدن, خور مكسر, شيشة كريستال, فيب عدن, عطور ودهن عود, زهور وهدايا عدن, مستلزمات حيوانات أليفة, توصيل عدن',
};

const ARTICLE_SCHEMA_ID = 'albasha-schema-article';
const BLOG_SCHEMA_ID = 'albasha-schema-blog';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

function upsertJsonLd(id: string, data: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }
  const script = (existing as HTMLScriptElement | null) || document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(script);
}

export function getArticleSlug(article: MagazineArticle): string {
  return (article.slug || article.id).trim();
}

export function getArticleShareUrl(article: MagazineArticle): string {
  if (typeof window === 'undefined') return `/?article=${encodeURIComponent(getArticleSlug(article))}`;
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('article', getArticleSlug(article));
  return url.toString();
}

function resolveAbsoluteImageUrl(imgPath: string): string {
  if (typeof window === 'undefined') return imgPath;
  if (/^https?:\/\//i.test(imgPath)) return imgPath;
  return `${window.location.origin}${imgPath.startsWith('/') ? '' : '/'}${imgPath}`;
}

export function applyDefaultStorefrontSeo(): void {
  if (typeof document === 'undefined') return;
  const canonicalUrl =
    typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '/';
  const absImg = resolveAbsoluteImageUrl(DEFAULT_SEO.image);

  document.title = DEFAULT_SEO.title;
  upsertMeta('name', 'description', DEFAULT_SEO.description);
  upsertMeta('name', 'keywords', DEFAULT_SEO.keywords);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:title', DEFAULT_SEO.title);
  upsertMeta('property', 'og:description', DEFAULT_SEO.description);
  upsertMeta('property', 'og:image', absImg);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('name', 'twitter:title', DEFAULT_SEO.title);
  upsertMeta('name', 'twitter:description', DEFAULT_SEO.description);
  upsertMeta('name', 'twitter:image', absImg);
  upsertCanonical(canonicalUrl);
  upsertJsonLd(ARTICLE_SCHEMA_ID, null);
}

export function applyArticleSeo(article: MagazineArticle, storeNameAr?: string): void {
  if (typeof document === 'undefined') return;
  const title = article.seoTitle || `${article.title} | مجلة عالم الباشا`;
  const description = (article.seoDescription || article.subtitle || '').slice(0, 160);
  const keywords = (article.keywords?.length ? article.keywords : article.tags || []).join(', ');
  const url = getArticleShareUrl(article);
  const absImg = resolveAbsoluteImageUrl(article.coverImage);

  document.title = title;
  upsertMeta('name', 'description', description);
  if (keywords) upsertMeta('name', 'keywords', keywords);
  upsertMeta('property', 'og:type', 'article');
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', absImg);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'article:published_time', article.publishedAt);
  if (storeNameAr) upsertMeta('property', 'article:section', storeNameAr);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', absImg);
  upsertCanonical(url);

  upsertJsonLd(ARTICLE_SCHEMA_ID, {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description,
    image: [absImg],
    inLanguage: 'ar',
    datePublished: article.publishedAt,
    dateModified: article.publishedAt,
    articleSection: storeNameAr || 'مجلة عالم الباشا',
    keywords,
    author: {
      '@type': 'Organization',
      name: article.authorName || 'هيئة تحرير مجلة عالم الباشا',
    },
    publisher: {
      '@type': 'Organization',
      name: 'عالم الباشا | ALBASHA WORLD',
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    wordCount: article.content.trim().split(/\s+/).length,
  });
}

export function injectBlogIndexJsonLd(articles: MagazineArticle[]): void {
  if (typeof document === 'undefined' || articles.length === 0) return;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  upsertJsonLd(BLOG_SCHEMA_ID, {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'مجلة عالم الباشا',
    description: 'مقالات وأدلة متخصصة في العطور ودهن العود، الفيب، الشيشة الكريستال، الزهور والهدايا، والعناية بالحيوانات الأليفة في عدن.',
    inLanguage: 'ar',
    publisher: {
      '@type': 'Organization',
      name: 'عالم الباشا | ALBASHA WORLD',
    },
    blogPost: articles.map((a) => ({
      '@type': 'BlogPosting',
      headline: a.title,
      description: (a.seoDescription || a.subtitle).slice(0, 160),
      url: `${origin}/?article=${encodeURIComponent(getArticleSlug(a))}`,
      image: resolveAbsoluteImageUrl(a.coverImage),
      datePublished: a.publishedAt,
      inLanguage: 'ar',
      keywords: (a.keywords?.length ? a.keywords : a.tags || []).join(', '),
      author: {
        '@type': 'Organization',
        name: a.authorName,
      },
    })),
  });
}
