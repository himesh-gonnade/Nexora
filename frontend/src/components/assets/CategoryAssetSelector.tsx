import React, { useEffect, useState } from 'react';
import { assetsApi } from '../../api/assetsApi';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import type { AssetCategory, AssetCategoryRecord, AssetItem } from '../../types/assets';

export const ASSET_CATEGORIES: AssetCategory[] = [
  'LAPTOP',
  'DESKTOP',
  'MONITOR',
  'KEYBOARD',
  'MOUSE',
  'MOBILE',
  'ACCESSORY',
  'PRINTER',
  'OFFICE_EQUIPMENT',
  'OTHER_IT',
];

interface Props {
  /** Optional pre-loaded inventory list. When omitted, fetches directly from Asset Management by category. */
  inventoryAssets?: AssetItem[];
  selectedCategory: AssetCategory | '';
  onCategoryChange: (category: AssetCategory | '') => void;
  selectedAssetId: string;
  onAssetChange: (assetId: string, asset?: AssetItem) => void;
  disabled?: boolean;
  showDetailsCard?: boolean;
}

export const CategoryAssetSelector: React.FC<Props> = ({
  inventoryAssets,
  selectedCategory,
  onCategoryChange,
  selectedAssetId,
  onAssetChange,
  disabled = false,
  showDetailsCard = true,
}) => {
  const [fetchedAssets, setFetchedAssets] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<AssetCategoryRecord[]>([]);

  useEffect(() => {
    void assetsApi
      .listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!selectedCategory) {
      setFetchedAssets([]);
      return;
    }
    if (inventoryAssets) {
      setFetchedAssets(
        inventoryAssets.filter((a) => a.category === selectedCategory && a.status === 'AVAILABLE')
      );
      return;
    }
    let active = true;
    setLoading(true);
    assetsApi
      .listAssets({ category: selectedCategory, status: 'AVAILABLE' })
      .then((list) => {
        if (active) setFetchedAssets(list.filter((a) => a.status === 'AVAILABLE'));
      })
      .catch(() => {
        if (active) setFetchedAssets([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCategory, inventoryAssets]);

  const selectedAsset = fetchedAssets.find((a) => a.id === selectedAssetId);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Select Asset Category *
          </label>
          <select
            required
            disabled={disabled}
            value={selectedCategory}
            onChange={(e) => {
              const nextCat = e.target.value as AssetCategory | '';
              onCategoryChange(nextCat);
              onAssetChange('', undefined);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white disabled:bg-slate-100"
          >
            <option value="">-- Select Asset Category --</option>
            {(categories.length > 0
              ? categories.map((c) => ({ code: c.code, name: c.name }))
              : ASSET_CATEGORIES.map((c) => ({ code: c, name: formatStatusLabel(c) }))
            ).map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Select Available Asset *
          </label>
          {!selectedCategory ? (
            <div className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-400">
              Select a category first to view available assets
            </div>
          ) : loading ? (
            <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Loading available {formatStatusLabel(selectedCategory)} assets...
            </div>
          ) : (
            <select
              required
              disabled={disabled || fetchedAssets.length === 0}
              value={selectedAssetId}
              onChange={(e) => {
                const id = e.target.value;
                onAssetChange(
                  id,
                  fetchedAssets.find((a) => a.id === id)
                );
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white disabled:bg-slate-100"
            >
              <option value="">
                {fetchedAssets.length === 0
                  ? `No available ${formatStatusLabel(selectedCategory)} assets`
                  : `Select Available Asset (${fetchedAssets.length})`}
              </option>
              {fetchedAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.assetCode} — {a.name}
                  {a.model ? ` (${a.model})` : ''}
                  {a.serialNumber ? ` · S/N: ${a.serialNumber}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {showDetailsCard && selectedAsset && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
            <span>
              <strong className="text-slate-900">Asset ID:</strong>{' '}
              <span className="font-mono font-semibold">{selectedAsset.assetCode}</span>
            </span>
            <span>
              <strong className="text-slate-900">Name:</strong> {selectedAsset.name}
            </span>
            <span>
              <strong className="text-slate-900">Model:</strong>{' '}
              {[selectedAsset.brand, selectedAsset.model].filter(Boolean).join(' ') || '—'}
            </span>
            <span>
              <strong className="text-slate-900">Serial:</strong>{' '}
              {selectedAsset.serialNumber || '—'}
            </span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(selectedAsset.status)}`}
          >
            {formatStatusLabel(selectedAsset.status)}
          </span>
        </div>
      )}
    </div>
  );
};
