# TONBYT Mini App — Asset Licence Ledger

This ledger covers assets currently approved and bundled by the Mini App visual foundation. It is intentionally conservative: shortlisted marketplace assets are not treated as approved until the exact render is selected and reviewed.

## Approved code-based icon family

| TONBYT asset | Repository path | Source | Licence / cost | Use and modification |
|---|---|---|---|---|
| TONBYT semantic interface icons | `apps/mini-app/src/components/visual/TonbytIcon.tsx` | [Lucide React](https://lucide.dev/guide/react) | ISC; open-source package, no paid runtime or remote asset request | Imported as tree-shakeable React icon components; presentation is standardised by TONBYT wrapper. See package dependency `lucide-react`. |

## Original TONBYT feature artwork

| TONBYT asset | Repository path | Creator / source | Licence / rights | Format and use |
|---|---|---|---|---|
| Shared Core, Vault and Founders art family | `apps/mini-app/src/components/visual/TonbytFeatureArt.tsx` | Original TONBYT project artwork, created in-repository | Original project-owned source; no third-party asset dependency | Inline SVG, locally bundled with the app. Shared geometry, lighting, orbit language and material palette. |
| TONBYT feature-art motion and palette | `apps/mini-app/src/style.css` | Original TONBYT project styling | Original project-owned source | CSS keyframes and styles; reduced-motion override included. No animation runtime. |
| Existing onboarding / identity SVG artwork | `apps/mini-app/src/main.tsx` | Existing original TONBYT artwork | Existing project-owned source | Preserved; not replaced by third-party artwork. |

## Reviewed but not bundled

| Candidate | Source | Published terms | Decision |
|---|---|---|---|
| Gift, 3D coin and Trophy | [3Dicons](https://3dicons.co/) individual v1 pages | Candidate pages identify CC0; catalogue also contains premium variants | Not bundled. Exact render variants were not approved as one coherent TONBYT family. |
| Loading Success by Faaiza | [LottieFiles](https://lottiefiles.com/free-animation/loading-success-qj9qsmJJp3) | Free under Lottie Simple License; derivative distribution carries same-licence obligations | Not bundled. Existing CSS/SVG motion is sufficient for current pilot and avoids a separate runtime/licence family. |

## Release controls

- Do not hotlink third-party images or animations at runtime.
- Re-check the exact asset page and licence before adding any future third-party binary.
- Record original and optimised formats, dimensions, duration/frame rate, file size, destination, and exact modification/distribution rights for each future binary asset.
- Never assume a source catalogue's general licence applies to premium or newer items.


## Phase F — Mystery Vault visual refinements

| TONBYT asset | Repository path | Creator / source | Licence / rights | Format and use |
|---|---|---|---|---|
| Mystery Vault tier tonal variants and reward-reveal motion | `apps/mini-app/src/style.css` | Original TONBYT project styling, extending the existing owned SVG feature-art family | Original project-owned source; no third-party asset or paid dependency | Local CSS; four coordinated blue/cyan tier treatments, short reveal transition, responsive history presentation and reduced-motion override. |
| Mystery Vault reward-reveal and history presentation | `apps/mini-app/src/main.tsx` | Original TONBYT project UI, using existing server-returned display data and shared Lucide wrapper | Original project-owned source; Lucide React remains ISC-licensed as recorded above | React presentation only; no API, reward, balance, odds or eligibility logic changed. |

## Cinematic onboarding animation libraries and assets

| TONBYT asset / library | Repository path | Source | Licence / rights | Format and use |
|---|---|---|---|---|
| React motion choreography | `apps/mini-app/package.json` | [Motion for React](https://motion.dev/docs/react) | MIT open-source package | Locally bundled React animation library for staged entrances, clock rotation, footprint movement, sequential identity statistics and page transitions. No runtime CDN dependency. |
| Clock and footprint icon primitives | `apps/mini-app/src/main.tsx` | [Lucide React](https://lucide.dev/guide/react) | ISC; recorded above | Existing tree-shakeable icon package; Motion animates the imported icon components. |
| Interactive gift reveal | `apps/mini-app/src/components/visual/gift-reveal/` | [RamaHerbin/fancy-ui](https://github.com/RamaHerbin/fancy-ui) | MIT; adjacent LICENSE retained | Existing locally bundled React gift-unboxing component. Kept as the interactive reward-box experience. |

### External animation candidates reviewed (not bundled)

- [LottieFiles clock animation](https://lottiefiles.com/free-animation/clock-X19tmbMnD2) — Lottie Simple License.
- [LottieFiles footprints path](https://lottiefiles.com/free-animation/footprints-path-q2JMMcT2J6) — Lottie Simple License.
- [LottieFiles gift box](https://lottiefiles.com/free-animation/gift-box-hqhqx3YIp5) — Lottie Simple License.

These external animation candidates were reviewed as alternatives, but their downloadable source files have not been added to the repository. The current implementation uses the already-bundled Lucide/Motion and MIT gift-reveal library assets instead; no third-party animation URL is requested at runtime.
