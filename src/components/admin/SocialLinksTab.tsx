import { useEffect, useState } from 'react';
import { Check, ExternalLink, RotateCcw, Share2 } from 'lucide-react';
import type { SocialLinksConfig } from '../../types/woocommerce';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface SocialLinksTabProps {
  socialConfig: SocialLinksConfig;
  onSaveSocialLinks: (next: SocialLinksConfig) => Promise<void>;
  onResetDefaults: () => Promise<void>;
}

const CHANNEL_FIELDS: Array<{
  key: keyof Pick<
    SocialLinksConfig,
    'instagram' | 'facebook' | 'youtube' | 'tiktok' | 'twitter' | 'whatsapp' | 'pinterest'
  >;
  label: string;
  placeholder: string;
}> = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/fiftydollarshop' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/fiftydollarshop' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@fiftydollarshop' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@fiftydollarshop' },
  { key: 'twitter', label: 'X / Twitter', placeholder: 'https://x.com/fiftydollarshop' },
  { key: 'whatsapp', label: 'WhatsApp Direct Chat', placeholder: 'https://wa.me/61400000050' },
  { key: 'pinterest', label: 'Pinterest', placeholder: 'https://pinterest.com/fiftydollarshop' },
];

function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function SocialLinksTab({
  socialConfig,
  onSaveSocialLinks,
  onResetDefaults,
}: SocialLinksTabProps) {
  const [draft, setDraft] = useState<SocialLinksConfig>(socialConfig);
  const [saveBusy, setSaveBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setDraft(socialConfig);
  }, [socialConfig]);

  const handleFieldChange = (field: keyof SocialLinksConfig, value: string) => {
    setSavedNotice(false);
    setValidationError('');
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    for (const channel of CHANNEL_FIELDS) {
      const val = draft[channel.key].trim();
      if (val && !isValidHttpUrl(val)) {
        setValidationError(
          `${channel.label} URL must be a valid http:// or https:// web address (or leave blank to hide).`
        );
        return;
      }
    }

    setSaveBusy(true);
    try {
      await onSaveSocialLinks(draft);
      setSavedNotice(true);
    } catch (err) {
      setValidationError((err as Error).message || 'Failed to save social links.');
    } finally {
      setSaveBusy(false);
    }
  };

  const handleReset = async () => {
    setResetBusy(true);
    setValidationError('');
    setSavedNotice(false);
    try {
      await onResetDefaults();
    } finally {
      setResetBusy(false);
    }
  };

  const activeChannels = CHANNEL_FIELDS.filter((c) => isValidHttpUrl(draft[c.key]));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Form Column */}
      <form
        onSubmit={handleSave}
        className="xl:col-span-7 bg-white border border-zinc-200 p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-zinc-200">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
              Brand &amp; Community Sync
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
              Social Channels &amp; Brand Copy
            </h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={resetBusy}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {resetBusy ? 'Resetting...' : 'Reset Defaults'}
          </Button>
        </div>

        <p className="text-xs text-zinc-600 leading-relaxed">
          Configure official storefront social channels. Leaving any channel blank automatically
          hides it across the website Footer and Client Care menu immediately upon saving.
        </p>

        {/* 7 Social Channel Inputs */}
        <div className="space-y-4 text-xs">
          {CHANNEL_FIELDS.map((field) => {
            const val = draft[field.key];
            const validUrl = isValidHttpUrl(val);
            return (
              <div key={field.key} className="space-y-1">
                <label className="font-medium text-zinc-700 block">{field.label}</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={val}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="flex-1 h-10 text-xs"
                  />
                  {validUrl ? (
                    <a
                      href={val.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-10 px-3 border border-zinc-300 bg-white rounded-sm text-xs font-medium text-[#0F172A] hover:bg-zinc-100 whitespace-nowrap shrink-0"
                    >
                      Test Link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center h-10 px-3 border border-zinc-200 bg-zinc-50 rounded-sm text-[11px] text-zinc-400 whitespace-nowrap shrink-0">
                      {val.trim() ? 'Invalid URL' : 'Hidden'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Community Metadata */}
        <div className="pt-4 border-t border-zinc-200 space-y-4 text-xs">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
            Community &amp; Homepage Copy
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-medium text-zinc-700 block mb-1">Community Handle</label>
              <Input
                value={draft.communityTag}
                onChange={(e) => handleFieldChange('communityTag', e.target.value)}
                placeholder="@fiftydollarshop"
                className="h-10 text-xs"
              />
            </div>
            <div>
              <label className="font-medium text-zinc-700 block mb-1">Campaign Hashtag</label>
              <Input
                value={draft.communityHashtag}
                onChange={(e) => handleFieldChange('communityHashtag', e.target.value)}
                placeholder="#ArtOfBetterLiving"
                className="h-10 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="font-medium text-zinc-700 block mb-1">
              Community / Brand Description
            </label>
            <textarea
              rows={3}
              value={draft.communityDescription}
              onChange={(e) => handleFieldChange('communityDescription', e.target.value)}
              placeholder="Brand positioning line shown in homepage dispatch & footer..."
              className="w-full rounded-sm border border-zinc-300 bg-white p-3 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
            />
          </div>
        </div>

        {validationError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-sm">
            {validationError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-emerald-700 flex items-center gap-1.5">
            {savedNotice && (
              <>
                <Check className="h-4 w-4" />
                Saved and synchronized to live storefront.
              </>
            )}
          </div>
          <Button type="submit" disabled={saveBusy}>
            {saveBusy ? 'Saving...' : 'Save Social Links'}
          </Button>
        </div>
      </form>

      {/* Live Storefront Preview Card */}
      <aside className="xl:col-span-5 bg-white border border-zinc-200 p-6 sm:p-8 space-y-5">
        <div className="space-y-1 pb-4 border-b border-zinc-200">
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500 flex items-center gap-1.5">
            <Share2 className="h-3.5 w-3.5" />
            Live Storefront Preview
          </p>
          <h3 className="font-editorial text-xl font-semibold text-[#0F172A]">
            Footer &amp; Community Synchronization
          </h3>
        </div>

        <div className="bg-[#0C0C0D] text-white p-6 space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-xs text-[#C8A876]">
              {draft.communityTag || '@fiftydollarshop'} ·{' '}
              {draft.communityHashtag || '#ArtOfBetterLiving'}
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {draft.communityDescription ||
                'Curated essentials across Electronics, Fashion, and Home & Living.'}
            </p>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10">
            <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
              Active Visible Channels ({activeChannels.length} / {CHANNEL_FIELDS.length})
            </p>
            {activeChannels.length === 0 ? (
              <p className="text-xs text-zinc-500 italic">
                All social links blank — social strip hidden on storefront.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeChannels.map((channel) => (
                  <span
                    key={channel.key}
                    className="px-2.5 py-1 border border-white/20 text-[11px] text-white"
                  >
                    {channel.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 text-[11px] text-zinc-400 flex items-center justify-between">
            <span>Client Care WhatsApp Support</span>
            <span className={isValidHttpUrl(draft.whatsapp) ? 'text-emerald-400' : 'text-zinc-500'}>
              {isValidHttpUrl(draft.whatsapp) ? 'Shown' : 'Auto-hidden'}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
