"""Describe the design of a .pptx or .potx file, and copy its images.

python read_pptx.py <file.pptx> --assets <theme folder>/assets
python read_pptx.py <file.pptx> --media <folder>

Prints colors, fonts, text styles and layouts as Markdown. Positions and sizes
are in pixels of a slide that is 1600 wide, ready to use in CSS. With --media,
copies all pictures, videos and sounds instead, and prints the text of each
slide with the files it uses. Reads the file only as data and needs nothing but
Python 3.9.
"""

import argparse
import colorsys
import posixpath
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

WIDTH = 1600
EMU_PER_POINT = 12700
MAX_FILE = 200_000_000
NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "svg": "http://schemas.microsoft.com/office/drawing/2016/SVG/main",
}
REL = "{%s}" % NS["r"]
WEB_IMAGES = {".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"}
PRESETS = {"black": "000000", "white": "FFFFFF", "red": "FF0000", "blue": "0000FF", "green": "008000", "gray": "808080"}


class Package:
    """Files of the presentation, with the links between them."""

    def __init__(self, path):
        self.zip = zipfile.ZipFile(path)
        self.names = {info.filename: info.file_size for info in self.zip.infolist()}

    def read(self, name):
        if self.names[name] > MAX_FILE:
            raise ValueError(f"{name} is too large")
        return self.zip.read(name)

    def xml(self, name):
        data = self.read(name)
        if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
            raise ValueError(f"{name} contains a DOCTYPE, which presentations never do")
        return ElementTree.fromstring(data)

    def links(self, name):
        """Relationship id → (kind, file) for files inside the package."""
        folder, file = posixpath.split(name)
        rels = f"{folder}/_rels/{file}.rels"
        if rels not in self.names:
            return {}
        return {
            rel.get("Id"): (
                rel.get("Type").rsplit("/", 1)[-1],
                posixpath.normpath(posixpath.join(folder, rel.get("Target"))).lstrip("/"),
            )
            for rel in self.xml(rels)
            if rel.get("TargetMode") != "External"
        }

    def linked(self, name, kind):
        return [target for type_, target in self.links(name).values() if type_ == kind]


class Colors:
    """Turns the colors of a theme into hex values."""

    def __init__(self, theme, master):
        scheme = theme.find(".//a:clrScheme", NS)
        self.scheme = {tag(entry): self.plain(entry[0]) for entry in scheme}
        mapping = master.find("p:clrMap", NS)
        self.mapping = dict(mapping.attrib) if mapping is not None else {}

    @staticmethod
    def plain(node):
        if tag(node) == "sysClr":
            return node.get("lastClr", "000000")
        if tag(node) == "prstClr":
            return PRESETS.get(node.get("val"), "808080")
        return node.get("val", "000000")

    def of(self, parent, placeholder="000000"):
        """The color inside a fill, a line or text properties."""
        if parent is None:
            return None
        for node in parent:
            kind = tag(node)
            if kind == "schemeClr":
                name = node.get("val")
                value = placeholder if name == "phClr" else self.scheme.get(self.mapping.get(name, name), "000000")
            elif kind in ("srgbClr", "sysClr", "prstClr"):
                value = self.plain(node)
            else:
                continue
            return self.adjust(value, node)
        return None

    @staticmethod
    def adjust(value, node):
        red, green, blue = (int(value[i : i + 2], 16) / 255 for i in (0, 2, 4))
        alpha = 1.0
        for change in node:
            amount = int(change.get("val", "0")) / 100000
            kind = tag(change)
            if kind in ("lumMod", "lumOff"):
                hue, light, saturation = colorsys.rgb_to_hls(red, green, blue)
                light = light * amount if kind == "lumMod" else light + amount
                red, green, blue = colorsys.hls_to_rgb(hue, min(max(light, 0), 1), saturation)
            elif kind == "shade":
                red, green, blue = (c * amount for c in (red, green, blue))
            elif kind == "tint":
                red, green, blue = (c * amount + 1 - amount for c in (red, green, blue))
            elif kind == "alpha":
                alpha = amount
        text = "#" + "".join(f"{round(c * 255):02x}" for c in (red, green, blue))
        return text if alpha == 1 else f"{text} at {alpha:.0%}"


