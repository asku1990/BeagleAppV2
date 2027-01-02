# Changelog

This project uses a user-facing changelog format.

## How to write entries

- Keep language plain first; add technical detail only when useful.
- Internal-only changes are optional in the changelog.
- Use sections: `Added`, `Changed`, `Fixed`, `Removed`.
- Add ongoing work under `## Unreleased`.
- Move `Unreleased` entries into a dated `## [x.y.z] - YYYY-MM-DD` block only when preparing a release.

## Unreleased

### Added

- Ylläpidossa koetulosta muokataan omalla sivullaan. Vanhan tuloksen pisteitä voi korjata, vaikka erätietoja puuttuisi.

### Changed

- Ylläpidon koehaussa SKL-tunnus löytää myös samalla myöntötunnuksella kirjatut koko kauden suoritukset. Kokeen päivämäärä ja tunnus lukitaan tallennuksen jälkeen myös tyhjissä kokeissa.
- Uuden koko kauden suorituksen poistaminen poistaa samalla sen koetapahtuman. Muut saman myöntötunnuksen suoritukset säilyvät.
- Ylläpidossa koetyyppi valitaan kokeen luonnissa. Koe ja ensimmäisen koiran tulos tallennetaan yhdessä. Koko kauden kokeessa jokainen suoritus kirjataan erikseen.
- Pitkä koe säilyy historiatiedoissa. Uusia Pitkä koe -tuloksia ei voi enää lisätä ylläpidossa tai Koiratietokannan rajapinnan kautta.

### Fixed

- AJOK-tulosta muokatessa virheellinen lukumuoto estää tallennuksen ja ilmoitus kertoo lisätietokoodin ja erän. Vanhat, ennallaan säilyvät arvot eivät estä korjauksia.
- AJOK-tuloksen lisätiedoissa 17, 18, 20 ja 36 voi syöttää desimaaleja pilkulla tai pisteellä ilman, että desimaalierotin katoaa.
- Kokeen muiden perustietojen korjaaminen säilyttää koirakohtaiset ylituomaritiedot.
- Koiratietokannasta lähetetyt koko kauden koesuoritukset tallentuvat erillisiksi tapahtumiksi omilla koepäivillään, koepaikoillaan ja ylituomareillaan.
- AJOK-tuloksen päivitys ei enää varoita puuttuvasta koiralinkistä, jos tulos on jo yhdistetty koiraan.

### Removed

## [1.2.10] - 2026-12-23

### Fixed

- Koko kauden kokeiden aiemmin yhteen liitetyt suoritukset näkyvät korjatuissa tuloksissa erillisinä tapahtumina omilla koepäivillään ja koepaikoillaan.
- Koko kauden kokeen sijoituksena näkyy nyt KK koetuloksissa, koiran tiedoissa ja leikepöydälle kopioiduissa tuloksissa.
- Koetuloksissa puuttuva sijoitus näytetään yhdenmukaisesti viivalla (-).

## [1.2.9] - 2026-12-13

### Fixed

- Ajokokeet laaja -yhteenvedon Keskeytyneet-vertailu huomioi keskeytetyt kokeet sekä koiran että koko rodun luvuissa.

## [1.2.8] - 2026-12-12

### Added

- Beagletietokannan etusivulle lisättiin sivukartta ja linkkien jakoesikatselun tiedot.

### Changed

- Etusivu esittelee palvelun Beagletietokantana. Hakukoneita pyydetään indeksoimaan vain tuotannon etusivu.

## [1.2.7] - 2026-12-09

### Fixed

- Kokeet laaja -sivu näyttää koiraprofiilin tapaan heti ilmoituksen ”Koiraa ei löytynyt”, jos koiraa ei ole tai sen profiili ei ole julkinen.

## [1.2.6] - 2026-12-09

### Changed

- Koiraprofiilin kolmipolvisen sukutaulun lataaminen vaatii vähemmän tietokantakyselyitä. Näkyvä sukutaulu säilyy ennallaan.
- Julkisen koiraprofiilin jälkeläistiedot haetaan erissä, jotta profiilin avaaminen vaatii vähemmän tietokantakyselyitä.

## [1.2.5] - 2026-12-09

### Changed

- Koiraprofiilin ja virtuaaliparituksen sukusiitosasteen laskentaa nopeutettiin hakemalla laskennan esivanhemmat yhdellä tietokantakyselyllä.

## [1.2.4] - 2026-12-08

### Changed

- Koiraprofiilissa kokeet ja näyttelyt näkyvät ennen sukupuuta.

### Fixed

- Ajokokeen PDF-pöytäkirjan avaaminen katselimessa ei enää aiheuta palvelinvirhettä.
- Osoite, jossa ei ole julkista koiraprofiilia, palauttaa HTTP 404 -vastauksen.

## [1.2.3] - 2026-12-02

### Added

- Koirarekisterituonnin esikatselu varoittaa samannimisistä tietokannan koirista
  ennen uuden koiran luomista.

### Changed

- Koiraprofiilissa näyttelytulosten ruostinkielistä käännöstä muutettu "skriftlig kritik" -> "skriftlig bedömning".

