# Data terms

Read on 22 December 2026. Quotes are exact; the rest is our reading of them, not legal advice.

## Station recordings (KO network, shown on the website and used in the Türkiye test)

**EIDA data policy**, https://www.orfeus-eu.org/data/eida/acknowledgements/

> The user is kindly requested to provide proper reference to the data suppliers.

> Data available through EIDA are free of use and cannot be reused in unaltered form for commercial use. The user cannot claim ownership of the data.

> users agree not to misuse or misrepresent the data

> Users may use our services as long as client actions do not inhibit our capability to serve others. We hold the right to temporarily suspend users making excessive or anomalous use of our services.

**Kandilli Observatory (KOERI)**, notice at the top of http://www.koeri.boun.edu.tr/scripts/lst0.asp. It covers "every kind of information, data and maps" published on their site:

> Boğaziçi Üniversitesi Kandilli Rasathanesi ve Deprem Araştırma Enstitüsü Bölgesel Deprem-Tsunami İzleme Ve Değerlendirme Merkezi kaynak gösterilerek kullanılabilir. Söz konusu bilgi, veri ve haritalar Boğaziçi Üniversitesi Rektörlüğü'nün yazılı izni ve onayı olmadan herhangi bir şekilde ticari amaçlı kullanılamaz.

In short: use is allowed when the source is named; commercial use needs written permission of the university.

The KO network's DOI record (https://doi.org/10.7914/SN/KO, read through DataCite) has an empty licence field, and the EIDA node of KOERI shows no extra terms.

**What the website must do because of this**

1. Name the source next to the data: "Boğaziçi Üniversitesi Kandilli Rasathanesi ve Deprem Araştırma Enstitüsü, Bölgesel Deprem-Tsunami İzleme ve Değerlendirme Merkezi", with the KO citation below, and thank ORFEUS EIDA.
2. Stay free and non-commercial: no ads, no paid feature, no sponsor. Making money from it needs written permission first.
3. Never present our model's marks as Kandilli's analysis, and never claim the data as ours.
4. Load the server little: a fixed station list, one shared cache of at least 60 seconds, no direct requests from visitors.
5. Not offer the raw recordings as a download. The browser needs the samples to run the model, so it receives them, and twelve short recordings (2 to 10 minutes, `public/recordings`) ship with the site as examples with the citation; there is no download link and no way to ask for other times or stations.

Citation: Kandilli Observatory And Earthquake Research Institute, Boğaziçi University. (1971). *Kandilli Observatory And Earthquake Research Institute (KOERI)* [Data set]. International Federation of Digital Seismograph Networks. https://doi.org/10.7914/SN/KO

## Arrival times for the Türkiye test (ISC Bulletin)

https://www.isc.ac.uk/citations/

> Data retrieved from the ISC website should always be cited. This includes use by academic or commercial organisations, as well as by individuals.

We use only arrivals reported by ISK, which is Kandilli itself. The arrival list is not redistributed in this repository.

Citation: International Seismological Centre (2026), On-line Bulletin, https://doi.org/10.31905/D808B830

## Training sets

| Set | Licence found | Used |
| --- | --- | --- |
| INSTANCE (Italy) | CC BY 4.0, in the DOI record https://doi.org/10.13127/instance and in SeisBench (`instance.py`) | yes, the only one |
| STEAD | CC BY 4.0, https://github.com/smousavi05/STEAD/blob/master/LICENSE | no, not needed |
| CREW | none stated in its repository README or in SeisBench; the paper page refused our request | no |
| ETHZ | none stated in SeisBench, which only lists the DOIs of the networks | no |

CREW was the obvious choice because Kandilli contributed to it. We left it out for two reasons: we could not find its licence, and training on Kandilli recordings would have made the Türkiye test less independent.

Citation: Michelini, A., Cianetti, S., Gaviano, S., Giunchi, C., Jozinović, D., Lauciani, V. (2021). *INSTANCE – the Italian seismic dataset for machine learning*. Earth System Science Data, 13, 5509–5544. https://doi.org/10.5194/essd-13-5509-2021
