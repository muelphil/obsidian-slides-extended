import { BackgroundImageTransformer } from "../src/obsidian/transformers/backgroundImageTransformer";
import type { Properties } from "../src/obsidian/transformers";
import {
    getMediaCollector,
    setMediaCollector,
} from "../src/platform/mediaCollector";

test("exports collect resolved background images, not links", () => {
    const before = getMediaCollector();
    const addMedia = jest.fn();
    setMediaCollector({ ...before, addMedia, shouldCollect: () => true });
    for (const image of ["[[ridge.jpg]]", "Talk/ridge.jpg", undefined]) {
        const slide = { getAttribute: () => image } as unknown as Properties;
        new BackgroundImageTransformer().transform(slide);
    }
    setMediaCollector(before);
    expect(addMedia.mock.calls).toEqual([["Talk/ridge.jpg"]]);
});
