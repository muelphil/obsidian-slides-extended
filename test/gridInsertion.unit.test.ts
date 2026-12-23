import { insertGrid } from "../src/editor/gridInsertion";
import type { CompiledNote } from "../src/platform/deckService";

const text = "---\ntheme: a\n---\n# One\n\n---\n\n# Two\n\n---\n\n# Three";
const slides = [0, 3, 7].map((line, h) => ({ h, v: 0, line }));
const deck = { firstLine: 3, slides } as unknown as CompiledNote;
const box = { left: 5.4, top: 10, width: 40, height: 30.6 };

function insert(cursor: number, h: number, source = text) {
    const { line, text: added } = insertGrid(deck, source, cursor, box, {
        h,
        v: 0,
    });
    const lines = source.split("\n");
    lines.splice(line, 0, ...added.replace(/\n$/, "").split("\n"));
    return lines.join("\n").split("\n---\n").slice(2);
}

describe("drawn grids", () => {
    it("go to the slide they were drawn on", () => {
        expect(insert(3, 1)[0]).toContain(
            '<!--grid drag="40 31" drop="5 10"-->',
        );
        expect(insert(3, 1)[1]).not.toContain("grid");
        expect(insert(3, 2)[1]).toContain("<!--grid-end-->");
    });

    it("go to the cursor when it is on that slide", () => {
        const { line, cursor } = insertGrid(deck, text, 8, box, { h: 1, v: 0 });
        expect([line, cursor]).toEqual([8, 10]);
        expect(insert(8, 1)[0]).toMatch(
            /# Two\n\n<!--grid .*-->\n\n<!--grid-end-->\n$/,
        );
    });

    it("use tags in notes that already use them", () => {
        const { text: added } = insertGrid(
            deck,
            `${text}\n<grid drag="1 1"></grid>`,
            4,
            box,
            null,
        );
        expect(added).toContain("</grid>");
    });
});
