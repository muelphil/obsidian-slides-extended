/**
 * Which elements move with `auto-animate`. Reveal pairs a box and the text in
 * it separately, moves both and stretches the box, so the text jumps. Here, a
 * box takes its content along.
 */
export function matchElements(fromSlide, toSlide) {
    // Reveal calls this with its own controller as `this`.
    const pairs = this.getAutoAnimatePairs(fromSlide, toSlide);
    const isInside = (pair) =>
        pairs.some(
            (other) =>
                other !== pair &&
                other.from !== pair.from &&
                other.from.contains(pair.from) &&
                other.to.contains(pair.to),
        );
    const { autoAnimateStyles } = this.Reveal.getConfig();
    return pairs
        .filter((pair) => !isInside(pair))
        .map((pair) =>
            isPlaced(pair.from) && isPlaced(pair.to)
                ? {
                      ...pair,
                      options: {
                          // Text keeps its shape when the size really changes.
                          scale: false,
                          styles: [...autoAnimateStyles, "width", "height"],
                      },
                  }
                : pair,
        );
}

/** Nothing else moves when the size of such an element changes. */
function isPlaced(element) {
    return (
        getComputedStyle(element).position === "absolute" &&
        !element.matches("img, video, iframe, svg, canvas")
    );
}
