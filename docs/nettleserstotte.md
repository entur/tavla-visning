# Nettleserstøtte og eldre skjermer

Tavla vises ofte på skjermer med gamle, innebygde nettlesere som ikke kan oppdateres. Bygget må derfor
fungere i nettlesere som er mange år gamle.

## Hvilke nettlesere vi støtter

Den offisielle listen over eldste støttede versjoner står i FAQ-en i tavla-repoet
(`tavla/app/hjelp/components/Questions.tsx`, «Hvilke eldre nettlesere støttes?»). Hold den listen
oppdatert, ikke kopier den hit.

Det tavla-visning faktisk bygger for, er `targets: ['chrome>=49']` i `@vitejs/plugin-legacy`
(`vite.config.ts`). Bygget er altså bare innstilt mot Chrome 49. De andre nettleserne i FAQ-en
(Firefox, Safari, Edge, Opera) er ikke med i `targets`. De fungerer trolig likevel, siden de støtter
omtrent samme syntaks som Chrome 49 og alle polyfills lastes uansett (se under), men det er ikke
noe bygget garanterer.

## Testede skjermer

Samsung-skjermer med Tizen, testet i januar 2025. Det var før Vite-versjonen fantes (repoet startet
november 2025), så resultatene gjelder den gamle Next.js-versjonen:

| Tizen | Nettleser          | Resultat                    |
| ----- | ------------------ | --------------------------- |
| 4.0   | Chrome 56          | Fungerer                    |
| 3.0   | Chrome 47          | Fungerer, men uten farger   |
| 2.4   | SamsungBrowser 1.1 | Fungerer ikke               |

Chrome 47 er under `targets` (Chrome 49), så Tizen 3.0 er ikke forventet å fungere fullt ut.

## Slik fungerer bygget

`@vitejs/plugin-legacy` lager to sett med JavaScript:

- **Moderne chunks** (`<script type="module">`): bare for nyere nettlesere. Plugin-en setter selv
  `build.target` til sine standardverdier (`es2020`, Chrome/Edge 105, Firefox 106, Safari 16.4), og et
  innebygd skript i `index.html` sjekker blant annet `import.meta.resolve` før de moderne chunkene
  brukes.
- **Legacy-chunks** (`*-legacy-*.js`): for alt eldre, inkludert Chrome 49. Lastes via
  `<script nomodule>`, eller av sjekkskriptet hvis nettleseren støtter moduler, men er eldre enn
  grensen over.
  Plugin-en transpilerer hele den ferdige chunken med Babel mot `targets`. Avhengigheter i
  `node_modules` blir dermed også transpilert, ikke bare vår egen kode.

Legacy-chunkene er ikke ES5. Chrome 49 støtter arrow functions, template literals, `class`,
`let`/`const` og destrukturering, så Babel lar dette stå. Det som transpileres bort, er syntaks som er
nyere enn Chrome 49, som `async`/`await`, `**`, `?.`, `??` og object spread.

Polyfills:

- `src/main.tsx` importerer `core-js/stable`, `regenerator-runtime/runtime`,
  `abortcontroller-polyfill` (brukes av `AbortController` i `src/graphql/utils.ts`) og `whatwg-fetch`.
  `core-js/stable` lastes dermed i sin helhet, også i moderne nettlesere.
- I tillegg legger `@vitejs/plugin-legacy` til polyfills ut fra hva koden bruker
  (`polyfills-legacy-*.js`, og `polyfills-*.js` for moderne nettlesere fordi `modernPolyfills: true`).

CSS: `autoprefixer` (via `postcss.config.cjs`) leser `browserslist` i `package.json` (`chrome > 47`).
Den verdien brukes bare til CSS, ikke til JavaScript.

### Designsystemet (`@entur/*`)

`@entur/*`-pakkene publiseres med moderne syntaks, blant annet arrow functions. Det er ikke et
problem: de havner i de samme chunkene som resten av koden og blir transpilert mot Chrome 49 i
legacy-bygget. Arrow functions blir stående fordi Chrome 49 støtter dem. Sjekken under fanger det opp
hvis en ny versjon av en pakke tar i bruk syntaks som er for ny.

## Teste en endring mot gamle nettlesere

1. Bygg appen:
   ```bash
   pnpm build
   ```
2. Sjekk at legacy-chunkene ikke inneholder syntaks nyere enn ES2015:
   ```bash
   pnpm dlx es-check es6 'dist/assets/*-legacy-*.js'
   ```
   Sjekk bare legacy-filene. De moderne chunkene skal inneholde nyere syntaks.
3. Test i en ekte gammel nettleser med BrowserStack Live og `pnpm preview`, slik det står i
   README-en under «Teste lokal kode i BrowserStack». Smoketesten (`pnpm smoketest`) kjører mot Chrome 53.

`pnpm dev` leverer umodifisert moderne kode og kan ikke brukes til å teste gamle nettlesere.

## Kjente svakheter

- `build.target: 'es2015'` og `esbuild.target: 'es2015'` i `vite.config.ts` har ingen effekt.
  `build.target` overstyres av `@vitejs/plugin-legacy` (det står en advarsel om det i byggeloggen), og
  `esbuild`-valget ignoreres fordi Vite 8 bruker Oxc.
- `browserslist` (`chrome > 47`) og `targets` (`chrome>=49`) er ikke like.
- Ingen Tizen-skjermer er testet med Vite-bygget.
