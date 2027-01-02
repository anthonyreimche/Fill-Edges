# Fill Edges

A Safelight extension that fills the empty corners and edges left when you straighten a photo, correct its perspective or lens, so you can keep the whole frame instead of cropping them away. It copies matching texture from the rest of the photo: sky into sky, water into water, a wall's courses carried straight on. It works on your computer and uses no AI model.

## How to use it

1. Straighten the photo in **Crop & Straighten**, or correct it in **Transform**, with **Constrain to image** off, so the empty corners stay in the frame.
2. Open **Fill Edges** in Develop and turn on **Fill empty edges**. A line shows while the fill is worked out, usually a second or two.
3. Not happy with a corner? **Try another** fills the edges a different way. There are eight, and then it comes back to the first.
4. For a panorama or a scan saved with pure black or white borders, turn on **Fill blank borders too**.

Each press is one undo step. Right-click the panel's header and choose **Reset to defaults** to turn it all off.

![A photo of two dolphins has been turned level, which leaves its corners black; one switch fills them with sea.](media/clip-corners.webp)

## Things to know

- The fill follows your edit. It stays as it is through a small change of angle and any crop, and is worked out again after a larger one. Healed spots are copied healed.
- Your photo's own pixels aren't touched, but for the outermost few along an edge being filled (about 0.2 % of the photo's width), which a RAW decoder can only guess.
- The copies are taken from the photo itself, so a RAW keeps its full range and every later edit reaches the fill as it does the photo: exposure, colour, noise reduction, sharpening and masks alike. A graduated mask carries on past the edge.
- What you put on the photo carries on into a filled corner where you put it, and is never copied there: brush strokes, painted dodging and burning, a graduated filter, a light, a new sky or another photo laid over. Blurs and local contrast run on across the edge without a line. Update those extensions along with this one.
- Exports match what you see, at the photo's full size.
- Skies, water, grass, foliage, stone, tiles and plain walls fill well. A face, lettering or a one-off object cut by the edge can't be made up from the rest of the photo, and large corners may repeat something recognizable: try another fill, or crop a little tighter.
- Paste Settings, Sync and presets carry the switches, never the fill: each photo is filled from itself. A virtual copy shares its original's fill where their edges are the same.
- The first fill after you install Safelight or change your extensions takes longer, about ten to thirty seconds, while the graphics card gets ready, and Develop may pause for part of it. A photo turned far, or with large corners, takes a few seconds. Fills are kept with the photo, so opening it again doesn't work them out again.
- No fill reaches further than half the photo's width or height past its edge. Anything beyond stays blank.
- While a fill shows, a view zoomed in on it stays at the size Develop holds the photo at, so photo and fill look equally sharp. Exports use every pixel.
- With **Fill empty edges** off, the extension costs nothing: the renderer leaves it out.

## Languages

The panel and its notices follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## Development

```bash
npm install
npm run check      # typecheck, build and unit tests
npm run test:gpu   # the stages on the real renderer; needs a Safelight checkout (SAFELIGHT_CORE)
```

`src/fill/` works out the fill and knows nothing of Safelight. It follows two published methods: Kaiming He and Jian Sun, "Statistics of Patch Offsets for Image Completion" (2012), for choosing what to copy, and Patrick Pérez, Michel Gangnet and Andrew Blake, "Poisson Image Editing" (2003), for hiding the seams.

## Licence

GPL-3.0-or-later. See `LICENSE`.
