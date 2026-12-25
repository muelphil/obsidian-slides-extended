import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Browser, sleep } from "./browser";
import { print } from "./print";

const PER_SHEET = 12;

/** Takes a picture of every slide, and overviews of twelve slides each. */
export async function takePictures(
    url: string,
    out: string,
    { slides, program }: { slides?: string; program?: string },
): Promise<void> {
    await mkdir(out, { recursive: true });
    const browser = await Browser.open(program);
    try {
        await view(browser, 1600, 900);
        await browser.send("Page.navigate", { url });
        await ready(browser);
        await browser.evaluate(NO_TRANSITIONS);
        const total = await browser.evaluate<number>(
            "Reveal.getSlides().length",
        );
        const pictures: { number: number; data: Buffer }[] = [];
        for (const number of selected(slides, total)) {
            await browser.evaluate(show(number));
            const data = await browser.picture();
            const name = `${String(number).padStart(2, "0")}.png`;
            await writeFile(path.join(out, name), data);
            pictures.push({ number, data });
            for (const problem of await browser.evaluate<string[]>(PROBLEMS)) {
                print(`  slide ${number}: ${problem}`);
            }
        }
        for (let first = 0; first < pictures.length; first += PER_SHEET) {
            const sheet = pictures.slice(first, first + PER_SHEET);
            const name = `overview-${first / PER_SHEET + 1}.png`;
            await writeFile(
                path.join(out, name),
                await overview(browser, sheet),
            );
        }
        print(`${pictures.length} of ${total} slides in ${out}`);
    } finally {
        await browser.close();
    }
}

async function ready(browser: Browser): Promise<void> {
    for (let attempt = 0; attempt < 150; attempt++) {
        if (await browser.evaluate("!!window.Reveal?.isReady?.()")) {
            await sleep(700);
            return;
        }
        await sleep(100);
    }
    throw new Error("The deck did not load");
}

function view(browser: Browser, width: number, height: number) {
    return browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
    });
}

/** `3`, `3-8` or `1,4-6`, or all slides. */
export function selected(slides: string | undefined, total: number): number[] {
    const numbers = Array.from({ length: total }, (_, index) => index + 1);
    if (!slides) return numbers;
    const ranges = slides.split(",").map((range) => {
        const [first, last = first] = range.split("-").map(Number);
        return [first, last];
    });
    return numbers.filter((number) =>
        ranges.some(([first, last]) => number >= first && number <= last),
    );
}

/** Slides change at once. Boxes with an animation still run it. */
const NO_TRANSITIONS = `(() => {
    const style = document.createElement("style");
    style.textContent = ".reveal .slides section, .reveal .slide-background, .reveal .fragment { transition: none !important }";
    document.head.append(style);
})()`;

/** Go to a slide with all its steps shown, and wait until it is still. */
function show(number: number): string {
    return `(async () => {
        const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const { h, v } = Reveal.getIndices(Reveal.getSlides()[${number - 1}]);
        Reveal.slide(h, v, 99);
        await pause(250);
        const slide = Reveal.getCurrentSlide();
        const charts = [...slide.querySelectorAll("canvas[data-chart]")];
        // The plugin adds the data half a second after a slide appears.
        if (charts.length > 0) await pause(500);
        for (const { chart } of charts) {
            chart?.stop();
            chart?.update("none");
        }
        const running = document.getAnimations().filter((animation) =>
            slide.contains(animation.effect.target) && animation.effect.getComputedTiming().endTime < 5000);
        await Promise.race([Promise.allSettled(running.map((animation) => animation.finished)), pause(3000)]);
    })()`;
}

async function overview(
    browser: Browser,
    pictures: { number: number; data: Buffer }[],
): Promise<Buffer> {
    const rows = Math.ceil(pictures.length / 3);
    await view(browser, 1600, rows * 325 + 8);
    const items = pictures.map(
        ({ number, data }) =>
            `<figure><figcaption>${number}</figcaption><img src="data:image/png;base64,${data.toString("base64")}"></figure>`,
    );
    const html = `<style>
        body { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin: 8px; background: #777; font: 14px sans-serif; color: #fff }
        figure { margin: 0 } img { display: block; width: 100% }
    </style>${items.join("")}`;
    await browser.evaluate(
        `document.open(); document.write(${JSON.stringify(html)}); document.close();
        Promise.all([...document.images].map((image) => image.decode())).then(() => {})`,
    );
    return browser.picture();
}

/** Runs in the presentation: what does not fit, is missing or too small. */
const PROBLEMS = `(() => {
    const slide = Reveal.getCurrentSlide();
    const scale = Reveal.getScale();
    const { width, height } = Reveal.getComputedSlideSize();
    const frame = document.querySelector(".reveal .slides").getBoundingClientRect();
    const found = new Set();
    const name = (element) => element.tagName.toLowerCase() + [...element.classList].slice(0, 2).map((c) => "." + c).join("");
    for (const element of slide.querySelectorAll("*")) {
        const box = element.getBoundingClientRect();
        if (!box.width || element.closest("svg, .katex, .MathJax, [aria-hidden]")) continue;
        if (element.tagName === "IMG" && !element.naturalWidth) found.add("image is missing: " + element.getAttribute("src"));
        const { overflowY, fontSize } = getComputedStyle(element);
        const more = element.scrollHeight - element.clientHeight;
        if (overflowY !== "visible" && more > 4) found.add(Math.round(more) + "px do not fit in " + name(element));
        const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.data.trim());
        if (!text) continue;
        const beyond = Math.max(box.bottom - frame.top - height * scale, box.right - frame.left - width * scale) / scale;
        if (beyond > 4) found.add(Math.round(beyond) + "px outside of the slide: " + name(element) + " “" + element.textContent.trim().slice(0, 40) + "”");
        if (parseFloat(fontSize) < 18) found.add("small text, " + Math.round(parseFloat(fontSize)) + "px: " + name(element));
    }
    return [...found].slice(0, 6);
})()`;
