import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readOptions, UsageError } from "../src/cli/options";
import { selected } from "../src/cli/pictures";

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

    it("selects slides", () => {
        expect(selected(undefined, 3)).toEqual([1, 2, 3]);
        expect(selected("2", 9)).toEqual([2]);
        expect(selected("1,4-6", 5)).toEqual([1, 4, 5]);
    });
});
