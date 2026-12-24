import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SlidesHost } from "../platform/slidesHost";

export class RevealExporter {
    private pluginDirectory: string;
    private exportDirectory: string;
    private vaultDirectory: string;

    constructor(private readonly utils: SlidesHost) {
        this.pluginDirectory = utils.pluginDirectory;
        this.exportDirectory = utils.exportDirectory;
        this.vaultDirectory = utils.vaultDirectory;
    }

    public async export(
        filePath: string,
        html: string,
        imgList: string[],
        localAssetPaths: string[] = [],
    ) {
        const ext = path.extname(filePath);
        const folderName = path.basename(filePath).replaceAll(ext, "");
        const folderDir = path.join(this.exportDirectory, folderName);
        const sourceDir = path.dirname(filePath);
        const vaultDir = this.vaultDirectory.replace(/\/$/, "");

        console.debug("export", sourceDir, vaultDir, folderDir);

        await assertReplaceable(folderDir);
        await rm(folderDir, { recursive: true, force: true });
        await mkdir(folderDir, { recursive: true });
        await writeFile(path.join(folderDir, "index.html"), html);

        // TODO: let's track what css, scripts, and plugins are actually used
        // rather than copying everything.
        await cp(
            path.join(this.pluginDirectory, "css"),
            path.join(folderDir, "css"),
            { recursive: true },
        );
        await cp(
            path.join(this.pluginDirectory, "dist"),
            path.join(folderDir, "dist"),
            { recursive: true },
        );
        await cp(
            path.join(this.pluginDirectory, "plugin"),
            path.join(folderDir, "plugin"),
            { recursive: true },
        );

        for (const img of imgList) {
            console.debug("export", img);
            if (img.startsWith("http")) {
                continue;
            }
            if (img.startsWith("/local-file-url")) {
                const url = img.replace("/local-file-url", "file://");
                const content = await this.utils.fetchLocalFile(url);
                if (content) {
                    const outPath = path.join(folderDir, img);
                    await mkdir(path.dirname(outPath), { recursive: true });
                    await writeFile(outPath, content);
                } else {
                    console.error("Failed to fetch local file", url);
                }
                continue;
            }
            let imgPath = path.join(vaultDir, img);
            if (sourceDir !== vaultDir) {
                const relative = path.join(sourceDir, img);
                if (existsSync(relative)) {
                    imgPath = relative;
                }
            }
            console.debug("img", img, imgPath, sourceDir !== vaultDir);
            const imgDest = path.join(folderDir, img);
            await mkdir(path.dirname(imgDest), { recursive: true });
            await cp(imgPath, imgDest);
        }

        for (const asset of localAssetPaths) {
            if (
                asset.startsWith("http") ||
                asset.startsWith("dist/") ||
                asset.startsWith("css/") ||
                asset.startsWith("plugin/")
            ) {
                continue;
            }
            let assetPath = this.utils.locate(asset);
            if (sourceDir !== vaultDir) {
                const relative = path.join(sourceDir, asset);
                if (existsSync(relative)) {
                    assetPath = relative;
                }
            }
            if (existsSync(assetPath)) {
                const assetDest = path.join(folderDir, asset);
                await mkdir(path.dirname(assetDest), { recursive: true });
                await cp(assetPath, assetDest, { recursive: true });
            }
        }

        this.utils.openFolder(folderDir);
    }
}

/** An export replaces its folder. Never delete one that holds other files. */
async function assertReplaceable(folder: string): Promise<void> {
    if (!existsSync(folder) || (await readdir(folder)).length === 0) return;
    const page = path.join(folder, "index.html");
    const isExport =
        existsSync(page) &&
        /created with Slides(\+\+| Extended) /.test(
            await readFile(page, "utf-8"),
        );
    if (!isExport) {
        throw new Error(`${folder} exists and is not an exported deck`);
    }
}
