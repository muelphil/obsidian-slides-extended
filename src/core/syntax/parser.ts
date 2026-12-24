import { type Args, parseArgs } from "./args";
import { type CommandToken, type IsCommand, tokenize } from "./tokens";

export type Node =
    | { type: "text"; text: string }
    | { type: "value"; source: string; raw: string }
    | { type: "if"; branches: Branch[] }
    | { type: "for"; item: string; list: string; body: Node[]; empty: Node[] }
    | ComponentNode
    | { type: "directive"; name: string; args: Args; alone: boolean };

export interface Branch {
    /** Null for `else`. */
    condition: string | null;
    body: Node[];
}

export interface ComponentNode {
    type: "component";
    name: string;
    args: Args;
    slots: Slots;
    alone: boolean;
    start: number;
    end: number;
}

/** Instructions that configure the slide or the element before them. */
export const DIRECTIVES = ["slide", "set", "style", "mermaid"] as const;
export const CONTROL = ["if", "elseif", "else", "for", "slot"] as const;
export const KEYWORDS = new Set<string>([...DIRECTIVES, ...CONTROL]);

/** Slot that receives content outside any `<!--slot name-->`. */
export const DEFAULT_SLOT = "default";

export interface ParseResult {
    nodes: Node[];
    /** Slots at the top level. They belong to the slide's template. */
    slots: Slots;
}

export type Slots = Record<string, Slot>;

export interface Slot {
    nodes: Node[];
    /** Classes and styles from `<!--slot left bg="#eee"-->`. */
    args: Args;
}

export interface ParserOptions {
    isComponent: IsCommand;
    /** Read `{% name %}` as well as `<!--name-->`. */
    tags?: boolean;
    /** Declared slot order, used for unnamed `<!--slot-->` markers. */
    slotNames?: (component: string) => string[];
    report: (message: string) => void;
}

export function isCommandName(isComponent: IsCommand): IsCommand {
    return (name) => KEYWORDS.has(name) || isComponent(name);
}

export function parse(source: string, options: ParserOptions): ParseResult {
    return new Parser(source, options).run();
}

type Item =
    | Exclude<ReturnType<typeof tokenize>[number], { type: "command" }>
    | CommandToken;

class Parser {
    private readonly tokens: Item[];
    private index = 0;

    constructor(
        private readonly source: string,
        private readonly options: ParserOptions,
    ) {
        this.tokens = tokenize(source, {
            isCommand: isCommandName(options.isComponent),
            tags: options.tags,
            onUnknownTag: (tag) =>
                options.report(`${tag} is not a command or component`),
        });
    }

    run(): ParseResult {
        const slots = this.parseSlots("slide", []);
        while (this.index < this.tokens.length) {
            // Only a stray end marker stops the walk early.
            const token = this.tokens[this.index++] as CommandToken;
            this.options.report(
                `${this.show(token)} has no matching ${written(token, token.name)}`,
            );
            const rest = this.parseSlots("slide", []);
            for (const [name, { nodes, args }] of Object.entries(rest)) {
                addToSlot(slots, name, nodes, args);
            }
        }
        const { [DEFAULT_SLOT]: content, ...named } = slots;
        return { nodes: content?.nodes ?? [], slots: named };
    }

    private show(token: CommandToken): string {
        return this.source.slice(token.start, token.end);
    }

    /** Parse nodes until a command that `stops` accepts, without consuming it. */
    private parseUntil(stops: (token: CommandToken) => boolean): Node[] {
        const nodes: Node[] = [];
        while (this.index < this.tokens.length) {
            const token = this.tokens[this.index];
            if (token.type === "command") {
                if (token.closes || stops(token)) return nodes;
                this.index++;
                const node = this.parseCommand(token);
                if (node) nodes.push(node);
                continue;
            }
            this.index++;
            nodes.push(
                token.type === "text"
                    ? { type: "text", text: this.textOf(token) }
                    : {
                          type: "value",
                          source: token.source,
                          raw: this.source.slice(token.start, token.end),
                      },
            );
        }
        return nodes;
    }

    /** Drop the line break after a command that has a line to itself. */
    private textOf(token: { start: number; end: number }): string {
        let text = this.source.slice(token.start, token.end);
        const previous = this.tokens[this.index - 2];
        const next = this.tokens[this.index];
        if (next?.type === "command" && next.trimBefore) text = text.trimEnd();
        if (previous?.type === "command" && previous.trimAfter) {
            return text.trimStart();
        }
        const structural =
            previous?.type === "command" &&
            previous.alone &&
            (previous.closes ||
                (CONTROL as readonly string[]).includes(previous.name));
        return structural ? text.replace(/^[ \t]*\r?\n/, "") : text;
    }

    private parseCommand(token: CommandToken): Node | null {
        switch (token.name) {
            case "if":
            case "for":
                if (!this.hasEnd(token.name)) {
                    this.options.report(
                        `${this.show(token)} is not closed on this slide. Add ${endOf(token)}`,
                    );
                    return { type: "text", text: this.show(token) };
                }
                return token.name === "if"
                    ? this.parseIf(token)
                    : this.parseFor(token);
            case "elseif":
            case "else":
                this.options.report(`${this.show(token)} is outside an if`);
                return null;
            case "slot":
                return null;
        }
        if ((DIRECTIVES as readonly string[]).includes(token.name)) {
            return {
                type: "directive",
                name: token.name,
                args: token.assigns
                    ? parseAssignment(token.args)
                    : parseArgs(token.args),
                alone: token.alone,
            };
        }
        return this.parseComponent(token);
    }

