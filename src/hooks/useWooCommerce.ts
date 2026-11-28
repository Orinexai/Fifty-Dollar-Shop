import { useQuery } from '@tanstack/react-query';
import { authApi, wcApi } from '../services/api';

export function useStoreBootstrap() {
  return useQuery({
    queryKey: ['wc', 'bootstrap'],
    queryFn: wcApi.getBootstrap,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['wc', 'categories'],
    queryFn: wcApi.getCategories,
    staleTime: 120_000,
    retry: 1,
  });
}

export function useCategoryBySlug(slug?: string) {
  return useQuery({
    queryKey: ['wc', 'category', slug],
    queryFn: () => wcApi.getCategoryBySlug(slug!),
    enabled: Boolean(slug),
    staleTime: 120_000,
  });
}

export function useProducts(params: {
  page?: number;
  perPage?: number;
  category?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  stockStatus?: string;
  onSale?: boolean;
  featured?: boolean;
  sort?: string;
  attribute?: string;
  attributeTerm?: string;
}) {
  return useQuery({
    queryKey: ['wc', 'products', params],
    queryFn: () => wcApi.getProducts(params),
    staleTime: 45_000,
    placeholderData: (prev) => prev,
  });
}

export function useProductDetail(slugOrId?: string) {
  return useQuery({
    queryKey: ['wc', 'product', slugOrId],
    queryFn: () => wcApi.getProductDetail(slugOrId!),
    enabled: Boolean(slugOrId),
    staleTime: 45_000,
  });
}

export function useAttributes() {
  return useQuery({
    queryKey: ['wc', 'attributes'],
    queryFn: wcApi.getAttributes,
    staleTime: 180_000,
  });
}

export function useSearchCatalog(q: string) {
  return useQuery({
    queryKey: ['wc', 'search', q],
    queryFn: () => wcApi.searchCatalog(q),
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  });
}

export function useCheckoutOptions() {
  return useQuery({
    queryKey: ['wc', 'checkout-options'],
    queryFn: wcApi.getCheckoutOptions,
    staleTime: 180_000,
  });
}

export function useAccountOrders(enabled: boolean) {
  return useQuery({
    queryKey: ['account', 'orders'],
    queryFn: authApi.getOrders,
    enabled,
    staleTime: 30_000,
  });
}