## [1.2.2] - 2026-12-01

### Changed

- Koirien rekisterituonti tallentaa uudet koirat, rekisteröinnit ja vanhempien linkit erissä vähentääkseen suuriin importteihin kuuluvaa aikaa.

### Fixed

- Koirien rekisterituonti yrittää tallennusta uudelleen myös silloin, kun vanhempien linkitys keskeytyy samanaikaisen tietokantamuutoksen vuoksi.

## [1.2.1] - 2026-11-30

### Fixed

- Koirien rekisterituonti näyttää, kun tiedostoa tarkistetaan tai tietoja tuodaan. Rekisterituonti ja kennelnimen lisääminen ilmoittavat tuloksesta ponnahdusilmoituksella.

## [1.2.0] - 2026-11-30

### Added

- Ylläpitäjät voivat tarkastella kennelnimiä ja lisätä rekisterituonnista puuttuvia kennelnimiä koirien hallintasivun kautta.

## [1.1.0] - 2026-11-30

### Added

- Ylläpitäjät voivat tuoda Suomen Kennelliiton beaglejen rekisteritiedot Excel-tiedostosta. Esikatselu näyttää uudet koirat, päivitykset ja tuonnin estävät virheet ennen vahvistusta.

## [1.0.0] - 2026-11-26

### Added

- Tuotantotietokannasta otetaan automaattinen varmuuskopio kerran kuukaudessa. Palautus varmuuskopiosta on testattu.

### Changed

- Beagletietokannan ensimmäinen tuotantoversio 1.0.0.

### Fixed

- Korjattu ci testejä.

### Removed

## [0.24.2] - 2026-10-27

### Added

### Changed

### Fixed

- Keskeytetyn ajokokeen tulos näkyy tuloslistoilla aina, ja keskeytys merkitään tuloksen perään `(K)`. esim. BEAJ 2 (K)

### Removed

## [0.24.1] - 2026-10-07

### Added

### Changed

### Fixed

- Ajokoehaun yhteenveto ja tuloslista tunnistavat luopuneet ja suljetut myös Koiratietokanta-aineistosta.

### Removed

## [0.24.0] - 2026-10-07

### Added

### Changed

- Julkinen Beagle-koehaku ryhmittelee ja hakee tulokset nyt koekauden (1.8.–31.7.) eikä kalenterivuoden mukaan.

### Fixed

### Removed

## [0.23.0] - 2026-09-21

### Added

- Julkisella ajokoehakusivulla on kokeen PDF-pöytäkirjojen painike ja tiiviimpi yhden rivin työpöytänäkymä.
- Ajokokeen tulossivulta voi avata kaikkien kelvollisten koirien PDF-pöytäkirjat kerralla.
- Koiraprofiilissa voi avata ajokokeiden yksittäisiä ja kaikkia PDF-pöytäkirjoja.

### Changed

- Koiraprofiilin näyttelytuloksissa näytetään paikkakunta, ja Päivä-, Paikkakunta- ja Paikka-kentät ovat linkkejä näyttelyn tietoihin. Näyttelytyyppi on toistaiseksi piilotettu.
- Julkisten ajokoe- ja näyttelyhakujen Päivä- ja Paikka-kentät sekä näyttelyhaun Paikkakunta-kenttä avaavat tulossivun ilman erillistä Avaa-painiketta.

### Fixed

### Removed

## [0.22.0] - 2026-09-15

### Added

- Julkisella ajokoehakusivulla näytetään v1-sivua vastaava palkintosijojen vertailu yksi- ja kaksiviikkoisille kokeille.
- Julkisella näyttelyhakusivulla näytetään näyttelyn paikkakunta tuloslistauksessa ja leikepöytäkopioinnissa.
- Julkisella ajokoehakusivulla näytetään valitun ajanjakson kokeiden Yhteenveto.

### Changed

### Fixed

### Removed

## [0.21.4] - 2026-09-15

### Added

### Changed

### Fixed

- Ajokokeiden PDF-pöytäkirja on yhteneväinen eri näkymissä, ja Ajokokeet laaja -PDF-kokoelman sivut erotellaan toisistaan.

### Removed

## [0.21.3] - 2026-09-15

### Added

### Changed

### Fixed

- Ajokokeiden PDF-generointi säilyttää tuetut merkit ja käsittelee Helvetica-fontin tukemattomat merkit turvallisesti.
- Generointi ei enää kaada koko sivua mikäli datassa on mukana tuntemattomia merkkejä.

### Removed

## [0.21.2] - 2026-09-14

### Added

### Changed

### Fixed

- näyttelytulosten-tuonnin aikakatkaisua jatkettu, ja tuontinäkymä näyttää odotuksen aikana kuluneen ajan sekä varmistaa aikakatkaisussa, ettei rivejä tallennettu osittain.

### Removed

## [0.21.1] - 2026-09-11

### Added

### Changed

### Fixed

- Julkinen ajokoehaku näyttää nyt kokeen kelin ja pisteiden keskiarvon.
- Useamman kelin sisältävät kokeet näytetään merkinnällä "Vaihteleva".

