"use client";

import { useState } from "react";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = "" }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const currentSrc = src || null;
  const failed = currentSrc !== null && failedSrc === currentSrc;
  const effectiveSrc = !currentSrc || failed ? "/images/products/default.svg" : currentSrc;
  const isLoaded = loadedSrc === effectiveSrc;

  return (
    <div className={`relative overflow-hidden bg-stone-100 ${className}`}>
      {!isLoaded && (
        <div className="absolute inset-0 skeleton-shimmer" aria-hidden="true" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={effectiveSrc}
        alt={alt}
        onLoad={() => setLoadedSrc(effectiveSrc)}
        onError={() => {
          setFailedSrc(currentSrc);
          setLoadedSrc("/images/products/default.svg");
        }}
        className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-105 ${
          isLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
