import { compareDepth, depthOf, project } from "@occulis/board/iso";
import { type Drawable, drawPiece, fitPixelCanvas, terrainDrawables } from "@occulis/board/paint";
import { METRICS, look } from "@occulis/board/theme";
import { centerOffset, fitScale } from "../replay/replay.js";
import { type MenuPosition, menuPosition } from "./menu-board-model.js";

/**
 * Le plateau en fond du menu, dessiné une fois en Canvas 2D avec les primitives du rejeu et
 * du site (`@occulis/board/paint`) : le menu ne charge pas PixiJS. Image fixe, sans boucle
 * ni animation — c'est un décor, et rien n'y bouge tant que le joueur n'a pas choisi.
 *
 * Il se redessine quand son canevas change de taille et quand le thème change (attribut
 * `data-theme` de `<html>`, posé par `theme/theme-choice.ts`), puisque ses couleurs
 * viennent de `look()`.
 */

/** La marge autour du plateau, en pixels CSS. */
const PADDING = 24;

export function mountMenuBoard(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext("2d");
  if (context === null) return;
  const position = menuPosition();
  const base = {
    tileWidth: METRICS.tileWidth,
    tileHeight: METRICS.tileHeight,
    heightUnit: METRICS.heightUnit,
    pivot: { x: 0, y: 0 },
  };

  const draw = (): void => {
    const size = fitPixelCanvas(canvas);
    if (size === undefined) return;
    const scale = fitScale(position.board, base, size.width, size.height, PADDING);
    paint(context, position, { ...base, rotation: 0, scale }, size);
  };

  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
}

function paint(
  context: CanvasRenderingContext2D,
  position: MenuPosition,
  proj: Parameters<typeof project>[2],
  size: { readonly width: number; readonly height: number },
): void {
  const ratio = context.canvas.width / size.width;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, size.width, size.height);
  const offset = centerOffset(position.board, proj);
  context.translate(size.width / 2 + offset.x, size.height / 2 + offset.y);

  // Un seul ordre du peintre pour le relief et les pièces : une pièce derrière un relief
  // doit être recouverte par lui.
  const drawables: Drawable[] = terrainDrawables(context, position.board, proj, (key) =>
    position.visible.has(key),
  );
  for (const piece of position.pieces) {
    const height = position.board.heightAt(piece.coord) ?? 0;
    drawables.push({
      depth: { ...depthOf(piece.coord, height, proj), height: height + 0.5 },
      paint: () =>
        drawPiece(
          context,
          project(piece.coord, height, proj),
          piece,
          look().pieces.alphaVisible,
          proj,
        ),
    });
  }
  drawables.sort((a, b) => compareDepth(a.depth, b.depth));
  for (const drawable of drawables) drawable.paint();
}