### Removed

## [0.21.0] - 2026-08-30

### Added

- Uusi Julkinen Paras ajuri -kilpailu.
- Kilpailussa käytetään vanhan tietokannan sääntöjä.

### Changed

### Fixed

### Removed

## [0.20.2] - 2026-08-29

### Added

### Changed

- Beagletietokannan tietosuojaseloste päivitettiin kuvaamaan nykyiset tietolähteet, julkisten ja rajattujen tietojen ero, Azure-tuotantoympäristö sekä tietosuoja-asioiden uusi yhteysosoite.

### Fixed

### Removed

## [0.20.1] - 2026-08-12

### Added

### Changed

- Tuotantopalvelu siirrettiin Suomen Beaglejärjestön hallinnoimaan Microsoft Azure -ympäristöön. Kehitysversio julkaistaan edelleen Vercelissä.
- `www.tietokanta.beaglejarjesto.fi` ohjaa nyt pysyvästi osoitteeseen `tietokanta.beaglejarjesto.fi` säilyttäen sivupolun ja kyselyparametrit.
- `www.develop.tietokanta.beaglejarjesto.fi` ohjaa nyt pysyvästi osoitteeseen `develop.tietokanta.beaglejarjesto.fi` säilyttäen sivupolun ja kyselyparametrit.

### Fixed

### Removed

- Käytöstä poistettu analytiikka ja siihen liittyvä evästesuostumusbanneri poistettiin palvelusta. Tietosuojasivu säilyy ilman analytiikkaa koskevia tietoja.

## [0.20.0] - 2026-08-10

### Added

- Ylläpitäjä voi lisätä ajokokeita käsin. Tapahtuma luodaan ensin, minkä jälkeen koirakohtaiset tulokset lisätään yksi kerrallaan tapahtuman sääntökauden mukaisella lomakkeella. Tyhjän tapahtuman voi poistaa.

### Changed

- Ylläpidon ajokoetapahtumalista toimii nyt navigointinäkymänä: tapahtuman valitseminen avaa sen omalle sivulleen aiemman listan alle avautuvan näkymän sijaan.

### Fixed

### Removed

## [0.19.0] - 2026-07-20

### Added

- Ylläpitäjä voi tallentaa koiralle EK-numeron myöntämispäivän, kun koiralla on EK-numero. Tulevaisuuteen sijoittuvia päivämääriä ei hyväksytä, ja tieto tuodaan myös vanhasta tietokannasta.

### Changed

- Ylläpitäjä voi käyttää koiran sairauden pentuetodisteelle vapaavalintaista tunnistetta. Jos tunniste kuuluu olemassa olevalle koiralle, sairaustieto ohjataan lisäämään koirakohtaisena tietona.

### Fixed

- Sairauden pentuetodisteelle ei voi tallentaa samaa koiraa molemmiksi vanhemmiksi eikä väärää sukupuolta isän tai emän rooliin.

### Removed

## [0.18.0] - 2026-07-15

### Added

- Ylläpidon koirahakuun lisättiin koiran tyypin tarkennettu suodatin, jolla
  voidaan hakea normaaleja koiria tai sukutaulukoiria.
- Ylläpidon koirahaun tulokset jaetaan 50 koiran sivuihin, ja hakutulosten välillä voi siirtyä sivu kerrallaan.

### Changed

- Ylläpidon koirahaku käynnistyy vasta Hae-painikkeella, joten sivun avaaminen, hakutekstin kirjoittaminen tai suodattimien muuttaminen ei tee hakupyyntöjä.

### Fixed

- Vanhan tietokannan tuonti varoittaa nyt, jos isäksi tai emäksi yhdistetyn
  koiran sukupuoli on tuntematon tai vanhempainroolin vastainen. Sukulaisuussuhde
  säilytetään varoituksesta huolimatta.
- Vanhan tietokannan tuonti varoittaa myös virheellisistä koiran
  sukupuoliarvoista ja tallentaa ne edelleen tuntemattomana sukupuolena.

### Removed

## [0.17.0] - 2026-07-15

### Added

- Ylläpitäjä voi lisätä sukutaulukoiria. Sukutaulukoirasta tarvitaan vain rekisterinumero, mutta myös muut tiedossa olevat tiedot voidaan tallentaa.
- Ylläpitäjä voi muokata sukutaulukoiran tietoja ja vaihtaa sukutaulukoiran tavalliseksi koiraksi tai tavallisen koiran sukutaulukoiraksi.
- Tuonnin ensimmäinen vaihe luo sukutaulukoirat puuttuville isille ja emille sekä yhdistää ne jälkeläisiin. Luodut sukutaulukoirat merkitään varoituksina tarkistettavaan Excel-tiedostoon.
- Sukutaulukoirat näkyvät sukutauluissa niillä tiedoilla, jotka niistä tunnetaan.
- Sukutaulukoirat eivät näy julkisissa koirapalveluissa, kuten koirahaussa, uusimpien koirien listalla, koiraprofiileissa tai virtuaaliparituksen valinnoissa.
- Sukutaulukoirilla ei ole linkkiä julkiseen koiraprofiiliin. Profiililinkkiä ei näytetä myöskään näyttely- tai koetuloksissa.

