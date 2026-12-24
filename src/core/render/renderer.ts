import { evaluate, type Filters, truthy } from "../expression/evaluate";
import type { Print } from "../expression/print";
import type {
    ComponentDefinition,
    ComponentLibrary,
} from "../resources/components";
import type { Theme } from "../resources/theme";
import type { Args, ArgValue } from "../syntax/args";
import {
    type ComponentNode,
    DEFAULT_SLOT,
    type Node,
    type ParseResult,
    parse,
    type Slots,
} from "../syntax/parser";
import { type Dict, type Report, toText } from "../types";
import { attributeText, elementAnnotation, slotAttributes } from "./attributes";
import type { LayeredScope } from "./scope";

const MAX_DEPTH = 30;
const MAX_NODES = 100_000;

export interface RenderContext {
    components: ComponentLibrary;
    filters: Filters;
    print: Print;
    theme: Theme | null;
    /** Read `{% name %}` as well as `<!--name-->`. */
    tags: boolean;
    /** Prefix of links to vault files. */
    base: string;
    report: Report;
    /** Receives `slide`, `set` and `mermaid` directives while rendering. */
    onDirective: (name: string, args: Dict, scope: LayeredScope) => void;
    /** Extra names for a component, such as the number of a footnote. */
    supply?: (name: string, props: Dict) => Dict;
}

/** Turns parsed nodes into Markdown for one slide. */
export class MarkdownRenderer {
    private depth = 0;
    private visited = 0;

    constructor(private readonly context: RenderContext) {}

    parse(source: string, file?: string): ParseResult {
        const { components, theme, tags, report } = this.context;
        return parse(source, {
            tags,
            isComponent: (name) => components.get(name, theme) !== null,
            slotNames: (name) => components.get(name, theme)?.slots ?? [],
            report: (message) => report(message, "error", file),
        });
    }

    render(nodes: Node[], scope: LayeredScope): string {
        return nodes.map((node) => this.renderNode(node, scope)).join("");
    }

    /** `slots` and `slotAttributes` for a component or template. */
    renderSlots(
        slots: Slots,
        scope: LayeredScope,
        declared: string[] = [],
    ): {
        slots: Record<string, string>;
        slotAttributes: Record<string, string>;
    } {
        const filled = Object.entries(slots);
        return {
            slots: Object.fromEntries(
                filled.map(([name, { nodes }]) => [
                    name,
                    this.render(nodes, scope).trim(),
                ]),
            ),
            slotAttributes: Object.fromEntries([
                ...declared.map((name): [string, string] => [
                    name,
                    slotAttributes({}),
                ]),
                ...filled.map(([name, { args }]): [string, string] => [
                    name,
                    slotAttributes(this.evaluateArgs(args, scope)),
                ]),
            ]),
        };
    }

    /** Render a template, component or overlay file. */
    renderFile(body: string, scope: LayeredScope, file: string | null): string {
        const { nodes } = this.parse(body, file ?? undefined);
        return this.render(nodes, scope.with({ theme: this.themeOf(file) }));
    }

    /** `theme.path` is the folder of the theme that the file belongs to. */
    private themeOf(file: string | null): Dict {
        const { theme, base } = this.context;
        const folder =
            theme?.folders.find((item) => file?.startsWith(`${item}/`)) ??
            theme?.folders[0];
        return {
            id: theme?.id ?? null,
            name: theme?.name ?? null,
            path: folder ? base + folder : "",
        };
    }

    evaluateArgs(args: Args, scope: LayeredScope): Dict {
        return Object.fromEntries(
            Object.entries(args.named).map(([key, value]) => [
                key,
                this.evaluateArg(value, scope),
            ]),
        );
    }

    evaluateArg(arg: ArgValue, scope: LayeredScope): unknown {
        if (arg.kind === "literal") return arg.value;
        if (arg.kind === "expression") return this.evaluate(arg.source, scope);
        const whole = /^\s*\{\{([\s\S]*)\}\}\s*$/.exec(arg.source);
        if (whole && !whole[1].includes("{{")) {
            return this.evaluate(whole[1], scope);
        }
        return arg.source.replace(/\{\{([\s\S]*?)\}\}/g, (_, source: string) =>
            this.context.print(this.evaluate(source, scope)),
        );
    }

    private compute(source: string, scope: LayeredScope): unknown {
        const { filters, print } = this.context;
        return evaluate(source, scope, filters, print);
    }

    evaluate(source: string, scope: LayeredScope): unknown {
        try {
            return this.compute(source, scope);
        } catch (error) {
            this.reportExpression(source, error);
            return undefined;
        }
    }

    private reportExpression(source: string, error: unknown): void {
        const reason = error instanceof Error ? error.message : toText(error);
        this.context.report(`{{ ${source.trim()} }}: ${reason}`);
    }

