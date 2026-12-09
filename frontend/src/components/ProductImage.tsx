"use client";

import { useState } from "react";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = "" }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const effectiveSrc = !src || failed ? "/images/products/default.svg" : src;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={effectiveSrc}
      alt={alt}
      onError={() => setFailed(true)}
      className={`object-cover bg-stone-100 ${className}`}
    />
  );
}
