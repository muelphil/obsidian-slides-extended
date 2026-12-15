import { MarkdownProcessor } from "../src/obsidian/markdownProcessor";
import { prepare } from "./testUtils";
import { obsidianUtils } from "./__mocks__/mockObsidianUtils";

test("enableDrop disables automatic wrapping only when false", () => {
    const { options, markdown } = prepare("Hello");
    const processor = new MarkdownProcessor(obsidianUtils);
    expect(processor.process(markdown, options)).toContain('absolute="true"');
    options.enableDrop = false;
    const output = processor.process(markdown, options);
    expect(output).toContain("Hello");
    expect(output).not.toContain('absolute="true"');
});
