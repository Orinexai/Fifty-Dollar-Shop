import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useStoreBootstrap } from '../../hooks/useWooCommerce';
import { AnnouncementBar } from './AnnouncementBar';
import { Header } from './Header';
import { Footer } from './Footer';
import { CartDrawer } from './CartDrawer';
import { SearchModal } from './SearchModal';

export function StoreLayout() {
  const [searchOpen, setSearchOpen] = useState(false);
  const { data: bootstrap } = useStoreBootstrap();

  const categories = bootstrap?.categories || [];
  const currencySymbol = bootstrap?.currencySymbol || '$';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#0C0C0D]">
      <AnnouncementBar />
      <Header
        categories={categories}
        onOpenSearch={() => setSearchOpen(true)}
      />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer categories={categories} />
      <CartDrawer currencySymbol={currencySymbol} />
      <SearchModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        currencySymbol={currencySymbol}
      />
    </div>
  );
}
