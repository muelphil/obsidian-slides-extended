import { complete } from "../../src/core/authoring/complete";
import { AuthoredNote } from "../../src/editor/authoring";
import { bodies, compile } from "./memoryHost";

const vars = { sites: ["North", "South"] };
const render = (source: string, liquidTags = true) =>
    compile(source, { properties: { vars }, settings: { liquidTags } });
const body = (source: string) => bodies(render(source))[0];

describe("Liquid tags", () => {
    it.each([
        ["{% if vars.sites | length > 1 %}A{% else %}B{% endif %}", "A"],
        ["{% if false %}A{% elsif true %}B{% endif %}", "B"],
        ["{% if false %}A{% elif true %}B{% endif %}", "B"],
        [
            "{% for s in vars.sites %}{{ s }}{% if forloop.last %}.{% endif %} {% endfor %}",
            "North South.",
        ],
        ["{% assign n = vars.sites | length %}{{ vars.n }} {{ n }}", "2 2"],
        ["{% set mood='calm' %}{{ vars.mood }}", "calm"],
        ["A \n{%- if true -%}\n B{% endif %}", "AB"],
        ["<!--if true-->{% if true %}A{% endif %}<!--ifend-->", "A"],
    ])("render %s", (source, expected) => {
        expect(body(source)).toBe(expected);
    });

    it("have components and slots", () => {
        const comments =
            "<!--columns gap=2em-->\n<!--slot left-->\nA\n<!--slot right color=red-->\nB\n<!--slotend-->\n<!--columns-end-->";
        const tags =
            "{% columns gap=2em %}\n{% slot left %}\nA\n{% slot right color=red %}\nB\n{% endslot %}\n{% endcolumns %}";
        expect(body(tags)).toBe(body(comments));
        expect(render("{% slide class=big %}\nA").markdown).toContain(
            'class="big"',
        );
    });

    it("are text in code and math, and when they are turned off", () => {
        expect(body("`{% if a %}` $x {% if b %} y$")).toBe(
            "`{% if a %}` $x {% if b %} y$",
        );
        const off = render("{% if true %}A{% endif %}", false);
        expect(bodies(off)[0]).toBe("{% if true %}A{% endif %}");
        expect(off.diagnostics).toEqual([]);
    });

    it("report mistakes in their own notation", () => {
        const messages = (source: string) =>
            render(source).diagnostics.map(({ message }) => message);
        expect(messages("{% nothing %}")).toEqual([
            "{% nothing %} is not a command or component",
        ]);
        expect(messages("{% if true %}A")[0]).toContain("Add {% endif %}");
        expect(messages("{% quadrants %}\n{% slot nw %}\nA")[0]).toContain(
            "Add {% endquadrants %}",
        );
    });

    it("are completed and linked in the editor", () => {
        const source = "{% cite [[Zang]] -%}";
        const deck = compile(source, { files: { "Zang.md": "" } });
        const note = new AuthoredNote("deck", { ...deck, firstLine: 0 });
        const [mark] = note.marks(source);
        expect(mark).toMatchObject({ open: 2, close: 3, nameStart: 3 });
        expect(note.subjectOf(mark, 0)).toBe("Zang.md");

        const insert = (before: string) =>
            complete({ deck, slide: deck.slides[0], before, after: "" })
                ?.items[0]?.insert;
        expect(insert("{% i")).toBe("if %}\n\n{% endif %}");
        expect(insert("<!--i")).toBe("if -->\n\n<!--ifend-->");
        expect(insert("{% columns ga")).toBe("gap=");
    });
});

describe("continued headings", () => {
    const files = {
        "Themes/t/theme.yaml": "defaultTemplate: plain",
        "Themes/t/templates/plain.md":
            "<!--continued from=3-->\n\n{{ slots.content }}",
    };
    const titles = (...slides: string[]) => {
        const deck = compile(slides.join("\n---\n"), {
            files,
            properties: { theme: "t" },
        });
        return {
            shown: bodies(deck).map((text) =>
                text
                    .replace(/<[^>]*>/g, "")
                    .replace(/\s+/g, " ")
                    .trim(),
            ),
            outline: deck.slides.map(({ title }) => title),
        };
    };

    it("repeat the title with a number", () => {
        expect(titles("### Yield", "A", "B", "### Next", "C").shown).toEqual([
            "### Yield",
            "Yield (2) A",
            "Yield (3) B",
            "### Next",
            "Next (2) C",
        ]);
        expect(titles("### Yield", "A").outline).toEqual(["Yield", "Yield"]);
    });

    it("stop at a higher level or when cleared", () => {
        expect(
            titles(
                "### Yield",
                "## Part",
                "A",
                "### B",
                "<!--slide clear=h3-->\nC",
            ).shown,
        ).toEqual(["### Yield", "## Part", "A", "### B", "C"]);
    });
});

describe("styles of components", () => {
    it.each(["columns", "quadrants", "figure", "block", "toc", "sections"])(
        "reach the outer element of %s",
        (name) => {
            const [outer] = body(
                `<!--${name} style="color: white"-->A<!--${name}-end-->`,
            ).split("\n");
            expect(outer).toMatch(/^<\w+ [^>]*color: white[^>]*>/);
        },
    );

    it("reach a grid, also in the short form", () => {
        expect(
            body(
                '<!--grid drag="1 2" style="color: white"-->\nA\n<!--grid-end-->',
            ),
        ).toContain('<grid data-se-grid="" drag="1 2" style="color: white">');
    });

    it("are reported where a component does not know them", () => {
        const { diagnostics } = compile('<!--stat styel="a"-->', {
            files: { "Components/stat.md": "---\nprops:\n  value: 1\n---\nA" },
        });
        expect(diagnostics[0].message).toBe(
            '<!--stat--> has no argument "styel". Known: value',
        );
    });
});
