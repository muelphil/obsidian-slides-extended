import type { CompiledDeck } from "../compile";
import type { SlideInfo } from "../deck/renderer";
import { evaluate } from "../expression/evaluate";
import { parseArgs } from "../syntax/args";
import { isCommandName } from "../syntax/parser";
import { codeRanges } from "../syntax/ranges";
import { tokenize } from "../syntax/tokens";
import { type Dict, isDict, toText } from "../types";
import { Catalog, commandText, type Entry } from "./catalog";

export interface CompletionItem {
    label: string;
    detail: string;
    insert: string;
    /** Position in `insert` for the cursor. The end when left out. */
    caret?: number;
}

export interface Completion {
    /** Where the text to replace starts. It ends at the cursor. */
    from: number;
    items: CompletionItem[];
}

export interface CompletionRequest {
    deck: CompiledDeck;
    slide: SlideInfo;
    /** Everything up to the cursor. */
    before: string;
    /** The rest of the line. */
    after: string;
}

const COMMAND = /^\s*([\w-]+)\s+([\s\S]*)$/;
const VALUE = /(?:^|\s)([\w@:.-]+)=(?:"([^"]*)|'([^']*)|([^\s"'{}]*))$/;
const EXPRESSION_COMMANDS = new Set(["if", "elseif", "elsif", "elif", "for"]);

/** What can be written at the cursor, or null outside of any command. */
export function complete(request: CompletionRequest): Completion | null {
    const { before, deck } = request;
    const value = openAt(before, "{{", "}}");
    const comment = openAt(before, "<!--", "-->");
    const tag = deck.tags ? openAt(before, "{%", "%}") : -1;
    const inTag = tag > comment;
    const start = value >= 0 ? value : Math.max(comment, tag);
    if (start >= 0) {
        // Commands can span lines, but not paragraphs.
        if (/\n\s*\n/.test(before.slice(start)) || isCode(before, start)) {
            return null;
        }
        const completion =
            value >= 0
                ? expression(request, before.slice(value + 2))
                : command(
                      request,
                      before.slice(start + (inTag ? 2 : 4)).replace(/^-/, " "),
                      inTag,
                  );
        return completion && completion.items.length > 0 ? completion : null;
    }
    for (const completer of deck.completers) {
        const completion = completer(before);
        if (completion && completion.items.length > 0) return completion;
    }
    return null;
}

/** Where the last opening mark is, or -1 when it is closed already. */
function openAt(text: string, open: string, close: string): number {
    const start = text.lastIndexOf(open);
    return start > text.lastIndexOf(close) ? start : -1;
}

function isCode(text: string, offset: number): boolean {
    // Inline code that is still being written has no end yet.
    const line = text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset);
    if ((line.match(/`/g) ?? []).length % 2 === 1) return true;
    return codeRanges(text).some(
        ({ start, end }) => start <= offset && offset < end,
    );
}

function command(
    request: CompletionRequest,
    source: string,
    inTag: boolean,
): Completion | null {
    const { deck, slide, after } = request;
    const catalog = new Catalog(deck, deck.themes.get(slide.theme));
    const closed = (inTag ? /^[^{]*%\}/ : /^[^<]*-->/).test(after);
    const name = /^\s*([\w-]*)$/.exec(source);
    if (name) {
        return pick(request, name[1], catalog.commands(), (entry) => {
            const { text, caret } = commandText(entry, inTag);
            return closed
                ? { insert: `${entry.name} ` }
                : { insert: text, caret };
        });
    }
    const [, called, args] = COMMAND.exec(source) ?? [];
    if (!called) return null;
    if (EXPRESSION_COMMANDS.has(called)) {
        const list = called === "for" ? /\sin\s+([\s\S]*)$/.exec(args) : null;
        if (called === "for" && !list) return null;
        return expression(request, list ? list[1] : args);
    }
    if (called === "slot" && !/\s/.test(args)) {
        const names = catalog.slots(enclosing(request, catalog) ?? "");
        return pick(request, args, names.map(plain), ({ name }) => ({
            insert: name,
        }));
    }
    const open = /=\s*\{([^{}]*)$/.exec(args);
    if (open) return expression(request, open[1]);
    return argument(request, catalog, called, args);
}

function argument(
    request: CompletionRequest,
    catalog: Catalog,
    called: string,
    args: string,
): Completion | null {
    const options = catalog.arguments(called, literals(args));
    const value = VALUE.exec(args);
    if (value) {
        const [, key, double, single, bare] = value;
        const known = options.find(({ name }) => name === key)?.values ?? [];
        const typed = double ?? single ?? bare;
        // A list of classes is completed one by one.
        const word = key === "class" ? (/\S*$/.exec(typed)?.[0] ?? "") : typed;
        return pick(request, word, known, ({ name }) => ({
            insert: bare !== undefined && /\s/.test(name) ? `"${name}"` : name,
        }));
    }
    const quoted = (args.match(/["']/g) ?? []).length % 2 === 1;
    const key = /(?:^|\s)([\w-]*)$/.exec(args);
    if (!key || quoted) return null;
    const given = parseArgs(args).named;
    return pick(
        request,
        key[1],
        options.filter(({ name }) => !(name in given)),
        ({ name }) => ({ insert: `${name}=` }),
    );
}

function literals(args: string): Dict {
    return Object.fromEntries(
        Object.entries(parseArgs(args).named).map(([key, value]) => [
            key,
            value.kind === "literal" ? value.value : null,
        ]),
    );
}

/** Name of the innermost component that is still open at the cursor. */
function enclosing(
    { deck, slide, before }: CompletionRequest,
    catalog: Catalog,
): string | null {
    const theme = deck.themes.get(slide.theme);
    const isCommand = isCommandName(
        (name) => deck.components.get(name, theme) !== null,
    );
    const open: string[] = [];
    for (const token of tokenize(before, { isCommand, tags: deck.tags })) {
        if (token.type !== "command") continue;
        if (token.closes) {
            const position = open.lastIndexOf(token.name);
            if (position >= 0) open.length = position;
        } else if (catalog.slots(token.name).length > 0) open.push(token.name);
    }
    return open.at(-1) ?? null;
}

function expression(
    request: CompletionRequest,
    source: string,
): Completion | null {
    const { deck, slide } = request;
    const filter = /(?<!\|)\|\s*([\w.]*)$/.exec(source);
    if (filter) {
        const names = Object.keys(deck.filters).sort().map(plain);
        return pick(request, filter[1], names, ({ name }) => ({
            insert: name,
        }));
    }
    const path = /([A-Za-z_][\w.]*)?$/.exec(source)?.[1] ?? "";
    const dot = path.lastIndexOf(".");
    let values: Dict;
    if (dot < 0) values = slide.scope.all();
    else {
        try {
            const parent = evaluate(
                path.slice(0, dot),
                slide.scope,
                deck.filters,
            );
            if (!isDict(parent)) return null;
            values = parent;
        } catch {
            return null;
        }
    }
    const entries = Object.entries(values)
        .filter(([name]) => /^[A-Za-z_]\w*$/.test(name))
        .map(([name, value]) => ({ name, detail: summary(value) }));
    return pick(request, path.slice(dot + 1), entries, ({ name }) => ({
        insert: name,
    }));
}

function summary(value: unknown): string {
    if (Array.isArray(value)) return `List of ${value.length}`;
    if (isDict(value)) return Object.keys(value).slice(0, 4).join(", ");
    const text = toText(value);
    return text.length > 50 ? `${text.slice(0, 50)}…` : text;
}

const plain = (name: string): Entry => ({ name, detail: "" });

/** Entries that match what was typed, those that start with it first. */
function pick<T extends Entry>(
    { before }: CompletionRequest,
    typed: string,
    entries: T[],
    toInsert: (entry: T) => Pick<CompletionItem, "insert" | "caret">,
): Completion {
    const query = typed.toLowerCase();
    const seen = new Set<string>();
    const matches = entries.filter(({ name }) => {
        const fits = name.toLowerCase().includes(query) && !seen.has(name);
        seen.add(name);
        return fits;
    });
    const starts = (entry: T) =>
        Number(entry.name.toLowerCase().startsWith(query));
    return {
        from: before.length - typed.length,
        items: matches
            .sort((a, b) => starts(b) - starts(a))
            .map((entry) => ({
                label: entry.name,
                detail: entry.detail,
                ...toInsert(entry),
            })),
    };
}
