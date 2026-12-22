# Tailoring rules

How to change the content. The goal: a recruiter who spends 10 seconds sees "this person
has done exactly this job", and every word survives a technical interview.

## Contents
1. Headline
2. Summary
3. Skills
4. Experience bullets
5. Keyword placement
6. What to cut
7. Typography and style

## 1. Headline

One line under the name: role + 2–3 themes, separated the way the original separates
them (e.g. `  |  `). Mirror the JD's title if it's truthful for the candidate's level.

- Original: `Senior Software Engineer | Python | Web Services`
- For a logistics backend JD: `Senior Backend Engineer | Python | Logistics | Web Services`
- Don't upgrade seniority (Senior → Staff, Engineer → Architect) unless a source shows it.

## 2. Summary (2–4 lines)

The most rewritten part. Formula, in this order:

1. Identity + years + kind of systems: "Backend engineer with 9 years building
   high-throughput Java services for fintech."
2. Two or three proof points the JD cares about, with the strongest real number.
3. Optional: how they work (ownership, on-call, mentoring, AI-assisted delivery) if the JD
   values it.

Use the JD's key terms naturally. First person without "I" at every sentence is fine;
keep the original's voice if it used "I". Avoid adjectives that prove nothing
("passionate", "dynamic", "results-oriented", "rockstar").

## 3. Skills

- Reorder groups so the JD's must-haves are in the first one or two lines.
- Rename group labels to the JD's vocabulary when accurate ("Cloud and CI/CD" → "Cloud &
  DevOps" for a DevOps-heavy JD).
- Inside a group, JD-relevant items first. Drop items that are irrelevant and outdated
  if space is needed.
- Skills that only older roles support go here, not into recent roles.
- Use the JD's spelling; add the alternate once if helpful: "Kubernetes (K8s)".

## 4. Experience bullets

Shape: **action verb → what, with which technology → measurable result or scope.**

- Weak: "Worked on the route planner."
- Strong: "Rewrote the delivery route planner in Rust with a Redis cache, cutting average
  planning time from 90 to 12 seconds across 35 warehouses."

Rules:
- Edit surgically. Keep the candidate's facts and most of their wording; reorder by
  relevance; rephrase the top 2–3 bullets per role for this JD.
- One idea per bullet; 1–2 lines each; avoid a last line with one or two words.
- Numbers only from sources. No number? Write a strong bullet without one, and ask.
  Acceptable non-numeric results: scope ("across all EU warehouses" if sourced), outcome
  ("became the default for new services"), quality ("no data loss").
- Strong verbs, varied: Built, Designed, Led, Cut, Scaled, Migrated, Automated, Owned,
  Introduced, Replaced, Mentored. Past tense for past roles; present or past for the
  current role, consistently.
- Team credit honestly: "With the team, built ...", "Co-owned ...". Don't turn "contributed"
  into "led".

## 5. Keyword placement

- Collect JD keywords (technologies, domains, practices) with `scan-jd`.
- For each, check the fact inventory: which role used it?
  - Used in one of the **two most recent roles** → put it in that role (bullet or stack tail).
    Spread keywords across both roles; don't pile everything into the latest one.
  - Used **only in an older role** → Skills section and/or that older role's line. Do not
    move it into a recent role.
  - **Not in any source** → it's a gap. It goes into the gap analysis, never the resume.
- Each keyword appears where it's useful: typically Summary or Skills, plus one role.
  Three or more mentions of the same word need a reason.
- Role header tails (`| Java, Go, K8s, AWS`) may surface JD-relevant stack items the role
  truly used.

## 6. What to cut when it doesn't fit

In this order: duplicate information; bullets irrelevant to this JD; old roles' detail
(collapse to one line); weaker bullets of recent roles; less relevant skills; education
detail (keep degree + school). Never cut contact details, the most recent role's top
bullets, or anything the JD's must-haves rely on.

## 7. Typography and style

- En dash for ranges (2016–2024), em dash with spaces or a separator consistently in
  one-line roles.
- Consistent date format everywhere. Consistent terminal punctuation in bullets (all with
  periods or none).
- `~` for approximations from the source ("~35%"); don't add `~` to make a guess look safe.
- No orphan headings at the page bottom; no single-word last lines when a shorter
  rephrase exists.
- Leave some air. A full page with sensible gaps reads faster than a crammed one.
