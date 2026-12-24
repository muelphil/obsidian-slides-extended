import { type ResourceHost, toText } from "../types";

/** Turns a value into the text that appears on a slide. */
export type Print = (value: unknown) => string;

export const DEFAULT_DATE_FORMAT = "YYYY-MM-DD";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Prints dates in one format. `obs.format` still sets another one. */
export function createPrint(host: ResourceHost, dateFormat: unknown): Print {
    const format = toText(dateFormat).trim() || DEFAULT_DATE_FORMAT;
    const print: Print = (value) => {
        if (Array.isArray(value)) return value.map(print).join(", ");
        const isDate =
            value instanceof Date ||
            (typeof value === "string" && DATE.test(value));
        return (isDate && host.formatDate(value, format)) || toText(value);
    };
    return print;
}
