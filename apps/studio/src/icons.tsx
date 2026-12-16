import type { ReactElement, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "name"> & { name: IconName; size?: number };
export type IconName =
  | "arrow-right"
  | "arrow-up-right"
  | "play"
  | "export"
  | "refresh"
  | "chevron-left"
  | "chevron-right"
  | "panel-left"
  | "panel-right"
  | "alert"
  | "check"
  | "info"
  | "search"
  | "x"
  | "expand"
  | "collapse"
  | "code"
  | "layers"
  | "monitor"
  | "file"
  | "spark"
  | "plus"
  | "undo"
  | "redo"
  | "trash"
  | "copy"
  | "type"
  | "square";

const paths: Record<IconName, ReactElement> = {
  "arrow-right": <><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>,
  "arrow-up-right": <><path d="M7 17L17 7" /><path d="M8 7h9v9" /></>,
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  export: <><path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><path d="M5 14v5h14v-5" /></>,
  refresh: <><path d="M20 11a8 8 0 10-2.3 6.3" /><path d="M20 4v7h-7" /></>,
  "chevron-left": <path d="M14.5 6l-6 6 6 6" />,
  "chevron-right": <path d="M9.5 6l6 6-6 6" />,
  "panel-left": <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></>,
  "panel-right": <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M15 4v16" /></>,
  alert: <><path d="M12 3.5l9.5 16.5h-19z" /><path d="M12 9v5" /><circle cx="12" cy="17" r=".6" fill="currentColor" /></>,
  check: <><path d="M4.5 12.5l4.5 4.5L19.5 6.5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6" /><circle cx="12" cy="7.5" r=".7" fill="currentColor" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></>,
  x: <><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>,
  expand: <><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" /></>,
  collapse: <><path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5" /></>,
  code: <><path d="M8 7l-5 5 5 5" /><path d="M16 7l5 5-5 5" /><path d="M13.5 4l-3 16" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 12l9 5 9-5" /><path d="M3 16l9 5 9-5" /></>,
  monitor: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></>,
  file: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5" /></>,
  spark: <path d="M12 3l1.8 5.7L19.5 10l-5.7 1.8L12 17.5l-1.8-5.7L4.5 10l5.7-1.3z" />,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  undo: <><path d="M9 7L4 12l5 5" /><path d="M4 12h10a6 6 0 016 6" /></>,
  redo: <><path d="M15 7l5 5-5 5" /><path d="M20 12H10a6 6 0 00-6 6" /></>,
  trash: <><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7l1 13h9l1-13" /><path d="M10 11v5M14 11v5" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" /></>,
  type: <><path d="M5 6V4h14v2" /><path d="M12 4v16" /><path d="M8 20h8" /></>,
  square: <rect x="4" y="4" width="16" height="16" rx="3" />,
};

export function Icon({ name, size = 18, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
