# Optimalizácia Egressu a načítavania skupín

## Biblia – trvalá lokálna cache

Biblické preklady sú verejné dáta v `public.bible_translations`. Pred optimalizáciou aplikácia po zmene relácie stiahla celý JSON payload vybraného prekladu a držala ho iba v pamäti JavaScriptu.

Nová implementácia:
1. Pri načítaní najprv stiahne malé metadáta `translation, updated_at, source`.
2. Overí v IndexedDB, či má klient payload s rovnakým `updated_at`.
3. Ak je verzia aktuálna, používa lokálny payload bez sťahovania celej Biblie.
4. Ak sa `updated_at` zmenilo alebo cache chýba, stiahne celý payload a uloží ho do IndexedDB.
5. Ak IndexedDB nie je dostupná alebo zápis zlyhá, aplikácia pokračuje cez sieť.

Toto nemení zdroj pravdy: Supabase ostáva autoritatívnym úložiskom. Cache je len optimalizácia klienta. Aktualizácia textu sa prejaví automaticky po zmene `updated_at`.

Poznámka: ide o lokálnu cache v konkrétnom prehliadači/zariadení. Prvé načítanie konkrétneho prekladu stále prenesie celý payload. Záloha, vymazanie dát webu alebo iné zariadenie spôsobí nové prvé načítanie.

## Skupiny – počet DB požiadaviek

- `groups` sa načítavajú iba so stĺpcami, ktoré UI používa.
- `getSummary()` načíta len metadata skupiny a neťahá členov.
- `loadGroups()` zbiera ID členov naprieč skupinami a načíta ich súhrny jedným `IN (...)` dotazom namiesto jednej požiadavky na každého člena.
- `pushSummary()` preskočí opakovaný upsert, ak je obsah súhrnu nezmenený.
- Snapshot polling beží každých 120 sekúnd, len pri viditeľnej karte; súbežné fetchy a opakované načítanie po prechode do popredia sú obmedzené.
- Obnova skupinového prehľadu beží každých 120 sekúnd len v skupinovom zobrazení.

## Čo sa nemení

- RLS, oprávnenia, skupinová logika, dátový model a verejné biblické dáta.
- Žiadne súbory sa nepresúvajú mimo Supabase.
- Žiadna migrácia databázy ani produkčné nasadenie nie sú súčasťou PR.

## Testy pred merge

Otestovať čerstvý profil prehliadača (prvé stiahnutie), druhé otvorenie (cache hit), zmenu `updated_at`, IndexedDB nedostupnú, načítanie kapitoly a zmenu prekladu. Ďalej otestovať skupiny, pozvánky, odchod, zmenu názvu, plán, členov a súhrny.
