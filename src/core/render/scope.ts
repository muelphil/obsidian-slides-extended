import type { Scope } from "../expression/evaluate";
import type { Dict } from "../types";

/** Names looked up in order. Data objects are never copied or modified. */
export class LayeredScope implements Scope {
    constructor(private readonly layers: Dict[]) {}

    with(...layers: Dict[]): LayeredScope {
        return new LayeredScope([...layers, ...this.layers]);
    }

    /** Every name, for completion. */
    all(): Dict {
        return Object.assign({} as Dict, ...[...this.layers].reverse()) as Dict;
    }

    lookup(name: string): { found: boolean; value?: unknown } {
        for (const layer of this.layers) {
            if (Object.hasOwn(layer, name)) {
                return { found: true, value: layer[name] };
            }
        }
        return { found: false };
    }
}
