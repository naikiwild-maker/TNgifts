import React, { useState } from 'react';

export function GiftImage({ gift, className = '', style = {} }) {
  const [src, setSrc] = useState(gift.image);
  const [triedFallback, setTriedFallback] = useState(false);

  const handleError = () => {
    if (!triedFallback && gift.fallbackImage) {
      setTriedFallback(true);
      setSrc(gift.fallbackImage);
    }
  };

  return (
    <img
      src={src}
      alt={gift.name}
      className={className}
      style={style}
      loading="lazy"
      onError={handleError}
    />
  );
}
