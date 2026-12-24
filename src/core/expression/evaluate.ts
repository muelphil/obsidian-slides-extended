import { toText } from "../types";
import { type Expression, ExpressionError, parseExpression } from "./parser";
import type { Print } from "./print";

export type Filter = (input: unknown, ...args: unknown[]) => unknown;
export type Filters = Record<string, Filter>;

/** Resolves a top-level name. `found` separates "missing" from "empty". */
export interface Scope {
    lookup(name: string): { found: boolean; value?: unknown };
}

const MAX_RANGE = 1000;

export function evaluate(
    source: string,
    scope: Scope,
    filters: Filters,
    print: Print = toText,
): unknown {
    return run(parseExpression(source), scope, filters, print);
}

/** Empty lists and blank text are false, so `<!--if slots.aside-->` works. */
export function truthy(value: unknown): boolean {
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "string") return value.trim() !== "";
    return Boolean(value);
}

function run(
    node: Expression,
    scope: Scope,
    filters: Filters,
    print: Print,
): unknown {
    const visit = (child: Expression) => run(child, scope, filters, print);
    switch (node.type) {
        case "literal":
            return node.value;
        case "list":
            return node.items.map(visit);
        case "name": {
            const { found, value } = scope.lookup(node.name);
            if (!found) {
                throw new ExpressionError(`Unknown value "${node.name}"`);
            }
            return value;
        }
        case "member":
            return member(visit(node.object), visit(node.key));
        case "unary":
            return node.operator === "not"
                ? !truthy(visit(node.operand))
                : -Number(visit(node.operand));
        case "choice":
            return visit(truthy(visit(node.test)) ? node.yes : node.no);
        case "binary":
            return binary(node.operator, node.left, node.right, visit, print);
        case "filter":
            return applyFilter(node, visit, filters);
    }
}

function applyFilter(
    node: Extract<Expression, { type: "filter" }>,
    visit: (child: Expression) => unknown,
    filters: Filters,
): unknown {
    if (!Object.hasOwn(filters, node.name)) {
        throw new ExpressionError(`Unknown filter "${node.name}"`);
    }
    let input: unknown;
    try {
        input = visit(node.input);
    } catch (error) {
        // `missing | default("x")` is how optional values are written.
        if (node.name !== "default") throw error;
    }
    return filters[node.name](input, ...node.args.map(visit));
}

/** Own properties only, so data can never reach prototypes or methods. */
function member(object: unknown, key: unknown): unknown {
    if (object === null || object === undefined) return undefined;
    if (Array.isArray(object) || typeof object === "string") {
        if (key === "length") return object.length;
        if (key === "first") return object[0];
        if (key === "last") return object[object.length - 1];
        return object[Number(key)];
    }
    const name = toText(key);
    return typeof object === "object" && Object.hasOwn(object, name)
        ? (object as Record<string, unknown>)[name]
        : undefined;
}

function binary(
    operator: string,
    left: Expression,
    right: Expression,
    visit: (child: Expression) => unknown,
    print: Print,
): unknown {
    const a = visit(left);
    if (operator === "and") return truthy(a) ? visit(right) : a;
    if (operator === "or") return truthy(a) ? a : visit(right);
    const b = visit(right);
    switch (operator) {
        case "==":
            return same(a, b);
        case "!=":
            return !same(a, b);
        case "<":
            return compare(a, b) < 0;
        case "<=":
            return compare(a, b) <= 0;
        case ">":
            return compare(a, b) > 0;
        case ">=":
            return compare(a, b) >= 0;
        case "in":
            return Array.isArray(b)
                ? b.some((item) => same(item, a))
                : toText(b).includes(toText(a));
        case "~":
            return print(a) + print(b);
        case "+":
            return typeof a === "string" || typeof b === "string"
                ? print(a) + print(b)
                : Number(a) + Number(b);
        case "-":
            return Number(a) - Number(b);
        case "*":
            return Number(a) * Number(b);
        case "/":
            return Number(a) / Number(b);
        case "%":
            return Number(a) % Number(b);
        case "..":
            return range(Number(a), Number(b));
    }
    throw new ExpressionError(`Unknown operator "${operator}"`);
}

/** Numbers written as text in frontmatter compare as numbers. */
function same(a: unknown, b: unknown): boolean {
    if (typeof a === typeof b) return a === b;
    if ((a ?? null) === null || (b ?? null) === null) {
        return (a ?? null) === (b ?? null);
    }
    return toText(a) === toText(b);
}

export function compare(a: unknown, b: unknown): number {
    const [x, y] = [Number(a), Number(b)];
    if (!Number.isNaN(x) && !Number.isNaN(y)) return x - y;
    return toText(a).localeCompare(toText(b));
}

function range(from: number, to: number): number[] {
    const length = Math.floor(to - from) + 1;
    if (!(length <= MAX_RANGE)) {
        throw new ExpressionError(`Range ${from}..${to} is too long`);
    }
    return Array.from({ length: Math.max(0, length) }, (_, i) => from + i);
}
