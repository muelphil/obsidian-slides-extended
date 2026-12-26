import type { Dict } from "../../src/core/types";
import { bodies, compile } from "./memoryHost";

const messages = (deck: ReturnType<typeof compile>) =>
    deck.diagnostics.map((item) => item.message);
const body = (markdown: string, options = {}) =>
    bodies(compile(markdown, options))[0];

describe("values", () => {
    const properties = { title: "Talk", date: "2026-12-24", tags: ["a", "b"] };

    it("reads deck properties by short and full name", () => {
        expect(body("{{ title }} {{ deck.title }}", { properties })).toBe(
            "Talk Talk",
        );
    });

    it.each([
        ["{{ date | obs.format('DD.MM.YYYY') }}", "24.12.2026"],
        ["{{ missing | default('none') }}", "none"],
        ["{{ tags | join(' + ') }}", "a + b"],
        ["{{ 1 + 2 * 3 }}", "7"],
        ["{{ 'a' in tags ? 'yes' : 'no' }}", "yes"],
        ["{{ (title | upper) ~ '!' }}", "TALK!"],
        ["{{ '[[Note|Label]]' | obs.text }}", "Label"],
    ])("evaluates %s", (source, expected) => {
        expect(body(source, { properties })).toBe(expected);
    });

    it("keeps unknown values visible and reports them", () => {
        const deck = compile("{{ tilte }}");
        expect(bodies(deck)[0]).toBe("{{ tilte }}");
        expect(messages(deck)[0]).toContain('Unknown value "tilte"');
    });

    it("ignores code, math and escapes", () => {
        const source =
            "`{{ title }}` $\\frac{{a}}{b}$ \\{{ title }}\n\n```js\nconst a = {{ title }};\n```";
        expect(body(source, { properties })).toBe(source.replace("\\{{", "{{"));
    });

    it("cannot reach prototypes", () => {
        expect(body("[{{ title.constructor }}]", { properties })).toBe("[]");
    });
});

describe("commands", () => {
    it("chooses branches", () => {
        const source =
            "<!--if n > 2-->\nbig\n<!--elseif n == 2-->\ntwo\n<!--else-->\nsmall\n<!--ifend-->";
        expect(body(source, { properties: { n: 3 } })).toBe("big");
        expect(body(source, { properties: { n: 2 } })).toBe("two");
        expect(body(source, { properties: { n: 1 } })).toBe("small");
    });

    it("loops over lists and handles empty ones", () => {
        const source =
            "<!--for x in list-->\n- {{ loop.index }} {{ x }}\n<!--else-->\nnone\n<!--forend-->";
        expect(body(source, { properties: { list: ["a", "b"] } })).toBe(
            "- 1 a\n- 2 b",
        );
        expect(body(source, { properties: { list: [] } })).toBe("none");
    });

    it.each(["ifend", "endif", "if-end", "/if"])("accepts %s", (end) => {
        expect(body(`<!--if true-->x<!--${end}-->`)).toBe("x");
    });

    it("leaves other comments and prose alone", () => {
        const source =
            '<!-- note to self -->\n<!-- for later, check this -->\n<!-- if only this worked -->\n<!-- split this into two -->\n<!-- element class="x" -->';
        const deck = compile(source);
        expect(bodies(deck)[0]).toBe(source);
        expect(deck.diagnostics).toEqual([]);
    });

    it("reports a block that is not closed", () => {
        const deck = compile("<!--if true-->\nx");
        expect(messages(deck)[0]).toContain("is not closed");
    });

    it("annotates the element before a style command", () => {
        expect(body('| a |\n|---|\n<!--style class="compact"-->')).toBe(
            '| a |\n|---|\n\n<!-- .element: class="compact" -->',
        );
    });
});

