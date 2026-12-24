import {
    existsSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { type Dict, isDict } from "../core/types";

/**
 * What extensions save while presenting, such as drawings. It is in one file
 * next to the deck, so it syncs and gets backed up with it.
 */
export function dataFile(deck: string): string {
    return deck.replace(/\.md$/i, "") + EXTENSION;
}

const EXTENSION = ".slides.json";

export function isDataFile(path: string): boolean {
    return path.endsWith(EXTENSION);
}

/** Keep the data when a deck gets another name or folder. */
export function moveDeckData(from: string, to: string): void {
    const [old, target] = [dataFile(from), dataFile(to)];
    if (existsSync(old) && !existsSync(target)) renameSync(old, target);
}

/** Data of all extensions, by id. */
export function readDeckData(deck: string): Dict {
    try {
        const data: unknown = JSON.parse(readFileSync(dataFile(deck), "utf-8"));
        return isDict(data) ? data : {};
    } catch {
        return {};
    }
}

/** `null` removes the data of an extension, and the file with the last one. */
export function writeDeckData(deck: string, id: string, value: unknown): void {
    const { [id]: _old, ...data } = readDeckData(deck);
    if (value !== null && value !== undefined) data[id] = value;
    if (Object.keys(data).length === 0) {
        rmSync(dataFile(deck), { force: true });
    } else {
        writeFileSync(dataFile(deck), `${JSON.stringify(data)}\n`);
    }
}
