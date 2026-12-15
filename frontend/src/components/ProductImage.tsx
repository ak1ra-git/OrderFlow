"use client";

import { useState } from "react";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = "" }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const currentSrc = src || null;
  const failed = currentSrc !== null && failedSrc === currentSrc;
  const effectiveSrc = !currentSrc || failed ? "/images/products/default.svg" : currentSrc;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={effectiveSrc}
      alt={alt}
      onError={() => setFailedSrc(currentSrc)}
      className={`object-cover bg-stone-100 ${className}`}
    />
  );
}
