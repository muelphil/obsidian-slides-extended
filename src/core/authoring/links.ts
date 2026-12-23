import type { CompiledDeck } from "../compile";
import type { FileLink } from "../extensions";
import type { Theme } from "../resources/theme";
import { argSpans } from "../syntax/args";
import type { CommandToken } from "../syntax/tokens";

/** Files that a command refers to, at their place in the note. */
export function commandLinks(
    deck: CompiledDeck,
    theme: Theme | null,
    token: CommandToken,
): FileLink[] {
    if (token.closes) return [];
    const links: FileLink[] = [
        {
            start: token.nameStart,
            end: token.nameStart + token.name.length,
            path: deck.components.get(token.name, theme)?.path ?? null,
        },
        ...argSpans(token.args).map(({ key, text, start, end }) => ({
            start: token.argsStart + start,
            end: token.argsStart + end,
            path: target(deck, theme, token.name, key, text),
        })),
    ];
    return links.filter(({ path }) => path !== null);
}

function target(
    deck: CompiledDeck,
    theme: Theme | null,
    command: string,
    key: string | null,
    text: string,
): string | null {
    const isLink = text.startsWith("[[");
    const component = deck.components.get(command, theme);
    if (component?.name === "cite") {
        return isLink || key === null || key === "source"
            ? deck.citations.pathOf(text)
            : null;
    }
    if (isLink) return deck.resolve(text);
    if (command !== "slide") return null;
    switch (key) {
        case "template":
            return deck.themes.find(theme, "templates", text);
        case "overlay":
            return deck.themes.find(theme, "overlays", text);
        case "theme":
            return deck.themes.layers(deck.themes.get(text))[0]?.file ?? null;
    }
    return null;
}
