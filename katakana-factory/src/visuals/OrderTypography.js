export function fittedFontSize(preferred, available, measured) {
  if (!(available > 0) || !(measured > 0)) return preferred;
  return Math.min(preferred, preferred * available / measured);
}

// Run only for a changed word or resized stage, never on the game update path.
export function fitOrderWord(element) {
  element.style.removeProperty('font-size');
  const preferred = parseFloat(getComputedStyle(element).fontSize);
  const range = document.createRange(); range.selectNodeContents(element);
  const measured = range.getBoundingClientRect().width;
  const available = element.clientWidth - 4;
  element.style.fontSize = `${fittedFontSize(preferred, available, measured)}px`;
  range.detach();
}
