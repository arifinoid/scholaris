# PRD — Scholaris

Version 0.2 · 2026-12-13 · Status: draft (pending validation)
## 1. Problem

Information about fully-funded scholarships abroad is scattered across social media, group chats, and each provider's own website. The consequences:

- Deadlines are missed because there is no central reminder.
- Required documents and eligibility are unclear, inconsistent, or outdated.
- There is no place to track the status of applications in flight.
- Information in circulation often has no clear official source.

The core problem is not a lack of information, but **fragmented, unverifiable information that is hard to act on**.

## 2. Goal

One app that covers the end-to-end flow:

**discover scholarships → understand how to apply and which documents are needed → track personal applications → get deadline alerts**

## 3. Non-goals (v1)

- Not a scholarship provider or funder.
- No payments inside the app.
- Does not fill or submit official forms on behalf of the user.
- Does not include domestic or partial-funding scholarships in the early phase.
- Does not guarantee 100% accuracy of third-party data (managed through attribution + verification).

## 4. Users

| Role | Description | Main need |
|---|---|---|
| Guest | Undergraduate/graduate students, fresh grads (18–27) | Browse and filter scholarships without login |
| Registered user | Someone actively applying | Save, track status, document checklist, alerts |
| Admin / curator | Small team | CRUD scholarships, verify scraped data, flag stale items |

## 5. Scope (MoSCoW)

### Must (MVP)
1. **Directory** — list with filters: country, level, provider, status (open/closed), deadline.
2. **Detail page** — how to apply, required documents, registration steps, timeline (open → deadline → result), official source link and name.
3. **Auth** — email/password + Google OAuth.
4. **Tracker** — save a scholarship, application status (researching → documents → ready → submitted → interview → accepted/rejected), notes.
5. **Document checklist** — mark each document (missing/draft/ready/uploaded), upload files, view progress.
6. **Reminders** — in-app + email; web push where supported. Rules H-30 / H-7 / H-1.
7. **Admin/curation panel** — CRUD scholarships, documents, steps, timeline; flag stale data; view scrape results.
8. **i18n** — ID + EN across the UI.
9. **Auto-scrape** official sites with health checks and stale-data flags.

### Should
- Native push notifications (Android/iOS).
- Bookmarks / favorites and sharing.
- User correction reports (with moderation).
- Full-text search.

### Could
- Telegram/WhatsApp reminder bot.
- Statistics dashboard (open count, popular countries).
- AI-assisted document completeness check.
- Community / comments.

### Won't (near term)
- Automatic submission of applications.
- Payments.
- Domestic / partial scholarships.

## 6. User Stories (selected)

- As a guest, I can view and filter the scholarship list without logging in.
- As a user, I can save a scholarship to my tracker and update its status.
- As a user, I can mark each document as ready and see overall progress.
- As a user, I want H-30, H-7, and H-1 alerts by email/push.
- As an admin, I can add a scholarship and mark inconsistent scrape results.
- As a user, I can report incorrect information for an admin to review.

## 7. Success Metrics

| Metric | Target |
|---|---|
| Deadline accuracy (vs official source) | ≥ 95% |
| Active scholarships listed at launch | ≥ 30 |
| Saved applications per active user | ≥ 2 |
| Email reminder open rate | ≥ 25% |
| Scraper uptime per source | ≥ 90% |
| Time to add a scholarship (admin) | ≤ 15 minutes |

## 8. Risks

| Risk | Mitigation |
|---|---|
| Official sites change layout | Isolated per-source scraper + health check + stale flag + manual curation fallback |
| Wrong deadline | Mandatory source attribution + report button + admin verification |
| Many sources, rising maintenance | Prioritize sources by popularity; plugin-like architecture |
| User growth vs moderation | Correction reports + moderation queue |
| Reminders not delivered | Multi-channel (email + push + in-app), retry + logs |

## 9. Open Questions

- Monetization model (ads/affiliate/premium) — outside MVP.
- Whether community submissions enter MVP or a later phase.
- Per-user document storage limit.
