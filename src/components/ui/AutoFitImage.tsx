"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

interface NaturalDims {
  w: number;
  h: number;
}

const imageDimCache = new Map<string, NaturalDims>();

function useImageNaturalDims(src: string) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [dims, setDims] = useState<NaturalDims | null>(() => imageDimCache.get(src) ?? null);

  useEffect(() => {
    const cached = imageDimCache.get(src);
    if (cached) {
      setDims(cached);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
      const next = { w: el.naturalWidth, h: el.naturalHeight };
      imageDimCache.set(src, next);
      setDims(next);
      return;
    }
    setDims(null);
  }, [src]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) {
      const next = { w: naturalWidth, h: naturalHeight };
      imageDimCache.set(src, next);
      setDims((prev) => (prev && prev.w === next.w && prev.h === next.h ? prev : next));
    }
  };

  return { imgRef, dims, handleLoad };
}

export function computeAutoFitBox(
  natW: number,
  natH: number,
  maxW: number,
  maxH: number
): { boxW: number; boxH: number; frameW: number; frameH: number } {
  if (!natW || !natH || !maxW || !maxH) {
    return { boxW: 0, boxH: 0, frameW: 0, frameH: 0 };
  }

  const downLimit = Math.min(maxW / natW, maxH / natH);
  let scale: number;

  if (downLimit < 1) {
    // Ảnh lớn hơn khung khả dụng: thu gọn theo đúng tỉ lệ gốc để không tràn hay quá to
    scale = downLimit;
  } else {
    // Ảnh nhỏ hơn hoặc vừa khung: giữ kích thước tự nhiên, chỉ nâng nhẹ nếu quá bé
    const minReadableScale = Math.max(
      Math.min(maxW, 300) / natW,
      Math.min(maxH, 180) / natH
    );
    const comfortableBoost = natW < 420 && natH < 300 ? 1.2 : 1.0;
    const targetScale = Math.max(1.0, minReadableScale, comfortableBoost);
    const upscaleCap = natW < 220 ? Math.min(downLimit, 2.2) : Math.min(downLimit, 1.45);
    scale = Math.min(downLimit, Math.max(1.0, Math.min(targetScale, upscaleCap)));
  }

  const boxW = Math.max(1, Math.round(natW * scale));
  const boxH = Math.max(1, Math.round(natH * scale));
  const minFrameW = Math.min(maxW, 240);
  const frameW = boxW < minFrameW ? minFrameW : boxW;
  const frameH = boxH;

  return { boxW, boxH, frameW, frameH };
}

interface AutoFitGalleryImageProps {
  src: string;
  alt: string;
  maxDesktopHeight?: number;
  maxMobileHeight?: number;
  frameClassName?: string;
  imgClassName?: string;
  children?: React.ReactNode;
}

/**
 * Khung ảnh chi tiết tự co giãn đúng theo kích thước & tỉ lệ tự nhiên của ảnh,
 * tránh cắt chữ (object-cover), tránh thừa viền đen khi không cần thiết,
 * và giới hạn phóng to/thu nhỏ quá mức.
 */
export function AutoFitGalleryImage({
  src,
  alt,
  maxDesktopHeight = 460,
  maxMobileHeight = 360,
  frameClassName = "",
  imgClassName = "",
  children,
}: AutoFitGalleryImageProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const { imgRef, dims, handleLoad } = useImageNaturalDims(src);
  const [bounds, setBounds] = useState<{ maxW: number; maxH: number }>({
    maxW: 0,
    maxH: maxDesktopHeight,
  });

  useEffect(() => {
    const updateBounds = () => {
      const el = wrapperRef.current;
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 800;
      const colW = el ? el.clientWidth : 0;
      const capH = vw < 640 ? maxMobileHeight : maxDesktopHeight;
      const dynamicMaxH = Math.max(220, Math.min(Math.round(vh * 0.58), capH));
      setBounds((prev) =>
        prev.maxW === colW && prev.maxH === dynamicMaxH
          ? prev
          : { maxW: colW, maxH: dynamicMaxH }
      );
    };

    updateBounds();

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateBounds) : null;
    if (observer && wrapperRef.current) {
      observer.observe(wrapperRef.current);
    }
    window.addEventListener("resize", updateBounds);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateBounds);
    };
  }, [maxDesktopHeight, maxMobileHeight]);

  const box = useMemo(() => {
    if (!dims || !bounds.maxW) return null;
    return computeAutoFitBox(dims.w, dims.h, bounds.maxW, bounds.maxH);
  }, [dims, bounds.maxW, bounds.maxH]);

  const needsSideFill = box ? box.frameW > box.boxW + 2 : false;

  return (
    <div ref={wrapperRef} className="w-full flex justify-center">
      <div
        style={box ? { width: box.frameW, height: box.frameH } : undefined}
        className={`relative max-w-full inline-flex items-center justify-center overflow-hidden transition-[width,height] duration-200 ${
          needsSideFill ? "bg-slate-950" : "bg-transparent"
        } ${frameClassName}`}
      >
        {needsSideFill && (
          <img
            src={src}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-40 pointer-events-none select-none"
          />
        )}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          onLoad={handleLoad}
          style={box ? { width: box.boxW, height: box.boxH } : undefined}
          className={`relative z-10 block select-none ${
            box
              ? "object-contain"
              : "w-auto h-auto max-w-full max-h-[min(58dvh,460px)] object-contain"
          } ${imgClassName}`}
        />
        {children}
      </div>
    </div>
  );
}

interface AdaptiveAspectImageProps {
  src: string;
  alt: string;
  defaultRatio?: number;
  minRatio?: number;
  maxRatio?: number;
  containerClassName?: string;
  imgClassName?: string;
  children?: React.ReactNode;
}

/**
 * Khung ảnh cho các thẻ sản phẩm (Card/Grid): tự điều chỉnh aspect-ratio khớp với
 * ảnh trong ngưỡng hợp lý để không bị cắt mép hay dư viền đen hai bên.
 */
export function AdaptiveAspectImage({
  src,
  alt,
  defaultRatio = 16 / 10,
  minRatio = 1.05,
  maxRatio = 2.0,
  containerClassName = "",
  imgClassName = "",
  children,
}: AdaptiveAspectImageProps) {
  const { imgRef, dims, handleLoad } = useImageNaturalDims(src);

  const natRatio = dims ? dims.w / dims.h : defaultRatio;
  const frameRatio = Math.min(maxRatio, Math.max(minRatio, natRatio));
  const isOutlier = dims ? Math.abs(natRatio - frameRatio) > 0.04 : false;

  return (
    <div
      style={{ aspectRatio: `${frameRatio.toFixed(4)}` }}
      className={`relative w-full overflow-hidden ${
        isOutlier ? "bg-slate-950" : "bg-transparent"
      } ${containerClassName}`}
    >
      {isOutlier && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-35 pointer-events-none select-none"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={handleLoad}
        className={`relative z-[1] w-full h-full object-contain block ${imgClassName}`}
      />
      {children}
    </div>
  );
}
