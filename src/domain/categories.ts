import type { CategoryItem } from '../types/models';

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: 'almacen', label: 'Almacén', emoji: '🛒', defaultPerishable: true },
  { id: 'bebidas', label: 'Bebidas', emoji: '🥤', defaultPerishable: true },
  { id: 'snacks', label: 'Snacks', emoji: '🥨', defaultPerishable: true },
  { id: 'golosinas', label: 'Golosinas', emoji: '🍬', defaultPerishable: true },
  { id: 'bazar', label: 'Bazar', emoji: '🏠', defaultPerishable: false },
  { id: 'regaleria', label: 'Regalería', emoji: '🎁', defaultPerishable: false },
  { id: 'accesorios', label: 'Accesorios', emoji: '🎒', defaultPerishable: false },
  { id: 'otros', label: 'Otros', emoji: '🏷️', defaultPerishable: false },
];

export function slugifyCategoryId(label: string): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return base || `cat_${Date.now()}`;
}

export function normalizeCategories(input: CategoryItem[] | undefined | null): CategoryItem[] {
  if (!Array.isArray(input) || input.length === 0) {
    return DEFAULT_CATEGORIES;
  }
  const seen = new Set<string>();
  const clean: CategoryItem[] = [];
  for (const item of input) {
    if (!item || typeof item.label !== 'string' || !item.label.trim()) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : slugifyCategoryId(item.label);
    if (seen.has(id)) continue;
    seen.add(id);
    clean.push({
      id,
      label: item.label.trim().slice(0, 32),
      emoji: typeof item.emoji === 'string' && item.emoji.trim() ? item.emoji.trim().slice(0, 8) : '🏷️',
      defaultPerishable: Boolean(item.defaultPerishable),
    });
  }
  return clean.length > 0 ? clean : DEFAULT_CATEGORIES;
}

export function getCategoryMeta(categories: CategoryItem[], categoryId: string): CategoryItem {
  const found = categories.find((c) => c.id === categoryId);
  if (found) return found;
  const fallbackDefault = DEFAULT_CATEGORIES.find((c) => c.id === categoryId);
  if (fallbackDefault) return fallbackDefault;
  return {
    id: categoryId || 'otros',
    label: categoryId ? categoryId.replace(/_/g, ' ') : 'Sin categoría',
    emoji: '🏷️',
    defaultPerishable: false,
  };
}
