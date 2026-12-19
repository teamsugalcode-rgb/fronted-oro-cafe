'use client';

import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiError, menuApi, type MenuImageKind } from '@/lib/resources';
import { cn } from '@/lib/utils';
import type { MenuItem } from '@/types';

const MB = 1024 * 1024;
const MAX_UPLOAD_MB = 50; // the server refuses anything bigger

/**
 * Picks, uploads and removes a menu item's menu photo or recipe photo.
 * Saves straight away (separately from the item form) and hands back the updated item.
 */
export function ImageUpload({
  item,
  kind,
  label,
  hint,
  onChange,
}: {
  item: MenuItem;
  kind: MenuImageKind;
  label: string;
  hint?: string;
  onChange: (item: MenuItem) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const url = kind === 'menu' ? item.imageUrl : item.recipeImageUrl;

  const upload = useMutation({
    mutationFn: (file: File) => menuApi.uploadImage(item.id, kind, file),
    onSuccess: (r) => {
      onChange(r.item);
      toast.success(`Photo saved (${Math.max(1, Math.round(r.bytes / 1024))} KB)`);
    },
    onError: (e) => toast.error(apiError(e, 'Could not upload the photo')),
  });

  const remove = useMutation({
    mutationFn: () => menuApi.removeImage(item.id, kind),
    onSuccess: (updated) => {
      onChange(updated);
      toast.success('Photo removed');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const pick = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file');
    if (file.size > MAX_UPLOAD_MB * MB) return toast.error(`That photo is over ${MAX_UPLOAD_MB} MB. Choose a smaller one.`);
    upload.mutate(file);
  };

  const busy = upload.isPending || remove.isPending;

  return (
    <div>
      <div className="label">{label}</div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-label={url ? `Replace ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
          className={cn(
            'relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-cream text-muted transition-colors hover:border-brand-500 hover:text-brand-600',
            url && 'border-solid',
          )}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={28} aria-hidden />
          )}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="animate-spin text-brand-600" size={24} aria-hidden />
            </span>
          )}
        </button>
        <div className="flex flex-col items-start gap-2">
          <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>
            {upload.isPending ? 'Uploading…' : url ? 'Replace photo' : 'Upload photo'}
          </button>
          {url && (
            <button type="button" className="btn-outline btn-sm text-danger-600" disabled={busy} onClick={() => remove.mutate()}>
              <Trash2 size={14} /> Remove
            </button>
          )}
          <p className="text-xs text-muted">{hint ?? 'JPEG, PNG, WebP, GIF or AVIF. Saved as an 800px WebP.'}</p>
        </div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