### Changed

### Fixed

### Removed

## [0.16.0] - 2026-07-09

### Added

- Lisätty koirakohtaiselle `Kokeet laaja` -sivulle v1-tyylinen `YHTEENVETO`-osio.
- `YHTEENVETO` näyttää koiran ja `KOKO ROTU` -vertailun ryhmissä: kaikki kokeet, ajoon johtaneet, ei palkintosijaa, palkintosijoille ja keskeytyneet.
- Lisätty `Kokeet laaja` -sivulle LT/erätilastot: koekäynnit, lisätietoerien määrä, ajoon johtaneet erät ja ajominuuttien keskiarvo.

### Changed

- Koirakohtaisen `Kokeet laaja` -sivun eräkohtaiset tiedot näytetään nyt tiiviimmin v1-tyylisinä alariveinä.

### Fixed

### Removed

## [0.15.0] - 2026-07-01

### Added

- Lisätty koirakohtainen `Kokeet laaja` -sivu, joka näyttää kaikki koiran koetulokset omalla sivullaan.
- Lisätty koirakohtaisen `Kokeet laaja` -sivulle linkki kaikkien koiran koetulosten pdf näkymään.

### Changed

- Koiraprofiiliin lisättiin linkki koirakohtaiseen `Kokeet laaja` -näkymään.

### Fixed

### Removed

## [0.14.0] - 2026-06-24

### Added

- Lisätty tuki koirien väritiedolle.
- Kaikki vanhat värikoodit säilyy koirilla.
- Värikoodit on nyt jaettu kennelliiton listan mukaan virallisiin, piilotettuihin sekä piilotettuihin että tuntemattomiin koodeihin.
- Koiraa luotaise voi valita vain virallisia värikoodeja. (jos halutaan ulkolaisia asettaa koirille, täytyy tähän tehdä pieni muutos).
- Vahnat värikoodit säilyy koiraa muokattaessa vaikka se olisikin piilotettu.
- Koiria poistettaessa näytetään nyt informatiivinen ikkuna jossa kerrotaan mitä poistetaa, mitä säilyy ja onko mahdollisesti omistaja ilman koiraa tämän jälkeen.

### Changed

### Fixed

- Korjattu bugi joka esti ylläpitonäkymän koirahaussa koetietojen näyttämisen.

### Removed

- Ylläpidon koiranäkymistä piilotettiin kasvattajatiedot, kunnes kasvattajan historiatiedon ja kennelrekisterin suhde on päätetty.

## [0.13.1] - 2026-06-16

### Added

### Changed

### Fixed

- Korjattu bugi: Julkinen virtuaaliparitus ei enää laske tulosta automaattisesti vanhalla SP-arvolla, kun SP-valintaa muutetaan jaettu linkki -laskennan jälkeen.
- Kun uusi koira lisätään tietokantaan, tarkistetaan onko kyseinen koira jo käynyt kokeissa tai näyttelyissä rekisterinumeron perusteella. Jos on, linkitetään käynnit.

### Removed

## [0.13.0] - 2026-06-14

### Added

- Julkinen virtuaaliparitus: koirien haku, parilaskenta, tulosnäkymä ja EPI-tietosivu.

### Changed

### Fixed

### Removed

## [0.12.0] - 2026-06-11

### Julkinen

- Koiraprofiili näyttää nyt sukusiitosasteen ajantasaisesta sukutaulusta.

### Ylläpito

- Virtuaaliparitusta voi nyt käyttää omalla ylläpitosivulla: koirat on helppo hakea, valita ja laskea pariksi yhdellä näkymällä.
- Virtuaaliparituksen tulos on nyt jaettavissa linkillä.
- Koirien sairaustiedot voi nyt selata, hakea, lisätä ja poistaa omalla ylläpitosivulla.
- Koiran terveyssummat, kuten EPI ja Lafora, perustuvat nyt tuoduille sairausmerkinnöille, joten ne lasketaan aina uudestaan nykyisistä tiedoista.
- Koiran ylläpitoprofiili sai uuden selkeämmän näkymän, joka kokoaa tärkeimmät tausta- ja terveystiedot yhteen paikkaan.
- phase1.25-tuonti tuo nyt mukaan myös koirien sairaustiedot ja muut tuonnissa tarvittavat taustatiedot vanhasta tietokannasta.
- Sukusiitosaste näkyy nyt yhdenmukaisesti julkisessa koiraprofiilissa, ylläpitoprofiilissa, koiran ylläpitolomakkeessa ja virtuaaliparituksessa.
- Sukusiitosaste lasketaan nyt yhteisten esivanhempien perusteella, ja esivanhempien oma sukusiitos vaikuttaa lopputulokseen.

### Removed

## [0.11.0] - 2026-05-06

### Added

