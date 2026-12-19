import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchCities } from './geo';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

afterEach(() => vi.unstubAllGlobals());

describe('searchCities', () => {
  it('met la ville au nom exact en tête, même étrangère (Amsterdam)', async () => {
    vi.stubGlobal('fetch', (url: string) =>
      url.includes('api-adresse')
        ? json({
            features: [
              { geometry: { coordinates: [77.5, -38.2] }, properties: { city: 'Îles Saint-Paul et Nouvelle-Amsterdam', postcode: '984', context: 'TAAF' } }
            ]
          })
        : json({
            features: [
              { geometry: { coordinates: [4.9, 52.37] }, properties: { name: 'Amsterdam', country: 'Pays-Bas', countrycode: 'NL', state: 'Hollande-Septentrionale', type: 'city' } },
              { geometry: { coordinates: [4.9, 52.37] }, properties: { name: 'Amsterdam', country: 'Pays-Bas', countrycode: 'NL', state: 'Hollande-Septentrionale', type: 'city' } },
              { geometry: { coordinates: [-74.2, 42.9] }, properties: { name: 'Amsterdam', country: 'États-Unis', countrycode: 'US', state: 'New York', type: 'city' } },
              { geometry: { coordinates: [4.9, 52.3] }, properties: { name: 'Amsterdam-Duivendrecht', country: 'Pays-Bas', countrycode: 'NL', state: 'Hollande-Septentrionale', type: 'city' } },
              { geometry: { coordinates: [-73.9, 40.8] }, properties: { name: 'Amsterdam Avenue', country: 'États-Unis', countrycode: 'US', type: 'street' } }
            ]
          })
    );
    const r = await searchCities('amsterdam');
    expect(r.map((c) => `${c.city} (${c.countryCode})`)).toEqual([
      'Amsterdam (NL)',
      'Amsterdam (US)',
      'Amsterdam-Duivendrecht (NL)',
      'Îles Saint-Paul et Nouvelle-Amsterdam (FR)'
    ]);
  });

  it("reste utilisable si un des deux services est en panne", async () => {
    vi.stubGlobal('fetch', (url: string) =>
      url.includes('api-adresse')
        ? Promise.reject(new Error('réseau'))
        : json({ features: [{ geometry: { coordinates: [2.17, 41.38] }, properties: { name: 'Barcelone', country: 'Espagne', countrycode: 'ES', type: 'city' } }] })
    );
    expect((await searchCities('Barcel')).map((c) => c.city)).toEqual(['Barcelone']);
  });
});
