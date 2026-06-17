# FitFuelApp

Nieuwe lokale fitness PWA voor voeding, training, water en voortgang.

## Functies

- Dashboard met dagscore
- Calorieen, eiwit, water en trainingsvolume
- Standaardmaaltijden met snelle logknop
- Camera scanner met live barcodeherkenning en handmatige invoer
- Product lookup via Open Food Facts
- Gym finder die meerdere gymtypes zoekt op basis van je trainingsschema
- Macro menu met 2 rijen: recepten en kant-en-klare opties
- Maaltijden en workouts opslaan in `localStorage`
- Weekgrafiek voor calorieen
- Dagplanning en waterknoppen
- Profiel met doelen
- PWA manifest en service worker

## Starten

```bash
cd /Users/dd44/Desktop/CodingDD/fitFuelApp
python3 -m http.server 4174 --bind 127.0.0.1
```

Open daarna:

```text
http://127.0.0.1:4174
```

## Scanner

De scanner werkt op `localhost` met cameratoestemming. De app gebruikt native barcodeherkenning wanneer de browser dat ondersteunt en valt anders terug op `html5-qrcode`. Productgegevens worden opgehaald via Open Food Facts en ingevuld als maaltijd per 100g.

De app haalt cache-query's zoals `?v=...` bij het laden weg, zodat de URL weer normaal wordt:

```text
http://127.0.0.1:4174/
```
