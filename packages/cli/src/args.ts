/** Small shared option parser for CLI subcommands. */

export type FlagType = "string" | "number" | "pages" | "boolean";

export interface FlagSpec {
  readonly flag: string;
  readonly alias?: string;
  readonly type: FlagType;
}

export interface ParsedCommandArgs {
  positionals: string[];
  strings: Record<string, string>;
  numbers: Record<string, number>;
  pages: Record<string, number[]>;
  booleans: Record<string, boolean>;
}

export function parseCommandArgs(
  args: readonly string[],
  specs: readonly FlagSpec[],
  maxPositionals = 1,
): ParsedCommandArgs {
  const parsed: ParsedCommandArgs = { positionals: [], strings: {}, numbers: {}, pages: {}, booleans: {} };
  const findSpec = (name: string): FlagSpec | undefined =>
    specs.find((spec) => spec.flag === name || spec.alias === name);

  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!;
    if (arg.startsWith("-") && arg !== "-") {
      const equals = arg.indexOf("=");
      const name = equals >= 0 ? arg.slice(0, equals) : arg;
      const inline = equals >= 0 ? arg.slice(equals + 1) : undefined;
      const spec = findSpec(name);
      if (!spec) throw new Error(`Unknown option: ${name}`);
      if (spec.type === "boolean") {
        if (inline !== undefined) throw new Error(`${name} does not take a value`);
        parsed.booleans[spec.flag] = true;
        continue;
      }
      let value: string | undefined = inline;
      if (value === undefined) {
        index++;
        value = args[index];
        if (value === undefined) throw new Error(`${name} requires a value`);
      }
      if (spec.type === "string") {
        parsed.strings[spec.flag] = value;
      } else if (spec.type === "number") {
        const number = Number(value);
        if (!Number.isFinite(number) || number <= 0) throw new Error(`${name} expects a positive number`);
        parsed.numbers[spec.flag] = number;
      } else {
        const pages = value.split(",").map((part) => Number(part.trim()));
        if (pages.some((page) => !Number.isInteger(page) || page < 1)) {
          throw new Error(`${name} expects comma-separated page numbers starting at 1, e.g. --pages 1,3`);
        }
        parsed.pages[spec.flag] = pages;
      }
      continue;
    }
    parsed.positionals.push(arg);
    if (parsed.positionals.length > maxPositionals) throw new Error(`Unexpected argument: ${arg}`);
  }
  return parsed;
}
