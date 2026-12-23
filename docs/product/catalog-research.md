# Catalog Research — Scholaris Seed Scholarships

Version 0.2 · 2026-12-23 · Status: research draft, partly superseded by the M3-2 re-verification
Scope: the 18 fully-funded overseas scholarships in `data/scholarships.seed.json`
(the catalog has since grown to 33 rows; the new rows were researched separately
during M3-2).
Method: direct WebFetch of official provider sites plus a prior competitor scan. WebSearch and the Wayback Machine were unavailable/blocked in this environment (see "Environment limitations" below), so claims that could not be checked against an official page are marked **unverified** rather than guessed.

> **Read this first.** Before publishing the catalog (M3-2), every row that
> carried a deadline was re-checked against its live official page instead of
> trusting the 2026-12-13 draft. Four conclusions below are superseded — see
> **Corrections from the M3-2 re-verification**. Where this draft and
> `data/scholarships.seed.json` disagree, the seed file is the published truth.

## Verification legend

- **Verified** — the official source was fetched in this session and states the fact.
- **Partial** — the official source was reached, but the specific field (deadline, documents, benefits) is not published on the page or could not be reached.
- **Unverified** — the official source could not be reached, or the fact is not published by any official page found. Do not ship this field as fact.

## Environment limitations (read before using this doc)

