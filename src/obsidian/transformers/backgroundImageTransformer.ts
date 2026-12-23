import { getMediaCollector } from "../../platform/mediaCollector";
import type { AttributeTransformer, Properties } from "./index";

export class BackgroundImageTransformer implements AttributeTransformer {
    transform(element: Properties) {
        const value = element.getAttribute("data-background-image");
        if (value !== undefined) {
            if (getMediaCollector().shouldCollect()) {
                getMediaCollector().addMedia(value);
            }
        }
    }
}