- Ajokokeille lisättiin uusi tietomalli, joka erottaa koetapahtumat ja koirakohtaiset tulosrivit selkeämmin.
- Koirakohtaiset AJOK-pöytäkirja-PDF:t ovat nyt käytettävissä kolmelle sääntökaudelle: vanhoille, välimallin ja nykyisille pöytäkirjoille.
- Ajokokeiden eräkohtaiset tiedot ja lisämerkinnät tallentuvat nyt paremmin ja ovat käytettävissä haussa, ylläpidossa ja PDF-tulosteissa.
- Koiratietokannan API voi nyt tuoda ajokoetuloksia suoraan uuteen ajokoedataan.
- Ylläpitoon lisättiin ajokoetapahtumien haku sekä koetapahtumien ja koirarivien tarkastelu.
- Ylläpidossa voi nyt muokata ajokoetapahtuman tietoja, muokata koirakohtaisia tulosrivejä ja poistaa virheellisiä rivejä.

### Changed

- Julkinen ajokoehaku, koesivut ja koiraprofiilien ajokoetiedot käyttävät nyt uutta ajokoedataa.
- Ajokokeiden vanhan datan tuontia selkeytettiin, jotta uusi tietomalli voidaan rakentaa luotettavammin.

### Fixed

- AJOK-pöytäkirjojen tulostus toimii nyt paremmin tuotannossa ja käyttää oikeaa pöytäkirjapohjaa sääntökauden mukaan.
- Ajokoetulosten koirakohtaiset perustiedot, pisteet ja huomautukset näkyvät aiempaa johdonmukaisemmin.

### Removed

## [0.10.0] - 2026-04-10

### Added

### Changed

- Koiraprofiiliin lisättiin oma `Tittelit`-osio. Kun koiralla on tittelitietoja, ne näkyvät selkeänä listana (päiväys, titteli ja tittelin nimi).
- Ylläpidon koiralistalla voi nyt hakea koiria myös tittelikoodilla tai tittelin nimellä. Listassa näytetään samalla koiran tittelikoodit tiivistettynä, jotta oikea koira löytyy nopeammin.

### Fixed

### Removed

## [0.9.0] - 2026-04-08

### Added

- Ylläpitoon lisättiin uusi näyttelytulosten muokkaussivu (`/admin/shows/manage`).
- Samalla sivulla voi muokata näyttelyn perustietoja, kuten päivää, paikkaa, tapahtuman nimeä ja tuomaria.
- Samalla sivulla voi muokata koiran näyttelyrivin arvostelutietoja, kuten luokkaa, laatua, sijoitusta, PUPN-merkintää ja lisäpalkintoja.
- Samalla sivulla koiran voi myös poistaa valitun näyttelytapahtuman tuloksista.

### Changed

### Fixed

### Removed

## [0.8.0] - 2026-03-29

### Added

- Ylläpitoon lisättiin uusi Näyttelyt-aloitussivu (`/admin/shows`).
- Ylläpitoon lisättiin uusi Kennelliiton Excel-tuonti (`/admin/shows/import`).
- Vanhan datan tuonti etenee nyt selkeästi tässä järjestyksessä: koirien ja omistajien tiedot, koetulokset ja lopuksi näyttelytulokset. Halutessa koko tuonnin voi ajaa myös yhdellä komennolla.
- Tuonnin virheet ja varoitukset näkyvät nyt selkeämmin jokaisesta tuonnin osasta.
- Uusi Excel-tuonti tarkistaa tiedoston ennen tallennusta ja estää tuonnin, jos sarakkeita puuttuu tai niitä on väärin/ylimääräisiä.
- Excel-tuonnin säännöt tallennetaan tietokantaan, jotta niitä voidaan jatkossa hallita ylläpidossa ilman koodimuutoksia.

### Changed

- Näyttelysivut ja koiraprofiilin näyttelytiedot käyttävät nyt kaikkialla uutta näyttelydataa.
- Näyttelytiedot näytetään nyt selkeinä kenttinä yhden pitkän tulostekstin sijaan.
- Kennelliiton näyttely-workbook-tuonti varoittaa mahdollisesta
  samalle päivälle osuvasta tuplatuonnista tapahtumatasolla. Tuonti voi jatkua,
  mutta ylläpitäjää pyydetään tarkistamaan mahdollinen duplikaatti ennen
  etenemistä.

### Fixed

### Removed

- Vanha näyttelytulosten tietopolku poistettiin käytöstä.
- Vanhaa Kennelliiton Excel-tuonnin yhteensopivuuskoodia poistettiin.

## [0.7.0] - 2026-03-10

### Added

- Koiraprofiili näyttää nyt pentueosion, jossa jälkeläiset on ryhmitelty pentueittain ja mukana ovat pentuemäärät, koirakohtaiset linkit sekä pentukohtaisia tietosarakkeita kuten sukupuoli, koe- ja näyttelymäärä sekä pentuemäärä.
- Koiraprofiili näyttää nyt myös `Sisarukset`-osion, joka listaa saman syntymäpentueen sisarukset omana korttinaan ennen pentueosiota.

### Changed

