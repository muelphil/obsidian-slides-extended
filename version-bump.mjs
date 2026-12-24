// Runs with `npm version`: copies the new version to manifest.json and versions.json.
import { readFileSync, writeFileSync } from "node:fs";

const read = (file) => JSON.parse(readFileSync(file, "utf-8"));
const write = (file, data) => writeFileSync(file, `${JSON.stringify(data, null, 4)}\n`);

const { version } = read("package.json");
const manifest = { ...read("manifest.json"), version };
write("manifest.json", manifest);
write("versions.json", { ...read("versions.json"), [version]: manifest.minAppVersion });