describe("mistakes", () => {
    const messagesOf = (markdown: string, files = {}) =>
        messages(compile(markdown, { files }));

    it("reports misspelled commands, but not other comments", () => {
        expect(messagesOf("<!--colums-->\nx\n<!--colums-end-->")).toEqual([
            "<!--colums--> is no command. Did you mean “columns”?",
        ]);
        expect(messagesOf("<!--sldie skip=true-->")).toHaveLength(1);
        expect(
            messagesOf("<!--note to self-->\n<!--form-->\n`<!--colums-->`"),
        ).toEqual([]);
    });

    it("reports content in a slot that does not exist", () => {
        const [message] = messagesOf(
            "<!--columns-->\n<!--slot lefft-->\nA\n<!--columns-end-->",
        );
        expect(message).toMatch(/no slot "lefft". Known: left, middle, right/);
    });

    it("reports missing files", () => {
        expect(
            messagesOf("![[a.png|200]] ![[b.jpg]]", { "img/a.png": "" }),
        ).toEqual(['File "b.jpg" was not found']);
    });

    it("reports charts without data", () => {
        const chart = (text: string) =>
            messagesOf(`\`\`\`chart\n${text}\n\`\`\``);
        expect(chart("type: bar\nlabels: [a")[0]).toMatch(/^Chart: /);
        expect(chart("type: bar\nlabels: [a]")).toEqual([
            "Chart: “series” is missing",
        ]);
        expect(
            chart(
                "type: bar\nlabels: [a]\nseries:\n  - title: A\n    data: [1]",
            ),
        ).toEqual([]);
    });
});

describe("components", () => {
    const files = {
        "Components/note-box.md":
            '---\nprops:\n  title: Note\n  tone: info\nslots: [body, footer]\n---\n<aside class="{{ props.tone }}">\n\n**{{ props.title }}** {{ slots.body }}{{ slots.footer }}\n\n</aside>',
    };

    it("fills slots and props", () => {
        const source =
            '<!--note-box title="Hi {{ who }}" tone=warn-->\n<!--slot body-->\nBody\n<!--slot footer-->\nFoot\n<!--slotend-->\n<!--note-box-end-->';
        expect(body(source, { files, properties: { who: "you" } })).toBe(
            '<aside class="warn">\n\n**Hi you** BodyFoot\n\n</aside>',
        );
    });

    it("works without an end when it has no content", () => {
        expect(body("<!--note-box--> after", { files })).toContain("**Note**");
    });

    it("assigns unnamed slots in order", () => {
        const source =
            "<!--columns-->\n<!--slot left-->\nL\n<!--slot right-->\nR\n<!--columns-end-->";
        const output = body(source);
        expect(output.indexOf("L")).toBeLessThan(output.indexOf("R"));
        expect(output).not.toContain("slots.middle");
        expect(output).toContain("grid-template-columns: 1fr 1fr;");
    });

    it("nests", () => {
        const source =
            '<!--grid drag="60 40" drop="5 10"-->\n<!--grid drag="50 50"-->\nInner\n<!--grid-end-->\n<!--grid-end-->';
        const output = body(source);
        expect(output.match(/<grid /g)).toHaveLength(2);
        expect(output).toContain(
            '<grid data-se-grid="" drag="60 40" drop="5 10">',
        );
    });

    it("stops a component that contains itself", () => {
        const deck = compile("<!--loop-box-->", {
            files: { "Components/loop-box.md": "<!--loop-box-->" },
        });
        expect(messages(deck)).toContain("<!--loop-box--> contains itself");
    });
});

describe("headings", () => {
    const source =
        '# Talk\n---\n## One\n---\n### A\n---\n### B\n---\n## Two\n---\n<!--slide clear="h2"-->\nEnd';

    it("tracks what applies to each slide", () => {
        const { slides } = compile(source);
        const h = (index: number, path: string) =>
            path
                .split(".")
                .reduce(
                    (value, key) => (value as Dict)?.[key],
                    slides[index].scope.lookup("headings").value,
                );
        expect(h(3, "h2.current.title")).toBe("One");
        expect(h(3, "h2.current.position")).toBe(3);
        expect(h(3, "h2.current.span")).toBe(3);
        expect(h(3, "h3.current.title")).toBe("B");
        expect(h(3, "h3.siblings.length")).toBe(2);
        expect(h(4, "h3.current")).toBeNull();
        expect(h(0, "h3.siblings")).toEqual([]);
        expect(h(5, "h2.current")).toBeNull();
        expect(h(5, "h1.current.title")).toBe("Talk");
    });

    it("does not list headings that are not shown", () => {
        const deck = compile(
            "<!--if false-->\n## Draft\n<!--ifend-->\n## Real",
        );
        expect(
            (
                deck.slides[0].scope.lookup("outline").value as {
                    title: string;
                }[]
            ).map((item) => item.title),
        ).toEqual(["Real"]);
    });

    it("feeds the table of contents and CSS", () => {
        const deck = compile(`<!--toc depth=2-->\n---\n${source}`);
        expect(bodies(deck)[0]).toContain('href="#/2"');
        expect(deck.css).toContain('--se-h2-title: "One";');
        expect(deck.css).toContain("--se-h2-position: 2;");
    });

    it("escapes titles in CSS", () => {
        const deck = compile('# </style><script>"x"');
        expect(deck.css).not.toContain("</style>");
    });
});