- Koiraprofiilin perustietokorttiin lisättiin isä- ja emätiedot linkkeinä. Tyhjät toissijaiset osiot (sisarukset, pentueet, näyttelyt, kokeet) piilotetaan, ja pitkissä listoissa näytetään rajattu määrä rivejä `Näytä lisää / Näytä vähemmän` -toiminnolla sekä näkyvien rivien laskurilla.
- Linkkityylit yhtenäistettiin profiili-, haku-, näyttely- ja koenäkymissä: avauslinkit ja tekstipohjaiset kopiointitoiminnot käyttävät nyt samoja globaaleja linkki-/toimintotyylejä.
- Etusivun, beaglehaun, näyttelyhaun ja ajokoehaun yläosan logo + otsikko -rakenne yhtenäistettiin ja siirrettiin jaettuun `FeatureHeroHeader`-komponenttiin. Mobiilin otsikkorivi käyttää nyt samaa tiiviimpää asettelua kaikissa näissä näkymissä.
- Sivupalkki avautuu nyt oletuksena desktopissa, ja sen leveys sekä navigaatio-/profiilirivien mitoitus tiivistettiin, jotta sisältöalueelle jää enemmän tilaa.

### Fixed

### Removed

## [0.6.3] - 2026-03-08

### Added

### Changed

- Sivupalkki näyttää nyt vain toimivat kohteet. Keskeneräiset linkit poistettiin päävalikosta, ja näkyvien julkisten osioiden nimet yhtenäistettiin muotoon `Beaglet`, `Koetulokset` ja `Näyttelyt`.
- Beaglehaun `Viimeisimmät lisäykset` näkyy nyt vain ennen haun suorittamista. Aktiivinen haku näyttää vain varsinaiset hakutulokset, jolloin sivu pysyy selkeämpänä.
- Beaglehaun tuloslistasta poistettiin keskeneräinen `Lisätiedot`-toimintosarake. Tulosriviltä siirrytään nyt suoraan koiran profiiliin nimen tai rekisterinumeron kautta.
- Beaglehaun desktop-tulostaulukossa `Nimi` siirrettiin heti rekisterinumeron jälkeen, jotta koiran tärkeimmät tunnistetiedot näkyvät vierekkäin.
- Evästebannerin tekstiä selkeytettiin käyttäjäystävällisemmäksi, ja bannereihin lisättiin suora linkki tietosuoja- ja evästetietoihin.

### Fixed

### Removed

## [0.6.2] - 2026-03-07

### Added

- Palveluun lisättiin julkinen `Tietosuoja`-sivu (`/privacy`) sekä sivupalkin alatunnisteessa aina näkyvä `Tietosuoja`-toiminto. `Avaa evästevalinnat` -painikkeella voi avata suostumusbannerin uudelleen `Tietosuoja`-sivulta.
- Vercel Analytics ja Speed Insights otetaan nyt käyttöön vasta, kun käyttäjä antaa siihen suostumuksen analytiikkabannerissa.
- `Tietosuoja`-sivu uudistettiin selkeäksi suomenkieliseksi tietosuojaselosteeksi. Sivulla kuvataan palvelun käytössä olevat evästeet, analytiikkasuostumus ja rekisteröidyn oikeudet.

## [0.6.1] - 2026-03-07

### Added

- Palveluun lisättiin Vercelin Web Analytics ja Speed Insights, joiden avulla Vercel-julkaisut keräävät automaattisesti tietoa kävijöistä, sivunäytöistä ja sivuston suorituskyvystä.
- Julkiselle näyttelyhaulle lisättiin leikepöytätoiminnot: hakusivulla voi kopioida näkyvän sivun tulokset ja näyttelyn tulossivulla yksittäisen rivin tai kaikki rivit TSV-muodossa.
- Koiran profiilin näyttely- ja koetuloskortteihin lisättiin "Kopioi kaikki" -toiminnot TSV-vientiä varten.
- Koiran profiilin koetuloskortin TSV-vienti sisältää nyt myös samat yksityiskohtaiset koemittarit kuin julkinen ajokokeen tulossivu, jotta rivien vertailu onnistuu paremmin esimerkiksi Excelissä.
- Koiraprofiilin näyttely sekä ajokoe paikkojen nimet toimii linkkinä tapahtumaan.

### Changed

- Julkisten näyttely- ja koetulossivujen leikepöytätoiminnot käyttävät nyt samaa jaettua formatter/action-polkujen rakennetta.
- Koiran profiilin näyttely- ja koetulokset haetaan nyt show/trial-domainin kautta, ja vanhat dog-domainin päällekkäiset tuloshelperit poistettiin.

### Fixed

### Removed

## [0.6.0] - 2026-03-06

### Added

- Uusi julkinen ajokoehaku sivulle `/beagle/trials`: haku vuosittain tai päivämäärävälillä, lajittelu, sivutus sekä desktop- ja mobiilitulosnäkymät.
- Uusi julkinen ajokokeen tulossivu `/beagle/trials/[trialId]`, jossa näkyvät koirakohtaiset koetiedot (rekisterinumero, nimi, sukupuoli, keli, palkinto, sijoitus, pisteet, tuomari).
- Ajokoetulosten hakusivulle lisättiin "Kopioi sivun tulokset" -toiminto, joka kopioi näkyvät tulosrivit leikepöydälle taulukkomuodossa. (kaikki tietokannan data)
- Ajokokeen tulossivulle lisättiin "Kopioi rivi" ja "Kopioi kaikki" -toiminnot koirakohtaisten tulosten vientiin leikepöydälle.

