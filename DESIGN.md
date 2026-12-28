---
name: COLLIDE
description: Offline Soroban footprint inspector
colors:
  primary: "#603ad6"
  primary-hover: "#4425a9"
  background: "#f7f7fb"
  surface: "#ffffff"
  ink: "#211f30"
  muted: "#646477"
  divider: "#e0dfea"
  hover: "#f1edff"
  read: "#125c54"
  read-bg: "#dbf5f2"
  write: "#8c4500"
  write-bg: "#fff0db"
typography:
  headline:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "clamp(23px, 2.3vw, 32px)"
    fontWeight: 680
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  identifier:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  control: "7px"
  panel: "13px"
spacing:
  group: "10px"
  workspace: "20px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "11px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
---

## Overview

The [desktop inspector](docs/p2/desktop.png) keeps the source, counts, conflict map and selected evidence together. The [mobile view](docs/p2/mobile.png) follows the same reading order down the page. See the [product requirements](docs/01-product.md) for the meaning of each count.

## Colors

Violet connects the selected calls, highlighted pairs, active table row and exclusion action. The graph uses a pale dotted background. Read access appears in a teal pill and write access in an amber rectangle. Each includes a letter and a word.

## Typography

Inter uses tabular numerals for comparable counts. IBM Plex Mono identifies transaction hashes, keys and JSON. Short identifiers expand to wrapping text, with a separate copy control.

## Layout

The page occupies 93% of the viewport up to 1240px. Four metrics share a strip. Below it the map and ranking sit beside a sticky inspector with a minimum width of 320px. At 850px and below the metrics form two columns, the inspector follows the map and the ranking follows the inspector. At 600px and below the graph shrinks from 310px to 265px tall.

## Elevation & Depth

Fine borders and shallow shadows separate white panels. A deeper shadow and dim backdrop distinguish open dialogs.

## Components

The graph and table share the selection. A circular number on a line counts contributing keys. Isolated calls expand below the graph. The [pair inspector](docs/p2/pair.png) groups permissions by key. During [exclusion](docs/p2/excluded.png), a notice above the metrics shows the change and offers reset.
