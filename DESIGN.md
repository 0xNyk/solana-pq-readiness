# SolPQ interface guide

A maintainer should be able to find a repository, tell what was tested and run the next check. A reviewer should be able to share the exact evidence. An agent should be able to reach the same result through the published data.

## Start with the task

- Lead each report with a short title, one sentence about the evidence and one primary action. Keep secondary actions in reading order. Make summary charts link to the section that explains them.
- Use the repository launcher as the starting point for local checks, agent setup and CI. Preserve the selected repository across these steps. Keep unlisted project names local.
- Show a measurement with its denominator, scope and observation date. Label untested builds explicitly. Keep library, isolated reader, application and network results distinct.
- Keep a text or table route through every visualization. Give interactive charts keyboard controls and a visible selected state. Use symbols and text alongside color.

## Shared rules

[Layout and text tokens](app/tokens.css) apply from the root layout. [Navigation styles](app/navigation.css) define the Vardek palette, Geist families, focus and sticky offsets. Use the same tokens in CSS modules and global styles.

| Role | Token | Default |
| --- | --- | --- |
| Icon to label | `--space-2` | 8px |
| Related fields | `--space-3` | 12px |
| Control inset | `--space-4` | 16px |
| Panel inset | `--gutter` | 16–24px |
| Section separation | `--space-8` or `--space-12` | 32 or 48px |
| Caption and dense data | `--text-caption`, `--text-data` | 12 and 13px |
| Actions and body | `--text-label`, `--text-body` | 14 and 16px |
| Lead and local title | `--text-lead`, `--text-title` | 18 and 20px |
| Report section | `--text-report-heading` | 24–32px |
| Report title | `--text-display` | 34–58px |

Use one 4px spacing scale. The suffix on `--space-N` counts four-pixel units. Reserve 1–3px adjustments for hairlines, chart seams and optical alignment. Chart coordinates, icon sizes and sticky offsets have their own geometry. Use rem units for text and tabular numbers for comparable metrics. Keep the logotype at its optical size.

Use the 1280px page maximum and fluid gutters. Report introductions divide available space 14:10 between the task and its summary, then stack at 850px. Give content columns a zero minimum so long names can wrap. Keep wide tables locally scrollable with an accessible label. Keep the whole page within the viewport.

Use the black canvas, neutral panels and light text. Reserve saturated colors for evidence, actions and state. Maintain contrast against the actual surface. Keep body text at least 4.5:1 and large text at least 3:1. Use a visible focus outline or a clearly outlined field group. Primary actions should be at least 44 CSS pixels high. Support reduced motion and system colors.

## Review a change

Run `pnpm typecheck`, `pnpm build` and `pnpm exec playwright test`. Inspect the primary task at 320px, tablet and desktop widths. Increase text size to 200% and verify that the Sections menu still reaches every report. Tab through search, filters, charts and copy actions. Confirm that sticky bars leave focused items visible and that a copied deep link restores its state.

## References and decisions

- [Apple HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout) and [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) guide the hierarchy, resizing and nonvisual paths.
- [Fluent 2 layout](https://fluent2.microsoft.design/layout) informs the 4px base. [Atlassian spacing](https://atlassian.design/foundations/spacing) informs the common 8px intervals within that scale.
- [Ant Design grid](https://ant.design/components/grid/) informs the proportional report split. [Carbon spacing](https://carbondesignsystem.com/building-blocks/foundations/spacing/overview/) informs the shared spacing and type roles.
- [Material 3 adaptive layouts](https://developer.android.com/codelabs/adaptive-material-guidance) inform how navigation and actions respond to available width.

## Reusable brief for an agent

> Read DESIGN.md and the shared tokens before editing a view. Identify the user's first action and the evidence they need. Reuse an existing component where possible. Apply SolPQ’s spacing scale, text roles and keyboard behavior. Preserve the selected repository, filters and deep links. Check the rendered result at compact and wide widths, with enlarged text, keyboard navigation, forced colors and reduced motion. Report any remaining exceptions.
