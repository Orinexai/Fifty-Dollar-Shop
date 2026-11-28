import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import type { WCCategory } from '../../types/woocommerce';
import { useCartStore } from '../../store/cartStore';
import { useWishlistStore } from '../../store/wishlistStore';
import { useAuthStore } from '../../store/authStore';
import { useCurrencyStore } from '../../store/currencyStore';
import { ALLOWED_CURRENCIES } from '../../lib/currency';

interface HeaderProps {
  categories: WCCategory[];
  onOpenSearch: () => void;
}

export function Header({ categories, onOpenSearch }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shopDropdownOpen, setShopDropdownOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const cartItems = useCartStore((s) => s.items);
  const setDrawerOpen = useCartStore((s) => s.setDrawerOpen);
  const wishlistCount = useWishlistStore((s) => s.items.length);
  const authenticated = useAuthStore((s) => s.authenticated);
  const currency = useCurrencyStore((s) => s.currency);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);

  const totalCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const isHome = location.pathname === '/';
  const isTransparent = isHome && !scrolled;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  const handleDiscoverClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setMobileOpen(false);
    if (location.pathname === '/') {
      document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/');
      setTimeout(() => {
        document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  };

  return (
    <>
      <header
        className={`${
          isHome ? 'fixed left-0 right-0 top-8' : 'sticky top-0'
        } z-40 h-16 transition-all duration-300 border-b ${
          isTransparent
            ? 'bg-[#0C0C0D]/55 backdrop-blur-md text-[#FAF8F5] border-white/10'
            : 'bg-[#FAF8F5]/95 backdrop-blur-md text-[#0C0C0D] border-black/10'
        }`}
      >
        <div className="mx-auto max-w-[1440px] h-full px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className={`lg:hidden h-10 w-10 -ml-2 flex items-center justify-center transition-colors cursor-pointer ${
                isTransparent ? 'text-white hover:bg-white/10' : 'text-[#0C0C0D] hover:bg-black/5'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/"
              aria-label="Fifty Dollar Shop home"
              className="inline-flex items-center whitespace-nowrap shrink-0 group"
            >
              <span className="h-10 w-10 bg-white p-0.5 rounded-sm border border-black/10 shadow-sm flex items-center justify-center overflow-hidden shrink-0 transition-transform group-hover:scale-105">
                <img
                  src="/assets/aistudio/Glossy_Navy_Shopping_Bag_with_Golden_50_36b56e7c.png"
                  alt="Fifty Dollar Shop logo"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </span>
            </Link>
          </div>

          {/* Zone 2: Refined Single-Line Editorial Links */}
          <nav
            aria-label="Primary navigation"
            className={`hidden lg:flex items-center gap-8 text-xs font-medium uppercase tracking-[0.16em] ${
              isTransparent ? 'text-zinc-200' : 'text-zinc-700'
            }`}
          >
            {/* Shop Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => {
                setShopDropdownOpen(true);
                setCatDropdownOpen(false);
              }}
              onMouseLeave={() => setShopDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => navigate('/shop')}
                aria-expanded={shopDropdownOpen}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b border-transparent transition-colors cursor-pointer ${
                  isTransparent
                    ? 'hover:text-white hover:border-[#C8A876]'
                    : 'hover:text-[#0C0C0D] hover:border-[#0C0C0D]'
                }`}
              >
                Shop
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>

              {shopDropdownOpen && (
                <div className="absolute left-0 top-full pt-3 w-60 z-50">
                  <div className="bg-[#FAF8F5] text-[#0C0C0D] border border-black/10 shadow-xl py-2 text-xs tracking-[0.1em] uppercase">
                    <Link
                      to="/shop"
                      onClick={() => setShopDropdownOpen(false)}
                      className="block px-5 py-2.5 hover:bg-[#EFEAE2] transition-colors"
                    >
                      All Objects
                    </Link>
                    <Link
                      to="/shop?sort=popularity"
                      onClick={() => setShopDropdownOpen(false)}
                      className="block px-5 py-2.5 hover:bg-[#EFEAE2] transition-colors"
                    >
                      Best Sellers
                    </Link>
                    <Link
                      to="/shop?sort=latest"
                      onClick={() => setShopDropdownOpen(false)}
                      className="block px-5 py-2.5 hover:bg-[#EFEAE2] transition-colors"
                    >
                      New Arrivals
                    </Link>
                    <Link
                      to="/shop?on_sale=true"
                      onClick={() => setShopDropdownOpen(false)}
                      className="block px-5 py-2.5 text-[#9A7B4F] font-semibold hover:bg-[#EFEAE2] transition-colors"
                    >
                      Seasonal Offers
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Three Categories Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => {
                setCatDropdownOpen(true);
                setShopDropdownOpen(false);
              }}
              onMouseLeave={() => setCatDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                aria-expanded={catDropdownOpen}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b border-transparent transition-colors cursor-pointer ${
                  isTransparent
                    ? 'hover:text-white hover:border-[#C8A876]'
                    : 'hover:text-[#0C0C0D] hover:border-[#0C0C0D]'
                }`}
              >
                Categories
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>

              {catDropdownOpen && (
                <div className="absolute left-0 top-full pt-3 w-64 z-50">
                  <div className="bg-[#FAF8F5] text-[#0C0C0D] border border-black/10 shadow-xl py-2 text-xs tracking-[0.1em] uppercase">
                    {categories.length > 0 ? (
                      categories.slice(0, 3).map((cat) => (
                        <Link
                          key={cat.id}
                          to={`/category/${cat.slug}`}
                          onClick={() => setCatDropdownOpen(false)}
                          className="flex items-center justify-between px-5 py-2.5 hover:bg-[#EFEAE2] transition-colors"
                        >
                          <span>{cat.name}</span>
                          <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                            {String(cat.count).padStart(2, '0')}
                          </span>
                        </Link>
                      ))
                    ) : (
                      <Link
                        to="/shop"
                        onClick={() => setCatDropdownOpen(false)}
                        className="block px-5 py-2.5 hover:bg-[#EFEAE2]"
                      >
                        Browse Departments
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            <a
              href="/#discover"
              onClick={handleDiscoverClick}
              className={`whitespace-nowrap shrink-0 py-1 border-b border-transparent transition-colors ${
                isTransparent
                  ? 'hover:text-white hover:border-[#C8A876]'
                  : 'hover:text-[#0C0C0D] hover:border-[#0C0C0D]'
              }`}
            >
              Discover
            </a>

            <NavLink
              to="/shop?on_sale=true"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                  isActive
                    ? 'border-[#C8A876] text-[#C8A876]'
                    : isTransparent
                      ? 'border-transparent hover:text-white hover:border-[#C8A876]'
                      : 'border-transparent hover:text-[#0C0C0D] hover:border-[#0C0C0D]'
                }`
              }
            >
              Curated Offers
            </NavLink>
          </nav>

          {/* Zone 3: Minimal Utility Controls (Currency, Search, Account, Wishlist, Bag) */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <label htmlFor="header-currency" className="sr-only">
              Select Currency
            </label>
            <select
              id="header-currency"
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={`h-8 px-2 text-[11px] font-mono uppercase tracking-[0.12em] bg-transparent border rounded-sm cursor-pointer focus:outline-none ${
                isTransparent
                  ? 'border-white/25 text-zinc-100 [&>option]:bg-[#0C0C0D] [&>option]:text-[#FAF8F5]'
                  : 'border-black/15 text-[#0C0C0D] [&>option]:bg-[#FAF8F5] [&>option]:text-[#0C0C0D]'
              }`}
            >
              {ALLOWED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search catalog"
              className={`h-10 px-2.5 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isTransparent
                  ? 'text-zinc-200 hover:text-white'
                  : 'text-zinc-700 hover:text-[#0C0C0D]'
              }`}
            >
              <Search className="h-4 w-4" />
              <span className="hidden xl:inline">Search</span>
            </button>

            <Link
              to="/account"
              aria-label={authenticated ? 'My account' : 'Sign in'}
              className={`h-10 w-10 flex items-center justify-center transition-colors shrink-0 ${
                isTransparent
                  ? 'text-zinc-200 hover:text-white'
                  : 'text-zinc-700 hover:text-[#0C0C0D]'
              }`}
            >
              <User className={`h-4 w-4 ${authenticated ? 'text-[#C8A876]' : ''}`} />
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistCount})`}
              className={`relative h-10 w-10 hidden sm:flex items-center justify-center transition-colors shrink-0 ${
                isTransparent
                  ? 'text-zinc-200 hover:text-white'
                  : 'text-zinc-700 hover:text-[#0C0C0D]'
              }`}
            >
              <Heart className="h-4 w-4" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1 text-[10px] font-mono font-semibold text-[#C8A876] tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Shopping cart (${totalCartCount} items)`}
              className={`h-10 px-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isTransparent
                  ? 'border-white/25 text-white hover:border-[#C8A876] hover:text-[#C8A876]'
                  : 'border-[#0C0C0D]/20 text-[#0C0C0D] hover:bg-[#0C0C0D] hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Cart</span>
              <span className="font-mono tabular-nums">({totalCartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] lg:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="fixed left-0 top-0 bottom-0 z-50 w-80 max-w-[85vw] bg-[#FAF8F5] text-[#0C0C0D] border-r border-black/10 p-6 flex flex-col lg:hidden"
            >
              <div className="flex items-center justify-between pb-6 border-b border-black/10">
                <span className="h-9 w-9 bg-white p-0.5 rounded-sm border border-black/10 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src="/assets/aistudio/Glossy_Navy_Shopping_Bag_with_Golden_50_36b56e7c.png"
                    alt="Fifty Dollar Shop logo"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="h-9 w-9 flex items-center justify-center text-zinc-600 hover:text-[#0C0C0D] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex flex-col py-6 space-y-1 flex-1 overflow-y-auto text-sm uppercase tracking-[0.12em]">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="py-3.5 border-b border-black/10 font-medium"
                >
                  Home
                </Link>
                <Link
                  to="/shop"
                  onClick={() => setMobileOpen(false)}
                  className="py-3.5 border-b border-black/10 font-medium"
                >
                  Shop All
                </Link>
                {categories.slice(0, 3).map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    onClick={() => setMobileOpen(false)}
                    className="py-3.5 border-b border-black/10 flex items-center justify-between"
                  >
                    <span>{cat.name}</span>
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      {String(cat.count).padStart(2, '0')}
                    </span>
                  </Link>
                ))}
                <a
                  href="/#discover"
                  onClick={handleDiscoverClick}
                  className="py-3.5 border-b border-black/10 font-medium"
                >
                  Discover
                </a>
                <Link
                  to="/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="py-3.5 border-b border-black/10"
                >
                  Wishlist ({wishlistCount})
                </Link>
                <Link
                  to="/account"
                  onClick={() => setMobileOpen(false)}
                  className="py-3.5 border-b border-black/10"
                >
                  {authenticated ? 'My Account' : 'Sign In'}
                </Link>
                <Link
                  to="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="py-3.5 border-b border-black/10"
                >
                  Shopping Bag ({totalCartCount})
                </Link>
                <div className="py-3.5 flex items-center justify-between">
                  <span className="text-xs text-zinc-500">Currency</span>
                  <select
                    aria-label="Mobile currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="h-8 px-2 text-xs font-mono border border-black/20 bg-white text-[#0C0C0D]"
                  >
                    {ALLOWED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
