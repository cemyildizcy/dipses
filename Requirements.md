# Requirements

## Who it is for

Curious people who want to see what a seismograph sees, and engineers who want to check how the model was made.

## Model

1. Input: three components, 100 samples a second, a window of about 30 seconds. Output for every sample: P wave, S wave or noise.
2. Under one million parameters, exported to ONNX, running in the visitor's browser on the CPU.
3. Trained on this computer (RTX 5060 Laptop, 8 GB, PyTorch with CUDA is installed). About 200 GB of disk is free; use at most 60 GB and download only the part you need. Candidates: CREW (Kandilli contributed), INSTANCE, ETHZ, STEAD, through SeisBench. Check each licence.
4. Splits are by earthquake, never by window, so one event is never in both training and test. Fit any scaling on training data only.
5. Compared with two others on the same test: classic STA/LTA with tuned thresholds, and a pretrained PhaseNet from SeisBench.
6. A separate test set from Türkiye: recordings of the Kandilli network (KO) with arrival times from a published source. Never used for training or for choosing anything.

## Website

1. Shows the latest minutes from a few KO stations. KO.SVRH in Sivrihisar, Eskişehir, comes first. Stations without data say so.
2. Shows where the model sees a P or S wave, how sure it is at each moment, and lets the visitor hear nothing and be alarmed by nothing: no sounds, no notifications, no red alert screens.
3. A few recordings of well-known earthquakes can be replayed, including 6 February 2023. More than 50,000 people died; the tone is sober.
4. Says clearly, near the data: this is not a warning system, the data arrives minutes late, official information is at AFAD and Kandilli.
5. A page on how it was made: data, splits, results against both others, and where it fails, with real failed examples.
6. Next.js, ready for Vercel. The server part only fetches and caches station data: fixed list of stations, cached for at least one minute, so that visitors never load the Kandilli server directly.

## Data source

- `http://eida.koeri.boun.edu.tr/fdsnws/` (station, dataselect). Measured on 22 December 2026: 158 open stations with an HHZ channel; KO.SVRH and KO.MDUB returned data 5 minutes old; KO.CAVI returned nothing.
- Network citation: KO, https://doi.org/10.7914/SN/KO
- Read the EIDA data policy (linked from https://www.orfeus-eu.org/data/eida/) and any KOERI terms first.
- `reference-miniseed-reader.py` decodes Steim1/2 miniSEED and checks the last sample. It was used for IU.ANTO.
