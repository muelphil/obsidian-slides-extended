import { getMediaCollector } from "../../platform/mediaCollector";
import type { AttributeTransformer, Properties } from "./index";

export class BackgroundImageTransformer implements AttributeTransformer {
    transform(element: Properties) {
        const value = element.getAttribute("data-background-image");
        // MediaProcessor resolves [[links]] later, and collects them then.
        if (value === undefined || value.startsWith("[[")) return;
        const media = getMediaCollector();
        if (media.shouldCollect()) media.addMedia(value);
    }
}
