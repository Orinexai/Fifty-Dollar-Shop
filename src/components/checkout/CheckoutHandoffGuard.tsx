import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { metaPixel } from '../../lib/metaPixel';

/**
 * Intercepts Meta Commerce checkout handoff query parameters on `/` and redirects
 * once to `/checkout/` while preserving every query parameter (`products`, `product`,
 * `add-to-cart`, `quantity`, `qty`, `variation_id`, `coupon`, `cart_origin`, `currency`).
 * Also dispatches deduplicated Meta Pixel PageView tracking across routes.
 */
export function CheckoutHandoffGuard() {
  const location = useLocation();

  useEffect(() => {
    metaPixel.pageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  if (location.pathname === '/' && location.search) {
    const params = new URLSearchParams(location.search);
    if (
      params.has('products') ||
      params.has('product') ||
      params.has('add-to-cart')
    ) {
      return <Navigate to={`/checkout/${location.search}`} replace />;
    }
  }

  return null;
}
