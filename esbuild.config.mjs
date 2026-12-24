import esbuild from "esbuild";
import process from "node:process";
import { copy } from 'esbuild-plugin-copy';
import { basename } from 'node:path';
import { sassPlugin } from 'esbuild-sass-plugin';
import { readdirSync } from "node:fs";

try { process.loadEnvFile(); } catch { /* no .env file */ }

const prod = (process.argv[2] === 'production');
const dir = process.env.OUTDIR ? process.env.OUTDIR : "./build";

const map = {
    'plugin/reveal.js-elapsed-time-bar/elapsed-time-bar.js': 'plugin/elapsed-time-bar/elapsed-time-bar',
    'plugin/load-mathjax.js': 'plugin/load-mathjax',
    'plugin/obsidian-markdown.js': 'plugin/obsidian-markdown',
    'plugin/grid-editor.js': 'plugin/grid-editor',
    'scss/layout/slides-plus.scss': 'css/slides-plus',
};

const themeDir = 'scss/theme/';
const files = readdirSync(themeDir);
for (const file of files) {
    if (file.endsWith('.scss')) {
        const source = themeDir + file;
        const target = `dist/theme/${basename(file).replaceAll('.scss', '')}`;
        map[source] = target;
    }
}

// Only what the pages load: these files are part of the plugin and of every
// exported deck. A folder keeps its structure below the first wildcard.
const lib = (folder, ...files) => files.map((file) => `node_modules/${folder}/${file}`);
const FILES = [
    [lib('reveal.js/dist', 'reset.css', 'reveal.css', 'reveal.js'), 'dist'],
    [lib('reveal.js/dist/theme', '**/*'), 'dist/theme'],
    [lib('reveal.js/plugin/markdown', 'markdown.js'), 'plugin/markdown'],
    [lib('reveal.js/plugin/math', 'math.js'), 'plugin/math'],
    [lib('reveal.js/plugin/notes', 'notes.js', 'speaker-view.html'), 'plugin/notes'],
    [lib('reveal.js/plugin/zoom', 'zoom.js'), 'plugin/zoom'],
    [lib('reveal.js/plugin/highlight', 'highlight.js', '*.css'), 'plugin/highlight'],
    [lib('highlight.js/styles', 'vs2015.css'), 'plugin/highlight'],
    [lib('reveal.js-plugins/chalkboard', 'plugin.js', 'style.css'), 'plugin/chalkboard'],
    [lib('reveal.js-plugins/chalkboard/img', '*'), 'plugin/chalkboard/img'],
    [lib('reveal.js-plugins/chart', 'plugin.js'), 'plugin/chart'],
    [lib('chart.js/dist', 'chart.umd.js'), 'plugin/chart'],
    [lib('reveal.js-plugins/customcontrols', 'plugin.js', 'style.css'), 'plugin/customcontrols'],
    [lib('reveal.js-plugins/audio-slideshow', 'plugin.js'), 'plugin/audio-slideshow'],
    [lib('reveal.js-menu', 'menu.js', 'menu.css', 'LICENSE'), 'plugin/menu'],
    [lib('reveal.js-mermaid-plugin/plugin/mermaid', 'mermaid.js'), 'plugin/mermaid'],
    [lib('reveal.js-pointer/dist', 'pointer.js', 'pointer.css'), 'plugin/reveal-pointer'],
    [lib('pele/dist', 'pele.global.js'), 'plugin/pele'],
    [lib('pele', 'LICENSE'), 'plugin/pele'],
    [lib('@fortawesome/fontawesome-free/js', 'all.min.js'), 'dist/fontawesome'],
    [lib('katex/dist', 'katex.min.css', 'katex.min.js'), 'plugin/math/katex/dist'],
    [lib('katex/dist/contrib', 'auto-render.min.js', 'mhchem.min.js'), 'plugin/math/katex/dist/contrib'],
    [lib('katex/dist/fonts', '*.woff2'), 'plugin/math/katex/dist/fonts'],
    [lib('mathjax', 'tex-chtml.js', 'LICENSE'), 'plugin/math/mathjax'],
    [lib('mathjax/input/tex/extensions', '**/*'), 'plugin/math/mathjax/input/tex/extensions'],
    [['scss/theme/fonts/**/*'], 'dist/theme/fonts'],
    [['template/**/*'], 'template'],
];

const entryPoints = Object.entries(map)
    .map(([k, v]) => ({ 'in': k, 'out': v }));

const resolveRevealJsPlugins = {
    name: 'resolveRevealJsPlugins',
    setup(build) {
        build.onResolve({ filter: /^\/plugin\/.*.png/ }, args => {
            return { path: args.path, external: true }
        })
        build.onResolve({ filter: /^https?:\/\// }, args => {
            return { path: args.path, external: true }
        })
    },
}

const parameters = {
    entryPoints,
    bundle: true,
    platform: 'browser',
    format: 'esm',
    minify: prod,
    target: 'es2022',
    logLevel: "info",
    sourcemap: prod ? false : 'inline',
    treeShaking: true,
    outdir: dir,
    plugins: [
        resolveRevealJsPlugins,
        sassPlugin({
            filter: /.(s[ac]ss|css)$/,
            loadPaths: [
                'node_modules/reveal.js/css',
                'scss',
            ],
        }),
        ...FILES.map(([from, to]) => copy({ assets: { from, to: [`./${to}/`] } })),
    ],
};

// Loaded with a plain script tag, so its names must not become globals.
const runtime = {
    ...parameters,
    entryPoints: [{ in: 'plugin/runtime/index.js', out: 'plugin/runtime' }],
    format: 'iife',
    plugins: [],
};

if (prod) {
    await Promise.all([
        esbuild.build(parameters),
        esbuild.build(runtime),
    ]).catch((x) => {
        if (x.errors) {
            console.error(x.errors);
        } else {
            console.error(x);
        }
        process.exit(1)
    });
} else {
    for (const options of [parameters, runtime]) {
        const ctx = await esbuild.context(options);
        await ctx.watch();
    }
}
