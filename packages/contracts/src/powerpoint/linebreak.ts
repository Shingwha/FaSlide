/**
 * PowerPoint 横向换行模型：完整可用宽度、空格规则、CJK 禁则与末尾标点悬挂。
 * 规则以本机 PowerPoint COM 实测为准（见 tests/unit/contracts/powerpoint.test.ts）：
 * - 按完整可用宽度换行，不做比例预留；恰好等于可用宽度的行不换行；
 * - 段落开头与硬换行后的前导空格计入内容；软换行点丢弃空格；行尾空格不影响对齐；
 * - 结束标点不能出现在行首，开始标点不能出现在行尾；
 * - 当前行已放下时，允许一个结束标点悬挂超出右边界；若其后仍紧跟结束标点，
 *   则把前一个非标点字符连同后续标点移到下一行。
 */

export type PowerPointBreakKind = "word" | "cjk" | "space" | "punctOpen" | "punctClose" | "break" | "atom";

export interface PowerPointWrapItem {
  width: number;
  kind: PowerPointBreakKind;
}

const FIT_EPSILON = 0.01;

function nextSignificant<T extends PowerPointWrapItem>(items: readonly T[], start: number): T | undefined {
  for (let i = start; i < items.length; i++) {
    const item = items[i]!;
    if (item.kind === "space") continue;
    if (item.kind === "break") return undefined;
    return item;
  }
  return undefined;
}

function sumWidth<T extends PowerPointWrapItem>(items: readonly T[]): number {
  let total = 0;
  for (const item of items) total += item.width;
  return total;
}

/** Break items into lines the way PowerPoint lays out a paragraph. */
export function wrapPowerPointLines<T extends PowerPointWrapItem>(items: readonly T[], availableWidth: number): T[][] {
  const lines: T[][] = [];
  const limit = Math.max(0, availableWidth);
  let line: T[] = [];
  let width = 0;
  const finishLine = (): void => {
    while (line.length && line[line.length - 1]!.kind === "space") line.pop();
    lines.push(line);
    line = [];
    width = 0;
  };
  let i = 0;
  while (i < items.length) {
    const item = items[i]!;
    if (item.kind === "break") {
      finishLine();
      i++;
      continue;
    }
    if (item.kind === "space") {
      let j = i;
      let spacesWidth = 0;
      while (j < items.length && items[j]!.kind === "space") {
        spacesWidth += items[j]!.width;
        j++;
      }
      if (line.length === 0) {
        // Leading spaces at paragraph start or after a hard break are content in PowerPoint.
        for (let k = i; k < j; k++) line.push(items[k]!);
        width += spacesWidth;
        i = j;
        continue;
      }
      const next = items[j];
      if (!next || next.kind === "break") {
        i = j;
        continue;
      }
      if (width + spacesWidth + next.width <= limit + FIT_EPSILON) {
        for (let k = i; k < j; k++) line.push(items[k]!);
        width += spacesWidth;
        i = j;
        continue;
      }
      // Break at whitespace; trailing spaces never affect alignment.
      finishLine();
      i = j;
      continue;
    }
    if (line.length === 0) {
      line.push(item);
      width += item.width;
      i++;
      continue;
    }
    if (width + item.width <= limit + FIT_EPSILON) {
      line.push(item);
      width += item.width;
      i++;
      continue;
    }
    if (item.kind === "punctClose") {
      const next = nextSignificant(items, i + 1);
      if (!next || next.kind !== "punctClose") {
        // One trailing closing punctuation may hang past the right margin.
        line.push(item);
        width += item.width;
        i++;
        continue;
      }
      // Two closing punctuation cannot be split across the line start; carry the preceding
      // non-punctuation item down with them.
      let moveFrom = -1;
      for (let k = line.length - 1; k >= 0; k--) {
        if (line[k]!.kind !== "punctClose") {
          moveFrom = k;
          break;
        }
      }
      if (moveFrom <= 0) {
        line.push(item);
        width += item.width;
        i++;
        continue;
      }
      const carry = line.splice(moveFrom);
      finishLine();
      line = carry;
      width = sumWidth(carry);
      continue;
    }
    if (item.kind === "punctOpen") {
      finishLine();
      line = [item];
      width = item.width;
      i++;
      continue;
    }
    // Word/CJK/atom: opening punctuation cannot end a line; carry it to the next line.
    if (line.length > 1 && line[line.length - 1]!.kind === "punctOpen") {
      const carry = line.pop()!;
      width -= carry.width;
      finishLine();
      line = [carry];
      width = carry.width;
      continue;
    }
    if (line.length === 1 && line[0]!.kind === "punctOpen") {
      // Keep an opening punctuation with the character that follows it even if it overflows.
      line.push(item);
      width += item.width;
      i++;
      continue;
    }
    finishLine();
    line = [item];
    width = item.width;
    i++;
  }
  finishLine();
  return lines;
}