describe("slides", () => {
    it("keeps variables local and set variables sticky", () => {
        const deck = compile(
            "<!--slide accent=red-->{{ accent }}\n---\n{{ vars.accent }}<!--set tone=dark-->\n---\n{{ tone }}",
            { properties: { vars: { accent: "blue" } } },
        );
        expect(bodies(deck)).toEqual(["red", "blue", "dark"]);
        expect(deck.css).toContain("--se-accent: red;");
    });

    it("leaves out skipped slides and renumbers links", () => {
        const deck = compile(
            '## A\n---\n<!-- slide skip="true" -->\n## B\n--\n## C\n---\n## D',
        );
        expect(deck.slides.map(({ h, v }) => [h, v])).toEqual([
            [0, 0],
            [1, 0],
            [2, 0],
        ]);
        expect(deck.markdown.match(/\n---\n/g)).toHaveLength(2);
    });

    it("keeps existing annotations", () => {
        const deck = compile(
            '<!-- slide bg="red" class="wide" data-foo="1" -->\nx',
        );
        expect(deck.markdown).toContain(
            '<!-- .slide: bg="red" class="wide" data-foo="1" data-se-index="1" -->',
        );
    });

    it("compiles speaker notes separately", () => {
        const deck = compile(
            "{{ slide.number }}\n\nnote: on {{ slide.number }}",
        );
        expect(deck.markdown).toContain("note: on 1");
    });
});

describe("includes", () => {
    const files = {
        "Notes/Paper.md":
            "---\ntitle: Hidden\n---\n# Paper\n\n## Results\nGood\n\n## End\nBye",
    };
    it("includes a section", () => {
        expect(body("![[Paper#Results]]", { files })).toBe("## Results\nGood");
    });
    it("splits included slides", () => {
        expect(
            compile("![[S]]", { files: { "S.md": "A\n---\nB" } }).slides,
        ).toHaveLength(2);
    });
    it("reports loops and missing notes, and keeps images", () => {
        const deck = compile("![[A]] ![[nope]] ![[x.png]]", {
            files: { "A.md": "![[A]]", "x.png": "" },
        });
        expect(messages(deck)).toEqual([
            '"A.md" includes itself',
            'Note "nope" was not found',
        ]);
        expect(deck.markdown).toContain("![[x.png]]");
    });
});

describe("themes", () => {
    const files = {
        "Themes/base/theme.yaml":
            "name: Base theme\ncss: base.css\ndefaultTemplate: content\nvars: {accent: navy}\noptions: {width: 1600}\noverlay: bar",
        "Themes/base/base.css": ".reveal h1 { color: red; }",
        "Themes/base/templates/content.md":
            '---\nprops: {depth: 2}\n---\n<!--slide class="content"-->\n<main>\n\n{{ slots.content }}\n\n</main>\n{{ slots.aside }}{{ props.depth }}',
        "Themes/base/overlays/bar.md": "<b>{{ headings.h2.current.title }}</b>",
        "Themes/child/theme.yaml":
            "name: Child theme\nextends: Base theme\ncss: [child.css]\nvars: {accent: teal}",
        "Themes/child/child.css":
            ":root { --x: 1; } .reveal p { --y: 2; } a { background: url(img/a.svg) }",
    };

    it("applies templates, inheritance and overlays", () => {
        const deck = compile(
            "## A\n<!--slot aside-->\nside\n---\n<!--slide template=none depth=4-->\nplain\n---\n<!--slide template=content depth=4-->",
            { properties: { theme: "Child theme" }, files },
        );
        const [first, second, third] = bodies(deck);
        expect(first).toBe("<main>\n\n## A\n\n</main>\nside2");
        expect(second).toBe("plain");
        expect(third).toContain("</main>\n4");
        expect(deck.stylesheets).toEqual([
            "Themes/base/base.css",
            "Themes/child/child.css",
        ]);
        expect(deck.properties.width).toBe(1600);
        expect(deck.css).toContain("--se-accent: teal;");
        expect(deck.markdown).toContain('class="content"');
        expect(deck.slides[0].overlay).toBe("<b>A</b>");
        expect(deck.diagnostics).toEqual([]);
    });

    it("scopes a theme that only one slide uses", () => {
        const deck = compile("a\n---\n<!--slide theme=child-->\nb", {
            properties: { theme: "base" },
            files,
        });
        expect(deck.css).toContain('@scope ([data-se-theme="child"])');
        expect(deck.css).toContain(":scope { --x: 1; }");
        // `.reveal` is outside the scope.
        expect(deck.css).toContain(".reveal:where(:not(:scope)) p { --y: 2; }");
        expect(deck.css).toContain('url("/Themes/child/img/a.svg")');
        expect(deck.markdown).toContain('data-se-theme="child"');
    });

    it("merges defaults below the theme and the deck", () => {
        const deck = compile("{{ vars.a }}{{ vars.b }}{{ vars.accent }}", {
            properties: { vars: { b: 3 } },
            settings: { defaultsFile: "defaults.yaml" },
            files: {
                ...files,
                "defaults.yaml": "theme: base\nvars: {a: 1, b: 1, accent: x}",
            },
        });
        expect(bodies(deck)[0]).toContain("13navy");
    });

    it("hands legacy templates to the old template processor", () => {
        const deck = compile('<!-- slide template="[[old]]" -->\nx', {
            files: { "old.md": "<% content %>" },
        });
        expect(deck.markdown).toContain('template="[[old]]"');
    });
});

