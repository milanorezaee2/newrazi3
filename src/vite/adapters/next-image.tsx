/* eslint-disable @next/next/no-img-element */
import type { CSSProperties, ImgHTMLAttributes } from "react";

export interface ImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height"> {
  src: string;
  alt?: string;
  width?: number | `${number}`;
  height?: number | `${number}`;
  fill?: boolean;
  priority?: boolean;
  loading?: "eager" | "lazy";
  quality?: number | string;
  sizes?: string;
  placeholder?: "blur" | "empty" | "data:image/..." | string;
  blurDataURL?: string;
  unoptimized?: boolean;
  overrideSrc?: string;
  loader?: unknown;
}

export type StaticImageData = { src: string; height: number; width: number; blurDataURL?: string };

/** Native <img> adapter preserving all visual props and classes (no Next image optimizer server). */
export default function CompatImage(props: ImageProps) {
  const {
    src,
    alt = "",
    fill,
    priority,
    quality,
    sizes,
    placeholder,
    blurDataURL,
    unoptimized,
    overrideSrc,
    loader,
    width,
    height,
    loading,
    style,
    ...rest
  } = props;
  void quality;
  void placeholder;
  void blurDataURL;
  void unoptimized;
  void loader;

  const fillStyle: CSSProperties | undefined = fill
    ? { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...style }
    : style;

  return (
    <img
      {...(rest as ImgHTMLAttributes<HTMLImageElement>)}
      src={overrideSrc || src}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      loading={priority ? "eager" : loading ?? "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      style={fillStyle}
    />
  );
}
