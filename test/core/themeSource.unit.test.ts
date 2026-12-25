import {
    missingTheme,
    readThemeSource,
} from "../../src/core/resources/themeSource";
import { compile } from "./memoryHost";

describe("themes on GitHub", () => {
    it("reads the address of a folder and of a repository", () => {
        expect(
            readThemeSource("https://github.com/a/my-themes/tree/v1.2/sub/ink"),
        ).toEqual({
            repository: "https://github.com/a/my-themes.git",
            folder: "my-themes",
            ref: "v1.2",
            id: "ink",
        });
        for (const end of ["", "/", ".git"]) {
            expect(
                readThemeSource(`https://github.com/a/ink${end}`),
            ).toMatchObject({ folder: "ink", ref: undefined, id: "ink" });
        }
    });

    it("finds an installed theme, and reports others", () => {
        const deck = (files: Record<string, string>) =>
            compile("# A", {
                properties: {
                    theme: "https://github.com/a/my-themes/tree/main/ink",
                },
                files,
            });
        const missing = deck({});
        expect(missing.themes.missingSources()).toHaveLength(1);
        expect(missing.diagnostics[0].message).toContain(
            'Theme "ink" is not installed',
        );
        const found = deck({ "Themes/my-themes/ink/theme.yaml": "name: Ink" });
        expect(found.theme?.id).toBe("ink");
        expect(found.diagnostics).toEqual([]);
    });

    it("leaves everything else alone", () => {
        for (const name of [
            "meridian",
            "https://example.com/a/b",
            "https://github.com/a",
            "https://github.com/a/..",
            "https://github.com/a/b/tree/--upload-pack=x/c",
            "http://github.com/a/b",
        ]) {
            expect(readThemeSource(name)).toBeNull();
        }
        expect(missingTheme("ink")).toBe('Theme "ink" was not found');
    });
});
