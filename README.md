# showcase

A two-page static storefront for Strata, a fictional spray booth filter.

- `index.html`: homepage
- `strata.html`: product page

There is no build step. To run it locally, serve the folder (`python -m http.server`) and open the address it prints. Opening the files directly won't work, because browsers block JavaScript modules on `file://`.

To publish on GitHub Pages: Settings → Pages → Deploy from a branch → `main`, `/ (root)`.

| File | What it does |
| --- | --- |
| `js/filter.js` | Three.js filter model, paint mist and render loop |
| `js/overspray.js` | p5.js spray-gun demo |
| `js/ui.js` | Bag drawer, paint swatches, reveals, animated icons (Motion, GSAP) |
| `js/bag.js` | Bag contents and totals. Test with `node js/bag.test.mjs` |
| `js/home.js`, `js/product.js` | Page setup |
