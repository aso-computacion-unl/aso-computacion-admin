import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FORUM_THREAD_TITLE_MAX_LENGTH } from "@/domain/forum";
import { newThreadHref } from "@/interface/forum/forum-links";
import { getForumCategories, getForumDraftOwner } from "@/interface/forum/forum-read";

import { ForumFrame } from "../../../_components/forum-frame";
import { NewThreadForm } from "../../../_components/new-thread-form";

export const metadata: Metadata = { title: "Nueva pregunta" };

// Reads the session cookie: never prerendered.
export const dynamic = "force-dynamic";

interface NewThreadPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ titulo?: string | string[] }>;
}

export default async function NewThreadPage({ params, searchParams }: NewThreadPageProps) {
  const [{ slug }, { titulo }] = await Promise.all([params, searchParams]);
  const returnTo = newThreadHref(slug);
  const [categories, memberId] = await Promise.all([getForumCategories(returnTo), getForumDraftOwner(returnTo)]);

  if (!categories.some((category) => category.slug === slug)) {
    notFound();
  }

  const names = categories.map(({ slug, name }) => ({ slug, name }));

  return (
    <ForumFrame nav={{ categories: names, active: slug }}>
      <h1>Nueva pregunta</h1>
      <NewThreadForm categories={names} categorySlug={slug} initialTitle={typeof titulo === "string" ? titulo.slice(0, FORUM_THREAD_TITLE_MAX_LENGTH) : ""} memberId={memberId} />
    </ForumFrame>
  );
}
