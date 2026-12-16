export const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.koucee.maresi';
export const WEB_APP = 'https://web.maresi.app';
export const DATA_REPO = 'https://github.com/gabacode/mareSi_updater';
export const PORTALE = 'https://www.portaleacque.salute.gov.it/PortaleAcquePubblico/';
export const SAMPLE_BEACH = 2384;

const fallback = {
  areas: 4743,
  regions: 19,
  status: { open: 4556, pollution: 97, other: 90 },
  sample: { nome: 'Anti Piazza Valdesi', comune: 'Palermo', sigla: 'PA', ec: 10, ei: 10, limEc: 500, limEi: 200, data: '05/10/2026', start: '2026-05-01', end: '2026-10-31' },
};

export type Stats = typeof fallback;

let cached: Promise<Stats> | undefined;
export const getStats = () => (cached ??= load());

async function load(): Promise<Stats> {
  try {
    const response = await fetch('https://api.maresi.app/v2/areas');
    const data = await response.json();
    const beach = data.areas.find((area: { CODICE: number }) => area.CODICE === SAMPLE_BEACH);
    const withStatus = (...codes: number[]) => data.areas.filter((area: { stato: number }) => codes.includes(area.stato)).length;
    return {
      areas: data.areas.length,
      status: { open: withStatus(1), pollution: withStatus(4, 8), other: withStatus(6) },
      regions: new Set(data.areas.map((area: { regione: number }) => area.regione)).size,
      sample: beach && beach.ultimaAnalisi
        ? { nome: beach.nome, comune: beach.comune, sigla: beach.siglaProvincia, ec: beach.valoreEc, ei: beach.valoreEi, limEc: beach.limiteEc, limEi: beach.limiteEi, data: beach.ultimaAnalisi, start: beach.dataInizioStagioneBalneare, end: beach.dataFineStagioneBalneare }
        : fallback.sample,
    };
  } catch {
    return fallback;
  }
}
