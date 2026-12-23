/**
 * Change `current` into `next` while keeping equal elements, so that CSS
 * transitions run from the old state to the new one.
 */
export function morph(current, next) {
    if (
        current.nodeType !== next.nodeType ||
        current.nodeName !== next.nodeName
    ) {
        current.replaceWith(next.cloneNode(true));
        return;
    }
    if (current.nodeType !== Node.ELEMENT_NODE) {
        if (current.nodeValue !== next.nodeValue) {
            current.nodeValue = next.nodeValue;
        }
        return;
    }
    syncAttributes(current, next);
    morphChildren(current, next);
}

export function morphChildren(current, next) {
    const before = [...current.childNodes];
    const after = [...next.childNodes];
    after.forEach((node, index) => {
        if (before[index]) morph(before[index], node);
        else current.append(node.cloneNode(true));
    });
    for (const node of before.slice(after.length)) node.remove();
}

function syncAttributes(current, next) {
    for (const { name } of [...current.attributes]) {
        if (!next.hasAttribute(name)) current.removeAttribute(name);
    }
    for (const { name, value } of [...next.attributes]) {
        if (current.getAttribute(name) !== value) {
            current.setAttribute(name, value);
        }
    }
}
