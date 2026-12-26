import type { Options, Processor } from "../../@types";
import { extractFenceContent, transformFencedCodeByType } from "../fencedCode";

type ChartElementOptions = Record<string, Record<string, unknown>>;
type ChartScaleOptions = Record<string, Record<string, unknown>>;
type ChartLegendOptions = { display?: boolean; position?: string };
type ChartPluginOptions = { legend?: ChartLegendOptions };

type ChartOptions = {
    elements: ChartElementOptions;
    plugins?: ChartPluginOptions;
    scales?: ChartScaleOptions;
};

type ChartObject = {
    data: DataObject;
    options: ChartOptions;
};

type DataEntry = {
    data: number[];
    label: string;
    backgroundColor?: string | string[];
    fill?: boolean;
    borderColor?: string;
};

type DataObject = {
    labels: string[];
    datasets: DataEntry[];
};

export class ChartProcessor implements Processor {
    private typeRegex = /type:\s(\w*)/;
    private labelRegex = /labels:\s(.*)/;
    private datasetRegex = /title:\s(.*)\s*data:\s(.*)/g;
    private spanGapsRegex = /(spanGaps):\s(.*)/;
    private tensionRegex = /(tension):\s(.*)/;
    private beginAtZeroRegex = /(beginAtZero):\s(.*)/;
    private legendRegex = /(legend):\s(.*)/;
    private legendPositionRegex = /(legendPosition):\s(.*)/;
    private stackedRegex = /(stacked):\s(.*)/;
    private labelColorsRegex = /labelColors:\s*true/;
    private fillRegex = /(fill):\s(.*)/;
    private heightRegex = /(height):\s(.*)/;
    private useThemeColorsRegex = /(useThemeColors):\s(.*)/;

    private colorMap = [
        "#4285f4",
        "#ea4335",
        "#fbbc05",
        "#34a853",
        "#673ab7",
        "#cccccc",
        "#777777",
    ];

    process(markdown: string, options: Options) {
        return transformFencedCodeByType(
            markdown,
            (type) => type === "chart",
            (block) => {
                const chartMarkup = extractFenceContent(block.fenceText);
                return (
                    this.transformChart(chartMarkup, options) ?? block.fenceText
                );
            },
        );
    }

    transformChart(chartMarkup: string, options: Options): string | null {
        const colorMap = [...(options.chartColors ?? this.colorMap)];
        let height = "";

        if (this.typeRegex.test(chartMarkup)) {
            const [, type] = this.typeRegex.exec(chartMarkup);

            const chart: ChartObject = {
                data: {
                    datasets: [],
                    labels: [],
                },
                options: { elements: {} },
            };

            if (this.useThemeColorsRegex.test(chartMarkup)) {
                const [, , value] = this.useThemeColorsRegex.exec(chartMarkup);

                if (value.trim() === "true") {
                    for (let i = 0; i < 7; i++) {
                        const style = getComputedStyle(
                            activeDocument.body,
                        ).getPropertyValue(`--chart-color-${i + 1}`);
                        if (style !== "") {
                            colorMap[i] = style;
                        }
                    }
                }
            }
            if (this.labelRegex.test(chartMarkup)) {
                const [, labels] = this.labelRegex.exec(chartMarkup);
                chart.data.labels = parseLabels(labels);

                this.datasetRegex.lastIndex = 0;

                // Each label has its own color, or a pie would be one circle.
                const isByLabel =
                    /^(pie|doughnut|polarArea)$/.test(type) ||
                    this.labelColorsRegex.test(chartMarkup);
                const colorOf = (index: number) =>
                    colorMap[index % colorMap.length];
                const fill = this.fillRegex.exec(chartMarkup)?.[2].trim();
                let i = 0;

                while (true) {
                    const m = this.datasetRegex.exec(chartMarkup);
                    if (m == null) {
                        break;
                    }
                    if (m.index === this.datasetRegex.lastIndex) {
                        this.datasetRegex.lastIndex++;
                    }
                    const [, title, data] = m;

                    chart.data.datasets.push({
                        data: JSON.parse(data) as number[],
                        label: title,
                        backgroundColor: isByLabel
                            ? chart.data.labels.map((_, label) =>
                                  colorOf(label),
                              )
                            : fill === "true"
                              ? // The other lines should shine through.
                                `${colorOf(i)}40`
                              : colorOf(i),
                        // Without it, all lines are gray.
                        ...((type === "line" || type === "radar") && {
                            borderColor: colorOf(i),
                        }),
                        ...(fill === "true" && { fill: true }),
                    });
                    i++;
                }

                chart.options.elements[type] = {};

                if (this.spanGapsRegex.test(chartMarkup)) {
                    const [, key, value] = this.spanGapsRegex.exec(chartMarkup);
                    chart.options.elements[type][key] = JSON.parse(
                        value,
                    ) as unknown;
                }
                if (this.tensionRegex.test(chartMarkup)) {
                    const [, key, value] = this.tensionRegex.exec(chartMarkup);
                    chart.options.elements[type][key] = JSON.parse(
                        value,
                    ) as unknown;
                }
                if (this.beginAtZeroRegex.test(chartMarkup)) {
                    const [, key, value] =
                        this.beginAtZeroRegex.exec(chartMarkup);

                    if (!chart.options.scales) {
                        chart.options.scales = {};
                    }

                    if (!chart.options.scales.y) {
                        chart.options.scales.y = {};
                    }

                    chart.options.scales.y[key] = JSON.parse(value) as unknown;
                }
                if (this.legendRegex.test(chartMarkup)) {
                    const [, , value] = this.legendRegex.exec(chartMarkup);

                    if (!chart.options.plugins) {
                        chart.options.plugins = {};
                    }

                    if (!chart.options.plugins.legend) {
                        chart.options.plugins.legend = {};
                    }

                    chart.options.plugins.legend.display = JSON.parse(
                        value,
                    ) as boolean;
                }

                if (this.legendPositionRegex.test(chartMarkup)) {
                    const [, , value] =
                        this.legendPositionRegex.exec(chartMarkup);

                    if (!chart.options.plugins) {
                        chart.options.plugins = {};
                    }

                    if (!chart.options.plugins.legend) {
                        chart.options.plugins.legend = {};
                    }

                    chart.options.plugins.legend.position = value;
                }
                if (this.stackedRegex.test(chartMarkup)) {
                    const [, key, value] = this.stackedRegex.exec(chartMarkup);

                    if (!chart.options.scales) {
                        chart.options.scales = {};
                    }

                    if (!chart.options.scales.y) {
                        chart.options.scales.y = {};
                    }
                    if (!chart.options.scales.x) {
                        chart.options.scales.x = {};
                    }

                    chart.options.scales.x[key] = JSON.parse(value) as unknown;
                    chart.options.scales.y[key] = JSON.parse(value) as unknown;
                }
                if (this.heightRegex.test(chartMarkup)) {
                    const [, , value] = this.heightRegex.exec(chartMarkup);
                    height = `max-height:${+value}px`;
                }

                return `<canvas style="${height}" data-chart="${type}" >\n<!--\n${JSON.stringify(chart)}-->\n</canvas>`;
            }
        }
        return null;
    }
}
function parseLabels(labels: string): string[] {
    return labels
        .substring(1, labels.length - 1)
        .split(",")
        .map((label) => {
            let value = label.trim();
            if (value.startsWith("'") || value.startsWith('"')) {
                value = value.substring(1);
            }
            if (value.endsWith("'") || value.endsWith('"')) {
                value = value.substring(0, value.length - 1);
            }
            return `${value.trim()}`;
        });
}
