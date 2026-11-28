import React, { useState } from 'react';
import type { AppView } from './types/models';
import { AppProvider, useApp } from './store/AppContext';
import { Layout } from './components/Layout';
import { CatalogView } from './views/CatalogView';
import { PosView } from './views/PosView';
import { StockView } from './views/StockView';
import { OrdersView } from './views/OrdersView';
import { CashView } from './views/CashView';
import { SettingsView } from './views/SettingsView';

const AppShell: React.FC = () => {
  const { isPublicCatalogRoute } = useApp();
  const [activeView, setActiveView] = useState<AppView>('catalogo');
  const [previewPublic, setPreviewPublic] = useState(false);

  if (isPublicCatalogRoute || previewPublic) {
    return (
      <CatalogView
        publicMode
        onExitPublicPreview={previewPublic ? () => setPreviewPublic(false) : undefined}
      />
    );
  }

  return (
    <Layout activeView={activeView} onChangeView={setActiveView}>
      {activeView === 'catalogo' && (
        <CatalogView onEnterPublicPreview={() => setPreviewPublic(true)} />
      )}
      {activeView === 'pos' && <PosView />}
      {activeView === 'stock' && <StockView />}
      {activeView === 'pedidos' && <OrdersView />}
      {activeView === 'caja' && <CashView />}
      {activeView === 'config' && <SettingsView />}
    </Layout>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
