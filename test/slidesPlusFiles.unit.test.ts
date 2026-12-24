import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import JSZip from "@progress/jszip-esm";
import { type PackedFiles, unpackFiles } from "../src/slidesPlus-Files";

async function pack(version: string, files: Record<string, string>): Promise<PackedFiles> {
    const zip = new JSZip();
    for (const [name, content] of Object.entries(files)) zip.file(name, content);
    return { version, zip: await zip.generateAsync({ type: "base64" }) };
}

describe("files that main.js carries", () => {
    let folder: string;
    const read = (name: string) => readFileSync(path.join(folder, name), "utf-8");

    beforeEach(() => {
        folder = mkdtempSync(path.join(tmpdir(), "slides-plus-"));
        writeFileSync(path.join(folder, "data.json"), "{}");
    });
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    test("are written once per version", async () => {
        const first = await pack("1", { "dist/reveal.js": "one", "cli.js": "cli" });
        expect(await unpackFiles(folder, first)).toBe(true);
        expect(read("dist/reveal.js")).toBe("one");
        expect(read("cli.js")).toBe("cli");
        expect(await unpackFiles(folder, first)).toBe(false);
        expect(await unpackFiles(folder, await pack("2", { "dist/reveal.js": "two" }))).toBe(true);
        expect(read("dist/reveal.js")).toBe("two");
    });

    test("replace the folders they are in and leave settings alone", async () => {
        mkdirSync(path.join(folder, "components"));
        writeFileSync(path.join(folder, "components/old.md"), "");
        await unpackFiles(folder, await pack("1", { "components/new.md": "x" }));
        expect(existsSync(path.join(folder, "components/old.md"))).toBe(false);
        expect(read("components/new.md")).toBe("x");
        expect(read("data.json")).toBe("{}");
    });

    test("are written again when the version file is broken", async () => {
        writeFileSync(path.join(folder, "distVersion.json"), "{");
        expect(await unpackFiles(folder, await pack("1", { "a/b.js": "x" }))).toBe(true);
    });
});
