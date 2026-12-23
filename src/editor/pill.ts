import type { Preview, SlidePreview } from "../core/authoring/preview";
import type { CommandToken, Token } from "../core/syntax/tokens";

/** Text that stands for a value or inline component, or null for its source. */
export function chipText(
    token: Exclude<Token, { type: "text" }>,
    source: string,
    preview: SlidePreview | null,
): Preview | null {
    if (!preview) return null;
    if (token.type === "value") return preview.value(token.source);
    const { text, error } = preview.markdown(source);
    return { text: text.replace(/<[^>]*>/g, "").trim(), error };
}

export function pillClass({ name, closes }: CommandToken): string {
    const parts = ["se-command", `se-command-${name}`];
    if (closes) parts.push("se-command-end");
    return parts.join(" ");
}
