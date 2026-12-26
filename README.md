# Smart Home Dashboard

Interactief 3D-dashboard voor een slim huis, voor iPhone, iPad en computer. Deze versie draait op **verzonnen demogegevens**: er is niets aan een echt huis gekoppeld.

**Demo bekijken: https://brakecogames.github.io/HomeDashboard/**

## Wat kun je proberen?

- **Kijk rond:** sleep om te verschuiven, knijp of scroll om te zoomen, draai met twee vingers.
- **Kies een verdieping:** Buiten, Zolder, 1e of Begane grond.
- **Tik op lampen, kamers en apparaten:** schakel licht, stel temperaturen in en open grafieken van energie, water, laadpaal en meer.
- **Tik op het weer:** kies zelf het tijdstip en het weer.

## Zelf draaien

```
npm install
npm run dev
```

`npm run build -- --outDir docs --emptyOutDir` maakt de online versie in `docs/`.

De app kan ook koppelen met een eigen Home Assistant, via het knopje "Demo met nepdata". Inloggen loopt via je eigen Home Assistant.

## Gebruikt werk van anderen

De vormgeving is gebaseerd op Solid Glass (MIT). De zombie, pompoen en heks zijn aangepaste modellen met licentie CC-BY-4.0. Namen en links staan in [public/licenties.txt](public/licenties.txt).
Tesla, Cupra en andere merknamen zijn van hun eigenaren; dit project heeft geen band met die bedrijven.