class Reader:
    def __init__(self, package, assets):
        self.package = package
        self.inherited = {}
        self.assets = assets
        self.saved = {}
        self.unusable = set()
        size = package.xml("ppt/presentation.xml").find("p:sldSz", NS)
        self.scale = WIDTH / int(size.get("cx"))
        self.height = round(int(size.get("cy")) * self.scale)

    def px(self, emu):
        return round(int(emu) * self.scale)

    def font_px(self, size):
        return round(int(size) / 100 * EMU_PER_POINT * self.scale)

    # Images

    def save(self, name):
        """Copy an image to the assets folder, and return its new name."""
        if name in self.saved:
            return self.saved[name]
        if name not in self.package.names:
            return None
        path = Path(name)
        if path.suffix.lower() not in WEB_IMAGES:
            self.unusable.add(path.name)
            return f"{path.name} (browsers cannot show this format)"
        if self.assets:
            self.assets.mkdir(parents=True, exist_ok=True)
            (self.assets / path.name).write_bytes(self.package.read(name))
        self.saved[name] = path.name
        return path.name

    def image(self, node, links):
        blip = node.find(".//a:blip", NS)
        if blip is None:
            return None
        # Drawings also have a picture for old programs. The drawing is better.
        svg = blip.find(".//svg:svgBlip", NS)
        ids = [svg.get(REL + "embed")] if svg is not None else []
        for id_ in [*ids, blip.get(REL + "embed")]:
            if id_ in links:
                return self.save(links[id_][1])
        return None

    # Parts of a slide

    def fill(self, node, colors, links):
        if node is None:
            return None
        for child in node:
            kind = tag(child)
            if kind == "solidFill":
                return colors.of(child)
            if kind == "gradFill":
                stops = [f"{colors.of(stop)} {int(stop.get('pos')) // 1000}%" for stop in child.iterfind(".//a:gs", NS)]
                line = child.find("a:lin", NS)
                # PowerPoint counts from the right, CSS from the top.
                angle = round(int(line.get("ang", "0")) / 60000 + 90) % 360 if line is not None else None
                return f"gradient {f'{angle}deg, ' if angle is not None else '(radial) '}{', '.join(stops)}"
            if kind == "blipFill":
                return f"image {self.image(child, links)}"
        return None

    def background(self, root, colors, links):
        node = root.find("p:cSld/p:bg", NS)
        if node is None:
            return None
        reference = node.find("p:bgRef", NS)
        if reference is not None:
            return colors.of(reference)
        return self.fill(node.find("p:bgPr", NS), colors, links)

    def shapes(self, root, colors, links):
        tree = root.find("p:cSld/p:spTree", NS)
        return self.group(tree, colors, links, (1, 0, 1, 0)) if tree is not None else []

    def group(self, parent, colors, links, outer):
        found = []
        for node in parent:
            kind = tag(node)
            if kind == "grpSp":
                found += self.group(node, colors, links, nested(node, outer))
            elif kind in ("sp", "pic", "cxnSp"):
                found.append(self.shape(node, colors, links, outer))
        return found

    def shape(self, node, colors, links, outer):
        properties = node.find("p:spPr", NS)
        placeholder = node.find(".//p:nvPr/p:ph", NS)
        geometry = properties.find("a:prstGeom", NS)
        details = []
        if tag(node) == "pic":
            details.append(f"image {self.image(node, links)}")
        fill = self.fill(properties, colors, links)
        if fill:
            details.append(f"fill {fill}")
        line = properties.find("a:ln", NS)
        color = self.fill(line, colors, links)
        if color:
            details.append(f"line {self.px(line.get('w', EMU_PER_POINT)) or 1}px {color}")
        if geometry is not None and geometry.get("prst") not in ("rect", "line"):
            details.append(f"shape {geometry.get('prst')}")
        if properties.find("a:custGeom", NS) is not None:
            details.append("custom shape")
        if placeholder is not None:
            details += self.placeholder_style(node, placeholder.get("type", "obj"), colors).values()
        text = " ".join("".join(node.itertext()).split())
        if text and placeholder is None:
            run = node.find(".//a:rPr", NS)
            details += self.run_style(run, colors).values() if run is not None else []
            details.append(f"text “{text[:80]}”")
        kind = f"placeholder {placeholder.get('type', 'content')}" if placeholder is not None else "drawing"
        return (kind, self.box(properties.find("a:xfrm", NS), outer), details)

    def box(self, transform, outer):
        if transform is None:
            return "same place as in the master"
        offset, size = transform.find("a:off", NS), transform.find("a:ext", NS)
        if offset is None or size is None:
            return "no place"
        scale_x, move_x, scale_y, move_y = outer
        left, top = int(offset.get("x")) * scale_x + move_x, int(offset.get("y")) * scale_y + move_y
        width, height = int(size.get("cx")) * scale_x, int(size.get("cy")) * scale_y
        rotation = int(transform.get("rot", "0")) / 60000
        turned = f", rotated {rotation:.0f}deg" if rotation else ""
        return f"left {self.px(left)}, top {self.px(top)}, {self.px(width)} × {self.px(height)}{turned}"

    # Text

    def placeholder_style(self, node, type_, colors):
        """Style of a placeholder, with what it takes over from the master."""
        body = node.find("p:txBody/a:bodyPr", NS)
        anchor = body.get("anchor") if body is not None else None
        kind = {"ctrTitle": "title", "title": "title", "dt": "dt", "ftr": "ftr", "sldNum": "sldNum"}.get(type_, "body")
        return {
            **self.inherited.get(kind, {}),
            **self.text_style(node.find("p:txBody/a:lstStyle/a:lvl1pPr", NS), colors),
            **({"anchor": {"ctr": "in the middle", "b": "at the bottom"}.get(anchor, "at the top")} if anchor else {}),
        }

    def read_master(self, master, colors):
        """Remember what placeholders in layouts take over."""
        self.inherited = {}
        for kind in ("title", "body"):
            level = master.find(f"p:txStyles/p:{kind}Style/a:lvl1pPr", NS)
            self.inherited[kind] = self.text_style(level, colors)
        for node in master.iterfind(".//p:sp", NS):
            placeholder = node.find(".//p:nvPr/p:ph", NS)
            if placeholder is not None:
                type_ = placeholder.get("type", "body")
                self.inherited[type_] = self.placeholder_style(node, type_, colors)

    def text_style(self, level, colors):
        if level is None:
            return {}
        align = {"ctr": "centered", "r": "right", "just": "justified", "l": "left-aligned"}.get(level.get("algn"))
        run = level.find("a:defRPr", NS)
        return {**({"align": align} if align else {}), **(self.run_style(run, colors) if run is not None else {})}

    def run_style(self, run, colors):
        """Size, color and so on, by name, so that a layout can replace each."""
        style = {}
        if run.get("sz"):
            style["size"] = f"{self.font_px(run.get('sz'))}px"
        color = self.fill(run, colors, {})
        if color:
            style["color"] = color
        for key, name in (("b", "bold"), ("i", "italic")):
            if run.get(key):
                style[key] = name if run.get(key) in ("1", "true") else f"not {name}"
        if run.get("cap"):
            style["cap"] = "uppercase" if run.get("cap") == "all" else "normal case"
        font = run.find("a:latin", NS)
        if font is not None and not font.get("typeface", "+").startswith("+"):
            style["font"] = f"font {font.get('typeface')}"
        return style

    def bullet(self, level, colors):
        if level.find("a:buNone", NS) is not None:
            return "no bullet"
        character = level.find("a:buChar", NS)
        color = colors.of(level.find("a:buClr", NS))
        return " ".join(filter(None, [f"bullet {character.get('char')}" if character is not None else None, color]))


