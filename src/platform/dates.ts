import { toText } from "../core/types";

interface MomentDate {
    isValid(): boolean;
    format(format: string): string;
}

/** Works with Obsidian's bundled Moment and the npm package. */
type Moment = (
    value?: unknown,
    format?: unknown,
    strict?: boolean,
) => MomentDate;

const FORMATS = [
    "YYYY-MM-DD",
    "YYYY-MM-DDTHH:mm",
    "YYYY-MM-DDTHH:mm:ss",
    "YYYY-MM-DD HH:mm",
];

/** Null when the value is not a date, e.g. "Spring 2026". */
export function formatWithMoment(
    moment: unknown,
    value: unknown,
    format: string,
): string | null {
    const create = moment as Moment;
    const date =
        value instanceof Date || typeof value === "number"
            ? create(value)
            : create(toText(value), FORMATS, true);
    return date.isValid() ? date.format(format) : null;
}
