# 🖥️ Tavla Visning

Tavla Visning er sanntids avgangstavler for kollektivtrafikk (Entur), optimalisert for lett rendering på skjermer. Bygget med **Vite + React** (omskrevet fra en tidligere Next.js / Pages Router-versjon).

## 📦 Forutsetninger

- **Node** 22.22.2+ eller 24.15.0+ (se `engines.node` i package.json for full spesifikasjon)
- **pnpm** ≥ 10.26.0
- Den **lokale Tavla-databasen** fra det opprinnelige Next.js-repoet må kjøre på `localhost:3000`. Appen henter board-konfigurasjon derfra.

## 🚀 Komme i gang

1. Kjør opp [tavla-admin](https://github.com/entur/tavla) lokalt (`localhost:3000`).
2. Installer avhengigheter:
   ```bash
   pnpm install
   ```
3. Start utviklingsserveren:
   ```bash
   pnpm dev
   ```
4. Åpne en tavle i nettleseren med en `boardId` (UUID) fra databasen:
   ```
   localhost:5173/[boardId]
   ```

## 🛠️ Kommandoer

| Kommando       | Beskrivelse                                |
| -------------- | ------------------------------------------ |
| `pnpm dev`     | Start Vite-utviklingsserver (port 5173)    |
| `pnpm build`   | TypeScript-sjekk + produksjonsbygg         |
| `pnpm preview` | Forhåndsvis produksjonsbygget lokalt       |
| `pnpm lint`    | Biome: lint, formatering og import-rekkefølge (kjøres i CI) |
| `pnpm fix`     | Auto-fiks formatering, imports og trygge lint-feil |
| `pnpm format`  | Sjekk formatering med Biome (skriver ikke) |
| `pnpm codegen` | Regenerer GraphQL-typer fra schema         |

Formatering håndheves automatisk via husky + lint-staged ved commit (kun på stagede filer), og `pnpm lint` kjøres i CI.

## 🧪 Smoketest

Smoketesten kjøres via **BrowserStack** og verifiserer at siden lastes inn på eldre versjon av Chrome.


### Forutsetninger

- BrowserStack-konto med Automate-tilgang
- `BROWSERSTACK_USERNAME` og `BROWSERSTACK_ACCESS_KEY` — hentes fra [BrowserStack Account Settings](https://automate.browserstack.com/dashboard/v2/profile)

### Kjøre smoketest lokalt

Fra prosjektets rotmappe:

```bash
BROWSERSTACK_USERNAME=ditt-brukernavn \
BROWSERSTACK_ACCESS_KEY=din-nøkkel \
pnpm smoketest
```

Testen er hardkoded mot `https://vis-tavla.dev.entur.no`. Gjør endringer i workflow-filene for å endre URL.

Resultater vises i BrowserStack Automate-dashboardet under prosjektet `tavla-visning`.

### Kjøre smoketest via GitHub Actions

Smoketesten kan testes i GitHub Actions ved å opprette en branch `smoketest` og pushe til denne.

### Teste lokal kode i BrowserStack

Med BrowserStack Live og Local Testing kan du åpne din lokale versjon av appen i en eldre nettleser hos BrowserStack, f.eks. Chrome 53 som smoketesten bruker.

> **Bruk Chrome.**  Per 30.11.2026 fikk vi det ikke til å fungere i Safari

1. Bygg appen:
   ```bash
   pnpm build
   ```
2. Start appen lokalt:
   ```bash
   pnpm preview
   ```
   Bruk `preview`, ikke `pnpm dev`. Dev-serveren leverer moderne JavaScript, så eldre nettlesere klarer ikke å kjøre den.
3. Logg inn på [BrowserStack Live](https://live.browserstack.com) i Chrome.
4. Slå på Local Testing og installer BrowserStack Local-utvidelsen når du blir bedt om det.
5. Velg OS og nettleser (f.eks. Windows + Chrome 53), og åpne `http://localhost:4173/[boardId]` eller `http://localhost:4173/stop/NSR:StopPlace:59872`.

> NB: Merk at endringer du gjør i koden vil kreve at du kjører steg 1 igjen

## 🧭 Videre lesing

- [`CLAUDE.md`](CLAUDE.md) — detaljert arkitektur, datakjede, sanntidsmekanismer, path-aliaser og kodestil.
- [`docs/EXPLORER_LINKS.md`](docs/EXPLORER_LINKS.md) — GraphQL Explorer-lenker for spørringene.

## Lisenser og betingelser

Copyright © Entur AS. Licensed under the EUPL.

- **Kode:** [EUPL-1.2](LICENSE)
- **Fonter:** Nationale-fontene som `src/Shared/styles/fonts.css` viser til har egen lisens ([Nationale](https://playtype.com/typefaces/nationale/)) og er ikke omfattet av EUPL.
- **Logoer, illustrasjoner og bilder:** Bildefilene i `src/Shared/assets/logos/`, `src/Shared/assets/illustrations/` og ikonene i `public/` er ikke omfattet av EUPL. Alle rettigheter forbeholdt Entur AS. Tredjepartslogoer tilhører sine eiere.
- **Varemerker:** EUPL gir ingen rett til å bruke Enturs navn eller varemerker.
