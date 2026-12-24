import type { FileLink } from "../../src/core/extensions";
import { AuthoredNote } from "../../src/editor/authoring";
import { bodies, compile } from "./memoryHost";

const files = {
    "Papers/Zang.md":
        "---\ntitle: On things\nauthors: [Li Zang]\nyear: 2024\nurl: https://example.org/zang\n---",
    "Papers/Hu.md": "---\ntitle: Others\nauthors: [Bo Hu]\nyear: 2026\n---",
    "Papers/Team.md":
        "---\ntitle: Together\nauthors: [Li Zang, Bo Hu, Cy Ek]\nyear: 2025\n---",
};
const settings = { citationsDirectory: "Papers" };

function deck(
    slides: string[],
    properties: { footnotes?: object; citations?: object } = {},
) {
    return compile(slides.join("\n---\n"), {
        files,
        settings,
        properties,
    });
}

/** Text of each slide, without tags and repeated space. */
function texts(...args: Parameters<typeof deck>) {
    return bodies(deck(...args)).map((body) =>
        body
            .replace(/<[^>]*>/g, "")
            .replace(/\s+/g, " ")
            .trim(),
    );
}

describe("footnotes", () => {
    it("start at 1 on each slide", () => {
        expect(
            texts([
                "A[^a] b[^b]\n\n[^a]: One\n[^b]: Two",
                "C[^1]\n\n[^1]: Three",
            ]),
        ).toEqual(["A1 b2 1 One 2 Two", "C1 1 Three"]);
    });

    it("count through the deck when asked to", () => {
        expect(
            texts(["A[^a]", "B[^b] and A again[^a]", "[^a]: One\n[^b]: Two"], {
                footnotes: { numbering: "deck" },
            }),
        ).toEqual(["A1 1 One", "B2 and A again1 2 Two 1 One"]);
    });

    it("keep their number where the text is written on a later slide", () => {
        const slides = ["A[^a]", "B[^b] A[^a]\n\n[^a]: One\n[^b]: Two"];
        expect(texts(slides, { footnotes: { numbering: "deck" } })).toEqual([
            "A1 1 One",
            "B2 A1 2 Two 1 One",
        ]);
    });

    it("can be written inline, with values, links and citations", () => {
        expect(
            texts(["A^[See *this*, slide {{ slide.number }}] b^[[@zang2024]]"]),
        ).toEqual(["A1 b2 1 See *this*, slide 1 2 Zang (2024). On things"]);
    });

    it("continue on indented lines", () => {
        const [body] = bodies(
            deck(["A[^1]\n\n[^1]: One\n    more\n\nText below"]),
        );
        expect(body).toMatch(/One\n {4}more/);
        expect(body).toMatch(/Text below[\s\S]*se-footer/);
    });

    it("leave code and math alone, and report missing text", () => {
        const result = deck(["`x[^1]` $a[^2]$ b[^3]"]);
        expect(bodies(result)[0]).toBe(
            "<code>x&#91;^1]</code> $a[^2]$ b[&#94;3]",
        );
        expect(result.diagnostics).toHaveLength(1);
    });

    it("are spelled out in speaker notes and kept out of headings", () => {
        const result = deck(["## Title[^1]\n\nnote:\nSay[^1]\n\n[^1]: Why"]);
        expect(result.slides[0].title).toBe("Title");
        expect(result.markdown).toMatch(/note:\nSay \(Why\)/);
    });

    it("stay where an old template has a place for them", () => {
        const result = compile("A[^1]\n\n[^1]: One", {
            files: { "Old.md": "<% content %>\n<%? footnotes %>" },
            properties: { defaultTemplate: "[[Old]]" },
        });
        expect(result.markdown).toMatch(/::: footnotes\n[\s\S]*One[\s\S]*:::/);
        expect(result.markdown).not.toContain("se-footer");
    });
});

describe("citations", () => {
    it.each([
        ["text", "By Zang (2024), p. 3"],
        ["number", "By &#91;1, p. 3&#93;"],
        ["footnote", "By 1 1 Zang (2024). On things, p. 3"],
        ["both", "By Zang (2024), p. 31 1 Zang (2024). On things, p. 3"],
    ])("have the style %s", (style, expected) => {
        expect(
            texts(["By [@zang2024, p. 3]"], { citations: { style } }),
        ).toEqual([expected]);
    });

    it("can differ from the deck's style", () => {
        expect(texts(["<!--cite [[Zang]] style=footnote-->"])).toEqual([
            "1 1 Zang (2024). On things",
        ]);
    });

    it("share a number with a footnote that only cites", () => {
        expect(
            texts(
                ["A[^1] b<!--cite [[Zang]]-->\n\n[^1]: <!--cite [[Zang]]-->"],
                {
                    citations: { style: "footnote" },
                    footnotes: { numbering: "deck" },
                },
            ),
        ).toEqual(["A1 b1 1 Zang (2024). On things"]);
    });
});

