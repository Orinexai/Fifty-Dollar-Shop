import { RefreshCw, ServerOff } from 'lucide-react';
import { Button } from '../ui/Button';

interface ConnectionBannerProps {
  title?: string;
  message?: string;
  requiredEnvVars?: string[];
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function ConnectionBanner({
  title = 'WooCommerce Store Connection Required',
  message = 'Products, categories, inventory, and checkout load dynamically from your WooCommerce REST API. Configure your server-side environment credentials to activate the live catalog.',
  requiredEnvVars = ['WC_STORE_URL', 'WC_CONSUMER_KEY', 'WC_CONSUMER_SECRET'],
  onRetry,
  isRetrying = false,
}: ConnectionBannerProps) {
  return (
    <div className="border border-zinc-200 bg-white p-8 md:p-10 rounded-sm">
      <div className="max-w-2xl space-y-5">
        <div className="flex items-center gap-3 text-[#141414]">
          <ServerOff className="h-5 w-5 shrink-0" />
          <h3 className="font-editorial text-2xl font-semibold tracking-tight">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed text-zinc-600">{message}</p>

        <div className="bg-[#FAFAFA] border border-zinc-200 p-4 rounded-sm space-y-2">
          <p className="text-xs font-medium text-[#0F172A]">
            Required Server Environment Variables (see <code className="font-mono">.env.example</code>)
          </p>
          <div className="flex flex-wrap gap-3 text-xs font-mono text-zinc-700">
            {requiredEnvVars.map((envVar) => (
              <span key={envVar} className="bg-white border border-zinc-200 px-2.5 py-1 rounded-sm">
                {envVar}
              </span>
            ))}
          </div>
          <p className="text-xs text-zinc-500 pt-1">
            All credentials remain strictly on the Express backend server and are never exposed to client-side JavaScript.
          </p>
        </div>

        {onRetry && (
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              disabled={isRetrying}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
              {isRetrying ? 'Checking Connection...' : 'Retry Connection'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
