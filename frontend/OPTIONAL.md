# Opcionalni renderer

React + Vite build je validiran s Canvas rendererom, prenesenim iz prethodnog GraphLaba. Cytoscape.js adapter je pripremljen u `src/components.jsx`; Vite ga tada uključi ako je paket instaliran prije builda.

Iz foldera projekta, uz dostupan npm registry:

```powershell
npm.cmd --prefix frontend install cytoscape
npm.cmd --prefix frontend run build
```

Nakon ponovnog pokretanja GraphLaba provjeri da legenda grafa kaže **Cytoscape.js**, umjesto **Canvas**. Ako se Cytoscape inicijalizacija ne uspije, aplikacija koristi Canvas. Backend rezultat uvijek ostaje isti. Cytoscape nije potreban za funkcionalnost algoritama ni za lokalni rad.

Frontend je React JSX; TypeScript migracija nije nužna za akademsko jezgro. Grafikoni su lokalni React/CSS i SVG, bez dodatne zavisnosti.
