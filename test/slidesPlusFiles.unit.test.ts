import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { brotliCompressSync } from "node:zlib";
import { type PackedFiles, unpackFiles } from "../src/slidesPlus-Files";

/** The same format as in packFiles.mjs. */
function pack(version: string, files: Record<string, string>): PackedFiles {
    const index = Object.entries(files).map(([name, text]) => [name, Buffer.byteLength(text)]);
    const archive = `${JSON.stringify(index)}\n${Object.values(files).join("")}`;
    return { version, data: brotliCompressSync(archive).toString("base64") };
}

describe("files that main.js carries", () => {
    let folder: string;
    const read = (name: string) => readFileSync(path.join(folder, name), "utf-8");

    beforeEach(() => {
        folder = mkdtempSync(path.join(tmpdir(), "slides-plus-"));
        writeFileSync(path.join(folder, "data.json"), "{}");
    });
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    test("are written once per version", () => {
        const first = pack("1", { "dist/reveal.js": "öne", "cli.js": "cli" });
        expect(unpackFiles(folder, first)).toBe(true);
        expect(read("dist/reveal.js")).toBe("öne");
        expect(read("cli.js")).toBe("cli");
        expect(unpackFiles(folder, first)).toBe(false);
        expect(unpackFiles(folder, pack("2", { "dist/reveal.js": "two" }))).toBe(true);
        expect(read("dist/reveal.js")).toBe("two");
    });

    test("replace the folders they are in and leave settings alone", () => {
        mkdirSync(path.join(folder, "components"));
        writeFileSync(path.join(folder, "components/old.md"), "");
        unpackFiles(folder, pack("1", { "components/new.md": "x" }));
        expect(existsSync(path.join(folder, "components/old.md"))).toBe(false);
        expect(read("components/new.md")).toBe("x");
        expect(read("data.json")).toBe("{}");
    });

    test("are written again when the version file is broken", () => {
        writeFileSync(path.join(folder, "distVersion.json"), "{");
        expect(unpackFiles(folder, pack("1", { "a/b.js": "x" }))).toBe(true);
    });
});