def nested(group, outer):
    """Scale and offset for shapes in a group, as (x scale, x, y scale, y)."""
    transform = group.find("p:grpSpPr/a:xfrm", NS)
    parts = [transform.find(f"a:{name}", NS) if transform is not None else None for name in ("off", "ext", "chOff", "chExt")]
    if any(part is None for part in parts):
        return outer
    offset, size, inner_offset, inner_size = parts
    result = []
    for axis, length, (scale, move) in (("x", "cx", outer[:2]), ("y", "cy", outer[2:])):
        inside = int(inner_size.get(length)) or 1
        own = int(size.get(length)) / inside
        result += [scale * own, move + scale * (int(offset.get(axis)) - int(inner_offset.get(axis)) * own)]
    return tuple(result)


def tag(node):
    return node.tag.rsplit("}", 1)[-1]


def name_of(root, fallback):
    part = root.find("p:cSld", NS)
    return (part.get("name") if part is not None else None) or fallback


def print_shapes(shapes):
    for kind, box, details in shapes:
        print(f"- {kind}: {box}{''.join(f'; {detail}' for detail in details)}")


def describe(package, reader):
    print(f"Slide: {WIDTH} × {reader.height} px. All sizes below use these pixels.\n")
    slides = sorted(
        (name for name in package.names if re.fullmatch(r"ppt/slides/slide\d+\.xml", name)),
        key=lambda name: int(re.search(r"\d+", name)[0]),
    )
    used = Counter(layout for slide in slides for layout in package.linked(slide, "slideLayout"))
    masters = [name for kind, name in package.links("ppt/presentation.xml").values() if kind == "slideMaster"]
    for number, master_name in enumerate(masters, 1):
        master = package.xml(master_name)
        theme = package.xml(package.linked(master_name, "theme")[0])
        colors = Colors(theme, master)
        links = package.links(master_name)
        reader.read_master(master, colors)
        print(f"# Master {number}: {theme.get('name')}\n")

        print("## Colors\n")
        for name, value in colors.scheme.items():
            print(f"- {name}: #{value.lower()}")
        print(f"- Text is {colors.mapping.get('tx1')}, the background {colors.mapping.get('bg1')}\n")

        print("## Fonts\n")
        for kind, label in (("majorFont", "Headings"), ("minorFont", "Text")):
            print(f"- {label}: {theme.find(f'.//a:{kind}/a:latin', NS).get('typeface')}")
        embedded = [font.get("typeface") for font in package.xml("ppt/presentation.xml").iterfind(".//p:embeddedFont/p:font", NS)]
        if embedded:
            print(f"- Embedded, in a format browsers cannot read: {', '.join(embedded)}")

        print("\n## Text styles\n")
        styles = master.find("p:txStyles", NS)
        for kind, label in (("titleStyle", "Title"), ("bodyStyle", "Text")):
            for depth in range(1, 4 if kind == "bodyStyle" else 2):
                level = styles.find(f"p:{kind}/a:lvl{depth}pPr", NS) if styles is not None else None
                if level is None:
                    continue
                parts = [*reader.text_style(level, colors).values(), reader.bullet(level, colors) if kind == "bodyStyle" else ""]
                print(f"- {label}{f' level {depth}' if kind == 'bodyStyle' else ''}: {', '.join(filter(None, parts))}")

        print(f"\n## On every slide\n\nBackground: {reader.background(master, colors, links) or 'white'}\n")
        print_shapes(reader.shapes(master, colors, links))

        for layout_name in package.linked(master_name, "slideLayout"):
            layout = package.xml(layout_name)
            links = package.links(layout_name)
            count = used[layout_name]
            print(f"\n## Layout “{name_of(layout, layout_name)}”, used by {count} slide{'' if count == 1 else 's'}\n")
            background = reader.background(layout, colors, links)
            if background:
                print(f"Background: {background}\n")
            if layout.get("showMasterSp") == "0":
                print("Hides the drawings that are on every slide.\n")
            print_shapes(reader.shapes(layout, colors, links))
        print()


