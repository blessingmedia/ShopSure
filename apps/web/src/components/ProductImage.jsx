import React, { useState, useEffect } from "react";
import { ASSET } from "../data/catalog";
export default function ProductImage({ src, alt, className = "", ...props }) {
  const [failed, setFailed] = useState(false),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);
  return failed ? (
    <div
      role="img"
      aria-label={`${alt} — image unavailable`}
      className={`${className} image-fallback`}
    >
      Image unavailable
    </div>
  ) : (
    <img
      {...props}
      src={src}
      alt={alt}
      className={`${className} ${loaded ? "" : "image-loading"}`}
      loading={props.loading || "lazy"}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  );
}
