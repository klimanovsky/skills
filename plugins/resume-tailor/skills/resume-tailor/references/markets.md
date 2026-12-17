# Market conventions

`assets/markets.json` holds the machine-readable version used by `check-resume --market`.

## Israel (default)

- English resume, even for Israeli companies; 1 page is the norm, also for seniors.
- A4 paper. Phone in local format (05X-XXXXXXX) or +972; email; LinkedIn; GitHub if useful;
  city is enough (no street address).
- Sections: Name, Title (headline), Summary, Skills, Experience, Education, Languages.
  Languages matter (Hebrew/English/Russian/... with level if not native).
- Military service: optional; include briefly if relevant (technological unit, officer
  role, leadership), otherwise omit.
- No photo, ID number, birth date, marital status or children. (Older Israeli CVs had them;
  modern hi-tech recruiting doesn't want them, and they invite bias.)
- Recruiters and ATS (Comeet, Greenhouse, Workday, Lever, SmartRecruiters) dominate;
  keep layout simple, single column.
- "Advantage" in a JD means nice-to-have.

## United States

- Letter paper. 1 page up to ~10 years of experience; 2 pages acceptable for senior roles
  (`--pages 2` if the candidate wants it).
- No photo, birth date, marital status, gender, nationality. City + state is enough.
- "Summary" may be omitted for juniors; keep it for experienced candidates.

## UK / EU

- Often called a CV; A4; up to 2 pages is normal.
- "Profile" instead of "Summary" is common.
- Photo customary in some countries (DACH) but not needed for tech roles; omit by default.
- Right-to-work status line can help when relocating (only if the candidate provides it).
