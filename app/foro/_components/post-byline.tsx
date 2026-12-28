import { AuthorSeal } from "./author-seal";
import { PostTime } from "./post-time";

interface PostBylineProps {
  authorName: string;
  mine: boolean;
  createdAt: Date;
  editedAt?: Date | null;
  now: Date;
  /** The category, on a list that mixes them. */
  where?: string;
}

/** Who wrote a post, where and when: the first line of a question and of a reply. */
export function PostByline({ authorName, mine, createdAt, editedAt, now, where }: PostBylineProps) {
  return (
    <p className="fo-by">
      <AuthorSeal name={authorName} />
      <b>
        {authorName}
        {mine ? <span className="fo-you"> (tú)</span> : null}
      </b>
      {where ? <span>{where}</span> : null}
      <span>
        <PostTime date={createdAt} now={now} />
        {editedAt ? (
          <>
            , editado <PostTime date={editedAt} now={now} />
          </>
        ) : null}
      </span>
    </p>
  );
}
