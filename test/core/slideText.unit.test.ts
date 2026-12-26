import type { Options } from "../../src/@types";
import { notesPattern } from "../../src/core/deck/split";
import { ChartProcessor } from "../../src/obsidian/processors/chartProcessor";
import { bodies, compile } from "./memoryHost";

describe("YAML block at the start of a slide", () => {
    const block = '```yaml\nbg: "#fbe3c4"\nmood: calm\n```\n\n{{ vars.mood }}';
    const slides = (markdown: string, slideYaml = true) =>
        compile(markdown, { properties: { slideYaml } });

    it("sets the same as a command", () => {
        const deck = slides(`# A\n\n---\n\n${block}`);
        expect(deck.markdown).toContain('bg="#fbe3c4"');
        expect(bodies(deck)[1]).toContain("calm");
        expect(bodies(deck)[1]).not.toContain("```");
        expect(slides(block, false).markdown).toContain("```yaml");
    });

    it("can follow a command, and hides slides", () => {
        const deck = slides(`<!--slide class=a-->\n${block}`);
        expect(deck.markdown).toMatch(/class="a[^"]*"/);
        expect(deck.markdown).toContain('bg="#fbe3c4"');
        const hidden = slides("A\n\n---\n```yaml\nskip: true\n```\nB");
        expect(hidden.slides).toHaveLength(1);
    });

    it("leaves other blocks alone and reports mistakes", () => {
        expect(slides(`Text\n\n${block}`).markdown).toContain("```yaml");
        const deck = slides('```yaml\n"a b": 1\nbg: red\n```\nB');
        expect(deck.markdown).toContain('bg="red"');
        expect(deck.diagnostics[0].message).toContain('"a b"');
    });
});

describe("inline code", () => {
    it("is not joined with the next one", () => {
        const [body] = bodies(
            compile("`a=b` | A thing: `c`, `d: e` and `` ` ``"),
        );
        expect(body).toBe(
            "`a=b` | A thing: `c`, <code>d&#58; e</code> and `` ` ``",
        );
    });
});

describe("speaker notes", () => {
    it("start at the beginning of a line only", () => {
        const text = "In any other note:\n\n note: Say `note:` twice";
        const parts = text.split(new RegExp(notesPattern(), "gmi"));
        expect(parts).toEqual(["In any other note:\n\n", " Say `note:` twice"]);
    });
});

describe("colors of charts", () => {
    const colors = (chart: string) => {
        const text = new ChartProcessor().transformChart(chart, {
            chartColors: ["#111111", "#222222"],
        } as Options);
        return JSON.parse(/<!--\s*([\s\S]*?)-->/.exec(text)[1]).data
            .datasets[0];
    };
    const data =
        "labels: [A, B, C]\nseries:\n  - title: X\n    data: [1, 2, 3]";

    it("differ by label in a pie, and by series elsewhere", () => {
        const all = ["#111111", "#222222", "#111111"];
        expect(colors(`type: pie\n${data}`).backgroundColor).toEqual(all);
        expect(
            colors(`type: bar\n${data}\nlabelColors: true`).backgroundColor,
        ).toEqual(all);
        expect(colors(`type: bar\n${data}`).backgroundColor).toBe("#111111");
        expect(colors(`type: line\n${data}\nfill: true`)).toMatchObject({
            fill: true,
            borderColor: "#111111",
            backgroundColor: "#11111140",
        });
    });
});
