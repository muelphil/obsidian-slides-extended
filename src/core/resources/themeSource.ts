/** Where a theme on GitHub comes from. */
export interface ThemeSource {
    /** For `git`. */
    repository: string;
    /** Name of the folder that the repository gets. */
    folder: string;
    /** Branch, tag or commit. */
    ref?: string;
    /** Name of the theme, which is the folder that it is in. */
    id: string;
}

const NAME = String.raw`[\w.][\w.-]*`;
const ADDRESS = new RegExp(
    String.raw`^https://github\.com/(${NAME})/(${NAME}?)(?:\.git)?(?:/tree/(${NAME})((?:/[^/?#]+)*))?/?$`,
    "i",
);

/**
 * Read `theme: https://github.com/owner/repository/tree/main/folder`, the
 * address that GitHub shows for a folder. Without a folder, the repository
 * itself is the theme.
 */
export function readThemeSource(name: string): ThemeSource | null {
    const [, owner, repository, ref, path = ""] = ADDRESS.exec(name) ?? [];
    if (!repository || /^\.+$/.test(repository)) return null;
    const folder = path.split("/").filter(Boolean).at(-1);
    return {
        repository: `https://github.com/${owner}/${repository}.git`,
        folder: repository,
        ref,
        id: folder ? decode(folder) : repository,
    };
}

export function missingTheme(name: string): string {
    const source = readThemeSource(name);
    return source
        ? `Theme "${source.id}" is not installed. Clone ${source.repository} into your themes folder, or run "slides-plus install"`
        : `Theme "${name}" was not found`;
}

function decode(text: string): string {
    try {
        return decodeURIComponent(text);
    } catch {
        return text;
    }
}
