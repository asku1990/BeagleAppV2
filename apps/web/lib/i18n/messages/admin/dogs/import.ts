export const fiAdminDogsImportMessages = {
  "admin.dogs.import.review.explain":
    "Päivitys näyttää tallennettavan muutoksen: nykyinen arvo → uusi arvo. Viiva tarkoittaa tyhjää arvoa. Varoitukset kertovat, mitä jätetään tuomatta tai mihin pitää kiinnittää huomiota. Mahdollisen duplikaatin kohdalla vahvistaminen luo uuden koiran. Yksikin estävä virhe estää koko tuonnin.",
  "admin.dogs.import.value.male": "Uros",
  "admin.dogs.import.value.female": "Narttu",
  "admin.dogs.import.value.unknown": "Ei tiedossa",
  "admin.dogs.import.issue.POSSIBLE_EXISTING_DOG":
    "Mahdollinen samanniminen koira löytyi",
  "admin.dogs.import.duplicate.title": "Tarkista ennen uuden koiran luomista",
  "admin.dogs.import.duplicate.source": "Excelissä:",
  "admin.dogs.import.duplicate.database": "Tietokannassa:",
  "admin.dogs.import.duplicate.matches": "Täsmäävät tiedot",
  "admin.dogs.import.duplicate.notCompared": "Tietoja ei voitu verrata",
  "admin.dogs.import.duplicate.missing.SOURCE": "puuttuu Excelistä",
  "admin.dogs.import.duplicate.missing.DATABASE": "puuttuu tietokannasta",
  "admin.dogs.import.duplicate.missing.BOTH":
    "puuttuu Excelistä ja tietokannasta",
  "admin.dogs.import.duplicate.willCreate":
    "Vahvistaminen luo Excelin koiran uutena koirana.",
  "admin.dogs.import.duplicate.nextStep":
    "Jos kyseessä on sama koira, lisää Excelin rekisterinumero olemassa olevan koiran lisärekisterinumeroksi ja tarkista esikatselu uudelleen. Jos kyseessä on eri koira, voit jatkaa.",
  "admin.dogs.import.duplicate.checkFailed":
    "Mahdollisia duplikaatteja ei voitu tarkistaa. Yritä esikatselua uudelleen.",
  "admin.dogs.import.review.workbook": "Tiedosto",
  "admin.dogs.import.issue.unknownColor":
    "Väriä ei voitu tunnistaa. Tuonti ei muuta väriä.",
  "admin.dogs.import.issue.sameDog": "Useampi rivi viittaa samaan koiraan",
  "admin.dogs.import.issue.duplicateHeader":
    "Sama sarakeotsikko esiintyy useasti",
  "admin.dogs.import.issue.missingHeader": "Pakollinen sarake puuttuu",
  "admin.dogs.import.issue.optionalHeader": "Valinnainen sarake puuttuu",
  "admin.dogs.import.issue.unnamedHeader":
    "Tietoja sarakkeessa, jolta puuttuu otsikko",
  "admin.dogs.import.issue.ignoredHeader": "Tuntematon sarake ohitetaan",
  "admin.dogs.import.issue.extraSheets":
    "Vain ensimmäinen laskentataulukko tuodaan",
  "admin.dogs.import.issue.collision":
    "Rekisterinumero ei yksilöi tietokannan rekisteröintiä",
  "admin.dogs.import.issue.unreadable": "Tiedostoa ei voitu lukea",
  "admin.dogs.import.issue.limit": "Tiedosto ylittää tuonnin kokorajan",
  "admin.dogs.import.field.registeredOn": "Rekisteröintipäivä",
  "admin.dogs.import.field.origin": "Alkuperä",
  "admin.dogs.import.field.country": "Alkuperämaa",
  "admin.dogs.import.field.tail": "Häntä",
  "admin.dogs.import.field.color": "Väri",
  "admin.dogs.import.field.birthDate": "Syntymäaika",
  "admin.dogs.import.field.name": "Nimi",
  "admin.dogs.import.field.sex": "Sukupuoli",
  "admin.dogs.import.field.sire": "Isän rekisterinumero",
  "admin.dogs.import.field.dam": "Emän rekisterinumero",
  "admin.dogs.import.field.status": "Koiran tila",
  "admin.dogs.import.field.registration": "Rekisterinumero",
  "admin.dogs.import.button": "Tuo rekisteritiedot",
  "admin.dogs.import.title": "Rekisteritietojen tuonti",
  "admin.dogs.import.source": "Suomen koirarekisteri · .xlsx · enintään 10 MiB",
  "admin.dogs.import.steps": "1. Lataa tiedosto  2. Tarkista  3. Vahvista",
  "admin.dogs.import.upload.title": "Lataa tiedosto",
  "admin.dogs.import.upload.guidance":
    "Valitse .xlsx-tiedosto. Pakolliset sarakkeet: rekisterinumero, nimi, sukupuoli ja syntymäaika.",
  "admin.dogs.import.upload.review": "Tarkista tiedosto",
  "admin.dogs.import.upload.checking": "Tiedostoa tarkistetaan. Odota hetki.",
  "admin.dogs.import.upload.error":
    "Tiedoston tarkistaminen epäonnistui. Yritä uudelleen.",
  "admin.dogs.import.selected": "Valittu tiedosto",
  "admin.dogs.import.replace": "Vaihda tiedosto",
  "admin.dogs.import.review.title": "Tarkista tuonti",
  "admin.dogs.import.review.validationBlocked":
    "Tarkistuksessa löytyi tuonnin estäviä virheitä.",
  "admin.dogs.import.review.validationWarnings":
    "Tiedosto tarkistettu. Katso varoitukset ennen tuontia.",
  "admin.dogs.import.review.validationReady": "Tiedosto tarkistettu.",
  "admin.dogs.import.review.rows": "Lähderivit",
  "admin.dogs.import.review.create": "Uudet",
  "admin.dogs.import.review.update": "Päivitykset",
  "admin.dogs.import.review.unchanged": "Muuttumattomat",
  "admin.dogs.import.review.blocked": "Estävät",
  "admin.dogs.import.review.warnings": "Varoitukset",
  "admin.dogs.import.review.reference": "Sukupuuhun lisättävät vanhemmat",
  "admin.dogs.import.review.noWarnings": "Tuonnissa ei ole varoituksia.",
  "admin.dogs.import.status.CREATE": "Uusi",
  "admin.dogs.import.status.UPDATE": "Päivitys",
  "admin.dogs.import.status.UNCHANGED": "Muuttumaton",
  "admin.dogs.import.status.BLOCKED": "Estetty",
  "admin.dogs.import.review.all": "Kaikki",
  "admin.dogs.import.review.search": "Hae rekisterinumerolla",
  "admin.dogs.import.review.empty": "Ei rivejä valitulla rajauksella.",
  "admin.dogs.import.review.details": "Näytä tiedot",
  "admin.dogs.import.review.current": "Nykyinen",
  "admin.dogs.import.review.incoming": "Tuodaan",
  "admin.dogs.import.review.breeder": "Kasvattaja",
  "admin.dogs.import.review.missingKennels":
    "Kasvattajarekisteristä puuttuvat kennelnimet",
  "admin.dogs.import.review.row": "Excel-rivi",
  "admin.dogs.import.review.continue": "Jatka vahvistukseen",
  "admin.dogs.import.review.noChanges": "Ei tuotavia muutoksia.",
  "admin.dogs.import.confirm.title": "Vahvista tuonti",
  "admin.dogs.import.confirm.hash": "Työkirjan tiiviste",
  "admin.dogs.import.confirm.noClearing":
    "Tyhjät lähdearvot eivät poista tallennettuja tietoja.",
  "admin.dogs.import.confirm.back": "Palaa tarkistukseen",
  "admin.dogs.import.confirm.apply": "Tuo rekisteritiedot",
  "admin.dogs.import.confirm.blocked":
    "Tuonti estyi. Katso tarkemmat tiedot tarkistusnäkymästä.",
  "admin.dogs.import.confirm.importing":
    "Rekisteritietoja tuodaan. Odota hetki.",
  "admin.dogs.import.confirm.error":
    "Tuonnin tulosta ei voitu varmistaa. Tarkista tiedosto uudelleen ennen uutta tuontia.",
  "admin.dogs.import.complete.title": "Tuonti valmis",
  "admin.dogs.import.complete.summary": "Tuonti onnistui.",
  "admin.dogs.import.complete.created": "Luodut",
  "admin.dogs.import.complete.updated": "Päivitetyt",
  "admin.dogs.import.complete.unchanged": "Muuttumattomat",
  "admin.dogs.import.complete.reference": "Vain sukupuuhun luodut",
  "admin.dogs.import.complete.dogs": "Siirry koiriin",
  "admin.dogs.import.complete.another": "Tuo toinen tiedosto",
  "admin.dogs.import.issue.unknown": "Tuonnin huomio",
  "admin.dogs.import.issue.PARENT_SEX_CONFLICT":
    "Vanhemman sukupuoli ei vastaa roolia",
  "admin.dogs.import.issue.DOG_BREEDER_NOT_FOUND":
    "Kennelnimeä ei löydy kasvattajarekisteristä",
  "admin.dogs.import.issue.DOG_BREEDER_AMBIGUOUS":
    "Kennelnimi vastaa useaa kasvattajaa",
  "admin.dogs.import.issue.DOG_BREEDER_LINK_CONFLICT":
    "Koira on jo yhdistetty toiseen kasvattajaan",
} as const;

