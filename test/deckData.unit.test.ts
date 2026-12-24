import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { dataFile, moveDeckData, readDeckData, writeDeckData } from "../src/platform/deckData";
import { seconds } from "../src/reveal/revealRenderer";

describe("data of extensions", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "slides-plus-"));
    const deck = path.join(folder, "Growth.md");
    afterAll(() => rmSync(folder, { recursive: true, force: true }));

    test("is kept in one file next to the deck", () => {
        expect(readDeckData(deck)).toEqual({});
        writeDeckData(deck, "whiteboard", { a: 1 });
        writeDeckData(deck, "other", [2]);
        expect(readDeckData(deck)).toEqual({ whiteboard: { a: 1 }, other: [2] });
        expect(readFileSync(path.join(folder, "Growth.slides.json"), "utf-8")).toContain("whiteboard");
    });

    test("follows its deck", () => {
        const other = path.join(folder, "Decline.md");
        moveDeckData(deck, other);
        expect([deck, other].map((file) => existsSync(dataFile(file)))).toEqual([false, true]);
        moveDeckData(other, deck);
    });

    test("leaves no empty file behind", () => {
        writeDeckData(deck, "whiteboard", null);
        expect(existsSync(dataFile(deck))).toBe(true);
        writeDeckData(deck, "other", null);
        expect(existsSync(dataFile(deck))).toBe(false);
    });
});

test("the length of a talk", () => {
    expect(["500", "45m", "1h", "1h30m", 90, "soon", undefined].map(seconds)).toEqual([500, 2700, 3600, 5400, 90, null, null]);
});
