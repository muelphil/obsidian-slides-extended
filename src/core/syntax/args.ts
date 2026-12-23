export type ArgValue =
    | { kind: "literal"; value: string | number | boolean }
    /** `key={expression}` or a quoted string that contains `{{ }}`. */
    | { kind: "expression"; source: string }
    | { kind: "template"; source: string };

export interface Args {
    named: Record<string, ArgValue>;
    positional: ArgValue[];
}

const ARGUMENT =
    /(?:([\w@:.-]+)\s*=\s*)?(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}|(\[\[[^\]]*\]\])|([^\s"'=]+))/dg;

/** Parse `key="value" other=2 flag={expr} [[Note]]`. */
export function parseArgs(source: string): Args {
    const args: Args = { named: {}, positional: [] };
    for (const match of source.matchAll(ARGUMENT)) {
        const [, key, double, single, expression, link, bare] = match;
        const value = toValue(double ?? single, expression, link, bare);
        if (key) args.named[key] = value;
        else args.positional.push(value);
    }
    return args;
}

/** Where each argument's value is, without quotes. */
export function argSpans(
    source: string,
): { key: string | null; text: string; start: number; end: number }[] {
    return [...source.matchAll(ARGUMENT)].flatMap((match) => {
        const span = match.indices?.slice(2).find(Boolean);
        if (!span) return [];
        const [start, end] = span;
        return [
            {
                key: match[1] ?? null,
                text: source.slice(start, end),
                start,
                end,
            },
        ];
    });
}

function toValue(
    quoted: string | undefined,
    expression: string | undefined,
    link: string | undefined,
    bare: string | undefined,
): ArgValue {
    if (expression !== undefined) {
        return { kind: "expression", source: expression };
    }
    if (quoted !== undefined) {
        return quoted.includes("{{")
            ? { kind: "template", source: quoted }
            : { kind: "literal", value: quoted };
    }
    if (link !== undefined) return { kind: "literal", value: link };
    return { kind: "literal", value: typed(bare ?? "") };
}

/** Unquoted `true`, `false` and numbers are typed. Everything else is text. */
function typed(text: string): string | number | boolean {
    if (text === "true") return true;
    if (text === "false") return false;
    return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text;
}

/** Prose such as "figure this out" must stay an ordinary comment. */
export function looksLikeArgs(source: string, maxWords: number): boolean {
    let words = 0;
    const rest = source.replace(ARGUMENT, (...match: string[]) => {
        const [, key, , , , , bare] = match;
        if (!key && bare !== undefined) words++;
        return "";
    });
    return rest.trim() === "" && words <= maxWords;
}
