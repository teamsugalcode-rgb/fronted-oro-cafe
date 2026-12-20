'use client';

import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Maximize2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/modal';

const PNG_WIDTH = 1200;
const PNG_QR = 960;

/** Saves the code as a print-size PNG on white, with its title and caption underneath. */
async function downloadQrPng(svg: SVGSVGElement, title: string, caption: string, filename: string) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('width', String(PNG_QR));
  copy.setAttribute('height', String(PNG_QR));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();

  const canvas = document.createElement('canvas');
  canvas.width = PNG_WIDTH;
  canvas.height = 1400;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  const margin = (PNG_WIDTH - PNG_QR) / 2;
  const font = getComputedStyle(document.body).fontFamily;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, margin, margin, PNG_QR, PNG_QR);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000';
  ctx.font = `bold 88px ${font}`;
  ctx.fillText(title, PNG_WIDTH / 2, 1210, PNG_QR);
  ctx.fillStyle = '#555';
  ctx.font = `44px ${font}`;
  ctx.fillText(caption, PNG_WIDTH / 2, 1300, PNG_QR);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not make the image');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A QR code with "Full view" and "Download" under it. Tapping the code also opens the full view. */
export function QrCode({
  value,
  title,
  caption,
  filename,
  size = 120,
}: {
  value: string;
  title: string;
  caption: string;
  filename: string;
  size?: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [open, setOpen] = useState(false);

  const download = async () => {
    if (!svgRef.current) return;
    try {
      await downloadQrPng(svgRef.current, title, caption, filename);
    } catch {
      toast.error('Could not download the QR code');
    }
  };

  return (
    <div className="flex shrink-0 flex-col items-center">
      <button type="button" onClick={() => setOpen(true)} aria-label={`View ${title} QR code full size`} className="rounded-lg">
        <QRCodeSVG ref={svgRef} value={value} size={size} marginSize={1} />
      </button>
      <div className="mt-2 flex flex-wrap justify-center gap-2 print:hidden">
        <button type="button" className="btn-outline btn-sm" onClick={() => setOpen(true)} aria-label={`Full view: ${title}`}>
          <Maximize2 className="h-3.5 w-3.5" aria-hidden /> Full view
        </button>
        <button type="button" className="btn-outline btn-sm" onClick={download} aria-label={`Download QR code: ${title}`}>
          <Download className="h-3.5 w-3.5" aria-hidden /> Download
        </button>
      </div>

      <div className="print:hidden">
        <Modal open={open} onClose={() => setOpen(false)} title={title} width="max-w-2xl">
          <div className="flex flex-col items-center gap-4 text-center">
            <QRCodeSVG value={value} marginSize={4} className="h-auto w-full max-w-[min(100%,60vh)]" />
            <p className="text-sm text-muted">{caption}</p>
            <p className="w-full break-all font-mono text-xs text-muted">{value}</p>
            <button type="button" className="btn-primary" onClick={download}>
              <Download className="h-4 w-4" aria-hidden /> Download PNG
            </button>
          </div>
        </Modal>
      </div>
    </div>
  );
}
