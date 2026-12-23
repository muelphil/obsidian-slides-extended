import { Keymap } from "obsidian";
import type { Preview, SlidePreview } from "../core/authoring/preview";
import type { CommandToken } from "../core/syntax/tokens";
import type { Mark } from "./authoring";
import type { OpenFile } from "./openFile";

/** Text that stands for a value or inline component, or null for its source. */
export function chipText(
    token: Mark,
    source: string,
    preview: SlidePreview | null,
): Preview | null {
    if (!preview || token.repeated) return null;
    if (token.type === "value") return preview.value(token.source);
    const { text, error } = preview.markdown(source);
    return { text: text.replace(/<[^>]*>/g, "").trim(), error };
}

/** Makes text open a file. `openLink` reads the path again. */
export function linkAttributes(path: string): Record<string, string> {
    return { class: "se-link", "data-se-open": path, "aria-label": path };
}

/** Open the file behind a click, if there is one. */
export function openLink(
    event: MouseEvent,
    open: OpenFile,
    accept: (link: HTMLElement) => boolean = () => true,
): boolean {
    const link = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-se-open]",
    );
    const path = link?.dataset.seOpen;
    if (!path || event.button !== 0 || !accept(link)) return false;
    event.preventDefault();
    open(path, Keymap.isModEvent(event));
    return true;
}

export function pillClass({ name, closes }: CommandToken): string {
    const parts = ["se-command", `se-command-${name}`];
    if (closes) parts.push("se-command-end");
    return parts.join(" ");
}
