# Plan: de kaarten (wereldkaart en stadskaart)

## Probleem nu
- Twee kaarten (reiskaart en stadskaart) met dezelfde knop, onduidelijk welke je opent en waarom.
- Vaag en niet mooi: weinig herkenbare pinnen, geen duidelijke "jij bent hier", geen eigen stijl.
- Er ligt al een voorstel "twee kaarten met elk één taak" (ROADMAP), dat wacht nog op jouw ja. Dit plan werkt dat uit.

## Het idee
- Eén kaartscherm met twee bladzijden en een duidelijk tabje bovenin: Wereld en Stad. Je tikt ertussen, de rest van het scherm blijft gelijk.
- Eén stijl: een perkamenten kaart in de medievale wereld, met schattige tekenpoppetjes en kleine tekeningen. Geen kale cirkels.
- Wereld = waar je heen reist. Stad = waar je in de stad heen loopt.

## Wereldkaart
- Elke plek is een herkenbare tekening: tavern, plein en stad, land, mijn, crypt, strand, park, hotel, carnaval.
- Verbindingen als paden. Plekken die nog dicht zijn staan op de kaart als een dichte wolk met een korte hint, niet verborgen.
- Een poppetje "jij bent hier", een wegwijzer voor de volgende plek en een kleine vlag bij wat vandaag nieuw is.
- Eén tik kiest, een tweede tik of knop reist. Zo reis je nooit per ongeluk (deurintentie blijft).

## Stadskaart
- Ziet er uit als de echte stad: fontein, ringweg, kraampjes met de naam van de verkoper, huizen, poorten, park en strand.
- Tik op een kraam of deur: het poppetje loopt er heen (geen teleport), met een lijn over de route. Niets verplaatst zonder dat jij loopt.
- Legenda met drie pinkleuren: winkels, deuren naar andere plekken, wat vandaag speciaal is.
- Wijken (marktwijk later, zie PLAN-TOWN-DISTRICTS) krijgen een eigen kleur en naam.

## Gedeeld
- Zelfde frame, titel, sluitknop en tabs; op een telefoon één kolom, op pc een brede kaart met een zijlijst.
- Altijd "jij bent hier", altijd een weg terug, geen tekstmuur. Teksten op leestempo en leesbaar op 360 breed.
- Past in het lagen-contract van het clutter-werk: de kaart wordt een volwaardig paneel, geen meldingen eroverheen.
- De gids (kikker) wijst op de kaart met dezelfde pinnen; geen losse pijl die ergens anders staat.

## Bouwen in stukken
- Stap 1: onderzoek in het spel wat er nu staat, met schermafbeeldingen op 412 en 360, en een ontwerpblad met drie voorstellen voor jou.
- Stap 2: het gedeelde kaartframe met de twee tabs en de nieuwe stijl.
- Stap 3: wereldkaart met tekeningen, wolken en hints.
- Stap 4: stadskaart met lopen naar een kraam of deur.
- Stap 5: nieuwe plekken (strand, park, carnaval, wijken) automatisch op de kaart via de gefaseerde ontdekking.
- Elke stap eerst gezien door een tester op een telefoon voordat het live gaat.

## Wat het kost en risico
- Geen nieuwe regels in `shared/`, alleen weergave en data; geen SAVE-wijziging verwacht.
- Het stadsmodel (squareTris) heeft een driehoekenlimiet; de kaart zelf is 2D en zwaar-vrij.
- Risico: te veel opnieuw tekenen. Daarom eerst het ontwerpblad met jouw keuze.

## Vragen aan jou
- Twee tabs op één scherm, of toch twee aparte knoppen?
- Moet de stadskaart je laten lopen met één tik, of alleen laten zien waar iets is?
- Wil je liever een tekenkaart (perkament met tekeningen) of een nette plattegrond met icoontjes?
