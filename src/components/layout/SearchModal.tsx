import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, ShoppingBag, X } from 'lucide-react';
import { useSearchCatalog } from '../../hooks/useWooCommerce';
import { safeUrl } from '../../lib/utils';
import { usePriceFormatter } from '../../store/currencyStore';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';
import { Input } from '../ui/Input';

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currencySymbol?: string;
}

export function SearchModal({
  open,
  onOpenChange,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const navigate = useNavigate();
  const { formatBase } = usePriceFormatter();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setDebouncedQuery('');
    }
  }, [open]);

  const { data, isFetching } = useSearchCatalog(debouncedQuery);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onOpenChange(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl top-[15%] translate-y-0">
        <DialogTitle className="sr-only">Search Products</DialogTitle>
        <DialogDescription className="sr-only">
          Search across products, categories, and attributes
        </DialogDescription>

        <form onSubmit={handleSubmit} className="relative flex items-center gap-3 pr-8">
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, categories, or attributes..."
            className="border-0 border-b border-zinc-200 rounded-none px-0 focus-visible:ring-0 focus-visible:border-[#141414]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>

        <div className="mt-6 space-y-5">
          {debouncedQuery.trim().length < 2 ? (
            <p className="text-xs text-zinc-500">
              Type at least 2 characters to search the live WooCommerce catalog.
            </p>
          ) : isFetching ? (
            <p className="text-xs text-zinc-500">Searching catalog...</p>
          ) : data && !data.configured ? (
            <p className="text-xs text-zinc-500">
              Connect your WooCommerce credentials in environment variables to enable live search.
            </p>
          ) : (
            <>
              {data?.categories && data.categories.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Matching Categories
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {data.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onOpenChange(false);
                          navigate(`/category/${cat.slug}`);
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-zinc-200 hover:border-[#141414] rounded-sm transition-colors cursor-pointer"
                      >
                        {cat.name} ({cat.count})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {data?.products && data.products.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Products
                  </p>
                  <div className="divide-y divide-zinc-100 max-h-80 overflow-y-auto">
                    {data.products.map((prod) => {
                      const img = safeUrl(prod.images?.[0]?.src);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            onOpenChange(false);
                            navigate(`/product/${prod.slug}`);
                          }}
                          className="w-full flex items-center gap-4 py-3 text-left hover:bg-zinc-50 px-2 rounded-sm transition-colors cursor-pointer"
                        >
                          <div className="h-14 w-14 bg-[#F2F3F5] rounded-sm overflow-hidden shrink-0 flex items-center justify-center">
                            {img ? (
                              <img
                                src={img}
                                alt={prod.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ShoppingBag className="h-5 w-5 text-zinc-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#0F172A] truncate">
                              {prod.name}
                            </p>
                            <p className="text-xs text-zinc-500 truncate">
                              {prod.categories?.[0]?.name || 'Collection'}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-[#0F172A] tabular-nums shrink-0">
                            {formatBase(prod.price || prod.regular_price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141414] hover:underline pt-2 cursor-pointer"
                  >
                    View all results for &ldquo;{query}&rdquo;
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-sm text-zinc-500 py-4">
                  No products matched &ldquo;{debouncedQuery}&rdquo;.
                </p>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