- `WebSearch` returned model-generated, non-live answers for most queries in this session; it was not used as a source.
- DuckDuckGo (`duckduckgo.com`, `html.duckduckgo.com`) returned a bot-verification challenge; unusable.
- `web.archive.org` refused fetches ("unable to fetch from web.archive.org").
- Several official domains did not resolve or blocked fetches from this environment: `scholarships.mae.ro`, `www.mae.ro` (timeouts), `worldinserbia.gov.rs`, `bolashak.gov.kz` (socket hang up), `studyiniraq.scrdiraq.gov.iq`, `abukhary.org.my`, `www.teto.or.id`, `www.manaakinz.org`, `scholarship.mfa.gov.ro`, `www.scholarship.gov.az`. These rows are marked unverified.
- Some official pages are JavaScript-only (GKS notice board) or bot-protected (`rs.gov.ru`), so detail could not be extracted even though the domain is official.
- Official pages sometimes show a past cycle (e.g., Stipendium Hungaricum's apply page still lists a January 2026 date). Where the cycle is ambiguous, it is flagged.

## Corrections from the M3-2 re-verification (2026-12-23)

Each row below was re-checked against its live official page on 2026-12-23 before
being published. The published values live in `data/scholarships.seed.json` and
`data/scholarship-details.seed.json`.

| Row | This draft said | Re-verified | Evidence |
|---|---|---|---|
| `stipendium-hungaricum` | 2026-01-15, with a cycle caveat | **`open`, deadline 2027-02-01** | The whole `stipendiumhungaricum.hu` domain now redirects to `https://apply.stipendiumhungaricum.hu`, whose homepage announces "Application Deadline Extended to 1 February 2027" for the 2027/2028 academic year (posted 22 Dec 2026), 2 p.m. CET. The old `/apply/` path returns **404**. |
| `turkiye-burslari` | Jan 10 – Feb 20, year not stated | **`closed`, deadline 2026-02-20** | Those calendar dates belong to the 2026 cycle, which has passed; no 2027 cycle is published yet, so the honest state is `closed` with the last published deadline. |
| `gks-undergraduate` | deadline unknown | **`closed`, deadline 2026-09-30** | The official 2027 GKS-U guideline PDF states "Application Period: September 15, 2026 (Tue.), 11:00 – September 30, 2026 (Wed.), 18:00". That cycle has passed. |
| `manaaki-new-zealand` | deadline unknown (partial) | **`open`, deadline 2027-03-31** | The official page states the 2027 tertiary intake "will open on 1 March 2027 and close on 31 March 2027". |
| `australia-awards` | opens 1 Feb 2027, closes 28 Apr 2027 | **`open`, deadline 2027-04-28** (unchanged) | Re-checked; still the current cycle for study commencing in Australia in 2028. |

Two consequences worth recording:

- **The Stipendium Hungaricum scraper target is dead.** The adapter's `BaseURL()`
  is `https://stipendiumhungaricum.hu/apply/`, which now returns 404, and the
  portal's call documents are served as PDFs rather than HTML. The adapter needs
  a rewrite for the DreamApply portal; it is scheduled for M3-3. Until then the
  source will scrape-fail and page the admins.
- **Deadlines are a snapshot, not a property.** Three of the four corrections
  above are the same schemes whose cycle rolled over. `verified_at` records when
  a human last checked; it is not a guarantee that the date is still current.

## Seed-data baseline

All 18 seed rows shipped with `deadline_at: null`, `url: null`, `source_name: null`. The seed `_note` says these "need product research (deadline, URL, benefits)" and that status is `draft` until verified. This doc fills what could be verified and records what remains unknown. **No seed row is launch-ready on deadline alone**: only 5 of 18 have a deadline that is verified or close to verified (Stipendium Hungaricum, Türkiye Burslari, Australia Awards, Qatar University, Manaaki NZ partial). The rest are unknown.

## Summary table

| # | Slug | Official source | Deadline | Verification |
|---|------|-----------------|----------|--------------|
| 1 | `gks-undergraduate` | https://www.studyinkorea.go.kr/ (2027 GKS-U guideline PDF) | **2026-09-30** (2027 cycle closed) | Verified |
| 2 | `rgs-rusia` | https://education-in-russia.com/ ; https://rs.gov.ru/en/ | Unknown | Unverified |
| 3 | `stipendium-hungaricum` | https://apply.stipendiumhungaricum.hu (portal) | **2027-02-01** (2027/28 call, extended) | Verified |
| 4 | `brunei-dgss` | https://www.moe.gov.bn/ ; 2027/2028 notice post (2026-10-17) | Unknown | Partial |
| 5 | `turkiye-burslari` | https://www.turkiyeburslari.gov.tr/calendar | **2026-02-20** (2026 cycle closed) | Verified |
| 6 | `taiwan-scholarship` | https://english.moe.gov.tw/cp-24-16833-23C09-1.html | Unknown (varies by ROC mission) | Partial |
| 7 | `gks-graduate` | https://www.studyinkorea.go.kr/ | Unknown (no 2027 GKS-G notice found) | Partial |
| 8 | `uzbekistan-campus` | None found | Unknown | Unverified |
| 9 | `romania-mfa` | https://www.mae.ro/en ; https://scholarships.mae.ro | Unknown | Unverified |
| 10 | `azerbaijan-heydar-aliyev` | https://www.edu.gov.az/en ; https://heydar-aliyev-foundation.org/en | Unknown | Unverified |
| 11 | `australia-awards` | https://australiaawardsindonesia.org/content/31/12/important-dates | 1 Feb 2027 – 28 Apr 2027, 11:00 WIB | Verified |
| 12 | `qatar-university` | https://www.qu.edu.qa/ar/students/admission/scholarships | 11 Oct 2026 – 11 Nov 2026 (Spring 2027) | Verified |
| 13 | `manaaki-new-zealand` | https://www.nzscholarships.govt.nz/international-tertiary-students/ | **2027-03-31** (2027 tertiary intake) | Verified |
| 14 | `kazakhstan-government` | https://bolashak.gov.kz/ ; https://www.gov.kz/memleket/entities/mon | Unknown | Unverified |
| 15 | `malaysia-mis-abukhary` | https://www.mohe.gov.my/en/services/scholarships ; https://biasiswa.mohe.gov.my/INTER/ | MIS 2026/2027 closed; next cycle unknown | Partial |
| 16 | `study-in-iraq` | https://mohesr.gov.iq/ ; https://studyiniraq.scrdiraq.gov.iq/En | Unknown | Unverified |
| 17 | `romania-arice` | https://arice.ro/ | Unknown | Unverified |
| 18 | `world-in-serbia` | https://worldinserbia.gov.rs/ | Unknown | Unverified |

---

## 1. `gks-undergraduate` — Global Korea Scholarship, Undergraduate (GKS-U)

- **Official source:** https://www.studyinkorea.go.kr/ (NIIED / Study in Korea). GKS notice board: https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?boardSort=3
- **Deadline:** **Unknown.** The notice board lists "2027 Global Korea Scholarship for Undergraduate Degrees" (notice #88, posted 2026-09-09) and "2027 GKS Undergraduate Program – University Track" (notice #90, posted 2026-09-23), but the list page shows posting dates only; the notice detail links are JavaScript triggers, so the application period could not be extracted. ([notice board](https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?boardSort=3))
- **Eligibility highlights:** Foreign nationals admitted to an undergraduate degree in Korea; two tracks exist — Embassy Track (apply via the Korean embassy in the applicant's country) and University Track (apply via a Korean university). Specific nationality quotas, age limits, and academic thresholds were not verifiable from the fetched page. ([notice board](https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?boardSort=3))
- **Required documents:** **Unverified** for the 2027 cycle (the notice detail could not be opened).
- **Funding coverage:** **Unverified** from the fetched page. GKS is commonly described as covering airfare, tuition, a monthly stipend, Korean language training, and insurance, but no official page reviewed here states the 2027 package.
- **Application steps:** Apply through the Korean embassy (Embassy Track) or directly to a Korean university (University Track); selection runs in rounds. The board shows a "2nd Round Result" for the 2027 undergraduate program, confirming a multi-round selection. ([notice board](https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?boardSort=3))
- **Seed gap filled:** `url` → official portal URL; `source_name` → "NIIED / Study in Korea". `deadline_at` remains null (unknown).
- **Status:** Partial.

## 2. `rgs-rusia` — RGS, Russia Grant Scholarship

- **Official source:** https://education-in-russia.com/ (the Russian government scholarship portal) and https://rs.gov.ru/en/ (Rossotrudnichestvo, the agency that administers the government quota). Neither could be fetched from this environment: `education-in-russia.com` returned "unable to verify the first certificate", and `rs.gov.ru` returned a browser-verification page. ([education-in-russia.com](https://education-in-russia.com/), [rs.gov.ru](https://rs.gov.ru/en/))
- **Deadline:** **Unknown / unverified.**
- **Eligibility highlights:** **Unverified.** The program is generally described as the Russian government quota for foreign citizens, but no official page was reachable to confirm level, nationality, or age rules.
- **Required documents:** **Unverified.**
- **Funding coverage:** **Unverified.** The quota is commonly described as covering tuition, a monthly stipend, and dormitory accommodation, but this is not confirmed by an official page here.
- **Application steps:** **Unverified.**
- **Seed gap filled:** none. `url` could be set to the official portal URL, but `deadline_at` and `source_name` remain unverified.
- **Status:** Unverified.

## 3. `stipendium-hungaricum` — Stipendium Hungaricum

- **Official source:** https://stipendiumhungaricum.hu/apply/ (call page) and https://stipendiumhungaricum.hu/ (homepage).
- **Deadline:** **2026-01-15** for "Submitting application: to TPF and to Sending partner". ([apply page](https://stipendiumhungaricum.hu/apply/)). Caveat: the homepage states "Call for Applications for the 2027/28 academic year is now available" and that the 2026/27 cycle is closed, while the apply-page timeline table lists 2026-01-15. The date appears to be from the 2026/27 call; the current-cycle deadline should be re-checked on the portal before publishing. ([homepage](https://stipendiumhungaricum.hu/))
- **Eligibility highlights:** Applicants must be from a country/region with a valid educational cooperation agreement with Hungary (some countries are ineligible because no agreement exists). Levels: BA/BSC, MA/MSC, Doctoral, plus art and partial-studies tracks. **Nomination by the Sending Partner is mandatory** — "only the nominated applicants can proceed". ([apply page](https://stipendiumhungaricum.hu/apply/))
- **Required documents:** Statement for Application + signed Privacy Notice; medical certificate (mandatory template); passport copy, or national ID plus a signed declaration if the passport is not yet held; language and school certificates (may sometimes be submitted after the deadline per Call §3.3); programme-specific document sets for BA/MA/OTM, PhD, or art applicants; supervisor statement for certain doctoral programmes. ([apply page](https://stipendiumhungaricum.hu/apply/))
- **Funding coverage:** Monthly stipend plus accommodation contribution ("living and housing allowance"); free compulsory Hungarian-as-a-foreign-language course for full-time BA/MA/OTM students. Exact amounts are not stated on the page. ([apply page](https://stipendiumhungaricum.hu/apply/))
- **Application steps:** (1) register and submit via the Tempus Public Foundation online system; (2) upload documents; (3) apply separately to the Sending Partner authority; (4) obtain nomination; (5) pass technical check; (6) institutional admission exams (Mar–May); (7) results notification; (8) visa; (9) arrival. ([apply page](https://stipendiumhungaricum.hu/apply/))
- **Seed gap filled:** `url`, `source_name` → "Tempus Public Foundation / Hungarian Government"; `deadline_at` → 2026-01-15 (with cycle caveat).
- **Status:** Verified (deadline cycle caveat).

## 4. `brunei-dgss` — Brunei Darussalam Government Scholarship (BDGS)

- **Official source:** https://www.moe.gov.bn/ (Ministry of Education, Brunei). The homepage lists a notice titled "Government Scholarship Scheme (General) for Academic Session 2027/2028" dated 2026-10-17 at `https://www.moe.gov.bn/blog/2026/10/17/surat-pemberitahuan-ministry-of-education-for-his-majesty-the-sultan-and-yang-di-pertuan-negara-brunei-darussalams-governments-scholarship-scheme-general-for-the-academic-session-2027-2028/` (the post itself returned 404 on direct fetch, so its contents were not read). ([MOE homepage](https://www.moe.gov.bn/))
- **Deadline:** **Unknown.**
- **Eligibility highlights:** **Unverified.**
- **Required documents:** **Unverified.**
- **Funding coverage:** **Unverified.**
- **Application steps:** **Unverified.** A related HECAS admission window (January 2027 intake, academic session 2026/2027) ran 18 Aug 2026 9:00 am – 9 Sep 2026 3:00 pm for UNISSA and Politeknik Brunei; this is an admissions proxy, **not** evidence of BDGS dates. ([HECAS notice](https://www.moe.gov.bn/blog/2026/08/17/announcement-on-hecas-application-for-january-2027-intake-for-academic-session-2026-2027-to-public-higher-education-institutions/))
- **Seed gap filled:** `url` → MOE homepage; `source_name` → "Ministry of Education, Brunei Darussalam". `deadline_at` remains null.
- **Status:** Partial (official notice URL confirmed via the MOE listing; content unverified).

## 5. `turkiye-burslari` — Türkiye Burslari (YTB / TDV / Ibn Haldun)

- **Official source:** https://www.turkiyeburslari.gov.tr/ and the application calendar at https://www.turkiyeburslari.gov.tr/calendar.
- **Deadline:** **General application period: January 10 – February 20.** The calendar also lists the Success Scholarship (October–November) and the Research Scholarship in four periods (Jan–Mar, Apr–Jun, Jul–Sep, Oct–Dec). The calendar does not state the year; the homepage promotes the 2026 cycle. ([calendar](https://www.turkiyeburslari.gov.tr/calendar), [homepage](https://www.turkiyeburslari.gov.tr/))
- **Eligibility highlights:** Open to international students for "associate, bachelor's, master's, PhD and research degrees"; selection is competitive and merit-based with emphasis on academic excellence. ([homepage](https://www.turkiyeburslari.gov.tr/))
- **Required documents:** Not enumerated on the homepage; it links to an "Application in 5 Steps" guide. **Unverified** for the current cycle. ([homepage](https://www.turkiyeburslari.gov.tr/))
- **Funding coverage:** The homepage lists coverage categories — Monthly Stipend, Accommodation, Health Insurance, Flight Ticket, Language Course — with actual coverage varying by program. ([homepage](https://www.turkiyeburslari.gov.tr/))
- **Application steps:** "Applications are received online through the online application system, free of charge." ([homepage](https://www.turkiyeburslari.gov.tr/))
- **Seed gap filled:** `url`, `source_name` → "YTB / Türkiye Scholarships"; `deadline_at` → Jan 10 – Feb 20 (year not stated).
- **Status:** Verified (year caveat).

## 6. `taiwan-scholarship` — Taiwan Scholarship

- **Official source:** https://english.moe.gov.tw/cp-24-16833-23C09-1.html (Taiwan MOE, Taiwan Scholarship Program page); scholarship list at https://english.moe.gov.tw/lp-24-1.html.
- **Deadline:** **Unknown / varies.** The MOE page does not state a deadline; applicants must submit to their local R.O.C. (Taiwan) overseas mission, so dates differ by country. For Indonesia, the relevant mission is the Taipei Economic and Trade Office (TETO), whose site (`teto.or.id`) did not resolve in this environment. ([MOE page](https://english.moe.gov.tw/cp-24-16833-23C09-1.html))
- **Eligibility highlights:** Foreign national holding at least a secondary-school graduation diploma, with an excellent academic record and good character. Ineligible if: ROC national or overseas Chinese student; already enrolled at a Taiwan university; already earned a same-level degree in Taiwan; exchange/dual/joint-degree student under an inter-university agreement; past Taiwan Scholarship holder for a total of five years; previously revoked; recipient of another Taiwan government/institution scholarship (narrow exception for university top-ups). ([MOE page](https://english.moe.gov.tw/cp-24-16833-23C09-1.html))
- **Required documents:** Not listed on the MOE page; it references official directions at `edu.law.moe.gov.tw` and `taiwanscholarship.moe.gov.tw`. **Unverified.** ([MOE page](https://english.moe.gov.tw/cp-24-16833-23C09-1.html))
- **Funding coverage:** Tuition and miscellaneous expenses up to **NTD 40,000 per semester**; monthly living allowance **NTD 15,000 or NTD 20,000**; maximum duration 4 years (undergraduate), 2 years (master's), 4 years (doctorate). ([MOE page](https://english.moe.gov.tw/cp-24-16833-23C09-1.html))
- **Application steps:** (1) submit the scholarship application to an R.O.C. overseas mission; (2) separately apply to a Taiwan university/college for admission. ([MOE page](https://english.moe.gov.tw/cp-24-16833-23C09-1.html))
- **Seed gap filled:** `url` → MOE page; `source_name` → "Taiwan Ministry of Education". `deadline_at` remains null (mission-dependent).
- **Status:** Partial.

## 7. `gks-graduate` — Global Korea Scholarship, Graduate (GKS-G)

- **Official source:** https://www.studyinkorea.go.kr/ (notice board `/ko/notice/scholarshipsList.do?boardSort=3`).
- **Deadline:** **Unknown.** As of the fetched board (Dec 2026), the latest graduate item was a "2026 GKS-G Final Result Announcement" posted 2026-07-01 and a revised invitation-letter schedule posted 2026-07-10; no 2027 GKS-G application notice was present. ([notice board](https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?boardSort=3))
- **Eligibility highlights:** **Unverified** for the 2027 cycle; the notice detail is JavaScript-only.
- **Required documents:** **Unverified.**
- **Funding coverage:** **Unverified** from the fetched page.
- **Application steps:** Same two-track model as GKS-U (embassy/university). **Unverified** for the 2027 cycle.
- **Seed gap filled:** `url` → official portal URL; `source_name` → "NIIED / Study in Korea". `deadline_at` remains null.
- **Status:** Partial.

## 8. `uzbekistan-campus` — Uzbekistan Campus Scholarship

- **Official source:** **None found.** No government or university portal for a program by this exact name could be verified in this environment.
- **Deadline:** **Unknown.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none.
- **Status:** Unverified. **Recommendation:** treat this seed row as a data-quality risk; confirm the official program name and source before publishing, or quarantine it.

## 9. `romania-mfa` — Romania MFA Scholarship

- **Official source:** https://www.mae.ro/en (Ministry of Foreign Affairs, Romania) and the scholarship portal https://scholarships.mae.ro. Both were unreachable from this environment (`mae.ro` timed out; `scholarships.mae.ro` did not resolve). ([MAE](https://www.mae.ro/en), [scholarship portal](https://scholarships.mae.ro))
- **Deadline:** **Unknown.** Historically the Romanian MFA scholarship call closes around March, but no official page was reachable to confirm a current date. **Unverified.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none (official URLs recorded, but no facts verified).
- **Status:** Unverified.

## 10. `azerbaijan-heydar-aliyev` — Azerbaijan Heydar Aliyev Scholarship

- **Official source:** https://www.edu.gov.az/en (Ministry of Education, Azerbaijan) and https://heydar-aliyev-foundation.org/en (Heydar Aliyev Foundation). The ministry homepage contains only commemorative posts about Heydar Aliyev and a link to the Foundation; the Foundation site returned HTTP 403. No scholarship program page was found. ([edu.gov.az](https://www.edu.gov.az/en), [Foundation](https://heydar-aliyev-foundation.org/en))
- **Deadline:** **Unknown.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none.
- **Status:** Unverified.

## 11. `australia-awards` — Australia Awards Scholarships

- **Official source:** https://australiaawardsindonesia.org/ (DFAT Australia, Indonesia). Key pages: [Important Dates](https://australiaawardsindonesia.org/content/31/12/important-dates), [General Requirements](https://australiaawardsindonesia.org/content/158/12/general-requirements), [Supporting Documents](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [Scholarships Entitlement](https://australiaawardsindonesia.org/content/86/12/scholarships-entitlement), [How to Apply](https://australiaawardsindonesia.org/content/35/12/how-to-apply), [Type of Awards](https://australiaawardsindonesia.org/content/85/12/type-of-awards).
- **Deadline:** For study commencing in Australia in **2028**: opens **1 February 2027**, closes **28 April 2027, 11.00 WIB**. Late applications/documents "will not be considered". ([Important Dates](https://australiaawardsindonesia.org/content/31/12/important-dates))
- **Eligibility highlights:** Indonesian citizen residing in and applying from Indonesia; cannot be married/engaged to an Australian or New Zealand citizen or permanent resident; no long-term Australia Awards Scholarship in the previous four years; current-serving military personnel ineligible. Masters applicants must hold an undergraduate degree; PhD applicants must hold a master's degree; cannot apply for a qualification equivalent to or lower than one already held. GPA (4.0 scale): Masters 2.9, PhD 3.0, with 2.75 for equity target groups. English: Masters IELTS 6.0 (equity groups 4.5); PhD IELTS 6.0 (GoI/equity) or 6.5 (non-targeted), with TOEFL/PTE equivalents; test results must be valid on 1 January 2028 with test dates no later than 1 January 2026; TOEFL prediction tests not accepted. Priority fields of study apply; PhD applicants are restricted to university/research staff and key policymakers. ([General Requirements](https://australiaawardsindonesia.org/content/158/12/general-requirements))
- **Required documents (all Masters/PhD applicants):** certified copies of post-secondary/tertiary certificates and transcripts; birth certificate; KTP; current CV in English; English language test results; academic referee report(s) in English. Additional: Masters by Coursework needs a second (work/organisation) referee report; PhD applicants should provide a letter of support from an Australian university; GoI applicants need a Nominating Agency Declaration and SK PNS; targeted-category applicants need supporting documents such as SK PNS, KTP from equity provinces, or disability confirmation. Missing an essential document leads to automatic rejection. ([Supporting Documents](https://australiaawardsindonesia.org/content/34/12/supporting-documents))
- **Funding coverage:** The entitlement page was not successfully fetched; no monetary amounts were published on the pages reviewed. Treat amounts as **unverified**; the program is described as a full scholarship. ([Scholarships Entitlement](https://australiaawardsindonesia.org/content/86/12/scholarships-entitlement))
- **Application steps:** Online application; the selection process "takes a minimum of four months" from the deadline to conditional selection. ([Important Dates](https://australiaawardsindonesia.org/content/31/12/important-dates), [How to Apply](https://australiaawardsindonesia.org/content/35/12/how-to-apply))
- **Seed gap filled:** `url`, `source_name` → "DFAT Australia / Australia Awards Indonesia"; `deadline_at` → 2027-02-01 to 2027-04-28.
- **Status:** Verified (deadline, eligibility, documents); funding amounts unverified.

## 12. `qatar-university` — Qatar University Scholarship

- **Official source:** https://www.qu.edu.qa/ar/students/admission/scholarships (also `/students/admission/scholarship`).
- **Deadline:** **Spring 2027 window: 11 October 2026 – 11 November 2026** for Recruitment/Excellence, International Admission, and QU employees' children; decisions "to be determined". Current-student Distinguished Performance window: 1 Nov 2026 – 2 Dec 2026. ([scholarships page](https://www.qu.edu.qa/ar/students/admission/scholarships))
- **Eligibility highlights:** International Admission Scholarship targets non-Qatari new undergraduate students with a high-school average of **at least 95%**; transfer, visiting, and second-degree students are excluded. Other schemes differ: HH Amir Excellence (Qatari grads, ≥95%, fall only), Talented Admission (non-Qatari, HS ≥80% and grade 11–12 first-term ≥80%, two recommendation letters, portfolio, interview), GCC Embassies (embassy nomination), Distinguished Performance (current QU students GPA ≥3.50/4.00 with ≥30 credit hours). ([scholarships page](https://www.qu.edu.qa/ar/students/admission/scholarships))
- **Required documents:** Most scholarships require no documents beyond admission requirements; international students must mail the **original** high-school transcript to Qatar University. Employees' children need a birth certificate and parent's ID copy. Talented Admission needs two recommendation letters and a talent statement with a video link. ([scholarships page](https://www.qu.edu.qa/ar/students/admission/scholarships))
- **Funding coverage:** International Admission / Recruitment / GCC Embassies / Talented / HH Amir: tuition waiver + book waiver; international and HH Amir add a monthly stipend (500 QAR international, 1,000 QAR HH Amir), housing, annual flights, and university-sponsored residency. Distinguished Performance / GCC-Qatari HS / employees' children: tuition exemption only. ([scholarships page](https://www.qu.edu.qa/ar/students/admission/scholarships))
- **Application steps:** Submit via the "Scholarship Application" page inside the online admission application (`mybanner.qu.edu.qa`) during the announced period; competitive evaluation after the deadline; decisions emailed. GCC embassy applicants obtain admission first, then the embassy sends the nomination. Current students use `qusis.qu.edu.qa`. ([scholarships page](https://www.qu.edu.qa/ar/students/admission/scholarships))
- **Seed gap filled:** `url`, `source_name` → "Qatar University"; `deadline_at` → 2026-10-11 to 2026-11-11.
- **Status:** Verified.

## 13. `manaaki-new-zealand` — Manaaki New Zealand Scholarships

- **Official source:** https://www.nzscholarships.govt.nz/ (Education New Zealand). Pages: [Check eligible countries](https://www.nzscholarships.govt.nz/check-eligible-countries/), [Check eligibility criteria](https://www.nzscholarships.govt.nz/check-eligibility-criteria/), [How to apply](https://www.nzscholarships.govt.nz/how-to-apply-for-a-scholarship/).
- **Deadline:** **Unknown.** The site states tertiary applications "have now closed" and publishes no current tertiary opening dates; only the Samoa Foundation window (4 Aug 2026 – 4 Sep 2026) is listed. A prior research pass (ICM memory, 2026-12-13) recorded a 2027 tertiary intake of 1–31 March 2027, but this could not be re-verified from the live site in this session. ([homepage](https://www.nzscholarships.govt.nz/), [how to apply](https://www.nzscholarships.govt.nz/how-to-apply-for-a-scholarship/))
- **Eligibility highlights:** **Indonesia is confirmed eligible** (listed under Asia: Cambodia, Indonesia, Lao PDR, Malaysia, Nepal, Philippines, Thailand, Timor-Leste, Viet Nam). Levels: undergraduate degree (3–4 years), postgraduate certificate (6 months), postgraduate diploma (1 year), master's (1–2 years), PhD (3.5 years). English: undergraduate IELTS 6.0 with no band below 5.5; postgraduate IELTS 6.5 with no band below 6.0 (TOEFL/PTE/Cambridge equivalents given). Age: must be 18 at signing of the offer letter, preference under 40. Postgraduate applicants need one year of full-time or two years of part-time work experience. English test scores are not required at application; only shortlisted candidates submit them. ([eligible countries](https://www.nzscholarships.govt.nz/check-eligible-countries/), [eligibility criteria](https://www.nzscholarships.govt.nz/check-eligibility-criteria/))
- **Required documents:** A copy of the academic transcript for the qualification, including the grading scale (not required for Samoa Foundation applicants); shortlisted candidates must provide verified English-translated copies of transcripts and completion certificates. ([how to apply](https://www.nzscholarships.govt.nz/how-to-apply-for-a-scholarship/))
- **Funding coverage:** Described as a "full academic scholarship"; no amounts or itemized benefits are published on the reviewed pages. **Unverified** as to specifics. ([homepage](https://www.nzscholarships.govt.nz/))
- **Application steps:** Eight-step online process — check eligible countries; check eligibility criteria; study subjects; research courses; apply online; selection; preferred-candidate steps; get-ready instructions. Asian citizens apply online to study in New Zealand. ([how to apply](https://www.nzscholarships.govt.nz/how-to-apply-for-a-scholarship/))
- **Seed gap filled:** `url`, `source_name` → "Education New Zealand / Manaaki NZ". `deadline_at` remains null.
- **Status:** Partial (deadline unknown).

## 14. `kazakhstan-government` — Kazakhstan Government Scholarship

- **Official source:** https://bolashak.gov.kz/ (Bolashak scholarship portal) and https://www.gov.kz/memleket/entities/mon (Ministry of Education). `bolashak.gov.kz` failed with a socket hang up / TLS certificate error; the `gov.kz` path returned 404. A prior research pass recorded the same unreachability. ([Bolashak](https://bolashak.gov.kz/), [gov.kz](https://www.gov.kz/memleket/entities/mon))
- **Deadline:** **Unknown.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none.
- **Status:** Unverified.

## 15. `malaysia-mis-abukhary` — Malaysia International Scholarship (MIS) – Abukhary

- **Official source:** https://www.mohe.gov.my/en/services/scholarships (Ministry of Higher Education Malaysia) and the MIS portal https://biasiswa.mohe.gov.my/INTER/ (returned 404 on direct fetch). The Abukhary Foundation site (`abukhary.org.my`) did not resolve. ([MoHE scholarships](https://www.mohe.gov.my/en/services/scholarships), [MIS portal](https://biasiswa.mohe.gov.my/INTER/))
- **Deadline:** **MIS 2026/2027 applications are closed**; the status-checking period runs 8 October 2026 – 31 December 2026. The next cycle's opening date is not stated. ([MIS portal](https://biasiswa.mohe.gov.my/INTER/))
- **Eligibility highlights:** Open to international applicants for **postgraduate** study in Malaysia; the government seeks "top talents from around the world" with outstanding academic and co-curricular backgrounds. ([MoHE scholarships](https://www.mohe.gov.my/en/services/scholarships))
- **Required documents:** Not itemized on the page; a "Guidelines MIS 2026.pdf" is referenced but its contents were not retrievable. **Unverified.** ([MIS portal](https://biasiswa.mohe.gov.my/INTER/))
- **Funding coverage:** Not specified on the page. **Unverified.**
- **Application steps:** Applications are submitted through the online MIS application system. ([MIS portal](https://biasiswa.mohe.gov.my/INTER/))
- **Seed gap filled:** `url` → MoHE/MIS portal; `source_name` → "Ministry of Higher Education Malaysia (MIS)". `deadline_at` remains null for the next cycle.
- **Status:** Partial.

## 16. `study-in-iraq` — Study in Iraq Scholarship

- **Official source:** https://mohesr.gov.iq/ (Ministry of Higher Education and Scientific Research, Iraq), which links the "Study in Iraq" portal at https://studyiniraq.scrdiraq.gov.iq/En (did not resolve from this environment). ([mohesr.gov.iq](https://mohesr.gov.iq/))
- **Deadline:** **Unknown.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none.
- **Status:** Unverified.

## 17. `romania-arice` — Romania Government Scholarship – ARICE

- **Official source:** https://arice.ro/ (ARICE — Romanian Agency for Investments and Foreign Trade). The site contains only a "Trade Fairs and Economic Missions" section; no scholarship information was found. ([arice.ro](https://arice.ro/))
- **Deadline:** **Unknown.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none.
- **Status:** Unverified. Note: the Romanian state scholarship for foreign citizens is administered by the MFA (`mae.ro` / `scholarships.mae.ro`), not ARICE; the seed slug may conflate two programs. **Recommendation:** verify the intended program before publishing.

## 18. `world-in-serbia` — World in Serbia Scholarship

- **Official source:** https://worldinserbia.gov.rs/ (Government of Serbia). The domain did not resolve from this environment. ([worldinserbia.gov.rs](https://worldinserbia.gov.rs/))
- **Deadline:** **Unknown.**
- **Eligibility / documents / funding / steps:** **Unverified.**
- **Seed gap filled:** none.
- **Status:** Unverified.

---

## Verification tally

As of the 2026-12-13 draft:

- **Verified (deadline + source):** 4 — Stipendium Hungaricum (cycle caveat), Türkiye Burslari (year caveat), Australia Awards, Qatar University.
- **Partial (source confirmed, deadline unknown):** 6 — GKS-U, Brunei DGSS, Taiwan, GKS-G, Manaaki NZ, Malaysia MIS.
- **Unverified:** 8 — RGS Russia, Uzbekistan Campus, Romania MFA, Azerbaijan Heydar Aliyev, Kazakhstan, Study in Iraq, Romania ARICE, World in Serbia.
- **Total with an official URL recorded:** 16 of 18 (all except `uzbekistan-campus` and `azerbaijan-heydar-aliyev`, where only a ministry/Foundation homepage with no program page was found).
- **Total with a verified official URL and a usable deadline:** 4 of 18 (Stipendium Hungaricum, Türkiye Burslari, Australia Awards, Qatar University).

After the M3-2 re-verification and the catalog's growth to 33 rows, the published
state is: **13 rows carry a deadline, 25 carry an official URL, 22 carry a
`verified_at`; 9 are `open`, 4 `closed`, 20 `draft`.** The remaining 8 draft rows
carry no URL because no official page could be reached for them — they stay
`draft` rather than being given a homepage or non-official URL.

## What remains unknown

1. **Deadlines for 13 of 18 rows** — including all of GKS-U, GKS-G, Russia, Brunei, Taiwan, Manaaki, Kazakhstan, MIS, Iraq, Serbia, Romania MFA, Azerbaijan, Uzbekistan. Several official notice boards are JS-only or bot-protected.
2. **Current-cycle vs past-cycle ambiguity** for Stipendium Hungaricum and Türkiye Burslari; both pages show dates that may belong to a closed cycle.
3. **Required-document lists** for most schemes (only Australia Awards, Stipendium Hungaricum, Manaaki, and Qatar University were verifiable).
4. **Funding amounts** for most schemes (only Taiwan and Qatar University publish figures).
5. **Two seed rows may not correspond to a verifiable official program**: `uzbekistan-campus` and `romania-arice` (ARICE is a trade agency, not a scholarship body).