def export_media(package, folder):
    """Copy all media, and print what is on each slide."""
    folder.mkdir(parents=True, exist_ok=True)
    media = [name for name in package.names if name.startswith("ppt/media/") and not name.endswith("/")]
    for name in media:
        (folder / posixpath.basename(name)).write_bytes(package.read(name))
    order = package.links("ppt/presentation.xml")
    ids = package.xml("ppt/presentation.xml").iterfind("p:sldIdLst/p:sldId", NS)
    slides = [order[id_.get(REL + "id")][1] for id_ in ids]
    shown = set()
    for number, name in enumerate(slides, 1):
        root = package.xml(name)
        hidden = ", hidden" if root.get("show") == "0" else ""
        files = sorted({target for _, target in package.links(name).values() if target in media})
        shown.update(files)
        print(f"\n## Slide {number}{hidden}\n")
        for paragraph in root.iterfind(".//a:p", NS):
            text = "".join(run.text or "" for run in paragraph.iterfind(".//a:t", NS)).strip()
            if text:
                print(f"- {text}")
        if files:
            print(f"\nFiles: {', '.join(map(posixpath.basename, files))}")
        for notes in package.linked(name, "notesSlide"):
            body = package.xml(notes).iterfind(".//p:sp", NS)
            texts = [
                "".join(run.text or "" for run in shape.iterfind(".//a:t", NS))
                for shape in body
                if (kind := shape.find(".//p:ph", NS)) is not None and kind.get("type") == "body"
            ]
            if any(texts):
                print(f"\nNotes: {' '.join(texts)}")
        if package.linked(name, "chart"):
            print(f"\nCharts, with their numbers in the package: {', '.join(package.linked(name, 'chart'))}")
    rest = sorted(set(media) - shown)
    if rest:
        print(f"\nOnly in layouts: {', '.join(map(posixpath.basename, rest))}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("file", type=Path)
    parser.add_argument("--assets", type=Path, help="Folder for the images. Without it, none are copied")
    parser.add_argument("--media", type=Path, help="Folder for all media of the file. Prints the slides instead of the design")
    options = parser.parse_args()
    if options.file.suffix.lower() == ".ppt":
        parser.error("This is the old .ppt format. Save it as .pptx first")
    package = Package(options.file)
    if options.media:
        export_media(package, options.media)
        return
    reader = Reader(package, options.assets)
    describe(package, reader)
    if "docProps/thumbnail.jpeg" in package.names and options.assets:
        options.assets.mkdir(parents=True, exist_ok=True)
        (options.assets / "thumbnail.jpeg").write_bytes(package.read("docProps/thumbnail.jpeg"))
        print("thumbnail.jpeg shows the first slide. Look at it, then delete it.")
    if reader.saved:
        print(f"Images of the design: {', '.join(sorted(set(reader.saved.values())))}")
    if reader.unusable:
        print(f"Convert to SVG or PNG by hand: {', '.join(sorted(reader.unusable))}")


if __name__ == "__main__":
    main()
