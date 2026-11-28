import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { safeUrl } from '../../lib/utils';
import { useStoreConfigStore } from '../../store/storeConfigStore';
import type { WCCategory } from '../../types/woocommerce';

export function Footer({ categories }: { categories: WCCategory[] }) {
  const socialConfig = useStoreConfigStore((s) => s.socialConfig);

  const activeChannels = [
    { key: 'instagram', label: 'Instagram', url: safeUrl(socialConfig.instagram) },
    { key: 'facebook', label: 'Facebook', url: safeUrl(socialConfig.facebook) },
    { key: 'youtube', label: 'YouTube', url: safeUrl(socialConfig.youtube) },
    { key: 'tiktok', label: 'TikTok', url: safeUrl(socialConfig.tiktok) },
    { key: 'twitter', label: 'X / Twitter', url: safeUrl(socialConfig.twitter) },
    { key: 'whatsapp', label: 'WhatsApp', url: safeUrl(socialConfig.whatsapp) },
    { key: 'pinterest', label: 'Pinterest', url: safeUrl(socialConfig.pinterest) },
  ].filter((c) => Boolean(c.url));

  const whatsappUrl = safeUrl(socialConfig.whatsapp);

  return (
    <footer className="bg-[#0C0C0D] text-[#FAF8F5] border-t border-white/10 overflow-hidden print:hidden">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-16 lg:pt-20 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-14 border-b border-white/10">
          {/* Brand Philosophy Column */}
          <div className="lg:col-span-4 space-y-5">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 bg-white p-0.5 rounded-sm border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/Glossy_Navy_Shopping_Bag_with_Golden_50_36b56e7c.png"
                  alt="Fifty Dollar Shop logo"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </span>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#C8A876]">
                Fifty Dollar Shop
              </p>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-sm">
              {socialConfig.communityDescription ||
                'Curated essentials across Electronics, Fashion, and Home & Living — selected for quiet materiality, architectural clarity, and enduring daily utility.'}
            </p>
            {(socialConfig.communityTag || socialConfig.communityHashtag) && (
              <p className="text-xs text-[#C8A876] tracking-wide">
                {[socialConfig.communityTag, socialConfig.communityHashtag].filter(Boolean).join(' · ')}
              </p>
            )}
            {activeChannels.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
                {activeChannels.map((ch, idx) => (
                  <span key={ch.key} className="inline-flex items-center gap-3">
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                    )}
                    <a
                      href={ch.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#C8A876] transition-colors whitespace-nowrap"
                    >
                      {ch.label}
                    </a>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FAF8F5]">
              Collections
            </h3>
            <ul className="space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link to="/shop" className="hover:text-[#C8A876] transition-colors">
                  All Objects
                </Link>
              </li>
              {categories.slice(0, 3).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="hover:text-[#C8A876] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/shop?on_sale=true" className="hover:text-[#C8A876] transition-colors">
                  Seasonal Editions
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Support */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FAF8F5]">
              Client Care
            </h3>
            <ul className="space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link to="/search" className="hover:text-[#C8A876] transition-colors">
                  Search Archive
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-[#C8A876] transition-colors">
                  Order Concierge
                </Link>
              </li>
              {whatsappUrl && (
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#C8A876] transition-colors"
                  >
                    WhatsApp Support
                  </a>
                </li>
              )}
              <li>
                <Link to="/checkout" className="hover:text-[#C8A876] transition-colors">
                  Complimentary Delivery
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#C8A876] transition-colors">
                  Commerce Console
                </Link>
              </li>
            </ul>
          </div>

          {/* Account & Bag */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FAF8F5]">
              Shopping
            </h3>
            <ul className="space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link to="/account" className="hover:text-[#C8A876] transition-colors">
                  My Account
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-[#C8A876] transition-colors">
                  Saved Wishlist
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-[#C8A876] transition-colors">
                  Shopping Bag
                </Link>
              </li>
              <li>
                <Link to="/checkout" className="hover:text-[#C8A876] transition-colors">
                  Checkout
                </Link>
              </li>
            </ul>
          </div>

          {/* Payment & Security */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FAF8F5]">
              Payments
            </h3>
            <p className="text-xs font-mono tracking-[0.12em] text-zinc-300 leading-relaxed">
              VISA · MASTERCARD · AMEX · PAYPAL · APPLE PAY
            </p>
            <p className="text-xs text-zinc-500 flex items-center gap-1.5 pt-1">
              <Lock className="h-3 w-3 text-[#C8A876]" />
              256-Bit SSL Checkout
            </p>
          </div>
        </div>

        {/* Oversized Editorial Fifty Dollar Shop Branding */}
        <div className="py-8 sm:py-10 border-b border-white/10">
          <Link
            to="/"
            className="block font-editorial font-normal uppercase tracking-[0.06em] text-[#FAF8F5]/90 leading-[0.95] text-[clamp(2.25rem,7.2vw,6.75rem)] select-none hover:text-[#C8A876] transition-colors"
          >
            Fifty Dollar Shop
          </Link>
        </div>

        {/* Legal Strip */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} Fifty Dollar Shop. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/shop" className="hover:text-zinc-300 transition-colors">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/shop" className="hover:text-zinc-300 transition-colors">
              Terms of Sale
            </Link>
            <span aria-hidden="true">·</span>
            <a href="/sitemap.xml" className="hover:text-zinc-300 transition-colors">
              Sitemap
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