describe("diagrams", () => {
    it("merges settings from the deck, slide and diagram", () => {
        const deck = compile(
            '<!--mermaid fontSize="20px" flowchart.curve=linear-->\n```mermaid\n---\nconfig:\n  themeVariables:\n    lineColor: red\n---\nflowchart LR\n  A-->B\n```',
            { properties: { mermaid: { theme: "base" } } },
        );
        expect(deck.markdown).toContain(
            'config: {"theme":"base","themeVariables":{"fontSize":"20px","lineColor":"red"},"flowchart":{"curve":"linear"}}',
        );
        expect(deck.markdown).toContain("\nflowchart LR\n  A-->B\n```");
    });

    it("leaves diagrams without settings unchanged", () => {
        const source = "```mermaid\nflowchart LR\n```";
        expect(body(source)).toBe(source);
    });
});

describe("extensions", () => {
    it("runs in order and survives failures", () => {
        const deck = compile("[@key]", {
            extensions: [
                {
                    id: "broken",
                    name: "Broken",
                    before: () => {
                        throw new Error("no");
                    },
                },
                {
                    id: "swap",
                    name: "Swap",
                    before: (text) => text.replace("[@key]", "<!--hello-->"),
                    components: [
                        { name: "hello", properties: {}, body: "Hello" },
                    ],
                    after: (text) => `${text}!`,
                },
            ],
        });
        expect(bodies(deck)[0]).toBe("Hello!");
        expect(messages(deck)[0]).toContain('"broken" failed');
    });
});

