import { parseExpression } from "../expression/parser";
import { looksLikeArgs } from "./args";
import { blank, codeRanges, mathRanges } from "./ranges";

export type Token =
    | { type: "text"; start: number; end: number }
    | { type: "value"; start: number; end: number; source: string }
    | CommandToken;

export interface CommandToken {
    type: "command";
    start: number;
    end: number;
    name: string;
    /** `<!--name-end-->`, `<!--nameend-->`, `<!--endname-->` or `<!--/name-->`. */
    closes: boolean;
    args: string;
    /** Offsets of the name and of `args` in the source. */
    nameStart: number;
    argsStart: number;
    /** The comment is the only thing on its line. */
    alone: boolean;
}

/** Which names are commands. Everything else stays an ordinary comment. */
export type IsCommand = (name: string) => boolean;

const COMMENT = /<!--\s*(\.?\/?[A-Za-z][\w-]*)(:?)(?=\s|-->|\[\[)([\s\S]*?)-->/;
const VALUE = /(?<!\\)\{\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}\}/;
const SCANNER = new RegExp(`${COMMENT.source}|${VALUE.source}`, "g");

/**
 * Split Markdown into text, `{{ values }}` and recognized comment commands.
 * Code, math and unknown comments are text.
 */
export function tokenize(source: string, isCommand: IsCommand): Token[] {
    const withoutCode = blank(source, codeRanges(source));
    const math = mathRanges(withoutCode);
    const tokens: Token[] = [];
    let cursor = 0;

    const push = (token: Exclude<Token, { type: "text" }>) => {
        if (token.start > cursor) {
            tokens.push({ type: "text", start: cursor, end: token.start });
        }
        tokens.push(token);
        cursor = token.end;
    };

    for (const match of withoutCode.matchAll(SCANNER)) {
        const start = match.index;
        const end = start + match[0].length;
        const [, rawName, , rawArgs, value] = match;

        if (value !== undefined) {
            const inMath = math.some((r) => r.start <= start && end <= r.end);
            if (!inMath) push({ type: "value", start, end, source: value });
            continue;
        }
        const command = resolveName(rawName, isCommand);
        // Offsets are shared, so code-like text in arguments survives masking.
        const written = source.slice(end - 3 - rawArgs.length, end - 3);
        const args = written.trim();
        if (!command || !isPlausible(command, args)) continue;
        push({
            type: "command",
            start,
            end,
            ...command,
            args,
            nameStart: source.indexOf(command.name, start),
            argsStart: end - 3 - written.trimStart().length,
            alone: isAlone(source, start, end),
        });
    }
    if (cursor < source.length) {
        tokens.push({ type: "text", start: cursor, end: source.length });
    }
    return tokens;
}

function resolveName(
    raw: string,
    isCommand: IsCommand,
): { name: string; closes: boolean } | null {
    const name = raw.replace(/^\./, "");
    if (isCommand(name)) return { name, closes: false };
    const closed =
        /^\/(.+)$/.exec(name)?.[1] ??
        /^(.+?)-?end$/.exec(name)?.[1] ??
        /^end-?(.+)$/.exec(name)?.[1];
    return closed && isCommand(closed) ? { name: closed, closes: true } : null;
}

function isAlone(source: string, start: number, end: number): boolean {
    const before = source.slice(source.lastIndexOf("\n", start - 1) + 1, start);
    const lineEnd = source.indexOf("\n", end);
    const after = source.slice(end, lineEnd === -1 ? undefined : lineEnd);
    return before.trim() === "" && after.trim() === "";
}

/** Tell commands from prose that happens to start with a command's name. */
function isPlausible(
    { name, closes }: { name: string; closes: boolean },
    args: string,
): boolean {
    if (closes) return looksLikeArgs(args, 1);
    switch (name) {
        case "else":
            return args === "";
        case "for":
            return /^[A-Za-z_]\w*\s+in\s+\S/.test(args);
        case "if":
        case "elseif":
            return isExpression(args);
        case "slide":
            return true;
        case "set":
        case "style":
        case "mermaid":
            return looksLikeArgs(args, 0);
        default:
            return looksLikeArgs(args, 1);
    }
}

function isExpression(source: string): boolean {
    try {
        parseExpression(source);
        return true;
    } catch {
        return false;
    }
}