export const svAdminDogsImportMessages = {
  "admin.dogs.import.review.explain":
    "En uppdatering visar vad som sparas: nuvarande värde → nytt värde. Ett streck betyder att värdet saknas. Varningar visar vad som hoppas över eller behöver kontrolleras. Om en möjlig dubblett hittas skapas ändå en ny hund om du bekräftar. Ett enda blockerande fel stoppar hela importen.",
  "admin.dogs.import.value.male": "Hane",
  "admin.dogs.import.value.female": "Tik",
  "admin.dogs.import.value.unknown": "Okänt",
  "admin.dogs.import.issue.POSSIBLE_EXISTING_DOG":
    "En hund med samma namn kan redan finnas",
  "admin.dogs.import.duplicate.title": "Kontrollera innan en ny hund skapas",
  "admin.dogs.import.duplicate.source": "I Excel:",
  "admin.dogs.import.duplicate.database": "I databasen:",
  "admin.dogs.import.duplicate.matches": "Uppgifter som stämmer",
  "admin.dogs.import.duplicate.notCompared":
    "Uppgifter som inte kunde jämföras",
  "admin.dogs.import.duplicate.missing.SOURCE": "saknas i Excel",
  "admin.dogs.import.duplicate.missing.DATABASE": "saknas i databasen",
  "admin.dogs.import.duplicate.missing.BOTH": "saknas i Excel och databasen",
  "admin.dogs.import.duplicate.willCreate":
    "Om du bekräftar skapas hunden i Excel som en ny hund.",
  "admin.dogs.import.duplicate.nextStep":
    "Om det är samma hund, lägg till Excels registreringsnummer som ett extra registreringsnummer för den befintliga hunden och granska förhandsvisningen igen. Om det är en annan hund kan du fortsätta.",
  "admin.dogs.import.duplicate.checkFailed":
    "Möjliga dubbletter kunde inte kontrolleras. Granska filen igen.",
  "admin.dogs.import.review.workbook": "Fil",
  "admin.dogs.import.issue.unknownColor":
    "Färgen kunde inte identifieras. Importen ändrar inte färgen.",
  "admin.dogs.import.issue.sameDog": "Flera rader hänvisar till samma hund",
  "admin.dogs.import.issue.duplicateHeader":
    "Samma kolumnrubrik förekommer flera gånger",
  "admin.dogs.import.issue.missingHeader": "En obligatorisk kolumn saknas",
  "admin.dogs.import.issue.optionalHeader": "En valfri kolumn saknas",
  "admin.dogs.import.issue.unnamedHeader": "En kolumn med data saknar rubrik",
  "admin.dogs.import.issue.ignoredHeader": "Okänd kolumn ignoreras",
  "admin.dogs.import.issue.extraSheets":
    "Endast det första kalkylbladet importeras",
  "admin.dogs.import.issue.collision":
    "Registreringsnumret motsvarar flera registreringar i databasen",
  "admin.dogs.import.issue.unreadable": "Filen kunde inte läsas",
  "admin.dogs.import.issue.limit": "Filen överskrider importens storleksgräns",
  "admin.dogs.import.field.registeredOn": "Registreringsdatum",
  "admin.dogs.import.field.origin": "Ursprung",
  "admin.dogs.import.field.country": "Ursprungsland",
  "admin.dogs.import.field.tail": "Svans",
  "admin.dogs.import.field.color": "Färg",
  "admin.dogs.import.field.birthDate": "Födelsedatum",
  "admin.dogs.import.field.name": "Namn",
  "admin.dogs.import.field.sex": "Kön",
  "admin.dogs.import.field.sire": "Faderns registreringsnummer",
  "admin.dogs.import.field.dam": "Moderns registreringsnummer",
  "admin.dogs.import.field.status": "Hundens status",
  "admin.dogs.import.field.registration": "Registreringsnummer",
  "admin.dogs.import.button": "Importera registreringsuppgifter",
  "admin.dogs.import.title": "Import av registreringsuppgifter",
  "admin.dogs.import.source": "Finska hundregistret · .xlsx · högst 10 MiB",
  "admin.dogs.import.steps": "1. Ladda fil  2. Granska  3. Bekräfta",
  "admin.dogs.import.upload.title": "Ladda fil",
  "admin.dogs.import.upload.guidance":
    "Välj en .xlsx-fil. Obligatoriska kolumner: registreringsnummer, namn, kön och födelsedatum.",
  "admin.dogs.import.upload.review": "Granska fil",
  "admin.dogs.import.upload.checking": "Filen granskas. Vänta en stund.",
  "admin.dogs.import.upload.error":
    "Det gick inte att granska filen. Försök igen.",
  "admin.dogs.import.selected": "Vald fil",
  "admin.dogs.import.replace": "Byt fil",
  "admin.dogs.import.review.title": "Granska importen",
  "admin.dogs.import.review.validationBlocked":
    "Granskningen hittade fel som stoppar importen.",
  "admin.dogs.import.review.validationWarnings":
    "Filen har granskats. Läs varningarna innan du importerar.",
  "admin.dogs.import.review.validationReady": "Filen har granskats.",
  "admin.dogs.import.review.rows": "Källrader",
  "admin.dogs.import.review.create": "Nya",
  "admin.dogs.import.review.update": "Uppdateringar",
  "admin.dogs.import.review.unchanged": "Oförändrade",
  "admin.dogs.import.review.blocked": "Blockerade",
  "admin.dogs.import.review.warnings": "Varningar",
  "admin.dogs.import.review.reference": "Föräldrar som läggs till i stamtavlan",
  "admin.dogs.import.review.noWarnings": "Importen har inga varningar.",
  "admin.dogs.import.status.CREATE": "Ny",
  "admin.dogs.import.status.UPDATE": "Uppdatering",
  "admin.dogs.import.status.UNCHANGED": "Oförändrad",
  "admin.dogs.import.status.BLOCKED": "Blockerad",
  "admin.dogs.import.review.all": "Alla",
  "admin.dogs.import.review.search": "Sök registreringsnummer",
  "admin.dogs.import.review.empty": "Inga rader med vald avgränsning.",
  "admin.dogs.import.review.details": "Visa detaljer",
  "admin.dogs.import.review.current": "Nuvarande",
  "admin.dogs.import.review.incoming": "Importeras",
  "admin.dogs.import.review.breeder": "Uppfödare",
  "admin.dogs.import.review.missingKennels":
    "Kennelnamn som saknas i uppfödarregistret",
  "admin.dogs.import.review.row": "Excelrad",
  "admin.dogs.import.review.continue": "Fortsätt till bekräftelse",
  "admin.dogs.import.review.noChanges": "Inga ändringar att importera.",
  "admin.dogs.import.confirm.title": "Bekräfta import",
  "admin.dogs.import.confirm.hash": "Arbetsbokens hash",
  "admin.dogs.import.confirm.noClearing":
    "Tomma källvärden raderar inte sparade uppgifter.",
  "admin.dogs.import.confirm.back": "Tillbaka till granskning",
  "admin.dogs.import.confirm.apply": "Importera registreringsuppgifter",
  "admin.dogs.import.confirm.blocked":
    "Importen stoppades. Se detaljerna i granskningsvyn.",
  "admin.dogs.import.confirm.importing":
    "Registreringsuppgifterna importeras. Vänta en stund.",
  "admin.dogs.import.confirm.error":
    "Importresultatet kunde inte bekräftas. Granska filen igen innan du gör en ny import.",
  "admin.dogs.import.complete.title": "Import klar",
  "admin.dogs.import.complete.summary": "Importen lyckades.",
  "admin.dogs.import.complete.created": "Skapade",
  "admin.dogs.import.complete.updated": "Uppdaterade",
  "admin.dogs.import.complete.unchanged": "Oförändrade",
  "admin.dogs.import.complete.reference": "Skapade endast i stamtavlan",
  "admin.dogs.import.complete.dogs": "Gå till hundar",
  "admin.dogs.import.complete.another": "Importera en annan fil",
  "admin.dogs.import.issue.unknown": "Importnotering",
  "admin.dogs.import.issue.PARENT_SEX_CONFLICT":
    "Förälderns kön motsvarar inte rollen",
  "admin.dogs.import.issue.DOG_BREEDER_NOT_FOUND":
    "Kennelnamnet finns inte i uppfödarregistret",
  "admin.dogs.import.issue.DOG_BREEDER_AMBIGUOUS":
    "Kennelnamnet matchar flera uppfödare",
  "admin.dogs.import.issue.DOG_BREEDER_LINK_CONFLICT":
    "Hunden är redan kopplad till en annan uppfödare",
} as const;
