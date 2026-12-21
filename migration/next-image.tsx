/* eslint-disable @next/next/no-img-element -- Vite adapter replaces Next's image optimizer with a native img. */
import type { CSSProperties, ImgHTMLAttributes } from "react";

interface CompatImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height"> {
  src: string;
  width?: number | `${number}`;
  height?: number | `${number}`;
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  sizes?: string;
  placeholder?: "blur" | "empty";
  blurDataURL?: string;
  unoptimized?: boolean;
}

/** Vite-only native-image adapter; keeps original paths and layout props. */
export default function CompatImage({
  src,
  alt = "",
  fill,
  priority,
  quality,
  sizes,
  placeholder,
  blurDataURL,
  unoptimized,
  width,
  height,
  loading,
  style,
  ...props
}: CompatImageProps) {
  void quality;
  void placeholder;
  void blurDataURL;
  void unoptimized;
  const fillStyle: CSSProperties | undefined = fill
    ? { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...style }
    : style;
  return (
    <img
      src={src}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      loading={priority ? "eager" : loading ?? "lazy"}
      decoding="async"
      style={fillStyle}
      {...props}
    />
  );
}
