import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Icon } from "@/components/icons";
import { feedHref } from "@/interface/forum/forum-links";
import { getForumCategories, getForumDraftOwner } from "@/interface/forum/forum-read";

import { NewThreadForm } from "../../../_components/new-thread-form";

export const metadata: Metadata = { title: "Preguntar o proponer" };

// Reads the session cookie: never prerendered.
export const dynamic = "force-dynamic";

export default async function NewThreadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const returnTo = `/foro/c/${slug}/nuevo`;
  const [categories, memberId] = await Promise.all([getForumCategories(returnTo), getForumDraftOwner(returnTo)]);
  const category = categories.find((candidate) => candidate.slug === slug);

  if (!category) {
    notFound();
  }

  return (
    <div data-wide className="pb-16">
      <NewThreadForm categorySlug={category.slug} memberId={memberId}>
        <Link href={feedHref({ category: category.slug })} className="inline-flex min-h-11 items-center gap-2 text-[1.0625rem] font-semibold underline-offset-4 hover:underline">
          <Icon name="left" className="size-5" />
          {category.name}
        </Link>
        <h1 className="mt-2 font-display text-[clamp(2rem,4.4vw,4rem)] leading-none">¿Qué tienes en mente?</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Se publica en <strong className="font-bold text-foreground">{category.name}</strong>.
        </p>
      </NewThreadForm>
    </div>
  );
}