### Changed

- Sivupalkin `Koetulosten haku`-valinta avaa nyt uuden julkisen ajokoehaun (`/beagle/trials`). `Ajokokeet`-valinta on edelleen toistaiseksi tulossa myöhemmin.

### Fixed

### Removed

## [0.5.0] - 2026-03-06

### Added

- Uusi julkinen näyttelyhaku sivulle `/beagle/shows`: haku vuosittain tai päivämäärävälillä, lajittelu, sivutus sekä desktop- ja mobiilitulosnäkymät.
- Uusi julkinen näyttelyn tulossivu `/beagle/shows/[showId]`, jossa näkyvät näyttelyn koirat riveittäin (rekisterinumero, nimi, sukupuoli, tulos, korkeus, tuomari).
- Näyttelyn tulossivulla varaus arvostelutekstille (arvostelu tekstit eivät ole vielä uudessa tietokannassa).

### Changed

### Fixed

### Removed

## [0.4.2] - 2026-03-04

### Added

### Changed

- Koko sovelluksen kansiorakenne yhtenäistettiin paremman hallittavuuden mahdollistamiseksi ilman toiminnallisia muutoksia.
- Datan tuonti scripti 1 vanhasta tietokannasta päivitetty niin, että `FI`- ja `SF`-prefiksilliset rekisterinumerot lisätään aina ensin, jolloin ensimmäisestä tulee oletusrekisterinumero. Käyttöliittymä näyttää oletuksena vanhimman (ensimmäisenä lisätyn) rekisterinumeron. Tämä mahdollistaa käyttää suomalaista numeroa ensisijaisena.

### Fixed

- Koiran profiilin sukutaulun kortit pysyvät nyt aina oikean jälkeläislinjan kohdalla myös silloin, kun osa sukupuun tiedoista puuttuu. Puuttuvat vanhemmat näytetään lokalisoidulla "Tuntematon/Okänd"-tekstillä, jotta taulun rakenne pysyy selkeänä.

### Removed

## [0.4.1] - 2026-03-02

### Added

### Changed

- Koiran profiilin näyttely osiossa sarakejärjestys päivitettiin niin, että korkeus näytetään ennen tuomaria.
- Koiran profiilin sukutaulussa vanhemmat toimivat profiililinkkeinä ja vanhemman EK/SSB-numero näytetään nimen perässä, kun arvo on saatavilla. Näin on mahdollista seurata sukutaulua eteenpäin.

### Fixed

- Koiran profiilin koetulosten palkinto sasarake noudattaa nyt vanhaa luokkalogiikkaa (`Avo` / `Voi` / `Beaj`) kovakoodatun `BEAJ`-prefiksin sijaan.

### Removed

## [0.4.0] - 2026-02-27

### Added

- Uusi ulkinen koiran profiilisivu `/beagle/dogs/[dogId]`.
- Profiilisivulla koiran perustiedot, sukutaulu (3 sukupolvea), sekä näyttely- ja koetulokset.

### Changed

- Beagle-haun tuloksissa koiran rekisterinumero ja nimi toimivat nyt linkkeinä koiran profiilisivulle sekä desktop- että mobiilinäkymässä.

### Fixed

### Removed

## [0.3.0] - 2026-02-26

### Added

- Ylläpidon koirasivulla voi nyt lisätä uusia koiria: rekisterinumero, nimi, sukupuoli, syntymäaika, kasvattaja, omistajat, uros, emä, EK-numero ja muistiinpanot.
- Ylläpidon koirasivun haku ja listaus hakee datan suoraan tietokannasta.
- Ylläpidon koirasivulla voi nyt myös muokata ja poistaa koiria.
- Pudotusvalikkoihin koiraa luodessa ja muokatessa lisättiin kasvattaja-, omistaja- ja vanhempivalinnat automaattisilla ehdotuksilla.
- Kenttiin lisättiin validointeja (esim. rekisterinumero, syntymäaika ja vanhempien sukupuolirajoitteet).
- Admin koiralista sekä muokkaus että luontisivu tukevat useaa rekisterinumeroa, ensimmäinen on aina esitetty defaulttina. Järjestystä voi muuttaa.

### Changed

### Fixed

### Removed

## [0.2.0] - 2026-02-19

### Tärkeintä tässä julkaisussa

- Tässä versiossa otettiin käyttöön uusi käyttäjähallinta sekä turvallinen better-auth kirjautuminen. Samalla paranneltiin taustatoimintoja ja testausta, jotta mahdolliset virheet tulevat herkemin ilmi. Ylläpitäjä voi luoda käyttäjätunnuksia, poistaa, jäädyttää ja resetoida salasanat. Toistaiseksi käytössä on vain yksi käyttäjärooli (admin) mutta tietokannassa on valmius peruskäyttäjälle.