    private renderNode(node: Node, scope: LayeredScope): string {
        if (++this.visited > MAX_NODES) {
            throw new Error("The slide is too large. Check loops for mistakes");
        }
        switch (node.type) {
            case "text":
                return node.text.replace(/\\\{\{/g, "{{");
            case "value":
                return this.renderValue(node.source, node.raw, scope);
            case "if": {
                const branch = node.branches.find(
                    ({ condition }) =>
                        condition === null ||
                        truthy(this.evaluateCondition(condition, scope)),
                );
                return branch ? this.render(branch.body, scope) : "";
            }
            case "for":
                return this.renderLoop(node, scope);
            case "directive": {
                const args = this.evaluateArgs(node.args, scope);
                if (node.name !== "style") {
                    this.context.onDirective(node.name, args, scope);
                    return "";
                }
                const annotation = elementAnnotation(args);
                return node.alone ? `\n${annotation}\n` : annotation;
            }
            case "component":
                return this.renderComponent(node, scope);
        }
    }

    /** An unknown name stays visible, so a typo cannot go unnoticed. */
    private renderValue(
        source: string,
        raw: string,
        scope: LayeredScope,
    ): string {
        try {
            return this.context.print(this.compute(source, scope));
        } catch (error) {
            this.reportExpression(source, error);
            return raw;
        }
    }

    /** A name that does not exist is simply false in a condition. */
    private evaluateCondition(source: string, scope: LayeredScope): unknown {
        try {
            return this.compute(source, scope);
        } catch (error) {
            if (!/^Unknown value/.test((error as Error).message)) {
                this.reportExpression(source, error);
            }
            return false;
        }
    }

    private renderLoop(
        node: Extract<Node, { type: "for" }>,
        scope: LayeredScope,
    ): string {
        const value = this.evaluate(node.list, scope);
        const items: unknown[] = Array.isArray(value)
            ? value
            : value
              ? Object.entries(value as Dict).map(([key, item]) => ({
                    key,
                    value: item,
                }))
              : [];
        if (items.length === 0) return this.render(node.empty, scope);
        return items
            .map((item, index) => {
                const loop = {
                    index: index + 1,
                    first: index === 0,
                    last: index === items.length - 1,
                    length: items.length,
                };
                return this.render(
                    node.body,
                    // Liquid calls it `forloop`.
                    scope.with({ [node.item]: item, loop, forloop: loop }),
                );
            })
            .join("");
    }

    private renderComponent(node: ComponentNode, scope: LayeredScope): string {
        const { components, theme, report } = this.context;
        const component = components.get(node.name, theme);
        if (!component) return "";
        if (this.depth >= MAX_DEPTH) {
            report(`<!--${node.name}--> contains itself`, "error");
            return "";
        }
        this.depth++;
        try {
            const props = this.resolveProps(component, node, scope);
            this.checkSlots(`<!--${node.name}-->`, node.slots, component.slots);
            const slots = this.renderSlots(node.slots, scope, component.slots);
            const local = this.inject(
                component,
                scope.with({
                    props,
                    ...slots,
                    attributes: attributeText(props),
                    ...this.context.supply?.(component.name, props),
                }),
            );
            const output = this.renderFile(
                component.body,
                local,
                component.path,
            ).trim();
            return node.alone ? `\n${output}\n` : output;
        } finally {
            this.depth--;
        }
    }

    private resolveProps(
        component: ComponentDefinition,
        node: ComponentNode,
        scope: LayeredScope,
    ): Dict {
        const props: Dict = {};
        for (const [name, { default: value }] of Object.entries(
            component.props,
        )) {
            props[name] = value ?? null;
        }
        this.checkArgs(component, node);
        const [first] = node.args.positional;
        if (first && component.positional) {
            props[component.positional] = this.evaluateArg(first, scope);
        }
        return { ...props, ...this.evaluateArgs(node.args, scope) };
    }

    /** Content in a slot that does not exist would be lost, silently. */
    checkSlots(owner: string, filled: object, known: string[]): void {
        for (const name of Object.keys(filled)) {
            if (name === DEFAULT_SLOT || known.includes(name)) continue;
            this.context.report(
                `${owner} has no slot "${name}". Known: ${known.join(", ") || "none"}`,
            );
        }
    }

    /** A misspelled argument would otherwise do nothing, silently. */
    private checkArgs(
        { name, props, body }: ComponentDefinition,
        { args }: ComponentNode,
    ): void {
        // `{{ attributes }}` passes everything on.
        if (/\{\{[^}]*\battributes\b/.test(body)) return;
        for (const key of Object.keys(args.named)) {
            if (Object.hasOwn(props, key)) continue;
            const known = Object.keys(props).join(", ") || "none";
            this.context.report(
                `<!--${name}--> has no argument "${key}". Known: ${known}`,
            );
        }
    }

    /** `inject` pulls in data, such as the properties of a linked note. */
    private inject(
        component: ComponentDefinition,
        scope: LayeredScope,
    ): LayeredScope {
        let result = scope;
        for (const [name, source] of Object.entries(component.inject)) {
            result = result.with({
                [name]: this.evaluate(String(source), result),
            });
        }
        return result;
    }
}

export { DEFAULT_SLOT };
