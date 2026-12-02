**Visual Language**

Clean, clinical minimalism with warm undertones. Intentionally approachable for a healthcare context — comparable to a modern EMR designed by a consumer app team.

---

**Color**

- Background: warm off-white `#fcfbf7`
- Primary accent: deep forest green `#1a4331`
- Secondary accent: emerald `#059669` — used for active states, GBS+ indicators, badge fills
- Dark/text: near-black `#0f172a`
- Muted foreground: slate-gray `#5e6c80` in light mode and `#96a5b9` in dark mode for metadata, inactive labels, and secondary text
- Status badges: low-contrast fills derived from the primary/secondary palette; Out of Care rendered in muted text, no fill

---

**Typography**

- Patient names and section display text: Newsreader (serif) — last name rendered in a heavier weight, given name in regular weight, creating intra-name hierarchy without size change
- UI chrome, field labels, metadata, badges: clean sans-serif (Inter or system equivalent)
- Section headers in detail view: bold sans-serif, spaced uppercase

---

**Layout**

- List rows: adaptive vertical density based on visible supporting lines, hairline separators, no borders or elevation —
  rows are flat, not raised
- Detail view: section-grouped with labeled field pairs in a two-column grid beneath bold section headers
- Client-list content begins on a consistent text rail without repetitive avatar placeholders
- Chevron right-rail affordance on all drilldown rows

---

**Components**

- Page headers use a 32-point bold Newsreader title directly on the page background, inset 20 points from the sides.
  A hairline bottom border in the theme’s border color separates the header from the page content.
  Every page reserves the same header height (88 points at default text size) with 14 points of vertical padding. The shared
  [PageHeader](../apps/mobile/src/components/ui/PageHeader.tsx) uses a 24-point back chevron, trailing action
  buttons in the primary color with 44-point touch targets, and a small muted context label 4 points above tab titles. Tools uses the reference date for its label.
  Tab headers reserve the label line while counts load and apply the current safe-area insets on their first render.
  Settings shows “Preferences” above its title. Other stack headers center the title vertically beside the Back button.
- Sheet headings use [SheetHeader](../apps/mobile/src/components/ui/SheetHeader.tsx)
- Status badges: pill-shaped, uppercase, small text, low-contrast fill
- Bottom tab bar: icons and labels use `primary` for the selected tab and `mutedForeground` for inactive tabs.
  The bar uses `background` with a `border` top divider in both light and dark themes.
- Detail view tabs: underline indicator, inactive labels use `mutedForeground`
- Forms: one scrollable column of open sections directly on the page background, each with a compact tinted icon, serif
  title, and short supporting description; related short fields may share a row while long-form inputs remain full width
- Collapsible form sections: collapsed sections show only their icon, title, description, and a trailing down chevron;
  expanding switches it to an up chevron and reveals the fields below the same header
- Toasts: compact rounded cards that float above navigation and fixed actions, pairing a semantic icon with a short title
  and optional supporting message. They follow the active theme and use a restrained shadow. Pass an optional third `onPress` callback to a toast helper to make the entire card a button. Describe the action in the message. Tapping the card dismisses it and runs the callback.
- Compact filters use the shared `SegmentedControl`. Each label has 14 points of horizontal padding, a minimum 44-point touch target, and a sliding highlight inset 2 points inside the track.
- Form choices: outlined segmented buttons when unset and primary-filled when selected; nullable choices reveal a subtle
  clearing hint and can be returned to the unset state by tapping the selection again
- Form controls: text inputs use a compact 40-point height; date selectors, segmented choices, and footer actions use a
  denser 36-point visual height, while disclosure headers retain a 44-point touch target
- Date fields and unselected calculator choices on cards use the filled variant to match the text input background.
- Form actions: a persistent bottom action bar above the safe area, with equal-width secondary Cancel and primary Save
  actions. `useFormBottomPadding` in `apps/mobile/src/lib/themes.ts` centralizes its platform minimum (26 points on iOS
  and 20 on Android) and reads the device inset; a larger bottom inset takes precedence for full-screen forms without
  being added twice when a parent already owns the safe area.
- Destructive actions: red (`destructive` theme token) filled buttons with high-contrast text, reserved for confirmed
  operations such as archival. Client editing presents deletion in a red outlined card with foreground heading, muted
  explanatory copy, and a trailing compact button.
- Native switches use ThemedSwitch with an emerald on track, a slate off track and a light thumb in both themes.
  Disabled switches remain visible at reduced opacity. Care-status switches are disabled while persistence is pending so
  an unpersisted status is never presented as final
- Slide-up screens: tall, rounded Gorhom sheets over a dimmed originating screen, inset 8 points from both horizontal
  edges so the underlying context remains visible at the sides as well as above; they use a compact centered drag handle
  and no stack navigation header. Their bottom edge respects the device safe area so actions remain above system
  navigation controls. Shared surface styling and chrome belong to `SlideUpScreen`, while feature content is composed
  inside that surface
- Skeleton loaders: used wherever load time may exceed 200ms — match the geometry of the content they replace (row height, label width, badge width), with a pulse tinted by `mutedForeground`
- Onboarding: full-width horizontal pages with a single primary action, centered copy, and pagination dots fixed above the device's bottom safe area; the active dot is elongated and uses the primary accent

---

**Tone**

Professional but not intimidating. Designed for midwives or doulas — not hospital IT.
