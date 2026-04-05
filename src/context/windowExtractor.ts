import { ExtractedWindow } from "../types";

function splitLines(text: string): string[] {
  return text.split("\n");
}

export function extractWindowFromText(
  text: string,
  filePath: string,
  cursorLine: number,
  cursorCharacter: number,
  radius = 10,
): ExtractedWindow {
  const lines = splitLines(text);
  const safeCursorLine = Math.min(Math.max(cursorLine, 0), Math.max(lines.length - 1, 0));
  const startLine = Math.max(0, safeCursorLine - radius);
  const endLine = Math.min(lines.length - 1, safeCursorLine + radius);

  return {
    filePath,
    startLine,
    endLine,
    cursorLine: safeCursorLine,
    cursorCharacter: Math.max(cursorCharacter, 0),
    text: lines.slice(startLine, endLine + 1).join("\n"),
  };
}

export function absoluteToWindowOffset(window: ExtractedWindow): number {
  const relativeLine = window.cursorLine - window.startLine;
  const lines = window.text.split("\n");
  let offset = 0;

  for (let index = 0; index < relativeLine; index += 1) {
    offset += lines[index]?.length ?? 0;
    offset += 1;
  }

  const currentLineLength = lines[relativeLine]?.length ?? 0;
  return offset + Math.min(window.cursorCharacter, currentLineLength);
}
