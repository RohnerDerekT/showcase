Third-party code, stored here so the site needs no build step or CDN.

| Library | Version | License |
| --- | --- | --- |
| three (with RoomEnvironment) | 0.188.0 | MIT |
| gsap + ScrollTrigger | 3.15.1 | GSAP Standard "no charge" license, https://gsap.com/standard-license |
| motion | 15.0.4 | MIT |
| p5 | 1.11.13 | LGPL-2.1 |
| Archivo (`assets/archivo.woff2`) | variable | SIL OFL 1.1 |

All are the published files except `three.min.js`, because three no longer ships a minified build. To remake it:

```
echo "export * from 'three'; export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';" > entry.js
npx esbuild entry.js --bundle --minify --format=esm --outfile=three.min.js
```
