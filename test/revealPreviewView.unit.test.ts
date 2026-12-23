import {
    type CompiledNote,
    lineOfSlide,
    slideAtLine,
} from "../src/platform/deckService";
import { compile } from "./core/memoryHost";

function note(
    markdown: string,
    files: Record<string, string> = {},
    firstLine = 3,
): CompiledNote {
    return { ...compile(markdown, { files }), firstLine };
}

test("a rule inside a code fence does not start a slide", () => {
    const deck = note("A\n\n```\n---\nfenced\n---\n```\n\n---\nB\n---\nC");
    expect(deck.slides).toHaveLength(3);
    expect(slideAtLine(deck, 3 + 9)).toMatchObject({ h: 1, v: 0 });
    expect(slideAtLine(deck, 3 + 4)).toMatchObject({ h: 0, v: 0 });
});

test("lines and slides agree, also in vertical stacks", () => {
    const deck = note("A\n---\nB\n--\nC\n---\nD");
    for (const { h, v } of deck.slides) {
        const line = lineOfSlide(deck, h, v);
        expect(slideAtLine(deck, line)).toMatchObject({ h, v });
    }
    expect(lineOfSlide(deck, 1, 1)).toBe(3 + 4);
});

test("embedded slides belong to the line with the embed", () => {
    const deck = note("A\n---\n![[More]]\n---\nZ", {
        "More.md": "one\n---\ntwo\n---\nthree",
    });
    expect(deck.slides).toHaveLength(5);
    expect(lineOfSlide(deck, 3, 0)).toBe(3 + 2);
    expect(slideAtLine(deck, 3 + 2)).toMatchObject({ h: 1 });
    expect(slideAtLine(deck, 3 + 4)).toMatchObject({ h: 4 });
});

test("skipped slides do not shift the ones after them", () => {
    const deck = note('A\n---\n<!-- slide skip="true" -->\nB\n---\nC');
    expect(slideAtLine(deck, 3 + 5)).toMatchObject({ h: 1 });
});

test("the cursor in the properties shows the first slide", () => {
    expect(slideAtLine(note("A\n---\nB"), 0)).toMatchObject({ h: 0, v: 0 });
});
