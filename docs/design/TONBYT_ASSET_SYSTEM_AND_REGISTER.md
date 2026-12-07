# TONBYT Mini App — Shared Asset System & Register

Status: Phase A — visual foundation and pilot implemented; rollout review remains
Owner: TONBYT
Scope: `apps/mini-app` (React 19 / Vite / Telegram Mini App)
Visual authority: `TONBYT_MINI_APP_VISUAL_DIRECTION.md`

## 1. Purpose

Build one coherent TONBYT visual language for interface icons, reward objects, illustrations and motion. Third-party assets are ingredients inside the TONBYT system, not independent visual styles pasted into the app.

The Walt reference informs polish, depth, restraint and motion quality only. TONBYT retains its own logo, palette, navigation, information architecture, copy, product mechanics and backend behaviour.

## 2. Existing visual foundation (preserve)

Use the existing tokens in `src/style.css` as the source of truth:

- Background: `#151E27`
- Card: `#1D2733`
- Raised card: `#222F3C`
- Primary blue: `#3298F0`
- Secondary blue: `#6AAAD8`
- Primary text: `#F8F8F8`
- Muted text: `#9AA5B2`
- Typeface: Inter with the existing system fallbacks

Do not introduce a second palette, new typeface, unrelated illustration style or competing brand mark. Additional colours are allowed only when they carry product meaning (for example, a reward tier/status) and remain restrained.

## 3. Shared visual grammar

### Interface icons
- Default family: Lucide React, using outline icons.
- Standardise icon stroke, optical size and alignment through a small TONBYT wrapper/component rather than styling icons ad hoc.
- Default stroke target: 1.8–2; use consistent sizing tiers (small inline, standard control, feature).
- Use icons for navigation, actions, status and utility meaning. Do not use emoji as permanent product iconography.
- Keep the TONBYT logo as the existing official brand asset; never recreate it from an icon font or substitute a third-party mark.

### Feature illustrations and reward objects
- Use one TONBYT-owned visual treatment: rounded geometric forms, controlled 3D depth, soft blue/cyan lighting, navy shadows, restrained highlights and generous negative space.
- Prefer a consistent camera angle, material language, light direction and scale across Core, Vaults, milestones and Founders.
- Recolour or modify third-party art only when its exact licence permits it.
- If a candidate cannot be brought into this visual grammar without violating its licence or looking inconsistent, reject it and create an original TONBYT illustration.
- Do not mix flat cartoon characters, glossy unrelated 3D packs, thin line illustrations and photorealistic objects on the same feature surface.

### Motion
- Motion must explain a real state or reinforce an intentional feature moment; it must not delay navigation or reward actions.
- Use the existing CSS/SVG animation foundation for simple ambient loops and state transitions.
- Add an animation runtime only when a specific sequence materially benefits from it; evaluate its incremental bundle cost and Telegram WebView behaviour first.
- Keep durations, easing, amplitude and loop behaviour consistent across the product. Reserve high-energy motion for meaningful reward/achievement moments.
- Respect `prefers-reduced-motion`; preserve state communication without large transforms, parallax or continuous decorative movement.

## 4. Research and candidate-source register

This is a source shortlist, not blanket approval of every item in each catalogue. Every downloaded file must receive its own entry in the asset ledger in Section 6.

