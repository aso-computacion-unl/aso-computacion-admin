/**
 * The content width of the forum's wide pages (the home, a thread, the sign-in), the landing's: up to 90rem with its
 * side padding, or the notch of a phone held sideways when it is wider. The pill header lines up with it.
 */
export const FORUM_WRAP = "mx-auto w-full max-w-[90rem] pr-[max(clamp(1.25rem,4.4vw,4rem),env(safe-area-inset-right))] pl-[max(clamp(1.25rem,4.4vw,4rem),env(safe-area-inset-left))]";

/** The blue band at the head of a page: it runs up behind the floating pill header (its height, 3.75rem, and its offset). */
export const FORUM_BAND = "-mt-[calc(3.75rem+max(0.625rem,env(safe-area-inset-top)))] bg-blue pt-[calc(3.75rem+max(0.625rem,env(safe-area-inset-top)))] text-foreground";

/**
 * For a box with a light ground of its own inside a blue one: its text is ink and its `danger` the one of the paper.
 * `destructive` is a fill that never changes with the ground, so it still holds that red.
 */
export const PAPER_STATES = "text-ink [--color-danger:var(--color-destructive)]";
