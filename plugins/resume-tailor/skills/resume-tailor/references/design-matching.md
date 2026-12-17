# Keeping the candidate's design

The tailored resume should look like the candidate's own resume with different words.

## Theme files

`assets/themes/*.json` describe a design: page size and margins, a style per role
(`name`, `headline`, `contact`, `summary`, `section_heading`, `body`, `label`,
`role_header`, `role_stack`, `compact_role`, `small`), bullet glyph and indents, colors, the
limits for auto-fit, and where to download the fonts.

`classic-serif.json`: Merriweather (name 22pt SemiBold, headings 13pt Medium) + Open
Sans (headline 12 Bold, summary 11.5 Medium, body 11, role header 11.5 SemiBold, stack 10.5,
contact and education 10), black text, Google-Docs-blue links (#1155CC), A4, ~0.5" margins.

## Matching another resume

1. `node scripts/dist/inspect-resume.mjs original.pdf` (or .docx, which is more exact).
2. Copy a theme to `assets/themes/<candidate>-theme.json` (or the work folder).
3. Map `styles` entries to roles by position and samples:
   - first, largest → `name`; next line → `headline`; line with email/phone → `contact`;
   - first paragraph → `summary`; short repeated lines ("Experience", "Skills") →
     `section_heading`; "Title, Company, Dates" lines → `role_header`; the most frequent
     style → `body`; bold "Label:" fragments → `label`.
   - A font named like "Open Sans Bold" = family "Open Sans" with `"bold": true`.
     Weights such as Medium/SemiBold are separate families ("Open Sans SemiBold").
4. Margins: for a PDF use `page.text_box_pt` (slightly larger than the real margins); for a
   DOCX use `page.margins_pt` directly. Keep the page size.
5. Colors: copy hex values (`color`, `link_color`).
6. Fonts: if they're Google Fonts, add them to `font_sources` (`google` family + `weight`); `install-fonts` and the builder fetch them
   (this needs access to fonts.googleapis.com and fonts.gstatic.com).
   The builder looks for files named `<FamilyWithoutSpaces>-Regular.ttf` / `-Bold.ttf` first in the
   skill's `assets/fonts`, then in the font cache (`~/.cache/resume-tailor/fonts`, or
   `$RESUME_TAILOR_FONT_DIR`), and only then downloads. For a font that isn't on Google Fonts, or when
   there is no network, put its TTF/OTF files into the cache under those names.
   If they're commercial (Calibri, Helvetica Neue) and you don't have the files, pick
   the closest free metric-compatible font (Carlito for Calibri, Liberation Sans for
   Arial/Helvetica, Liberation Serif for Times) and tell the candidate the DOCX will show
   the original font on machines that have it.
7. Build, then compare the preview PNG with the original side by side. Iterate on spacing
   until headings, indents and line rhythm match.

## What the builder doesn't do (on purpose)

Two columns, sidebars, tables, icons, skill bars, photos, text boxes. These break ATS
parsing. If the original uses them, explain this and offer the single-column version that
keeps the fonts and colors.

## When the candidate only has a DOCX they love

An alternative is editing their DOCX directly (keeping every style) with a docx-editing
tool, then exporting with LibreOffice and fixing the Title with `set-pdf-metadata`. Run
`check-resume` on the result the same way.
