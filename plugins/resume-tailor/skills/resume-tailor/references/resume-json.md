# `resume.json` format (input to make-resume)

One JSON object. Strings may use `**bold**` for a run in the theme's label font.

```json
{
  "name": "Avery Sample",
  "headline": "Senior Backend Engineer  |  Python  |  Data Platforms",
  "contact": [
    "050-000-0000",
    {"text": "avery.sample@example.com", "url": "mailto:avery.sample@example.com"},
    {"text": "LinkedIn", "url": "https://www.linkedin.com/in/example"},
    {"text": "GitHub", "url": "https://github.com/example"}
  ],
  "summary": [
    "Backend engineer with 8 years ...",
    "Optional second paragraph-line, rendered as its own line without a gap."
  ],
  "sections": [
    {"title": "Skills", "type": "bullets", "items": [
      {"label": "Languages", "text": "Python, Go, SQL"},
      {"label": "Data", "text": "PostgreSQL, Kafka, Airflow"}
    ]},
    {"title": "Experience", "type": "experience", "roles": [
      {"title": "Senior Backend Engineer", "company": "Example Corp", "dates": "2021–2025",
       "stack": "Python, Kafka, AWS",
       "bullets": ["Built ...", "Cut ..."]},
      {"title": "Developer", "company": "Old Co", "dates": "2015–2017", "compact": true,
       "detail": "internal billing tools in Java"}
    ]},
    {"title": "Education and Languages", "type": "bullets", "style": "small",
     "items": ["B.Sc. in Computer Science, Example University"],
     "trailer": {"label": "Languages", "text": "Hebrew, English"}}
  ],
  "meta": {"company": "Target Co", "keywords": ["Python", "Kafka"]}
}
```

## Fields

- `summary`: string or list of strings (each a line/paragraph with no extra gap).
- `sections[].type`:
  - `bullets`: `items` are strings or `{label, text}` (label rendered in the label font,
    followed by ": ").
  - `experience`: `roles` with `title`, `company`, `dates` (header is
    "Title, Company, Dates", or set `header` to override), optional `stack` (shown after the
    role_stack separator), `bullets`. `compact: true` renders one line:
    header + separator + `detail`.
  - `paragraph`: `text`.
- `sections[].style`: theme style name for the items (`body` default, `small` for
  education-like sections).
- `sections[].trailer`: one `{label, text}` line after the section (e.g. Languages).
- `meta.company`, `meta.keywords`: go into the PDF/DOCX Subject and Keywords.

Section order is the array order. Headings are rendered exactly as `title`: use standard
names (Skills, Experience, Education) so ATS recognize them.
