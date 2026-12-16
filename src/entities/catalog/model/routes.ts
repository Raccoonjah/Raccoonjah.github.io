import type tree from './tree.json';

export type Direction = (typeof tree)[number];
export type Section = Direction['sections'][number];
export const defaultMetal = 'black';
export const directionId = (id: string) =>
  id === 'colour' ? 'nonferrous' : id === 'inox' ? 'stainless' : id;

export function catalogRoutes(root: string, directions: Direction[]) {
  const byId = new Map(directions.map((d) => [d.id, d]));
  const directionPath = (id: string) => `${root}?metal=${directionId(id)}`;
  const sectionPath = (s: Section) => `${root}${directionId(s.parentId)}/${s.slug}/`;

  // Only the overview reads ?metal. Deeper routes always belong to their URL branch.
  function catalogLocation({ pathname, searchParams }: URL) {
    const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
    if (path === root) {
      const metal = searchParams.get('metal');
      return { direction: byId.get(metal ?? '') ?? byId.get(defaultMetal) };
    }
    if (!path.startsWith(root)) return {};
    const [id, slug] = path.slice(root.length).split('/');
    const direction = byId.get(id);
    if (!direction) return {};
    return {
      direction,
      section: direction.sections.find((s) => s.slug === slug),
      legacy: path === `${root}${id}/`,
    };
  }

  return { directionPath, sectionPath, catalogLocation };
}
