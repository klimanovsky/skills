/** Shapes of resume.json, theme JSON and market config. See references/resume-json.md. */

export type Contact = string | { text: string; url?: string };

export interface Role {
  title?: string;
  company?: string;
  dates?: string;
  header?: string;
  stack?: string;
  bullets?: string[];
  compact?: boolean;
  detail?: string;
}

export type Item = string | { label: string; text: string };

export interface Section {
  title: string;
  type?: "bullets" | "experience" | "paragraph";
  style?: string;
  items?: Item[];
  roles?: Role[];
  text?: string;
  trailer?: { label: string; text: string };
}

export interface Resume {
  name: string;
  headline?: string;
  contact?: Contact[];
  summary?: string | string[];
  sections?: Section[];
  meta?: { company?: string; keywords?: string[]; subject?: string };
}

export interface Style {
  font?: string;
  size?: number;
  bold?: boolean;
  color?: string;
  space_before?: number;
  space_after?: number;
  line_spacing?: number;
  separator?: string;
  detail_font?: string;
  space_before_group?: number;
}

export interface FontSource {
  /** Family name used in the DOCX and in the theme styles, e.g. "Open Sans Medium". */
  family: string;
  /** Google Fonts family to download, e.g. "Open Sans". */
  google: string;
  weight: number;
  bold_weight?: number;
}

export interface Theme {
  name: string;
  page: { size: "A4" | "LETTER"; margins_pt: { top: number; bottom: number; left: number; right: number } };
  colors: { text: string; link: string; muted?: string };
  styles: Record<string, Style>;
  bullet: { char: string; font?: string; left_indent_pt: number; hanging_pt: number };
  fit: {
    min_body_size: number;
    min_summary_size: number;
    max_font_reduction_pt: number;
    min_line_spacing: number;
    min_space_scale: number;
    min_any_size: number;
  };
  font_sources: FontSource[];
}

export interface Market {
  label: string;
  language: string;
  page_limit: number;
  paper: "A4" | "LETTER";
  sections: string[];
  photo: boolean;
  discouraged_pii: string[];
  notes: string;
  military_service?: string;
}

/** A fit level: how much to tighten (or loosen) the theme. */
export interface FitLevel {
  spaceScale: number;
  lineSpacingDelta: number;
  fontDelta: number;
}