| Source | Intended role | Licence / cost findings | Phase A decision |
|---|---|---|---|
| [Lucide React](https://lucide.dev/guide/react/getting-started) | Standard interface icons | ISC; React package; ES modules and tree-shaking documented by the project | **Approved as the single default interface-icon family.** Import only used icons. |
| [3Dicons](https://3dicons.co/) | Candidate feature/reward objects | Site states its current version is CC0; its About page describes the initial collection as CC0 and permits commercial use, copying, editing and remixing. The site also contains free and premium material. | **Reviewed but not adopted for the Phase A pilot.** The individual Gift, 3D coin and Trophy pages expose multiple render treatments (colour, clay, gradient and premium). Although the candidate pages report CC0, the exact render variant and its consistency with TONBYT’s existing SVG/CSS artwork were not verified as a coherent set. Rather than mix an unverified third-party render family into the product, Phase A uses original TONBYT-owned SVG artwork. The CC0 candidates remain optional future source material; never assume every item on the site is CC0. |
| [LottieFiles free loading animation](https://lottiefiles.com/free-animation/loading-mNNflgdRba) | Candidate loading-state motion | The individual page labels this asset free under the Lottie Simple License. LottieFiles says free assets can be used commercially, modified and distributed; distributed derivatives remain under that licence. | **Reviewed but not adopted.** [Loading Success by Faaiza](https://lottiefiles.com/free-animation/loading-success-qj9qsmJJp3) is marked free under the Lottie Simple License and offers small exports, but it was not integrated because the existing native CSS/SVG foundation can express the required feedback without introducing a new animation runtime or a separately licensed animation style. No Lottie dependency or external animation hotlink is used. |
| [Motion for React bundle guidance](https://motion.dev/docs/react-reduce-bundle-size) | Optional animation runtime, not an asset library | Official docs describe tree-shaking and reduced entry points; the mini `useAnimate` path is documented at about 3.3 kB, while lazy feature loading can reduce the initial `m` component path. | **Not installed in Phase A.** Prefer existing CSS/SVG/WAAPI for simple motion. Reconsider only for a concrete multi-step sequence that justifies the dependency. |
| [Lordicon](https://lordicon.com/) | Animated interface icons | Free plan requires attribution and the free licence has no-derivatives restrictions. | **Not selected as a default.** Those constraints make brand recolouring and consistent adaptation unsuitable for our core icon system. |

### Runtime decision

Do not add Lottie, Rive or Motion simply to have an animation library. The app already has CSS/SVG animation patterns. For each proposed animation, choose the lightest suitable implementation:
1. CSS/SVG for ambient loops, simple transitions and decorative feature art.
2. Web Animations API for a discrete sequence where native browser animation is sufficient.
3. A specialised runtime only when the actual asset/sequence requires it and its bundle, licence and Telegram WebView compatibility are acceptable.

Rive is not part of the baseline because the previously reviewed shipping/export model did not meet the project's no-paid-dependency requirement.

## 5. TONBYT asset architecture

Keep assets local and version-controlled. No runtime hotlinks to third-party asset hosts.

Proposed structure (create folders only when the first approved file is ready):

```
apps/mini-app/public/assets/
  icons/          # only if static SVG files are needed; Lucide is imported as code
  illustrations/  # TONBYT-owned feature illustrations
  3d/             # individually approved 3D renders
  animations/     # locally bundled Lottie/JSON or other approved motion files
  ASSET_LICENSES.md
```

Use descriptive, product-semantic filenames (for example, `core-energy-orb`, `vault-spark`, `founders-trophy`). Avoid filenames tied to temporary source-site labels.

Keep reusable React presentation wrappers under `src/components/visual/` (or the nearest existing component convention after inspecting the app structure). Components should expose semantic variants and state, not source-library implementation details. A screen should ask for a TONBYT concept such as `VaultRewardArt`, not know which marketplace supplied the image.

## 6. Per-file asset ledger (mandatory)

Before an external asset is merged, record:

- TONBYT asset name and destination path
- Source page and direct asset/download reference
- Creator/collection and exact licence name/version
- Evidence that this exact asset is in the free/licensed collection
- Commercial-use permission and attribution requirements
- Whether modification, recolouring, cropping and redistribution are permitted
- Original file format, dimensions, frame rate/duration (for motion), and file size
- Optimised local format and final file size
- Where it is used in TONBYT
- Any required attribution text and where it appears

A library-level licence statement is not enough when the catalogue mixes free and paid content. If any required licence fact is unclear, do not ship that asset.

## 7. Visual acceptance gate for every asset

An asset is accepted only when all are true:

1. **Brand fit:** it looks native to TONBYT's navy/blue/cyan visual system.
2. **Family fit:** its depth, lighting, perspective, edge treatment and level of detail match neighbouring assets.
3. **Semantic fit:** it communicates the correct TONBYT feature or state without misleading users.
4. **Legibility:** it remains clear at actual Telegram mobile display size and on dark surfaces.
5. **Licence fit:** exact file rights cover commercial use and the intended modifications/distribution.
6. **Technical fit:** local bundling, format, dimensions, size and runtime are appropriate.
7. **Motion fit:** it is purposeful, performant, does not create artificial waiting and supports reduced motion.
8. **Product safety:** it does not alter or imply different balances, reward amounts, probabilities, eligibility, timing or claim outcomes.

## 8. Asset coverage map

The shared system must support these product areas without redesigning their structure:

- Onboarding and identity discovery: TONBYT journey/identity illustration, scan/discovery state and completion feedback.
- Core: core vessel/energy illustration, cycle state, progress and boost indicators.
- Mystery Vaults: four distinct but related Vault tier identities, opening/reveal and reward-result states.
- Check-in and milestones: day/progress states, completion and milestone celebrations.
- Referrals and Founders: referral/share utility icons, progress milestones and Founder tier emblems.
- Tasks and community: task category/status icons and completion feedback.
- Leaderboard: rank, podium and achievement markers.
- Profile and navigation: consistent interface icons, avatar fallbacks, loading and empty states.

## 9. Implementation sequence

1. Complete this shared system and inspect actual candidates.
2. Approve a compact pilot asset family that demonstrates consistency (one feature object, one reward object and one motion asset where a suitable free animation exists).
3. Bundle only approved files locally and complete the per-file ledger.
4. Build the reusable TONBYT visual wrappers and icon conventions.
5. Apply the system in feature order: Core and Mystery Vaults first; then Identity/Onboarding and Check-in; then Tasks, Referrals and Founders; then Leaderboard, Profile and Navigation.
6. Keep functional changes out of this visual work. The project owner's full verification checkpoint remains after the overall visual build.

## 10. Current Phase A status

- [x] Inspect current Mini App stack and existing visual tokens.
- [x] Confirm the existing CSS/SVG animation foundation and reduced-motion support.
- [x] Research candidate icon, 3D asset and animation sources and their published licence terms.
- [x] Select Lucide React as the default interface icon family.
- [x] Review individual 3D feature/reward candidates; defer them because the exact renders were not approved as a coherent TONBYT family.
- [x] Review the Lottie loading candidate; defer it in favour of the existing native CSS/SVG motion foundation.
- [x] Create the local asset licence ledger for the approved code-based icon and original illustration system.
- [x] Add Lucide React dependency and create the semantic TONBYT icon wrapper.
- [x] Create the original shared feature-art component for Core, Vault and Founders using one geometry, lighting, orbit and material language.
- [x] Apply the feature-art family to Core, all four Mystery Vault tiers and Founders.
- [x] Apply the shared Lucide icon family to the existing six-item main navigation without changing destinations or navigation behaviour.
- [x] Align the navigation layout to six items and retain the established responsive sizing.
- [x] Add restrained shared motion and a reduced-motion override for the new feature art.
- [x] Record licence decisions and distinguish approved original artwork from reviewed-but-not-adopted third-party candidates.

**Phase A exit:** the shared visual asset foundation and its representative implementation pilot are complete. Phase A establishes the reusable system; it does not claim that every existing screen has already been migrated. The remaining feature-by-feature icon/art rollout is subsequent implementation work and must preserve the current product structure and behaviour.

**Verification boundary:** no build, typecheck, browser rendering, Telegram Android/iOS WebView test or CI run was performed during this visual implementation, in accordance with the project owner's instruction to defer overall verification until the visual work is finished. Source-level implementation is recorded; rendered acceptance remains unverified.

## 11. Next rollout stage — Identity/Onboarding and Check-in

Working label: **Phase B** (rollout stage; the original implementation sequence in Section 9 does not formally name lettered phases).

Scope:
- Bring the existing original TONBYT welcome/journey SVG illustration into onboarding and the Identity Discovery card.
- Apply the shared Lucide semantic icon wrapper to onboarding feature summaries, Identity Discovery and check-in headings, and completed check-in day markers.
- Keep the existing onboarding form, eligibility and identity-estimation messaging, check-in schedule, UTC claim rule, grace-day rules, server reward calculations and claim request untouched.
- Keep the visual treatment subordinate to the existing content hierarchy and mobile card layouts.

Initial implementation recorded:
- [x] Reuse the original TONBYT welcome illustration in onboarding.
- [x] Reuse the original TONBYT journey illustration in the Identity Discovery card.
- [x] Apply shared icons to the four onboarding feature summaries.
- [x] Apply shared icon styling to the Identity Discovery and Daily Check-in headings.
- [x] Add a completion check mark to completed check-in day labels.
- [x] Add compact responsive styling consistent with the existing navy/blue palette.

Phase B implementation status — source-level visual pass complete:
- [x] Review and style the identity estimate-present and estimate-unavailable presentations without changing estimate data or eligibility decisions.
- [x] Refine the eligibility/onboarding feedback surfaces and existing error-message presentation.
- [x] Surface the already-existing home-level error state in the home view and style it, so check-in/action failures are visible without changing their error handling or retry flow.
- [x] Style identity history in both empty and populated states.
- [x] Style sharing consent in unchecked, checked and disabled states, plus the existing share-button disabled/enabled and generated-link presentations.
- [x] Refine check-in day cards for completed, current, grace/grace-used and pending/upcoming status classes, while retaining the existing schedule and claim controls.
- [x] Improve compact-screen wrapping, keyboard focus visibility and share-link readability.
- [x] Keep new transitions restrained and disable the added transitions under `prefers-reduced-motion`.
- [x] Source-review the existing identity summary/history/consent/share request paths and check-in claim conditions; no business logic, API paths, data flow, reward values, eligibility conditions or claim rules were changed. The only TSX addition displays the existing home `error` state as an alert; it does not create or modify error state.
- [ ] Inspect Telegram mobile rendering and reduced-motion behaviour at the final visual verification checkpoint (owner physical review).
- [ ] Record final rendered acceptance after the owner has completed physical visual checks and provided feedback.

Phase B implementation exit: the planned source-level identity/onboarding/check-in visual pass is complete. Phase B is ready to hand off to the next rollout stage, **Tasks/Community**. Physical Telegram-device rendering and owner visual acceptance remain intentionally pending.

Verification boundary: no build, typecheck, browser render, Telegram WebView or CI verification has been run. These are not represented as passed. The changes in this stage are CSS presentation refinements only; source-level review confirms the previously existing functional paths and conditions were retained.

## 12. Next rollout stage — Tasks and Community

Working label: **Phase C** (continuation of the feature order in Section 9; this lettered label is for tracking only).

Scope:
- Apply the shared TONBYT visual system to the existing Tasks and Community task list and challenge surfaces.
- Use the shared Lucide icon family to distinguish existing task categories (official channel, wallet connection, referral sharing and general tasks) and existing task/challenge statuses.
- Improve task-card hierarchy for descriptions, frequency, verification method, displayed rewards, official destinations, evidence submission and review feedback.
- Improve challenge cards, objective progress rows, claim-ready/completed/in-progress status presentation and empty states.
- Preserve the existing task catalogue, task keys, task status values, verification methods, server endpoints, displayed reward calculations, evidence requirements, challenge objectives, claimability conditions and reward-claim actions.
- Mystery Vault remains governed by its already-established Phase A visual treatment; its prices, odds, outcomes, prizes and opening behaviour are not part of this rollout.

Initial implementation recorded:
- [x] Add the shared task icon to the Tasks and Community section heading.
- [x] Add semantic category icons for the existing official-channel, TON wallet, referral-share and general task types.
- [x] Add semantic status icons to existing task and challenge status labels.
- [x] Introduce dedicated task-card and challenge-card presentation classes without changing their action handlers or state conditions.
- [x] Refine task descriptions, verification/reward metadata, official links, wallet-connect surface and evidence-entry presentation.
- [x] Refine challenge status, objective rows and claim-action presentation.
- [x] Add branded task and challenge empty states.
- [x] Add compact-screen and reduced-motion styling.

Phase C implementation status — source-level visual pass complete:
- [x] Complete task and challenge card hierarchy, category icons, status badges/icons and empty states.
- [x] Complete compact-screen, focus and reduced-motion styling.
- [x] Source-review task start, verification, evidence submission, wallet connection, referral-share and challenge-claim handlers; their existing conditions and callbacks remain unchanged.
- [x] Source-review task/challenge reward expressions, task instructions, objective counters and claimability rendering; no values or mechanics were changed.
- [x] Complete automated CI checks (see verification record below).

Phase C implementation exit: the Tasks and Community source-level visual rollout is complete and is ready to hand off to the next planned feature group, **Referrals and Founders**. Owner physical Telegram rendering and acceptance remain deferred until the overall visual build is finished.

Verification record: GitHub Actions CI run **47872004549** completed successfully. Dependency installation, the dependency-audit report step, `npm run typecheck`, Phase 5/6/7/8 D1 migrations and acceptance smoke, `npm run test`, and `npm run build:deploy` all passed. The separate development-only Worker deployment also completed successfully after its target guard and D1 baseline checks. The deployed API smoke checks for Phase 1/4 and Phase 8 completed successfully. These automated checks do not replace the owner's deferred physical Telegram visual review. No task, challenge, verification, eligibility, reward, API or claim logic was intentionally changed.

## 13. Next rollout stage — Referrals and Founders

Working label: **Phase D** (tracking label only; feature order follows Section 9).

Scope:
- Apply the shared TONBYT icon and card system to the direct-referral dashboard, referral invitation controls, direct-member list, qualification milestones and weekly referral leaderboard.
- Refine the Founders campaign panel, original Founder feature art, eligibility requirement states, campaign status/timing, tier rewards, approved badge and review feedback.
- Preserve one-level direct referrals, the existing 8% commission rule and eligible collected-Core earnings basis, all referral qualification/activation/active definitions, milestone counts and reward values, Founder tier thresholds and rewards, campaign dates/open state, qualification review rules, endpoints and action handlers.
- Keep the existing direct-referral structure; do not introduce multi-level referrals or change the programme mechanics.
- Retain the existing no-deposit wallet-connection wording and the existing caveat that undefined financial benefits are not promised.

Initial implementation recorded:
- [x] Add shared Lucide icons to Referrals and Founders section headings.
- [x] Present referral summary values in a compact responsive metric grid.
- [x] Refine the referral invitation action and generated-link presentation.
- [x] Add semantic visual treatment for direct-member status, referral milestones and weekly leaderboard rows.
- [x] Distinguish achieved referral milestones visually without changing their claimed state.
- [x] Use the original TONBYT Founder feature artwork and shared Founder icon treatment.
- [x] Refine Founder campaign open/closed state, eligibility requirement states, tier reward rows, badge and review feedback.
- [x] Add referral and weekly leaderboard empty states.
- [x] Add compact-screen and reduced-motion styling.

Phase D implementation status — source-level visual pass complete:
- [x] Refine the referral dashboard, direct-member list, milestone rows, weekly referral leaderboard and empty states.
- [x] Refine Founder campaign presentation, original feature art, campaign status, requirements, tier rewards, approved badge and review feedback.
- [x] Confirm all added icons exist in the shared TONBYT icon wrapper.
- [x] Source-review the diff to confirm referral share and Founders review handlers, eligibility conditions, API calls, commission data, milestones and reward values were not changed.
- [x] Pass automated typecheck, acceptance smoke, test suite and deployable build (verification record below).

Phase D implementation exit: the Referrals and Founders source-level visual rollout is complete and is ready to hand off to the next planned feature group, **Leaderboard, Profile and Navigation**. Physical Telegram rendering and owner visual acceptance remain deferred until the overall visual build is finished.

Verification record: the first Phase D CI run identified two references to an icon name not exported by the shared TONBYT icon wrapper. Both presentation references were corrected to the existing `referrals` icon; no icon component or project setup was changed. Fresh GitHub Actions CI run **47872962463** completed successfully: dependency installation, dependency-audit report step, `npm run typecheck`, Phase 5/6/7/8 D1 migrations and acceptance smoke, `npm run test`, and `npm run build:deploy` all passed. The development-only Worker deployment and its follow-up deployed API smoke checks (Phase 1/4 and Phase 8) also completed successfully. No referral, commission, milestone, Founder eligibility, campaign, review, reward, API or claim logic was intentionally changed.

## 14. Next rollout stage — Leaderboard, Profile and Navigation

Working label: **Phase E** (tracking label only; feature order follows Section 9).

Scope:
- Apply the shared TONBYT visual system to community and challenge leaderboard rows, top-rank markers and empty states.
- Refine the member profile hero, account-details panel, edit form presentation and back-navigation control.
- Complete the main six-destination navigation polish using the existing shared Lucide icons, active state, keyboard focus, compact layout and Telegram safe-area spacing.
- Preserve leaderboard data and rank ordering, profile fields and save flow, tab destinations, scroll targets, selected-tab state and all existing navigation behaviour.
- Do not add or remove destinations, alter the six-tab information architecture or change account/profile data.

Initial implementation recorded:
- [x] Add the shared leaderboard icon to the rankings heading.
- [x] Refine community and challenge rank rows and visually distinguish top-three entries.
- [x] Add empty states for both leaderboard collections.
- [x] Add shared profile iconography to the member label and account-details heading.
- [x] Refine profile hero, account-details surfaces and edit-form surroundings.
- [x] Refine active, hover and keyboard-focus states for the existing six-item navigation without changing its destinations or click behaviour.
- [x] Retain responsive layout and reduced-motion support.

Phase E implementation status: the initial source-level Leaderboard/Profile/Navigation visual pass is in progress. Remaining work is source-level review and automated CI verification before declaring the stage complete. Physical Telegram rendering and owner visual acceptance remain deferred until the overall visual build is finished.

Verification boundary: GitHub Actions CI run **47873481052** has completed its validation job successfully: dependency installation, dependency-audit report step, `npm run typecheck`, Phase 5/6/7/8 D1 migrations and acceptance smoke, `npm run test`, and `npm run build:deploy` all passed. Its separate development-only Worker deployment job is queued. No leaderboard, profile, tab-navigation, account, rank, API or save logic was intentionally changed.


## 15. Phase F — Mystery Vault visual refinement

Working label: **Phase F** (visual-assets rollout only; not a numbered product-development phase).

Scope:
- Refine the existing four Vault tier illustrations as one TONBYT-owned SVG family. Tier distinction uses restrained tonal changes within the established navy, electric-blue and cyan palette; geometry, perspective, lighting and material treatment remain shared.
- Present a clear reward-reveal feedback surface using the already-returned opening result. The reveal is triggered only by the existing result message; it does not create a new opening state or alter server behaviour.
- Improve recent-opening rows with the shared icon family and a useful first-opening empty state.
- Preserve the existing tier cards, prices, published odds, opening control, loading indicator, recent-opening data, and all existing text about chance-based rewards and launch review.
- Preserve all Mystery Vault API calls, idempotency handling, balance updates, reward outcomes, probabilities, boost semantics, eligibility and server-side mechanics.

Implementation record:
- [x] Inspect the existing Vault screen, shared feature-art component, palette, animation rules and licence ledger before changing anything.
- [x] Retain the original TONBYT SVG geometry and add tier-specific blue/cyan tonal accents without introducing a second illustration style.
- [x] Add a restrained reward-reveal presentation around the existing success notice; no new reward logic or timing was introduced.
- [x] Refine recent-opening rows and add a first-opening empty state using the existing data only.
- [x] Keep all new motion short, non-blocking and disabled under `prefers-reduced-motion`.
- [x] Use original in-repository artwork and CSS; no third-party asset, paid resource, external hotlink or new runtime dependency was added.

Phase F source-level implementation status: visual changes are applied on the dedicated branch. Typecheck, production build, automated tests and CI have not yet been run for this branch. Physical Telegram rendering and owner visual acceptance remain part of the user's later whole-program review.


## Phase G — Admin Control Centre visual rollout

| TONBYT asset / treatment | Repository path | Creator / source | Licence / rights | Format and use |
|---|---|---|---|---|
| Admin workspace surfaces, cards, responsive layout, tables, forms, review states and feedback treatments | `apps/admin/src/style.css` | Original TONBYT project styling, extending the approved visual standard | Original project-owned CSS; no third-party assets or paid dependency | Local CSS only. Uses the existing navy, electric-blue, cyan and semantic success/error palette; includes responsive and reduced-motion rules. |

No new image, icon binary, animation file, external font, hotlink or runtime dependency was introduced in this Phase G pass. Existing Admin glyphs and data-bound statuses are visually refined in place; no controls, handlers, role visibility, permissions, API calls or operational logic were changed.


### Phase G follow-up — whole Admin mobile/form refinement

- [x] Use the supplied Android screenshots as rendered evidence and expand the CSS pass to the whole Admin workspace, not only the Founders panel.
- [x] Standardise Admin panel form fields, selects, textareas, focus states, disabled states and checkbox/radio alignment using the existing TONBYT dark-blue/cyan visual language.
- [x] Correct checkbox labels so controls sit beside their text instead of appearing detached or centred.
- [x] Refine review/tier cards, webhook endpoint wrapping, tables, metrics, panel spacing and narrow-screen layouts.
- [x] Preserve all existing Admin markup, values, event handlers, permissions, API calls, role visibility and operational behaviour; this follow-up changes CSS only.
- [x] Retain reduced-motion support and avoid new assets, dependencies or remote resources.
- [ ] Re-run GitHub Actions CI on the updated Phase G branch and inspect the refreshed rendered dashboard at mobile and desktop widths.
