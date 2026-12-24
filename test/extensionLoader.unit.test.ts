import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describeScript, loadExtensions } from "../src/platform/extensionLoader";
import { loadModule } from "../src/platform/modules";
import { MemoryHost } from "./core/memoryHost";

describe("scripts in the extensions folder", () => {
    let folder: string;
    beforeEach(() => {
        folder = mkdtempSync(path.join(tmpdir(), "slides-plus-"));
    });
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    function load(files: Record<string, string>, enabled: Record<string, boolean>) {
        for (const [name, text] of Object.entries(files)) {
            writeFileSync(path.join(folder, name), text);
        }
        const paths = Object.fromEntries(Object.keys(files).map((name) => [`Ext/${name}`, ""]));
        const host = Object.assign(new MemoryHost(paths), {
            builtinScripts: () => [] as string[],
            loadScript: (file: string) => loadModule(path.join(folder, path.basename(file))),
        });
        return loadExtensions(host, "Ext", enabled);
    }

    test("run only when they are switched on", () => {
        const files = {
            "on.js": 'module.exports = { name: "On" };',
            "off.js": 'throw new Error("must not run");',
        };
        const { extensions, errors } = load(files, { on: true });
        expect(errors).toEqual([]);
        expect(extensions).toEqual([{ id: "on", name: "On", path: "Ext/on.js" }]);
    });

    test("are described by their first comment, without running them", () => {
        const host = new MemoryHost({
            "Ext/a.js": "// Shows badges.\n// Press T.\n\nthrow 1;",
            "Ext/b.js": "/**\n * Shows badges.\n * Press T.\n */\nthrow 1;",
            "Ext/c.js": "throw 1; // no",
        });
        const describe = (id: string) => describeScript(host, `Ext/${id}.js`).description;
        expect(describe("a")).toBe("Shows badges. Press T.");
        expect(describe("b")).toBe("Shows badges. Press T.");
        expect(describe("c")).toBe("");
    });

    test("report what is wrong with them", () => {
        const files = { "bad.js": "module.exports = 1;", "broken.js": "(" };
        const { extensions, errors } = load(files, { bad: true, broken: true });
        expect(extensions).toEqual([]);
        expect(errors.map((error) => error.path)).toEqual(["Ext/bad.js", "Ext/broken.js"]);
    });
});
