// Keep the complete dimension together, including the scale and unit.
export function pipeHeading(title) {
  return title.replace(/((?:Ø|Ду |DN )?\d[\d, ×]*(?: мм)?)$/, size => size.replaceAll(' ', '\u00a0'));
}
