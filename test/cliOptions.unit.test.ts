import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readOptions, UsageError } from "../src/cli/options";
import { selected } from "../src/cli/pictures";
import { assertDifferentNames, writeStartPage } from "../src/cli/site";

describe("command line", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "slides-cli-"));
    mkdirSync(path.join(root, "template"));
    writeFileSync(path.join(root, "template/reveal.html"), "");
    writeFileSync(path.join(root, "Talk.md"), "# A");
    const read = (...args: string[]) =>
        readOptions([...args, "--root", root], root);

    it("finds decks inside the root", () => {
        expect(read("check", "Talk.md").decks).toEqual(["Talk.md"]);
        expect(() => read("check", "Missing.md")).toThrow(UsageError);
        expect(() => read("check")).toThrow("needs at least one deck");
    });

    it("writes exports and pictures to different folders", () => {
        expect(path.basename(read("build", "Talk.md").out)).toBe("export");
        expect(path.basename(read("pictures", "Talk.md").out)).toBe("pictures");
    });

    it("puts themes of a site next to the decks", () => {
        const { site, shared, settings } = read("build", "Talk.md", "--site");
        expect([site, shared]).toEqual([true, true]);
        expect(settings.themesDirectory).toBe("Themes");
    });

    it("starts a site with the only deck, or with a list", async () => {
        const out = mkdtempSync(path.join(os.tmpdir(), "slides-site-"));
        const start = () => readFileSync(path.join(out, "index.html"), "utf-8");
        writeFileSync(path.join(out, "Talk.html"), "deck");
        const talk = { path: "a/Talk.md", title: "Q & <A>" };
        await writeStartPage(out, [talk]);
        expect(start()).toBe("deck");
        await writeStartPage(out, [talk, { path: "My talk.md", title: "$&" }]);
        expect(start()).toContain('<a href="Talk.html">Q &amp; &lt;A></a>');
        expect(start()).toContain('<a href="My%20talk.html">$&amp;</a>');
        expect(() => assertDifferentNames(["a/Talk.md", "b/talk.md"])).toThrow(
            "Two decks are called talk.md",
        );
    });

    it("selects slides", () => {
        expect(selected(undefined, 3)).toEqual([1, 2, 3]);
        expect(selected("2", 9)).toEqual([2]);
        expect(selected("1,4-6", 5)).toEqual([1, 4, 5]);
    });
});
