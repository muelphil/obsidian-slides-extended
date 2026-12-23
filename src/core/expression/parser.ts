export type Expression =
    | { type: "literal"; value: unknown }
    | { type: "name"; name: string }
    | { type: "member"; object: Expression; key: Expression }
    | { type: "list"; items: Expression[] }
    | { type: "unary"; operator: string; operand: Expression }
    | {
          type: "binary";
          operator: string;
          left: Expression;
          right: Expression;
      }
    | {
          type: "choice";
          test: Expression;
          yes: Expression;
          no: Expression;
      }
    | {
          type: "filter";
          name: string;
          input: Expression;
          args: Expression[];
      };

export class ExpressionError extends Error {}

/** Names may contain hyphens (`vars.font-size`). Subtraction needs spaces. */
const TOKEN =
    /\s*(?:(\d+(?:\.\d+)?)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_][\w]*(?:-[A-Za-z_][\w]*)*)|(\.\.|==|!=|<=|>=|&&|\|\||[-+*/%~<>!?:|.,()[\]]))/y;

/** Loosest first. */
const PRECEDENCE: string[][] = [
    ["or"],
    ["and"],
    ["==", "!=", "<", "<=", ">", ">=", "in"],
    [".."],
    ["+", "-", "~"],
    ["*", "/", "%"],
];
const ALIASES: Record<string, string> = { "||": "or", "&&": "and" };
const CONSTANTS: Record<string, unknown> = {
    true: true,
    false: false,
    null: null,
    nil: null,
};

type Token = { kind: "number" | "string" | "name" | "symbol"; text: string };

const cache = new Map<string, Expression>();

export function parseExpression(source: string): Expression {
    const known = cache.get(source);
    if (known) return known;
    const parser = new ExpressionParser(lex(source));
    const expression = parser.parseAll();
    if (cache.size > 2000) cache.clear();
    cache.set(source, expression);
    return expression;
}

function lex(source: string): Token[] {
    const tokens: Token[] = [];
    const text = source.trimEnd();
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < text.length) {
        const at = TOKEN.lastIndex;
        const match = TOKEN.exec(text);
        if (!match) {
            throw new ExpressionError(
                `Unexpected "${text.slice(at).trim()[0]}" in "${source.trim()}"`,
            );
        }
        const [, number, string, name, symbol] = match;
        if (number !== undefined) tokens.push({ kind: "number", text: number });
        else if (string !== undefined) {
            const body = string.slice(1, -1).replace(/\\(.)/g, "$1");
            tokens.push({ kind: "string", text: body });
        } else if (name !== undefined)
            tokens.push({ kind: "name", text: name });
        else tokens.push({ kind: "symbol", text: ALIASES[symbol] ?? symbol });
    }
    return tokens;
}

class ExpressionParser {
    private index = 0;
    constructor(private readonly tokens: Token[]) {}

    parseAll(): Expression {
        if (this.tokens.length === 0) {
            throw new ExpressionError("Empty expression");
        }
        const result = this.parseChoice();
        if (this.peek()) {
            throw new ExpressionError(`Unexpected "${this.peek()?.text}"`);
        }
        return result;
    }

    private peek(): Token | undefined {
        return this.tokens[this.index];
    }

    private accept(...texts: string[]): string | null {
        const token = this.peek();
        if (!token || token.kind === "string" || token.kind === "number") {
            return null;
        }
        if (!texts.includes(token.text)) return null;
        this.index++;
        return token.text;
    }

    private expect(text: string): void {
        if (this.accept(text)) return;
        throw new ExpressionError(
            `Expected "${text}" but found "${this.peek()?.text ?? "the end"}"`,
        );
    }

    /**
     * `value | filter | namespace.filter(arg, …)`. As in Jinja, a filter
     * applies to the value before it: `list | length > 3` compares the length.
     */
    private parseFilters(): Expression {
        let input = this.parseMember();
        while (this.accept("|")) {
            let name = this.name();
            while (this.accept(".")) name += `.${this.name()}`;
            const args = this.accept("(") ? this.parseList(")") : [];
            input = { type: "filter", name, input, args };
        }
        return input;
    }

    private name(): string {
        const token = this.tokens[this.index++];
        if (token?.kind !== "name") {
            throw new ExpressionError(
                `Expected a name but found "${token?.text ?? "the end"}"`,
            );
        }
        return token.text;
    }

    private parseList(close: string): Expression[] {
        const items: Expression[] = [];
        while (!this.accept(close)) {
            if (items.length > 0) this.expect(",");
            items.push(this.parseChoice());
        }
        return items;
    }

    private parseChoice(): Expression {
        const test = this.parseBinary(0);
        if (!this.accept("?")) return test;
        const yes = this.parseChoice();
        this.expect(":");
        return { type: "choice", test, yes, no: this.parseChoice() };
    }

    private parseBinary(level: number): Expression {
        if (level === PRECEDENCE.length) return this.parseUnary();
        let left = this.parseBinary(level + 1);
        while (true) {
            const operator = this.accept(...PRECEDENCE[level]);
            if (!operator) return left;
            const right = this.parseBinary(level + 1);
            left = { type: "binary", operator, left, right };
        }
    }

    private parseUnary(): Expression {
        const operator = this.accept("not", "!", "-");
        if (!operator) return this.parseFilters();
        return {
            type: "unary",
            operator: operator === "!" ? "not" : operator,
            operand: this.parseUnary(),
        };
    }

    private parseMember(): Expression {
        let object = this.parseAtom();
        while (true) {
            if (this.accept(".")) {
                const token = this.tokens[this.index++];
                if (token?.kind !== "name" && token?.kind !== "number") {
                    throw new ExpressionError('Expected a property after "."');
                }
                const key: Expression = { type: "literal", value: token.text };
                object = { type: "member", object, key };
            } else if (this.accept("[")) {
                const key = this.parseChoice();
                this.expect("]");
                object = { type: "member", object, key };
            } else {
                return object;
            }
        }
    }

    private parseAtom(): Expression {
        if (this.accept("(")) {
            const inner = this.parseChoice();
            this.expect(")");
            return inner;
        }
        if (this.accept("[")) {
            return { type: "list", items: this.parseList("]") };
        }
        const token = this.tokens[this.index++];
        switch (token?.kind) {
            case "number":
                return { type: "literal", value: Number(token.text) };
            case "string":
                return { type: "literal", value: token.text };
            case "name":
                return Object.hasOwn(CONSTANTS, token.text)
                    ? { type: "literal", value: CONSTANTS[token.text] }
                    : { type: "name", name: token.text };
        }
        throw new ExpressionError(`Unexpected "${token?.text ?? "end"}"`);
    }
}
