import { MarkdownProcessor } from "../src/obsidian/markdownProcessor";
import { SlideYamlProcessor } from "../src/obsidian/processors/slideYamlProcessor";
import { obsidianUtils } from "./__mocks__/mockObsidianUtils";
import { prepare } from "./testUtils";

function opts() {
    return { ...prepare("").options, slideYaml: true };
}

test("only opted-in decks interpret leading YAML examples as metadata", () => {
    const md = "\x60\x60\x60yaml\nlayout: hero\n\x60\x60\x60\nHello";
    const processor = new MarkdownProcessor(obsidianUtils);
    expect(processor.process(md, prepare("").options)).not.toContain(
        'data-layout="hero"',
    );
    expect(processor.process(md, opts())).toContain('data-layout="hero"');
});

describe("SlideYamlProcessor", () => {
    let sut: SlideYamlProcessor;

    beforeEach(() => {
        sut = new SlideYamlProcessor();
    });

    test("leaves slide without yaml fence unchanged", () => {
        const md = "## Hello World\n\nSome content.";
        expect(sut.process(md, opts())).toBe(md);
    });

    test("converts simple yaml fence to slide comment", () => {
        const md = "```yaml\nlayout: title-dark\n```\n\n## My Slide\n";
        const result = sut.process(md, opts());
        expect(result).toContain('<!-- .slide: data-layout="title-dark" -->');
        expect(result).not.toContain("```yaml");
        expect(result).toContain("## My Slide");
    });

    test("maps bg key to data-background-image", () => {
        const md = "```yaml\nbg: hero.avif\n```\n\n## Slide\n";
        const result = sut.process(md, opts());
        expect(result).toContain('data-background-image="hero.avif"');
        expect(result).not.toContain("data-bg=");
    });

    test("maps class key as class attribute not data-class", () => {
        const md = "```yaml\nclass: my-class\n```\n\n## Slide\n";
        const result = sut.process(md, opts());
        expect(result).toContain('class="my-class"');
        expect(result).not.toContain("data-class");
    });

    test("maps font-size to data-font-size", () => {
        const md = "```yaml\nfont-size: 32px\n```\n\n## Slide\n";
        const result = sut.process(md, opts());
        expect(result).toContain('data-font-size="32px"');
    });

    test("merges with existing slide comment", () => {
        const md =
            '<!-- .slide: data-existing="yes" -->\n```yaml\nlayout: section\n```\n\n## Slide\n';
        const result = sut.process(md, opts());
        expect(result).toContain('data-existing="yes"');
        expect(result).toContain('data-layout="section"');
        // Only one slide comment
        expect((result.match(/<!--\s*\.slide:/g) ?? []).length).toBe(1);
    });

    test("handles multiple slides across separator", () => {
        const md =
            "```yaml\nlayout: title\n```\n\n## Slide 1\n---\n## Slide 2\n";
        const result = sut.process(md, opts());
        expect(result).toContain('data-layout="title"');
        expect(result).toContain("## Slide 2");
    });

    test("does not process yaml fence not at slide start", () => {
        // A yaml block that is NOT at the start (preceded by content)
        const md = "## Title\n\n```yaml\nlayout: foo\n```\n\nContent\n";
        const result = sut.process(md, opts());
        // The fence should be left untouched since content precedes it
        expect(result).toContain("```yaml");
    });

    test("leaves slide unchanged when yaml fence is invalid", () => {
        const md = "```yaml\n: bad yaml: [\n```\n\n## Slide\n";
        const result = sut.process(md, opts());
        // invalid yaml — slide should be returned as-is
        expect(result).toContain("```yaml");
    });

    test("full multi-key yaml block", () => {
        const md =
            "```yaml\nlayout: title-dark\nbg: cover.avif\nfont-size: 36px\nclass: hero\n```\n\n## Title Slide\n";
        const result = sut.process(md, opts());
        expect(result).toContain('class="hero"');
        expect(result).toContain('data-layout="title-dark"');
        expect(result).toContain('data-background-image="cover.avif"');
        expect(result).toContain('data-font-size="36px"');
    });
});
