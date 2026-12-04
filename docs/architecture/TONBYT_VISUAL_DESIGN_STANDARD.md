# TONBYT Visual Design Standard

**Status:** Approved design reference  
**Applies to:** Telegram Mini App, Admin Control Centre, and future TONBYT interfaces  
**Default mode:** Dark

This document records the approved TONBYT visual direction. Use it as the baseline for all future UI work. New screens and components must follow this standard unless the product owner explicitly approves a change.

## Source-of-truth hierarchy

- **TONBYT master blueprint (TONBYT3):** product functionality, business rules, user journeys, information architecture, and delivery sequence.
- **TONBYT brand reference (TONBYT2):** TONBYT logo and brand identity.
- **TONBYT design reference (TONBYT1):** interface and experience inspiration.
- **WALTS:** supplementary UI/UX quality benchmark only. It is not TONBYT's identity, product blueprint, feature list, or business model.

Never substitute the WALTS brand or product logic for TONBYT.

## Approved palette

| Token | Value | Use |
| --- | --- | --- |
| Main background | `#151E27` | Main app and page background |
| Secondary background | `#182030` | Secondary surfaces and onboarding panels |
| Card background | `#1D2733` | Cards, profile details, dashboard panels |
| Primary action | `#3298F0` | Main buttons, active states, key accents |
| Secondary blue | `#6AAAD8` | Supporting accents, labels, secondary actions |
| Primary text | `#F8F8F8` | Headings and important content |
| Muted text | `#69717D` | Quiet metadata and low-emphasis labels |
| Success / financial green | `#33C187` | Confirmed success and positive financial states |

For body copy that needs comfortable contrast, a lighter muted neutral may be used while retaining `#69717D` for quiet metadata. Error states may use a restrained accessible red.

## Visual language

- Premium, calm, modern dark interface; navy and charcoal surfaces should dominate.
- Electric blue is the primary action and interaction colour, not a background wash.
- Use subtle surface contrast and restrained shadows instead of heavy borders.
- Use rounded cards and controls, circular or softly rounded icon containers, and minimalist line/icon treatments.
- Keep typography contemporary and legible, with a clear hierarchy between page title, section title, labels, body copy, and metadata.
- Maintain consistent spacing, alignment, corner radii, and component behaviour across screens.
- Use gradients sparingly as depth or light accents only. Avoid decorative effects that compete with content.
- Success green is reserved for genuine success/positive states.

## Layout and interaction

- Design mobile-first for Telegram Mini App, including safe areas and narrow devices.
- Use responsive layouts for Admin, with a clear desktop sidebar and a compact mobile header/content layout.
- Primary actions must be visually obvious and have clear disabled, hover, focus, and active states.
- Inputs need visible labels, legible placeholders, and clear focus/error feedback.
- Respect reduced-motion preferences.
- Do not create navigation items, metrics, or actions that imply functionality the backend/product has not implemented. A visual redesign must not fabricate product capabilities.

## Guardrails

- Do not reintroduce bright white or pale-blue page backgrounds.
- Avoid excessive gradients, heavy borders, crowded cards, inconsistent colours, and decorative clutter.
- Do not change TONBYT's business logic, currency names, reward calculations, authentication, database structure, permissions, or onboarding requirements as part of a visual redesign.
- Preserve backend validation and server-side authority for rewards and financial operations.
- Keep the Mini App and Admin visually related, but let each interface serve its own workflow.
- Any future departure from this standard requires explicit approval.

## Implementation note

The current Phase 1 interface includes Telegram connection/loading, onboarding, home/profile, Admin sign-in, and the read-only Admin overview. Future blueprint features should adopt this design system when their functional implementation is ready; this document does not mark those features as implemented.
