import IssueView from "./issue-view";

export { generateMetadata } from "./issue-view";

// Cached for up to 1 hour and refreshed at once whenever an admin saves (see [lang]/layout.tsx).
// Searches and section filters (?q=, ?cat=) are sent to ./search by the middleware.
export async function generateStaticParams() {
  return [];
}

export default async function IssuePage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  return <IssueView lang={lang} slug={slug} />;
}
