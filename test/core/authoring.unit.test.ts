import { complete } from "../../src/core/authoring/complete";
import { SlidePreview } from "../../src/core/authoring/preview";
import { compile } from "./memoryHost";

const files = {
    "Themes/base/theme.yaml":
        "name: base\nvars:\n  accent: red\nclasses:\n  table:\n    compact: Small\n    striped: Rows",
    "Themes/base/templates/default.md":
        "---\ndescription: Plain\nprops:\n  depth: 2\n---\n{{ slots.content }}",
    "Themes/base/overlays/bar.md": "bar",
    "Components/pair.md": "{{ slots.left }}{{ slots.right }}",
    "Papers/Zang.md":
        "---\ntitle: On things\nauthors: [Li Zang]\nyear: 2024\n---",
};
const deck = compile("# Hi", { files, properties: { theme: "base" } });
const slide = deck.slides[0];

/** `|` marks the cursor. */
function at(text: string) {
    const cursor = text.lastIndexOf("|");
    const before = text.slice(0, cursor);
    const result = complete({
        deck,
        slide,
        before,
        after: text.slice(cursor + 1),
    });
    return (
        result && {
            labels: result.items.map(({ label }) => label),
            /** Text after choosing the first suggestion. */
            first: before.slice(0, result.from) + result.items[0].insert,
        }
    );
}

describe("completion", () => {
    it("offers commands and closes them", () => {
        expect(at("<!--pai|")?.first).toBe(
            "<!--pair -->\n<!--slot left-->\n\n<!--slot right-->\n\n<!--pair-end-->",
        );
        expect(at("<!--sty|-->")?.first).toBe("<!--style ");
        expect(at("<!--ci|")?.first).toBe("<!--cite -->");
    });

    it("offers arguments that are not there yet", () => {
        expect(at("<!--slide |")?.labels).toContain("template");
        expect(at("<!--slide template=default |")?.labels).toEqual(
            expect.arrayContaining(["depth", "accent"]),
        );
        expect(at("<!--slide theme=base |")?.labels).not.toContain("theme");
    });

    it.each([
        ["<!--slide template=|", ["default"]],
        ['<!--slide overlay="b|', ["bar"]],
        ["<!--slide theme=|", ["base", "meridian", "meridian-dark"]],
        ['<!--style class="compact s|', ["striped"]],
        ["<!--pair-->\n<!--slot l|", ["left"]],
        ["[@za|", ["zang2024"]],
        ["{{ headings.h1.cur|", ["current"]],
        ["{{ title | upp|", ["upper"]],
        ["<!--if vars.acc|", ["accent"]],
        ["<!--for x in outl|", ["outline"]],
        ["<!--toc depth={vars.acc|", ["accent"]],
    ])("completes %s", (text, labels) => {
        expect(at(text)?.labels).toEqual(labels);
    });

    it.each([
        "plain |",
        "`{{ ti|",
        "```\n<!--sl|",
        "<!--done--> |",
        "<!-- a note\n\nnext |",
    ])("stays quiet in %j", (text) => {
        expect(at(text)).toBeNull();
    });
});

describe("preview", () => {
    const preview = new SlidePreview(deck, slide);

    it("evaluates values on a slide", () => {
        expect(preview.value(" headings.h1.current.title ").text).toBe("Hi");
        expect(preview.value("nope").error).toContain("nope");
    });

    it("renders inline components", () => {
        expect(preview.markdown("<!--cite [[Zang]]-->").text).toContain(
            "Zang (2024)",
        );
        expect(deck.diagnostics).toEqual([]);
    });
});
