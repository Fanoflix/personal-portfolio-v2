export function make<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number>,
  children: SVGElement[] = [],
) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attributes).forEach(([name, value]) =>
    element.setAttribute(name, `${value}`),
  );
  element.append(...children);
  return element;
}
