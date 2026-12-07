# TONBYT Mini App Visual Direction

Status: active visual reference for Mini App UI work
Reference source: user-provided Walt (ex. Wallet) Telegram screenshots, 7 December 2026

## Intent

Use the reference for visual language, not product or page structure. TONBYT retains its own information architecture, navigation, naming, brand mark, rewards, referral model, Core mechanics, Mystery Vault rules, and onboarding flow.

The target is a polished, animated, dark fintech interface whose visual character is recognisably close to the supplied references while remaining unmistakably TONBYT.

## Visual tokens

The current Mini App already establishes a compatible base palette in `apps/mini-app/src/style.css`:

- App background: `#151E27`
- Raised dark card: `#1D2733`
- Elevated card: `#222F3C`
- Primary blue: `#3298F0`
- Secondary blue: `#6AAAD8`
- Primary text: `#F8F8F8`
- Muted text: `#9AA5B2`
- Typeface: Inter with system sans-serif fallbacks

Keep these tokens coherent across screens. Use dark navy/blue-black backgrounds, slightly lighter layered cards, bright blue primary actions, white headings, and subdued supporting text. Avoid introducing unrelated accent colours except where they help distinguish reward tiers or meaningful statuses.

## Component language

- Cards: rounded, layered navy surfaces with subtle borders, restrained gradients, soft depth, and consistent internal spacing.
- Actions: high-contrast blue primary actions with white text; secondary actions should remain visually quieter.
- Typography: Inter/system sans-serif, clear heading/body hierarchy, readable sizes, and restrained letter spacing.
- Navigation: retain TONBYT's existing tab structure and product destinations.
- Brand: use TONBYT's existing white/blue logo assets. Do not substitute Walt's logo, icons, text, or brand identity.
- Reward objects: use original TONBYT illustrations or simple branded CSS artwork until approved/licensed image assets are added. Avoid hotlinking unknown third-party assets.

## Motion and loading

Use motion to communicate state: small ambient reward-art movement, progress indicators, skeleton/loading states where data genuinely waits, and clear action-in-progress feedback. Motion must be restrained, performant on Telegram WebViews, and respect `prefers-reduced-motion`. Never add artificial waiting to ordinary navigation or reward actions.

## Product and functional invariants

Visual changes must not alter:
- API request/response contracts or backend-authoritative balances.
- Reward values, probabilities, eligibility, timing, or claim semantics.
- Core cycles, boost rules, referral commissions, Founders rewards, or Mystery Vault mechanics.
- Authentication, Telegram onboarding, referral attribution, or wallet linking.
- Admin or security policies.

The Mini App remains a TONBYT product with TONBYT's existing unique structure. Do not reproduce Walt's screens or copy its page layouts.

## Current implementation note

The existing CSS palette and Inter typography already align with the direction. The first focused refinement is the Mystery Vault presentation: clearer dark reward cards, original lightweight CSS gift-box artwork, expandable odds details, and a visible in-progress spinner on the existing open action. These are presentation-only changes; the existing request, idempotency key, reward result, and disabled-state logic remain intact.

## Asset policy

Prefer assets that are original to TONBYT or from reputable open-source libraries with clear licences (for example, MIT-licensed icon sets). Record the source and licence before adding third-party assets. Prefer local bundled assets over runtime hotlinks. Any animated GIF supplied by the project owner can be assessed for size, dimensions, frame rate, and Telegram/WebView compatibility before integration.

## Review checklist for future UI work

1. Does it preserve TONBYT's information architecture and functionality?
2. Does it use the shared navy/blue palette and typography?
3. Are cards, spacing, borders, and shadows visually consistent?
4. Are icons and illustrations coherent, legible, and properly licensed?
5. Does loading feedback reflect real work without adding artificial delays?
6. Does animation respect reduced-motion preferences and remain smooth on mobile?
7. Does the screen remain responsive and usable in Telegram's Android/iOS WebViews?
8. Have TypeScript, build, and relevant automated tests passed?

## Shared asset system

The implementation rules, source/licence shortlist, per-file asset ledger requirements, visual acceptance gate, and rollout sequence are maintained in [TONBYT_ASSET_SYSTEM_AND_REGISTER.md](./TONBYT_ASSET_SYSTEM_AND_REGISTER.md). That register is the required companion document for all third-party icons, 3D artwork and animation assets. Do not treat a source library as blanket approval: each individual file must be inspected and recorded before it is bundled.
