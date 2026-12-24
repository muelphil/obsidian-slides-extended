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
    /** Written as `{% name %}` instead of `<!--name-->`. */
    tag: boolean;
    /** Length of the marks around it, such as `<!--` and `-->`. */
    open: number;
    close: number;
    /** `<!--name-end-->`, `<!--nameend-->`, `<!--endname-->` or `<!--/name-->`. */
    closes: boolean;
    args: string;
    /** `{% assign x = expression %}`, where the value is never plain text. */
    assigns: boolean;
    /** Offsets of the name and of `args` in the source. */
    nameStart: number;
    argsStart: number;
    /** The comment is the only thing on its line. */
    alone: boolean;
    /** `{%-` and `-%}` remove the space next to them. */
    trimBefore: boolean;
    trimAfter: boolean;
}

export interface TokenizerOptions {
    isCommand: IsCommand;
    /** Read `{% name %}` as well. */
    tags?: boolean;
    /** Called for a tag that is no command. It stays in the text. */
    onUnknownTag?: (tag: string) => void;
}

/** Which names are commands. Everything else stays an ordinary comment. */
export type IsCommand = (name: string) => boolean;

const COMMENT =
    /<!--\s*(?<name>\.?\/?[A-Za-z][\w-]*):?(?=\s|-->|\[\[)(?<args>[\s\S]*?)-->/;
const VALUE = /(?<!\\)\{\{(?<value>[^{}]*(?:\{[^{}]*\}[^{}]*)*)\}\}/;
const TAG =
    /(?<!\\)\{%-?\s*(?<tagName>\/?[A-Za-z](?:[\w-]*\w)?)(?=\s|-?%\}|\[\[)(?<tagArgs>[\s\S]*?)-?%\}/;
const COMMENTS = new RegExp(`${COMMENT.source}|${VALUE.source}`, "g");
const COMMENTS_AND_TAGS = new RegExp(`${COMMENTS.source}|${TAG.source}`, "g");

/** Names from Liquid and Jinja. `end…` is an end marker in any case. */
const TAG_ALIASES: Record<string, string> = {
    elsif: "elseif",
    elif: "elseif",
    assign: "set",
};

/**
 * Split Markdown into text, `{{ values }}` and commands, which are recognized
 * comments and, when they are turned on, Liquid tags.
 * Code, math and unknown comments are text.
 */
export function tokenize(source: string, options: TokenizerOptions): Token[] {
    const { isCommand, tags = false, onUnknownTag } = options;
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

    for (const match of withoutCode.matchAll(
        tags ? COMMENTS_AND_TAGS : COMMENTS,
    )) {
        const start = match.index;
        const end = start + match[0].length;
        const { name, args, value, tagName, tagArgs } = match.groups ?? {};
        const isComment = name !== undefined;
        // Braces are common in math, comments are not.
        if (!isComment && math.some((r) => r.start <= start && end <= r.end)) {
            continue;
        }
        if (value !== undefined) {
            push({ type: "value", start, end, source: value });
            continue;
        }
        const tag = !isComment;
        const rawName = name ?? tagName;
        const command = resolveName(
            (tag && TAG_ALIASES[rawName]) || rawName,
            isCommand,
        );
        // Offsets are shared, so code-like text in arguments survives masking.
        const trimBefore = tag && source[start + 2] === "-";
        const trimAfter = tag && source[end - 3] === "-";
        const close = tag && !trimAfter ? 2 : 3;
        const written = source.slice(
            end - close - (args ?? tagArgs).length,
            end - close,
        );
        const text = written.trim();
        if (!command || (!tag && !isPlausible(command, text))) {
            if (tag) onUnknownTag?.(match[0]);
            continue;
        }
        push({
            type: "command",
            start,
            end,
            ...command,
            tag,
            open: tag ? (trimBefore ? 3 : 2) : 4,
            close,
            args: text,
            assigns: rawName === "assign",
            nameStart: Math.max(start, source.indexOf(command.name, start)),
            argsStart: end - close - written.trimStart().length,
            alone: isAlone(source, start, end),
            trimBefore,
            trimAfter,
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