### Added

- Palveluun lisättiin uusi kirjautumis- ja istunnonhallinta.
- Ylläpidolle lisättiin selkeä Admin-alue, jossa on omat sivut etusivulle, käyttäjille, koirille ja asetuksille.
- Ylläpitoon lisättiin käyttäjähallinnan perustoiminnot: käyttäjän luonti, poisto, jäädytys/aktivointi ja salasanan vaihto.
- Käyttäjille lisättiin oma Tiliprofiili-sivu.
- Ylläpidon ensimmäisen pääkäyttäjän käyttöönottoon lisättiin oma komentotyökalu (ajetaanpaikalliseslta koneelta suoraan tietokantaan).
- Komentotyökalu salasanan vaihtamiseen.

### Changed

- Ylläpidon sivupalkki ja navigaatio järjesteltiin selkeämmäksi.

### Fixed

### Removed

- Vanha kirjautumisratkaisu ja siihen liittyneet vanhat välikerrokset poistettiin.

## [0.1.2] - 2026-02-18

### Added

- Beaglehaun sivutukseen lisättiin valittava tulosmäärä per sivu (10, 25, 50, 100) sekä URL-osoitteeseen tallentuva `pageSize`-parametri.

### Changed

- Hakutulosten sivutus uudistettiin: käytössä on nyt numeropohjainen sivunavigaatio (`1 ... 14 15 16 ... N`) aiemman pelkän edellinen/seuraava-rakenteen sijaan.
- Sivutusnäkymä näyttää nyt myös selkeän "tuloksia / sivu" -valinnan sekä mobiilissa että desktopissa.
- Hakutulosten sarake- ja otsikot täsmennettiin suomeksi ja ruotsiksi (esim. EK-numero, sukupuoli, kokeet/näyttelyt ja sukupuoliarvot) luettavuuden parantamiseksi.

### Fixed

- Hakutuloksiin lisättiin uusi "Kopioi sivun tulokset" -painike, jonka toiminto kopioi näkyvän tulossivun koirarivit leikepöydälle taulukkomuodossa.
- Varmistettiin, että hakutulosten kopiointi toimii käytännössä: koirarivejä voi maalata hausta ja liittää onnistuneesti esimerkiksi Google Docsiin.

### Removed

- Ei poistettu käyttäjälle näkyviä toimintoja tässä julkaisussa.

## [0.1.1] - 2026-02-16

### Added

- Beaglehaun lisäsuodattimiin lisättiin syntymävuosiväli (`alkaen` ja `asti`).
- Beaglehaun lisäsuodattimiin lisättiin asetus "vain EK-koirat".

### Changed

- Uudet lisäsuodattimet tallentuvat URL-osoitteeseen ja palautuvat sivun uudelleenlatauksessa.
- Beaglehaun lisäsuodattimien käyttöliittymä siistittiin ja yhdenmukaistettiin (otsikko, kenttäasettelu ja tilat), ja samaa rakennetta voidaan jatkossa käyttää myös ylläpidon hakunäkymissä.
- Beaglehaun lajitteluun lisättiin EK-numerojärjestys (pienin ensin), jossa EK-numeroa vailla olevat koirat näytetään listan lopussa.

### Fixed

- Yläpalkin painikkeita tiivistettiin, jotta kielivalinta (🇸🇪/🇫🇮) mahtuu myös pienille näytöille ilman vaakasuuntaista ylivuotoa.

### Removed

- Ei poistettu käyttäjälle näkyviä toimintoja tässä julkaisussa.

## [0.1.0] - 2026-02-16

### Added

- Palvelussa on nyt selkeä etusivu ja sivupalkki.
- Beaglehaun ensimmäinen versio on julkaistu. Haku toimii EK-numerolla, rekisterinumerolla ja nimellä.
- Lisäsuodattimista käytössä ovat sukupuoli ja asetus "vain koirat, joilla on useita rekisterinumeroita".
- Hakutuloksissa näkyvät sekä mobiili- että desktop-näkymässä samat perustiedot: rekisterinumero, EK-numero, sukupuoli, nimi, koemäärä ja näyttelymäärä.
- Hakutuloksissa näytetään myös muut rekisterinumerot, jos koiralla on niitä useita.
- Beaglehaussa näkyy myös Viimeisimmät lisäykset -lista (uusimmat koirat).
- Kielen vaihto suomi/ruotsi on käytössä.
- Julkinen "Mitä uutta" -sivu ja sen linkki yläpalkissa on lisätty.

### Changed

- Etusivun rakennetta päivitettiin selkeämmäksi.
- Navigaatio koottiin yhtenäiseksi sivupalkkinäkymäksi.
- Viimeisimmät lisäykset -listassa vanhojen beaglejen järjestys voi vaihdella, jos lisäysaika on sama.

### Fixed

- Ei käyttäjälle näkyviä korjauksia tässä julkaisussa.

### Removed

- Ei poistettu käyttäjälle näkyviä toimintoja tässä julkaisussa.
