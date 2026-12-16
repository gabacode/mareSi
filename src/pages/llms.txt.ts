import type { APIRoute } from 'astro';
import { PLAY_STORE, WEB_APP, DATA_REPO, PORTALE, getStats } from '../lib/site';

const number = (value: number) => new Intl.NumberFormat('it-IT', { useGrouping: 'always' }).format(value);

export const GET: APIRoute = async () => {
  const stats = await getStats();
  const body = `# MareSì

> MareSì è un'app gratuita per Android e per il web che dice se una spiaggia italiana è balneabile, con l'ultima analisi del Ministero della Salute su Escherichia coli ed enterococchi intestinali. Copre ${number(stats.areas)} aree di balneazione di mare e di lago in ${stats.regions} regioni, controllate ogni giorno sul Portale Acque.

Ogni area di balneazione è disegnata sulla mappa con il suo stato ufficiale:

- Balneabile: ${number(stats.status.open)} aree
- Temporaneamente vietata per inquinamento: ${number(stats.status.pollution)} aree
- Temporaneamente vietata per altri motivi: ${number(stats.status.other)} aree

Per ogni spiaggia MareSì mostra i batteri misurati nell'ultima analisi, i limiti di legge, la data del campione e le date della stagione balneare. Si cerca per nome della spiaggia o del comune, oppure si guardano le spiagge vicine.

MareSì è sviluppata da Koucee. Il titolare del trattamento dei dati è Totel Media.

## App

- [MareSì per Android](${PLAY_STORE}): gratis su Google Play, da Android 7.0
- [MareSì sul web](${WEB_APP}/): la stessa app nel browser, su computer, iPhone e Android

## Dati

- [Portale Acque del Ministero della Salute](${PORTALE}): la fonte ufficiale degli stati e delle analisi
- [Dati di MareSì](${DATA_REPO}): il programma che legge il Portale Acque ogni giorno e l'archivio dei dati dal 2022

## Altro

- [Sito di MareSì](https://maresi.app/)
- [Privacy](https://maresi.app/privacy/)
- [Koucee](https://www.koucee.com)
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
