/** Mermaid's theme variables and the Pele variables that match them. */
const VARIABLES = {
    background: ["bg"],
    textColor: ["fg"],
    primaryTextColor: ["fg"],
    nodeTextColor: ["fg"],
    lineColor: ["line"],
    primaryColor: ["surface"],
    mainBkg: ["surface"],
    secondaryColor: ["surface-alt"],
    clusterBkg: ["surface-alt"],
    primaryBorderColor: ["border"],
    nodeBorder: ["border"],
    clusterBorder: ["border"],
    titleColor: ["muted"],
};
const CONFIG = /^\s*---\r?\n[\s\S]*?^config: (\{.*\})$[\s\S]*?\r?\n---/m;

let count = 0;

/**
 * Draw all diagrams with Pele. Mermaid is loaded only when it was chosen, or
 * when Pele does not support a diagram.
 */
export async function renderDiagrams(root, preferred, revealConfig) {
    const fallback = [];
    for (const element of root.querySelectorAll(".mermaid")) {
        const source = element.textContent.trim();
        const config = readConfig(source);
        const renderer = config.renderer ?? preferred ?? "pele";
        if (renderer !== "pele" || !window.pele) {
            fallback.push(element);
            continue;
        }
        try {
            drawWithPele(element, source, config);
        } catch (error) {
            console.warn("Pele cannot draw this diagram", error.message);
            element.dataset.reason = error.message;
            fallback.push(element);
        }
    }
    if (fallback.length > 0) await drawWithMermaid(fallback, revealConfig);
}

/** The compiler writes the merged configuration as one line of JSON. */
function readConfig(source) {
    try {
        return JSON.parse(CONFIG.exec(source)?.[1] ?? "{}");
    } catch {
        return {};
    }
}

function drawWithPele(element, source, config) {
    const variables = config.themeVariables ?? {};
    const style = getComputedStyle(element);
    const { svg } = window.pele.render(source, {
        idPrefix: `se-diagram-${++count}-`,
        fontSize: Number.parseFloat(variables.fontSize) || undefined,
        fontFamily:
            variables.fontFamily ?? config.fontFamily ?? style.fontFamily,
        links: true,
    });
    element.innerHTML = svg;
    element.classList.add("se-pele");
    applyVariables(element, variables);
}

function applyVariables(element, variables) {
    const ignored = [];
    for (const [name, value] of Object.entries(variables)) {
        const series = /^(?:pie|cScale|git)(\d+)$/.exec(name);
        const targets =
            VARIABLES[name] ??
            (series ? [`series-${(Number(series[1]) % 8) + 1}`] : null);
        if (targets) {
            for (const target of targets) {
                element.style.setProperty(`--pele-${target}`, value);
            }
        } else if (name.startsWith("pele-")) {
            element.style.setProperty(`--${name}`, value);
        } else if (!["fontSize", "fontFamily"].includes(name)) {
            ignored.push(name);
        }
    }
    if (ignored.length > 0) {
        console.warn(`Pele ignores these settings: ${ignored.join(", ")}`);
    }
}

async function drawWithMermaid(elements, revealConfig) {
    await loadScript("plugin/mermaid/mermaid.js", "RevealMermaid");
    // The plugin draws whatever `.mermaid` elements it finds.
    window.RevealMermaid().init({
        getConfig: () => revealConfig,
        getRevealElement: () => ({ querySelectorAll: () => elements }),
    });
}

/** Load a script next to this one, unless it is already there. */
async function loadScript(path, global) {
    if (window[global]) return;
    const base = document
        .querySelector('script[src$="plugin/runtime.js"]')
        .src.replace(/plugin\/runtime\.js$/, "");
    await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = base + path;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Cannot load ${path}`));
        document.head.append(script);
    });
}
