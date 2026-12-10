import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

type Point = { x: number; y: number };
type Transform = { scale: number; x: number; y: number };

const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);

export function GalleryPinchImage({ src, alt }: { src: string; alt: string }) {
  const [transform, setTransform] = useState<Transform>({ scale: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, Point>());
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

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, point);

    const points = [...pointers.current.values()];
    if (points.length >= 2) {
      gesture.current = {
        distance: distance(points[0], points[1]),
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        pointer: null,
      };
    } else {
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
      const nextScale = Math.max(
        1,
        Math.min(4, gesture.current.scale * distance(points[0], points[1]) / gesture.current.distance),
      );
      setTransform({
        scale: nextScale,
        x: nextScale === 1 ? 0 : gesture.current.x,
        y: nextScale === 1 ? 0 : gesture.current.y,
      });
      return;
    }

    if (points.length === 1 && transform.scale > 1 && gesture.current.pointer) {
      const deltaX = event.clientX - gesture.current.pointer.x;
      const deltaY = event.clientY - gesture.current.pointer.y;
      setTransform({
        scale: transform.scale,
        x: gesture.current.x + deltaX,
        y: gesture.current.y + deltaY,
      });
    }
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 1) {
      const remaining = [...pointers.current.values()][0];
      gesture.current = {
        distance: 0,
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        pointer: remaining,
      };
    } else if (pointers.current.size === 0) {
      gesture.current.pointer = null;
      if (transform.scale <= 1.02) {
        setTransform({ scale: 1, x: 0, y: 0 });
      }
    }
  };

  return (
    <div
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
