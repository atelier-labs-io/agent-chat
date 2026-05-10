import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Dialog, DialogPortal, DialogOverlay } from '@/components/ui/dialog';
import * as DialogPrimitive from '@radix-ui/react-dialog';

const ImagePreview = ({ src, alt, thumbnailStyle }) => {
  const [open, setOpen] = useState(false);

  if (!src) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          background: 'transparent',
          border: 0,
          padding: 0,
          marginTop: 8,
          cursor: 'zoom-in',
          display: 'inline-block',
        }}
        aria-label="Ampliar imagem"
      >
        <img
          src={src}
          alt={alt || 'imagem'}
          style={{
            maxWidth: '100%',
            maxHeight: 320,
            borderRadius: 12,
            display: 'block',
            ...thumbnailStyle,
          }}
          loading="lazy"
        />
      </button>

      <DialogPortal>
        <DialogOverlay className="bg-black/80" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">
            {alt || 'Imagem ampliada'}
          </DialogPrimitive.Title>

          <img
            src={src}
            alt={alt || 'imagem'}
            style={{
              maxWidth: '92vw',
              maxHeight: '88vh',
              objectFit: 'contain',
              borderRadius: 12,
              display: 'block',
              boxShadow: '0 20px 60px -10px rgba(0,0,0,0.5)',
            }}
          />

          <DialogPrimitive.Close
            className="absolute -top-3 -right-3 grid place-items-center w-10 h-10 rounded-full bg-white text-black shadow-lg hover:bg-neutral-100 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-black"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
};

export default ImagePreview;