describe("lists", () => {
    const slides = ["[@zang2024]^[Note]", "[@team] [@hu2026]"];

    it("have the cited papers, without ordinary footnotes", () => {
        const result = texts([...slides, "<!--references slides=true-->"]);
        expect(result[2]).toBe(
            "Li Zang (2024). On things 1 Li Zang, Bo Hu, Cy Ek (2025). Together 2 Bo Hu (2026). Others 2",
        );
    });

    it("can name only the first author", () => {
        const short =
            "Zang (2024). On things Zang et al. (2025). Together Hu (2026). Others";
        expect(texts([...slides, "<!--references authors=short-->"])[2]).toBe(
            short,
        );
        const citations = { authors: "short" };
        expect(texts([...slides, "<!--references-->"], { citations })[2]).toBe(
            short,
        );
        expect(
            texts([...slides, "<!--references authors=all-->"], {
                citations,
            })[2],
        ).toContain("Li Zang, Bo Hu, Cy Ek");
    });

    it("have papers that are only cited in footnotes", () => {
        const result = texts(["A^[[@zang2024]]", "<!--references-->"]);
        expect(result[1]).toBe("Li Zang (2024). On things");
    });

    it("count citations through the deck, apart from footnotes", () => {
        const result = texts(
            ["^[Note] [@zang2024]", "[@hu2026] [@zang2024]^[B]"],
            { citations: { style: "number" } },
        );
        expect(result).toEqual([
            "1 &#91;1&#93; 1 Note",
            "&#91;2&#93; &#91;1&#93;1 1 B",
        ]);
    });

    it("can have all footnotes, before the slides that use them", () => {
        const result = texts([
            "<!--footnotes all=true-->",
            "[@zang2024]^[Note]",
        ]);
        expect(result[0]).toBe("Note 2");
    });

    it("are values, so a slide can show them itself", () => {
        const [body] = bodies(
            deck([
                "A^[Note]\n\n<!--for item in footnotes.slide-->{{ item.number }}: {{ item.text }}<!--forend-->",
            ]),
        );
        expect(body).toContain("1: Note");
        expect(body).not.toContain("se-footer");
    });

    it("warn when footnotes are shown nowhere", () => {
        const footnotes = { footer: false };
        const hidden = deck(["A^[Note]"], { footnotes });
        expect(hidden.markdown).not.toContain(">Note");
        expect(hidden.diagnostics).toMatchObject([{ slide: 1 }]);
        const wrong = deck(["A^[Note]", "<!--references-->"], { footnotes });
        expect(wrong.diagnostics).toHaveLength(1);
        const listed = deck(["A^[Note]", "<!--footnotes all=true-->"], {
            footnotes,
        });
        expect(listed.diagnostics).toEqual([]);
    });
});

describe("slots", () => {
    it("take classes and styles", () => {
        const [body] = bodies(
            compile(
                '<!--quadrants-->\n<!--slot nw-->\nA\n<!--slot ne bg="#901a1e" color=white class=card-->\nB\n<!--quadrants-end-->',
            ),
        );
        expect(body.match(/<div class="se-slot[^>]*>/g)).toEqual([
            '<div class="se-slot">',
            '<div class="se-slot card" style="background: #901a1e; color: white">',
            '<div class="se-slot">',
            '<div class="se-slot">',
        ]);
    });
});

it("keeps line numbers when an extension adds lines", () => {
    const result = compile("![[a.png]] — Text\n\n---\n\nNext");
    expect(result.slides.map(({ line }) => line)).toEqual([0, 3]);
});

it("shows commands that are written as code", () => {
    expect(bodies(compile("`<!--slide a=1-->` and `b`"))[0]).toBe(
        "<code>&lt;!--slide a&#61;1--&gt;</code> and `b`",
    );
});

it("reports a component with slots that is not closed", () => {
    const { diagnostics } = compile("<!--quadrants-->\n<!--slot nw-->\nA");
    expect(diagnostics).toMatchObject([{ severity: "error", slide: 1 }]);
});

it("applies filters before operators, like Jinja", () => {
    const source =
        "{{ [1, 2] | length > 1 ? 'a' ~ 'b' | upper : 'no' }} {{ not [] | length }}";
    expect(bodies(compile(source))[0]).toBe("aB true");
});

it("reads font sizes without a unit as pixels", () => {
    expect(compile("<!--slide font-size=28-->\nA").css).toContain(
        "--se-font-size: 28px;",
    );
});

describe("links in the editor", () => {
    const source =
        "<!--slide template=plain theme=t-->\n<!--toc-->\n<!--cite [[Zang]] locator=3--> [@hu2026, p. 1]\n<!--cite [[Nobody]]-->";
    const themed = compile(source, {
        files: {
            ...files,
            "Themes/t/theme.yaml": "name: T",
            "Themes/t/templates/plain.md": "{{ slots.content }}",
        },
        settings,
        properties: { theme: "t" },
    });
    const note = new AuthoredNote("deck", { ...themed, firstLine: 0 });
    const linked = (links: FileLink[]) =>
        links.map(({ start, end, path }) => [source.slice(start, end), path]);
    const builtin = ".obsidian/plugins/slides-extended/components";

    it("lead from commands to their files", () => {
        const marks = note.marks(source);
        expect(marks.map((mark) => linked(note.linksOf(mark, 0)))).toEqual([
            [
                ["plain", "Themes/t/templates/plain.md"],
                ["t", "Themes/t/theme.yaml"],
            ],
            [["toc", `${builtin}/toc.md`]],
            [
                ["cite", `${builtin}/cite.md`],
                ["[[Zang]]", "Papers/Zang.md"],
            ],
            [["cite", `${builtin}/cite.md`]],
        ]);
        expect(marks.map((mark) => note.subjectOf(mark, 0))).toEqual([
            "Themes/t/templates/plain.md",
            null,
            "Papers/Zang.md",
            null,
        ]);
    });

    it("lead from keys to papers", () => {
        expect(linked(note.textLinks(source))).toEqual([
            ["@hu2026", "Papers/Hu.md"],
        ]);
    });
});
