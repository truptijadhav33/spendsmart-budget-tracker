export const CATEGORIES = Object.freeze(['Food', 'Travel', 'Study', 'Bills', 'Other']);

export function categoryClass(category) {
  return `category-${String(category).toLowerCase()}`;
}
