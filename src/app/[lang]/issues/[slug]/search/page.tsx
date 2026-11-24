import type { Metadata } from "next";
import IssueView, { generateMetadata as issueMetadata } from "../issue-view";

// Never cached: the issue page with a search (?q=) or section filter (?cat=). The middleware sends
// /<lang>/issues/<issue>?q=… here, so visitors never see this address.
export const dynamic = "force-dynamic";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const meta = await issueMetadata({ params });
  return { ...meta, robots: { index: false, follow: true } }; // filtered views are not separate pages for Google
}

export default async function IssueSearchPage({ params, searchParams }: { params: Params; searchParams: Promise<{ q?: string; cat?: string }> }) {
  const [{ lang, slug }, sp] = await Promise.all([params, searchParams]);
  return <IssueView lang={lang} slug={slug} q={sp.q} cat={sp.cat ?? null} />;
}
