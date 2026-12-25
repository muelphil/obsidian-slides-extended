import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { ThemeSource } from "../core/resources/themeSource";
import type { NodeHost } from "./nodeHost";
import type { CliOptions } from "./options";
import { print } from "./print";

/** Get the themes that decks name by their address on GitHub. */
export function install(
    { decks, root, settings }: CliOptions,
    host: NodeHost,
): number {
    const themes = path.join(root, settings.themesDirectory);
    const done = new Set<string>();
    // A theme can extend another one, which is only known afterwards.
    for (;;) {
        const missing = decks
            .flatMap((deck) => host.compile(deck).themes.missingSources())
            .filter(({ folder }) => !done.has(folder));
        if (missing.length === 0) break;
        for (const source of missing) {
            if (done.has(source.folder)) continue;
            done.add(source.folder);
            const target = path.join(themes, source.folder);
            if (existsSync(target)) {
                console.error(
                    `${target} exists, but has no theme "${source.id}"`,
                );
                return 1;
            }
            print(`${source.repository} → ${target}`);
            if (!clone(source, target)) return 1;
        }
        host.refresh();
    }
    print(done.size ? "Themes are installed" : "No themes are missing");
    return 0;
}

/** Only the latest state. This works for branches, tags and commits. */
function clone({ repository, ref }: ThemeSource, target: string): boolean {
    mkdirSync(target, { recursive: true });
    return [
        ["init", "--quiet"],
        ["remote", "add", "origin", repository],
        ["fetch", "--quiet", "--depth", "1", "origin", ref ?? "HEAD"],
        ["checkout", "--quiet", "FETCH_HEAD"],
    ].every((args) => {
        const { status, error } = spawnSync("git", args, {
            cwd: target,
            stdio: "inherit",
        });
        if (error) console.error(`Cannot run git: ${error.message}`);
        return status === 0;
    });
}
