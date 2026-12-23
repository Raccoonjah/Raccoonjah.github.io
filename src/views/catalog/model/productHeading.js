// Keep the size and unit together, but allow a break after a profile like С8.
export function productHeading(title) {
  return title.replace(/(?:Ø|Ду |DN )?\d[\d,]*(?: × \d[\d,]*)*(?: мм)?$/, size => size.replaceAll(' ', '\u00a0'));
}
