# QoreGauntlet v4 — reference notes

December 2, 2026. Research was read-only. The primary benchmark is Dub, not a generic SaaS moodboard. The v3 [research notes](reference-notes.md) and [screenshots](../../demo/redesign-v3-shots/) remain historical baselines.

## Primary evidence: Dub

| Source inspected | Observation and decision |
|---|---|
| [Homepage](https://dub.co/) | Browser-computed light body `#fafafa`, text `#0a0a0a`, neutral `#e5e5e5` base rules. Inter 14px/500 nav and 20px/400 hero paragraph, 12px/500 white 1px pill, 48px/500 Satoshi desktop heading. Hero buttons are 14px/500 with 1px borders and 8px corners: black/white and white/neutral. Desktop and phone show a centered, softly framed opening followed by UI. Take the rhythm and action contrast, not the marketing copy or colour washes. |
| [Links](https://dub.co/links) and [Analytics](https://dub.co/analytics) | Same light tokens and control styling across centered and left-aligned intros. Quiet nav active backgrounds; charts and isolated product colours appear after the primary story. Leave gradients and bespoke product art behind. |
| [Analytics overview](https://dub.co/help/article/dub-analytics), [analytics demo image](https://assets.dub.co/cms/analytics-demo-02.png), [Events UI image](https://assets.dub.co/cms/events-stream-dashboard-01.png) | The docs are scannable through modest headings and scoped navigation. Public captures show near-white frames, rounded corners, neutral separators and emphasis inside data. Use small headers and a real table, not charts when no trend is being communicated. |
| [Public sign-in](https://app.dub.co/login) | Public shell only; no account or authenticated workspace was accessed. No conclusions rely on the gated app or its dark mode. |

## Pinterest: targeted visual search

Queries through the global Pinterest MCP: `Dub.co Dub links dashboard black white link analytics UI table Dub design`; `minimal monochrome SaaS landing page centered typography black white dot grid dashboard product screenshot`; `minimal monochrome developer dashboard tables status badges settings form Vercel Linear interface`. Actual previews were inspected. Dub-specific query did not return a confirmed first-party capture. Returned anonymous rows lacked pin URLs; boards, image URLs and sources below identify the inspected material.

- **Shortlist:** [Midday capture](https://i.pinimg.com/originals/8f/f4/02/8ff4021d3cc257aac593acd3dd55968c.jpg), [source](https://maxibestof.one/websites/81906-midday), [board](https://www.pinterest.com/mokhtarsaghafi/uiux-inspiration/). Use one substantial product frame after the promise; not the dark gradient backing or product imagery.
- **Shortlist:** [light dashboard](https://i.pinimg.com/originals/4b/41/88/4b418864b00bc52845e4db6735593bee.jpg), [board](https://www.pinterest.com/ifeanyichukwuulasika/product-design/). Use soft structure, numeric alignment and a plain active control; leave the charts and persistent sidebar.
- Also inspected: [dark dashboard](https://i.pinimg.com/originals/58/f8/50/58f8503fbe7c72365583cbe0344b0afa.jpg) ([board](https://www.pinterest.com/slavikbushko/dashboards/)) for layered near-blacks; [Onbase](https://i.pinimg.com/originals/b9/3c/79/b93c7988ec195fff4ea2ae2c94a1f75d.jpg) ([board](https://www.pinterest.com/sambond16503323/ux-components/)) for segmented controls; and [Awsmd dashboard](https://dribbble.com/shots/21673507-Task-Management-Dashboard) ([preview](https://i.pinimg.com/originals/54/6c/2f/546c2fcb4ac63e7a6a5b9db1ae1bacee.png)) as a counterexample to overly dark timeline/KPI cards.

## Framer Marketplace: SaaS

Opened five [SaaS category](https://www.framer.com/marketplace/templates/categories/saas/) detail pages and their linked live previews in Chromium at 1440px and 390px. Some entry animations delayed initial rendering (Metrivo desktop and Rescale phone did not settle in the short capture window); their recommendations rely on the visible counterpart, not a claimed complete comparison.

| Candidate | Adopt or reject |
|---|---|
| **[Alytics](https://www.framer.com/marketplace/templates/alytics/)** · [preview](https://alytics.framer.website/) | Shortlist: controlled headline width and a single proof frame across breakpoints. Skip floating logos, blue glow and badge claims. |
| **[Finly](https://www.framer.com/marketplace/templates/finly/)** · [preview](https://finly.framer.wiki/) | Shortlist: explanatory pill plus a clear dark/light CTA pair; tidy and usable on phone. Reject the purple banner, testimonial claims and photographic panels. |
| [Basis UI Kit](https://www.framer.com/marketplace/templates/basis-ui-kit/) · [preview](https://basis.framer.ai/) | Dark border/white CTA separation stays legible in the stacked phone layout. Blue gradients and video-heavy proof are unnecessary here. |
| [Metrivo: Untangle](https://www.framer.com/marketplace/templates/metrivo-untangle/) · [preview](https://metrivo.framer.website/) | Mobile stacked opening reads immediately. The saturated background and floating content put too much emphasis on atmosphere. |
| [Rescale](https://www.framer.com/marketplace/templates/rescale/) · [preview](https://rescale.framer.ai/) | Floating desktop bar and dual actions tested visually; weak button contrast and multi-coloured type conflict with this brief. |

Reference material is for analysis, not reuse. No artwork, product screenshots, marks, marketing text or implementation code from these sites ships in the app. Link citations retain the sources; QA comparisons identify external material as reference, not as QoreGauntlet output.
