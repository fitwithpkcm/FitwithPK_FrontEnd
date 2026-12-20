/** Collapse preparation and weight suffixes only, keeping distinct ingredients intact. */
export function ingredientName(name: string) {
  return name.toLowerCase().replace(/\b(?:raw|grilled|cooked|boiled|baked|steamed|roasted)\b/g, " ")
    .replace(/\b\d+\s*g\b/g, " ").replace(/[(),]/g, " ").replace(/\s+/g, " ").trim();
}

export function distinctAlternatives<T extends { name: string }>(original: string, ranked: T[]) {
  const seen = new Set([ingredientName(original)]);
  return ranked.filter(item => {
    const key = ingredientName(item.name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
