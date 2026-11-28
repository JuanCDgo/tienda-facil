import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { CategoryItem } from '../types/models';
import { slugifyCategoryId } from '../domain/categories';

interface CategoryManagerProps {
  categories: CategoryItem[];
  onSave: (next: CategoryItem[]) => Promise<void> | void;
}

export const CategoryManager: React.FC<CategoryManagerProps> = ({ categories, onSave }) => {
  const [list, setList] = useState<CategoryItem[]>(categories);
  const [newLabel, setNewLabel] = useState('');
  const [newEmoji, setNewEmoji] = useState('🏷️');
  const [newPerishable, setNewPerishable] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleUpdate = (id: string, patch: Partial<CategoryItem>) => {
    setList((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleDelete = (id: string) => {
    if (list.length <= 1) {
      alert('Debe quedar al menos una categoría.');
      return;
    }
    setList((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    let id = slugifyCategoryId(newLabel);
    if (list.some((c) => c.id === id)) {
      id = `${id}_${Date.now().toString().slice(-3)}`;
    }
    setList((prev) => [
      ...prev,
      {
        id,
        label: newLabel.trim(),
        emoji: newEmoji.trim() || '🏷️',
        defaultPerishable: newPerishable,
      },
    ]);
    setNewLabel('');
    setNewEmoji('🏷️');
    setNewPerishable(false);
  };

  const handleSaveAll = async () => {
    const valid = list.filter((c) => c.label.trim().length > 0);
    if (valid.length === 0) return;
    await onSave(valid);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-3">
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {list.map((cat) => (
          <div
            key={cat.id}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-2 dark:border-slate-700"
          >
            <input
              type="text"
              value={cat.emoji}
              onChange={(e) => handleUpdate(cat.id, { emoji: e.target.value })}
              aria-label="Emoji"
              className="w-11 rounded-lg border border-slate-300 bg-transparent px-1.5 py-1 text-center text-base dark:border-slate-700"
            />
            <input
              type="text"
              value={cat.label}
              onChange={(e) => handleUpdate(cat.id, { label: e.target.value })}
              aria-label="Nombre de categoría"
              className="min-w-[130px] flex-1 rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-sm font-bold outline-none focus:border-yellow-400 dark:border-slate-700"
            />
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={cat.defaultPerishable}
                onChange={(e) => handleUpdate(cat.id, { defaultPerishable: e.target.checked })}
                className="accent-yellow-400"
              />
              Vencimiento
            </label>
            <button
              type="button"
              onClick={() => handleDelete(cat.id)}
              title="Eliminar categoría"
              className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Agregar nueva categoría */}
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 p-2.5 dark:border-slate-700"
      >
        <input
          type="text"
          value={newEmoji}
          onChange={(e) => setNewEmoji(e.target.value)}
          placeholder="🏷️"
          className="w-11 rounded-lg border border-slate-300 bg-transparent px-1.5 py-1.5 text-center text-base dark:border-slate-700"
        />
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Nueva categoría (ej: Cartas TCG, Funkos...)"
          className="min-w-[150px] flex-1 rounded-lg border border-slate-300 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-yellow-400 dark:border-slate-700"
        />
        <label className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold">
          <input
            type="checkbox"
            checked={newPerishable}
            onChange={(e) => setNewPerishable(e.target.checked)}
            className="accent-yellow-400"
          />
          Vence
        </label>
        <button
          type="submit"
          className="flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-yellow-400 dark:bg-yellow-400 dark:text-slate-950"
        >
          <Plus className="h-3.5 w-3.5" /> Sumar
        </button>
      </form>

      <div className="flex items-center justify-end gap-3 pt-1">
        {saved && (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-500">
            <Check className="h-4 w-4" /> Categorías guardadas
          </span>
        )}
        <button
          type="button"
          onClick={() => void handleSaveAll()}
          className="rounded-xl bg-yellow-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-yellow-300"
        >
          Guardar Categorías
        </button>
      </div>
    </div>
  );
};