    private expectEnd(open: CommandToken): void {
        const token = this.tokens[this.index];
        if (
            token?.type === "command" &&
            token.closes &&
            token.name === open.name
        ) {
            this.index++;
            return;
        }
        this.options.report(
            `${this.show(open)} is closed in the wrong order. Expected ${endOf(open)}`,
        );
    }

    private parseIf(open: CommandToken): Node {
        const branches: Branch[] = [];
        let condition: string | null = open.args;
        while (true) {
            const body = this.parseUntil(
                (t) => t.name === "else" || t.name === "elseif",
            );
            branches.push({ condition, body });
            const next = this.tokens[this.index];
            if (next?.type !== "command" || next.closes) break;
            this.index++;
            condition = next.name === "else" ? null : next.args;
        }
        this.expectEnd(open);
        return { type: "if", branches };
    }

    private parseFor(open: CommandToken): Node | null {
        const match = /^([A-Za-z_]\w*)\s+in\s+([\s\S]+)$/.exec(open.args);
        const body = this.parseUntil((t) => t.name === "else");
        let empty: Node[] = [];
        const next = this.tokens[this.index];
        if (next?.type === "command" && !next.closes) {
            this.index++;
            empty = this.parseUntil(() => false);
        }
        this.expectEnd(open);
        if (!match) {
            this.options.report(
                `${this.show(open)} should look like ${written(open, "for item in list")}`,
            );
            return null;
        }
        return { type: "for", item: match[1], list: match[2], body, empty };
    }

    private parseComponent(open: CommandToken): Node {
        const node: ComponentNode = {
            type: "component",
            name: open.name,
            args: parseArgs(open.args),
            slots: {},
            alone: open.alone,
            start: open.start,
            end: open.end,
        };
        if (this.hasEnd(open.name)) {
            const names = this.options.slotNames?.(open.name) ?? [];
            node.slots = this.parseSlots(open.name, names);
            this.expectEnd(open);
            node.end = (this.tokens[this.index - 1] as CommandToken).end;
        } else if (this.startsWithSlot(open.name)) {
            this.options.report(
                `${this.show(open)} is not closed on this slide. Add ${endOf(open)}`,
            );
        }
        return node;
    }

    /** Whether a component that has slots is followed by one. */
    private startsWithSlot(name: string): boolean {
        if (!this.options.slotNames?.(name).length) return false;
        const next = this.tokens
            .slice(this.index)
            .find(
                (token) => token.type !== "text" || this.textOf(token).trim(),
            );
        return next?.type === "command" && next.name === "slot" && !next.closes;
    }

    /** A component without an end marker is used without content, like cite. */
    private hasEnd(name: string): boolean {
        let depth = 1;
        for (let i = this.index; i < this.tokens.length; i++) {
            const token = this.tokens[i];
            if (token.type !== "command" || token.name !== name) continue;
            depth += token.closes ? -1 : 1;
            if (depth === 0) return true;
        }
        // Mixed use: some instances have content and some do not.
        return this.nextOfName(name)?.closes ?? false;
    }

    private nextOfName(name: string): CommandToken | undefined {
        return this.tokens
            .slice(this.index)
            .find(
                (token): token is CommandToken =>
                    token.type === "command" && token.name === name,
            );
    }

    /** `<!--slot a--> … <!--slot b--> … <!--slotend-->`. The end is optional. */
    private parseSlots(owner: string, order: string[]): Slots {
        const slots: Slots = {};
        const unnamed = [...order];
        let current = DEFAULT_SLOT;
        let args = NO_ARGS;
        while (true) {
            const nodes = this.parseUntil((t) => t.name === "slot");
            if (nodes.length > 0 || current !== DEFAULT_SLOT) {
                if (slots[current] && current !== DEFAULT_SLOT) {
                    this.options.report(
                        `Slot "${current}" is filled twice in ${owner}`,
                    );
                }
                addToSlot(slots, current, nodes, args);
            }
            const token = this.tokens[this.index];
            if (token?.type !== "command" || token.name !== "slot") break;
            this.index++;
            if (token.closes) {
                current = DEFAULT_SLOT;
                args = NO_ARGS;
                continue;
            }
            const { positional, named } = parseArgs(token.args);
            const { name, ...attributes } = named;
            args = { positional: [], named: attributes };
            const given = positional[0] ?? name;
            current =
                given?.kind === "literal"
                    ? String(given.value)
                    : (unnamed[0] ?? DEFAULT_SLOT);
            const position = unnamed.indexOf(current);
            if (position >= 0) unnamed.splice(0, position + 1);
        }
        return slots;
    }
}

const NO_ARGS: Args = { positional: [], named: {} };

function addToSlot(slots: Slots, name: string, nodes: Node[], args: Args) {
    const known = slots[name];
    slots[name] = {
        nodes: [...(known?.nodes ?? []), ...nodes],
        args: {
            positional: [],
            named: { ...known?.args.named, ...args.named },
        },
    };
}

/** `x = expression`, as Liquid's `assign` has it. */
function parseAssignment(source: string): Args {
    const [, name, expression] =
        /^([\w-]+)\s*=\s*([\s\S]+)$/.exec(source) ?? [];
    return name
        ? {
              ...NO_ARGS,
              named: { [name]: { kind: "expression", source: expression } },
          }
        : NO_ARGS;
}

/** A command in the same notation as another one, for messages. */
function written({ tag }: CommandToken, command: string): string {
    return tag ? `{% ${command} %}` : `<!--${command}-->`;
}

function endOf(open: CommandToken): string {
    return written(open, open.tag ? `end${open.name}` : endName(open.name));
}

/** Keywords end in `ifend`, components in `name-end`. */
export function endName(name: string): string {
    return KEYWORDS.has(name) ? `${name}end` : `${name}-end`;
}
