import React, { useEffect, useState } from 'react';
import { Check, Cloud, CloudOff, Download, ImagePlus, RefreshCw, RotateCcw, Save, Tags, Upload } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { CategoryManager } from '../components/CategoryManager';
import { compressImageFile } from '../services/imageUtils';

export const SettingsView: React.FC = () => {
  const {
    settings,
    categories,
    role,
    isCloudConnected,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    loadDemoData,
  } = useApp();

  const [form, setForm] = useState(settings);
  const [savedToast, setSavedToast] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const compressed = await compressImageFile(file, 512, 0.85);
      const next = { ...form, logoUrl: compressed };
      setForm(next);
      await updateSettings(next);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    } catch {
      alert('No se pudo procesar la imagen del logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings(form);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleExport = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tienda-facil-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = await importBackupJson(text);
    alert(ok ? '¡Respaldo importado con éxito!' : 'El archivo JSON no es válido.');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Configuración del Local</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Datos para pedidos por WhatsApp, alertas de vencimiento, roles y respaldos
        </p>
      </div>

      {/* Estado de Nube */}
      <div className="comic-card flex items-center justify-between rounded-2xl p-4">
        <div className="flex items-center gap-3">
          {isCloudConnected ? (
            <Cloud className="h-6 w-6 text-emerald-500" />
          ) : (
            <CloudOff className="h-6 w-6 text-amber-500" />
          )}
          <div>
            <div className="text-sm font-extrabold">
              {isCloudConnected ? 'Sincronización Firebase Activa' : 'Modo Local (Offline-First)'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isCloudConnected
                ? 'PC y celular sincronizados en tiempo real + caché offline.'
                : 'Los datos se guardan en este dispositivo sin necesidad de internet ni abonos.'}
            </div>
          </div>
        </div>
      </div>

      {/* Formulario */}
      <form onSubmit={handleSave} className="comic-card space-y-4 rounded-2xl p-5">
        {/* Logo del Local editable con vista previa 3D */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
          <div className="logo-3d-badge h-16 w-16 shrink-0 bg-[#0B1120]">
            <img
              src={form.logoUrl || './logo-tienda.svg'}
              alt={form.storeName}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-[200px] flex-1 space-y-2">
            <div className="text-xs font-extrabold">Logo del Local (con marco 3D)</div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-yellow-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-yellow-300">
                <ImagePlus className="h-3.5 w-3.5" />
                {uploadingLogo ? 'Procesando...' : 'Subir / Cambiar Logo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  const next = { ...form, logoUrl: './logo-tienda.svg' };
                  setForm(next);
                  await updateSettings(next);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold hover:border-yellow-400 dark:border-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restaurar original
              </button>
            </div>
            <input
              type="text"
              value={form.logoUrl?.startsWith('data:') ? '' : (form.logoUrl ?? '')}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
              placeholder="O pegá una URL de imagen (https://...)"
              className="w-full rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-xs outline-none dark:border-slate-700"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">Nombre del Local</label>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">WhatsApp del Local (para pedidos)</label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              placeholder="5491122334455"
              className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Instagram</label>
            <input
              type="text"
              value={form.instagramHandle}
              onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
              placeholder="@tiendafacil.demo"
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Alerta Amarilla Vencimiento (días)</label>
            <input
              type="number"
              min={1}
              value={form.expiryWarningDays}
              onChange={(e) => setForm({ ...form, expiryWarningDays: Number(e.target.value) })}
              className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Alerta Roja Urgente (días)</label>
            <input
              type="number"
              min={1}
              value={form.expiryUrgentDays}
              onChange={(e) => setForm({ ...form, expiryUrgentDays: Number(e.target.value) })}
              className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>

          {role === 'dueno' && (
            <div>
              <label className="mb-1 block text-xs font-bold">PIN de Dueño (protege costos y caja)</label>
              <input
                type="text"
                inputMode="numeric"
                value={form.ownerPin}
                onChange={(e) => setForm({ ...form, ownerPin: e.target.value })}
                className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
            </div>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
          <input
            type="checkbox"
            checked={form.catalogPublic}
            onChange={(e) => setForm({ ...form, catalogPublic: e.target.checked })}
            className="accent-yellow-400"
          />
          Habilitar link público del catálogo para Instagram / WhatsApp
        </label>

        <div className="flex items-center justify-end gap-3 pt-2">
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-500">
              <Check className="h-4 w-4" /> Guardado
            </span>
          )}
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-yellow-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-yellow-300"
          >
            <Save className="h-4 w-4" /> Guardar Cambios
          </button>
        </div>
      </form>

      {/* Categorías editables (Solo Dueño) */}
      {role === 'dueno' && (
        <div className="comic-card space-y-3 rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <Tags className="h-5 w-5 text-yellow-500" />
            <div>
              <h2 className="font-display text-base font-extrabold">Categorías del Local</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Creá, renombrá o eliminá categorías y definí cuáles llevan vencimiento por defecto
              </p>
            </div>
          </div>
          <CategoryManager
            categories={categories}
            onSave={async (next) => {
              await updateSettings({ ...settings, categories: next });
            }}
          />
        </div>
      )}

      {/* Respaldos */}
      <div className="comic-card space-y-3 rounded-2xl p-5">
        <h2 className="font-display text-base font-extrabold">Respaldos y Datos Iniciales</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold hover:border-yellow-400 dark:border-slate-700"
          >
            <Download className="h-4 w-4" /> Exportar Backup JSON
          </button>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold hover:border-yellow-400 dark:border-slate-700">
            <Upload className="h-4 w-4" /> Importar Backup JSON
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Cargar productos de ejemplo de TiendaFácil?')) {
                void loadDemoData();
              }
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold hover:border-yellow-400 dark:border-slate-700"
          >
            <RefreshCw className="h-4 w-4" /> Cargar Catálogo Demo
          </button>
        </div>
      </div>
    </div>
  );
};
