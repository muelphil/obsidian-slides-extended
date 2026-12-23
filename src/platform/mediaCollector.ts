import type { MediaCollector } from "../@types";
import { DISABLED_IMAGE_COLLECTOR } from "../slidesExtended-constants";

let instance: MediaCollector = DISABLED_IMAGE_COLLECTOR;

export function getMediaCollector(): MediaCollector {
    return instance;
}

export function setMediaCollector(collector: MediaCollector): void {
    instance = collector;
}
