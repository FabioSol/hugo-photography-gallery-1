# hugo-photography-gallery-1

The **Rooms** theme: a gallery that feels like walking a museum wall. Built on
[hugo-photography](https://github.com/FabioSol/hugo-photography) (imported by this module).

An entrance, then one story per section stacked vertically (swipe up/down); inside a story you swipe along the wall.
Photos are never cropped. Notes sit beside a photo, below it, or on their own slide, whichever fits the screen
(re-decided on rotation). Every photo has its own page (`/<story>-<number>/`), the exhibition opened at that photo;
the address bar follows the viewer, so sharing always gives the current photo's link. `?debug=1` tags where each
note was placed; `?slow=1` delays sharp images to judge the loading.

## What a site provides

| What | Where |
|---|---|
| Entrance text | `content/_index.md`: `entrance: …` |
| Stories (order, title, date, texts) | `content/<story>/_index.md`: `weight`, `title`, `date` (optional: leave it out and the title card shows only the photo count), `notes` (about one photo, keyed by photo name), `walls` (a text on its own slide after a photo) |
| Photos | `data/photos.json` + `static/photos/`, in the hugo-photography manifest format |
| Link preview of the front page | `params.cover` (a photo id) |

## Site config

```toml
[module]
  [[module.imports]]
    path = "github.com/FabioSol/hugo-photography-gallery-1"

[outputs]
  _merge = "deep"      # take this theme's collection.json output (what the index lists)
```

`disableKinds = ["taxonomy", "term", "rss"]` is recommended (a gallery has no taxonomies or feed).
The theme ships a content adapter (`content/_content.gotmpl`) that makes the per-photo pages from `data/photos.json`.
