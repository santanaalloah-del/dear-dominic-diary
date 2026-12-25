import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

type Point = { x: number; y: number };
type Transform = { scale: number; x: number; y: number };

const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);

export function GalleryPinchImage({ src, alt, onSwipe }: { src: string; alt: string; onSwipe?: (direction: "next" | "previous") => void }) {
  const [transform, setTransform] = useState<Transform>({ scale: 1, x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const swipeStart = useRef<{ x: number; y: number; scale: number } | null>(null);
  const gesture = useRef<{
    distance: number;
    scale: number;
    x: number;
    y: number;
    pointer: Point | null;
  }>({ distance: 0, scale: 1, x: 0, y: 0, pointer: null });

  useEffect(() => {
    setTransform({ scale: 1, x: 0, y: 0 });
    pointers.current.clear();
  }, [src]);

  const clampOffset = (x: number, y: number, scale: number) => {
    const viewport = viewportRef.current;
    if (!viewport || scale <= 1) return { x: 0, y: 0 };
    const maxX = (viewport.clientWidth * (scale - 1)) / 2;
    const maxY = (viewport.clientHeight * (scale - 1)) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, point);

    const points = [...pointers.current.values()];
    if (points.length >= 2) {
      swipeStart.current = null;
      gesture.current = {
        distance: distance(points[0], points[1]),
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        pointer: null,
      };
    } else {
      swipeStart.current = { x: point.x, y: point.y, scale: transform.scale };
      gesture.current = {
        distance: 0,
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        pointer: point,
      };
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];

    if (points.length >= 2 && gesture.current.distance > 0) {
      swipeStart.current = null;
      const nextScale = Math.max(
        1,
        Math.min(4, gesture.current.scale * distance(points[0], points[1]) / gesture.current.distance),
      );
      const offset = clampOffset(
        gesture.current.x,
        gesture.current.y,
        nextScale,
      );
      setTransform({
        scale: nextScale,
        ...offset,
      });
      return;
    }

    if (points.length === 1 && transform.scale > 1 && gesture.current.pointer) {
      const deltaX = event.clientX - gesture.current.pointer.x;
      const deltaY = event.clientY - gesture.current.pointer.y;
      const offset = clampOffset(
        gesture.current.x + deltaX,
        gesture.current.y + deltaY,
        transform.scale,
      );
      setTransform({
        scale: transform.scale,
        ...offset,
      });
    }
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 1) {
      swipeStart.current = null;
      const remaining = [...pointers.current.values()][0];
      gesture.current = {
        distance: 0,
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        pointer: remaining,
      };
    } else if (pointers.current.size === 0) {
      const start = swipeStart.current;
      swipeStart.current = null;
      gesture.current.pointer = null;
      if (event.type !== "pointercancel" && start && start.scale <= 1.02) {
        const deltaX = event.clientX - start.x;
        const deltaY = event.clientY - start.y;
        if (Math.abs(deltaX) >= 68 && Math.abs(deltaY) <= 58) {
          onSwipe?.(deltaX < 0 ? "next" : "previous");
        }
      }
      if (transform.scale <= 1.02) {
        setTransform({ scale: 1, x: 0, y: 0 });
      }
    }
  };

  return (
    <div
      ref={viewportRef}
      className="gallery-pinch-viewport"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={() =>
        setTransform((current) =>
          current.scale > 1
            ? { scale: 1, x: 0, y: 0 }
            : { scale: 2, x: 0, y: 0 },
        )
      }
      aria-label="Pinch or double-tap to zoom; drag to move the photograph"
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      />
      {transform.scale > 1 && (
        <button
          type="button"
          className="gallery-pinch-reset"
          onClick={(event) => {
            event.stopPropagation();
            setTransform({ scale: 1, x: 0, y: 0 });
          }}
          aria-label="Reset zoom"
        >
          Reset
        </button>
      )}
    </div>
  );
}