describe("built-in extensions", () => {
    const files = {
        "Papers/Zang 2024.md":
            '---\ntitle: Credibility\nauthors: ["[[Li Zang]]", "[[Bo Hu]]", "[[Cy Ek]]"]\ndate: 2024-05-01\naliases: ["Zang et al. (2024)"]\n---\nText',
        "Papers/Other.md":
            "---\ntitle: Other\nauthors: Ada Friel\ncitekey: friel24\nyear: 2024\n---\n",
        "Notes/Other.md": "---\ntitle: Wrong\n---\n",
    };
    const settings = { citationsDirectory: "Papers" };

    it.each([
        ["[@zang2024]", "Zang et al. (2024)"],
        ["[@friel24, p. 3]", "Friel (2024), p. 3"],
        ["<!--cite [[Zang 2024]]-->", "Zang et al. (2024)"],
        ["<!--citation [[Other]]-->", "Friel (2024)"],
    ])("cites %s", (source, expected) => {
        const deck = compile(`As shown by ${source}.`, { files, settings });
        expect(deck.markdown).toContain(`>${expected}</a>.`);
        expect(deck.diagnostics).toEqual([]);
    });

    it("cites several papers and reports unknown ones", () => {
        const deck = compile("[@zang2024; @nobody]", { files, settings });
        expect(deck.markdown.match(/class="se-cite/g)).toHaveLength(2);
        expect(messages(deck)).toEqual([
            'No paper found for "nobody" in Papers',
        ]);
    });

    it("leaves links and code alone", () => {
        const source = "[@site](https://example.org) `[@zang2024]`";
        expect(body(source, { files })).toBe(
            "[@site](https://example.org) <code>&#91;@zang2024]</code>",
        );
    });

    it("lets a theme replace the cite component", () => {
        const deck = compile("[@zang2024]", {
            settings,
            properties: { theme: "t" },
            files: {
                ...files,
                "Themes/t/theme.yaml": "name: T",
                "Themes/t/components/cite.md":
                    "---\npositional: source\ninject:\n  paper: props.source | obs.cite\n---\n[{{ paper.title }}]({{ paper.path }})",
            },
        });
        expect(bodies(deck)[0]).toBe("[Credibility](Papers/Zang 2024.md)");
    });

    it("adds captions", () => {
        const output = body("![[a.png]] — North plot");
        expect(output).toContain("<figcaption>\n\nNorth plot\n\n</figcaption>");
        expect(output).toContain("![[a.png]]");
    });

    it("can be configured and turned off by a deck", () => {
        const on = compile("a", {
            properties: { extensions: { laser: { color: "lime" } } },
            choices: {
                enabled: { laser: true },
                options: { laser: { color: "red", key: "P" } },
            },
        });
        expect(on.behaviors).toMatchObject([
            { id: "laser", options: { color: "lime", key: "P" } },
        ]);
        const plain = compile("a", { choices: { enabled: { laser: true } } });
        expect(plain.behaviors[0].options).toEqual({
            size: "medium",
            color: "#ff2d2d",
            key: "Q",
        });
        const off = compile("[@zang2024]", {
            files,
            properties: {
                extensions: { laser: false, "citation-keys": false },
            },
        });
        expect(off.behaviors.map(({ id }) => id)).not.toContain("laser");
        expect(bodies(off)[0]).toBe("[@zang2024]");
    });

    it("says where it runs in the speaker view", () => {
        const enabled = { laser: true, "slide-menu": true, whiteboard: true };
        const { behaviors } = compile("a", { choices: { enabled } });
        const places = behaviors.map(({ id, speaker }) => [id, speaker]);
        expect(Object.fromEntries(places)).toEqual({
            laser: true,
            "slide-menu": "window",
            whiteboard: true,
        });
    });

    it("has no citation keys without their extension", () => {
        const deck = compile("[@zang2024] <!--cite zang2024-->", {
            files,
            choices: {},
        });
        expect(bodies(deck)[0]).toMatch(/^\[@zang2024\] <a[^>]*>Zang et al/);
    });

    it("does not let a deck enable installed code", () => {
        const deck = compile("a", {
            extensions: [{ id: "x", name: "X", before: () => "changed" }],
            choices: {},
            properties: { extensions: { x: true } },
        });
        expect(bodies(deck)[0]).toBe("a");
    });

    it("lets a deck turn on what comes with the plugin", () => {
        const deck = compile("a", {
            choices: { trusted: ["laser"] },
            properties: { extensions: { laser: true } },
        });
        expect(deck.behaviors.map(({ id }) => id)).toEqual(["laser"]);
    });
});

describe("built-in themes", () => {
    const properties = { theme: "meridian" };

    it("work without a themes folder", () => {
        const deck = compile("# A", {
            properties,
            settings: { themesDirectory: "" },
        });
        expect(deck.theme?.folders).toEqual(["builtin-themes/meridian"]);
        expect(deck.stylesheets[0]).toMatch(/^builtin-themes\/meridian\/css/);
        expect(deck.diagnostics).toEqual([]);
    });

    it("shows the title on an empty first slide only", () => {
        const deck = compile("\n---\n\n---\n\nText", {
            properties: { ...properties, title: "Growth" },
        });
        const [first, second] = bodies(deck);
        expect(first).toContain("Growth");
        expect(second).not.toContain("mr-");
    });

    it("can be extended and replaced in the vault", () => {
        const extended = compile("A", {
            properties: { theme: "mine" },
            files: { "Themes/mine/theme.yaml": "extends: meridian" },
        });
        expect(extended.theme?.folders).toEqual([
            "Themes/mine",
            "builtin-themes/meridian",
        ]);
        const replaced = compile("A", {
            properties,
            files: { "Themes/meridian/theme.yaml": "vars: {a: 1}" },
        });
        expect(replaced.theme?.folders).toEqual(["Themes/meridian"]);
    });

    it("do not take part in links", () => {
        const deck = compile("![[title]]", { properties });
        expect(messages(deck)).toEqual(['Note "title" was not found']);
    });
});

describe("dates", () => {
    const properties = { date: "2026-10-05", author: "John Doe" };
    const text = `{{ deck.date }}, {{ [deck.author, deck.date] | join(" · ") }}, {{ "on " ~ deck.date }}, {{ deck.date | obs.format("MM/YYYY") }}, {{ deck.date | obs.format }}, <!--cite {{ deck.date }}-->`;

    it("use the format of the settings, unless they have their own", () => {
        const deck = compile(text, {
            properties,
            settings: { dateFormat: "DD.MM.YYYY" },
        });
        expect(bodies(deck)[0]).toMatch(
            /^05\.10\.2026, John Doe · 05\.10\.2026, on 05\.10\.2026, 10\/2026, 05\.10\.2026,/,
        );
    });

    it("can have a format for one deck", () => {
        const deck = compile("{{ deck.date }}", {
            properties: { ...properties, dateFormat: "MM/DD" },
            settings: { dateFormat: "DD.MM.YYYY" },
        });
        expect(bodies(deck)[0]).toBe("10/05");
    });

    it("are left alone in text, and in comparisons", () => {
        const deck = compile(
            "2026-10-05 {{ deck.date == '2026-10-05' ? 'same' : 'other' }}",
            { properties, settings: { dateFormat: "DD.MM.YYYY" } },
        );
        expect(bodies(deck)[0]).toBe("2026-10-05 same");
    });
});

it("can sort out repeated items", () => {
    const deck = compile("{{ ['a', 'b', 'a'] | unique | join }}", {});
    expect(bodies(deck)[0]).toBe("a, b");
});

it("draws grid lines in the box around the content", () => {
    const deck = compile("<!--slide template=box-->\ntext", {
        properties: { showGrid: true },
        files: {
            "Themes/t/theme.yaml": "name: t",
            "Themes/t/templates/box.md":
                "<main>\n\n{{ slots.content }}\n\n</main>",
        },
        settings: { defaultTheme: "t" },
    });
    expect(bodies(deck)[0]).toMatch(
        /<main>\s+text\s+<div class="slides-plus-gridlines"><\/div>\s+<\/main>/,
    );
});

it("finds themes that are deeper in the themes folder", () => {
    const deck = compile("text", {
        files: {
            "Themes/repository/mine/theme.yaml":
                "name: mine\ndefaultTemplate: box",
            "Themes/repository/mine/templates/box.md":
                "<main>\n\n{{ slots.content }}\n\n</main>",
        },
        properties: { theme: "mine" },
    });
    expect(bodies(deck)[0]).toContain("<main>");
    expect(deck.diagnostics).toEqual([]);
});

describe("the theme of a deck", () => {
    const files = {
        "Themes/mine/theme.yaml": "name: mine",
        "Themes/other/theme.yaml": "name: other",
    };
    const use = (theme: unknown, defaultTheme = "mine") =>
        compile("text", {
            files,
            properties: { theme },
            settings: { defaultTheme },
        });

    it.each([
        ["other", "other"],
        ["default", "mine"],
        ["", "mine"],
        [null, "mine"],
        [undefined, "mine"],
    ])("%p is %s", (name, theme) => {
        const deck = use(name);
        expect(deck.theme?.name).toBe(theme);
        expect(deck.diagnostics).toEqual([]);
    });

    it("can be a stylesheet", () => {
        const deck = use("css/plain.css");
        expect(deck.theme).toBeNull();
        expect(deck.properties.theme).toBe("css/plain.css");
    });

    it("falls back to the default, and says so", () => {
        const deck = use("typo");
        expect(deck.theme?.name).toBe("mine");
        expect(deck.diagnostics).toMatchObject([
            { message: 'Theme "typo" was not found' },
        ]);
        expect(use("typo", "gone").theme?.name).toBe("meridian");
    });

    it("can be called default", () => {
        const deck = compile("text", {
            files: { "Themes/default/theme.yaml": "" },
            properties: { theme: "default" },
        });
        expect(deck.theme?.id).toBe("default");
    });
});
