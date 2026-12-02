// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Guided Upright's lines over the photo: draw a line along an edge that
// should be straight, drag an end to move it, × to remove it. Until Safelight
// 3.2.0 it was core's GuidedOverlay, moved as written.

import type { PointerEvent as ReactPointerEvent } from "react";
import { React, api } from "./rt";
import type { GuidedLine, OverlayPoint } from "./safelight";

const resolveCursorCss = (token: string) => api.cursors.resolve(token);

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const HIT = 14;
const LINE_COLOR = "rgba(255,255,255,0.85)";
const HANDLE_COLOR = "#ffffff";

export interface GuidedLinesProps {
  rect: Rect;
  toScreen: (u: number, v: number) => OverlayPoint;
  toImage: (x: number, y: number) => OverlayPoint;
  lines: GuidedLine[];
  onChange: (lines: GuidedLine[]) => void;
  onCommit: () => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function GuidedLines({ rect, toScreen, toImage, lines, onChange, onCommit }: GuidedLinesProps) {
  const screenToUV = React.useCallback(
    (sx: number, sy: number) => {
      const p = toImage(sx, sy);
      return { nx: clamp01(p.x), ny: clamp01(p.y) };
    },
    [toImage],
  );

  const svgRef = React.useRef<SVGSVGElement>(null);
  const dragRef = React.useRef<{
    lineIdx: number;
    endpoint: "p1" | "p2";
    origLine: GuidedLine;
  } | null>(null);

  const handleSize = 6;

  const getLocalCoords = React.useCallback(
    (e: ReactPointerEvent) => {
      const svg = svgRef.current;
      if (!svg) return { sx: 0, sy: 0 };
      const p = api.develop.framePoint(svg, e.clientX, e.clientY);
      return { sx: p.x, sy: p.y };
    },
    [],
  );

  const hitTest = React.useCallback(
    (sx: number, sy: number): { lineIdx: number; endpoint: "p1" | "p2" } | null => {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const p1 = toScreen(line.x1, line.y1);
        const p2 = toScreen(line.x2, line.y2);
        if (Math.hypot(sx - p1.x, sy - p1.y) < HIT) return { lineIdx: i, endpoint: "p1" };
        if (Math.hypot(sx - p2.x, sy - p2.y) < HIT) return { lineIdx: i, endpoint: "p2" };
      }
      return null;
    },
    [lines, toScreen],
  );

  const onPointerDown = React.useCallback(
    (e: ReactPointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);

      const svg = svgRef.current;
      if (!svg) return;
      const { x: sx, y: sy } = api.develop.framePoint(svg, e.clientX, e.clientY);
      const hit = hitTest(sx, sy);

      if (hit) {
        const line = lines[hit.lineIdx];
        dragRef.current = {
          lineIdx: hit.lineIdx,
          endpoint: hit.endpoint,
          origLine: { ...line },
        };
      } else {
        const uv = screenToUV(sx, sy);
        const newLine: GuidedLine = {
          x1: uv.nx,
          y1: uv.ny,
          x2: uv.nx,
          y2: uv.ny,
        };
        const newLines = [...lines, newLine];
        onChange(newLines);
        dragRef.current = {
          lineIdx: newLines.length - 1,
          endpoint: "p2",
          origLine: newLine,
        };
      }
    },
    [lines, screenToUV, hitTest, onChange],
  );

  const onPointerMove = React.useCallback(
    (e: ReactPointerEvent) => {
      if (!dragRef.current) return;
      e.preventDefault();

      const { lineIdx, endpoint } = dragRef.current;
      const { sx, sy } = getLocalCoords(e);
      const uv = screenToUV(sx, sy);
      const updated = [...lines];
      const line = { ...updated[lineIdx] };

      if (endpoint === "p1") {
        line.x1 = uv.nx;
        line.y1 = uv.ny;
      } else {
        line.x2 = uv.nx;
        line.y2 = uv.ny;
      }

      updated[lineIdx] = line;
      onChange(updated);
    },
    [lines, screenToUV, onChange, getLocalCoords],
  );

  const onPointerUp = React.useCallback(
    (e: ReactPointerEvent) => {
      if (!dragRef.current) return;
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);

      const { lineIdx } = dragRef.current;
      const line = lines[lineIdx];
      if (line) {
        const p1 = toScreen(line.x1, line.y1);
        const p2 = toScreen(line.x2, line.y2);
        const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (len < 10) {
          onChange(lines.filter((_, i) => i !== lineIdx));
        }
      }
      dragRef.current = null;
      onCommit();
    },
    [lines, toScreen, onChange, onCommit],
  );

  const removeLine = React.useCallback(
    (idx: number) => {
      onChange(lines.filter((_, i) => i !== idx));
      onCommit();
    },
    [lines, onChange, onCommit],
  );

  return (
    <svg
      ref={svgRef}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "all",
        cursor: resolveCursorCss("crosshair"),
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {lines.map((line, i) => {
        const p1 = toScreen(line.x1, line.y1);
        const p2 = toScreen(line.x2, line.y2);
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;

        return (
          <g key={i}>
            <line
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={LINE_COLOR}
              strokeWidth={2}
              strokeLinecap="round"
              style={{ pointerEvents: "none" }}
            />
            <circle
              cx={p1.x}
              cy={p1.y}
              r={handleSize}
              fill={HANDLE_COLOR}
              stroke="rgba(0,0,0,0.4)"
              strokeWidth={1.5}
              style={{ cursor: resolveCursorCss("pan"), pointerEvents: "all" }}
            />
            <circle
              cx={p2.x}
              cy={p2.y}
              r={handleSize}
              fill={HANDLE_COLOR}
              stroke="rgba(0,0,0,0.4)"
              strokeWidth={1.5}
              style={{ cursor: resolveCursorCss("pan"), pointerEvents: "all" }}
            />
            <g
              style={{ cursor: resolveCursorCss("pointer") }}
              onClick={(e) => {
                e.stopPropagation();
                removeLine(i);
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <circle
                cx={midX}
                cy={midY - 14}
                r={7}
                fill="rgba(0,0,0,0.6)"
                stroke="white"
                strokeWidth={0.5}
              />
              <text
                x={midX}
                y={midY - 10.5}
                textAnchor="middle"
                fill="white"
                fontSize={10}
                fontWeight={500}
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                ×
              </text>
            </g>
          </g>
        );
      })}

      {lines.length === 0 && (
        <text
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2}
          textAnchor="middle"
          fill="rgba(255,255,255,0.6)"
          fontSize={12}
          style={{ pointerEvents: "none", userSelect: "none" }}
        >
          Click and drag to draw guide lines
        </text>
      )}
    </svg>
  );
}
