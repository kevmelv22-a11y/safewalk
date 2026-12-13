# SafeWalk Staffpanel

Staff kan Premium weggeven. Een betaald abonnement via de App Store of Google Play blijft apart staan. Staff ziet geen locaties, reizen, veiligheidscodes of dwangcodes.

## Openen

1. Zet in `admin/.env` de Convex-URL van de deployment, voor productie `https://agile-capybara-401.convex.cloud`.
2. Start lokaal met `npm run dev` in `admin/`, of bouw met `npm run build` en host de map `admin/dist` statisch (bijvoorbeeld Cloudflare Pages op het gratis plan). Zet de site niet in een openbare zoekindex; `index.html` heeft al `noindex`.
3. Log in met het e-mailadres en wachtwoord van een SafeWalk-account dat staff of beheerder is.

Een gewoon account ziet “Geen toegang”. De server weigert dezelfde verzoeken ook zonder de pagina.

Lokaal, zonder login, kun je de indeling bekijken op `http://localhost:5173/?demo=1`. Dat werkt alleen in de ontwikkelserver.

## Rollen

| Rol | Hoe | Wat |
|---|---|---|
| Beheerder | `npx convex run admin:grantAdmin '{"email":"jij@example.com"}'` | Alles van staff, plus beperken, misbruikmeldingen, statistieken, fouten en de bestaande auditlog. Op productie: `--prod`. |
| Staff | `npx convex run admin:grantStaff '{"email":"jij@example.com"}'` of, in het paneel, een beheerder kiest “Maak staff” | Gebruikers zoeken, Premium weggeven, verlengen, intrekken, logboek. |
| Intrekken staff | `npx convex run admin:grantStaff '{"email":"jij@example.com","revoke":true}'` of “Staff-rol intrekken” | Het account blijft bestaan. Cadeaus die deze persoon al gaf, blijven staan tot ze verlopen of iemand ze intrekt. |

Een beheerder is automatisch staff. Die rol haal je niet weg met “Staff-rol intrekken”; dat gaat via `grantAdmin` met `"revoke":true`.

## Premium weggeven

1. Tab **Gebruikers**. Zoek op naam of e-mail.
2. Kies de gebruiker. Je ziet gratis, betaald (winkel), uitnodigingsbeloning en een eventueel staff-cadeau, plus de rol en de aanmaakdatum.
3. Plan is altijd **Premium**. Dat is het enige betaalde plan van SafeWalk, dezelfde toegang als de entitlement `premium` in RevenueCat.
4. Kies een duur: 7 dagen, 1 maand, 3 maanden, 1 jaar, onbeperkt, of een eigen einddatum (maximaal 10 jaar vooruit).
5. Notitie is optioneel, bijvoorbeeld Tester, cadeau of compensatie.
6. **Controleren**, daarna **Bevestig en geef weg**. Het cadeau gaat meteen in.

Een nieuw cadeau vervangt een lopend staff-cadeau. Het winkelabonnement wordt niet aangepast.

## Verlengen en intrekken

Tab **Weggegeven** toont actieve en recente cadeaus, met einddatum, wie het gaf en de notitie.

- **Verlengen** telt de gekozen duur bij de huidige einddatum. Een onbeperkt cadeau kun je niet nog eens verlengen; intrekken wel.
- **Intrekken** stopt alleen het cadeau. Heeft iemand nog een betaald abonnement of een lopende uitnodigingsmaand, dan houdt die persoon Premium. Anders valt de account terug op gratis.

Tab **Logboek** toont wie wat deed, voor wie, welk plan, de duur of het einde, de notitie en het tijdstip.

## In de SafeWalk-app

Staff en beheerders zien in **Instellingen**, bovenaan, een kaart **Staffpanel**. Een gewoon account ziet die kaart niet: geen knop, geen link en geen hint. Het scherm `Instellingen → Staffpanel` gebruikt dezelfde serverfuncties als dit webpaneel (`staff.whoami`, `staff.users`, `staff.grant`, `staff.grants`, `staff.extend`, `staff.revoke`, `staff.log`, en voor beheerders `admin.setStaff`).

Komt iemand zonder die rol toch op het scherm, dan staat er alleen een melding dat er geen toegang is. De lijsten met gebruikers, cadeaus en het logboek worden dan niet opgevraagd.

De kaart zit in de app-build. Daar is een nieuwe build voor nodig voordat hij in de geïnstalleerde app staat. De Convex-functies zelf zijn dezelfde als van dit paneel; voor alleen deze app-schermen is geen nieuwe Convex-deploy nodig.

## Wat de app doet

De server telt een actief, niet ingetrokken en niet verlopen cadeau als Premium, naast een aankoop. Verlopen of intrekken gebeurt vanzelf bij de volgende controle: er is geen aparte taak nodig. De app toont op Premium en in Instellingen een zin als het Premium van het team komt. Die zin zit in het Nederlands, Engels, Duits, Frans, Spaans, Turks, Arabisch en Pools.

Een bestaande app-build die al naar `premium` op de server kijkt, krijgt de toegang zodra de Convex-functies live staan. De nieuwe zin in de app komt mee met een update van de app.
