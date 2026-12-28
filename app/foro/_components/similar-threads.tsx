"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { findSimilarThreads, type SimilarThread } from "@/interface/forum/forum-similar";

/** Long enough for a pause between words: each search is a request. */
const PAUSE_MS = 400;

/** While a title is written, the questions that look like it. A hint: without an answer nothing shows. */
export function SimilarThreads({ title }: { title: string }) {
  const [threads, setThreads] = useState<SimilarThread[]>([]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const found = title.trim() ? await findSimilarThreads(title).catch(() => []) : [];

      // An answer that arrives after the title changed again is not shown.
      if (current) setThreads(found);
    }, PAUSE_MS);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [title]);

  return (
    <div aria-live="polite" className="empty:hidden">
      {threads.length > 0 ? (
        <div className="fo-alike">
          <b>Ya preguntaron algo parecido</b>
          <ul className="fo-more">
            {threads.map(({ id, title: found, replyCount, solved }) => (
              <li key={id}>
                <Link href={`/foro/hilo/${id}`}>
                  <b>{found}</b> <span>{solved ? "Resuelta" : `${replyCount} ${replyCount === 1 ? "respuesta" : "respuestas"}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
