import { statSync } from "node:fs";
import { createRequire } from "node:module";

const loaded = new Map<string, number>();

/** Load a script as a Node module, and again after the file has changed. */
export function loadModule(file: string): unknown {
    const load = createRequire(file);
    const id = load.resolve(file);
    const modified = statSync(id).mtimeMs;
    if (loaded.get(id) !== modified) {
        delete load.cache[id];
        loaded.set(id, modified);
    }
    return load(id);
}
