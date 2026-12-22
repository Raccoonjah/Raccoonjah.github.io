// Typography is interchangeable; a missing year, grade prefix or part of a
// compound designation is not. Keep the original name and SKU for display.
export function pipeText(value) {
  return value.trim().replace(/\s+/g, ' ').replace(/\s*[-‐‑‒–—−]\s*/g, '-')
    .replace(/\s*\/\s*/g, '/').replace(/([а-я])\s*,\s*(?=\d)/gi, '$1, ')
    .replace(/ГОСТ\s*Р\s*(?=\d)/gi, 'ГОСТ Р ').replace(/(ГОСТ|ТУ)(?=\d)/gi, '$1 ')
    .replace(/(^|\s)ст\.?\s*(?=\d)/gi, '$1Ст').replace(/(\d)\s+(сп|пс|кп)(?=\s|\/|,|$)/gi, '$1$2');
}

// A pair of profile sides can be entered in either order. Never sort all
// dimensions: the third number is a wall, not another side.
export function profileSides(value) {
  const match = value.trim().replaceAll(',', '.').match(/^(\d+(?:\.\d+)?)(?:\s*[хx×]\s*|\s+)(\d+(?:\.\d+)?)\s*(?:мм)?$/i);
  if (match) return [Number(match[1]), Number(match[2])].sort((a, b) => b - a);
}
