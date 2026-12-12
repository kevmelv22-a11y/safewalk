import { overpassQuery, parseOverpass } from '../src/lib/safePlaces';

describe('nearby place coordinates', () => {
  test('query asks for body and center so ways keep coordinates', () => {
    expect(overpassQuery(52.37, 4.89)).toMatch(/out body center/);
  });

  test('ways use center, nodes use lat/lon, and one category cannot crowd out the others', () => {
    const hospitals = Array.from({ length: 8 }, (_, i) => ({
      type: 'node', id: i + 1, lat: 52.37 + i * 0.001, lon: 4.89, tags: { amenity: 'hospital', name: `H${i}` },
    }));
    const places = parseOverpass({
      elements: [
        {},
        { type: 'way', id: 9, center: { lat: 52.371, lon: 4.891 }, tags: { amenity: 'police' } },
        { type: 'node', id: 10, lat: 52.372, lon: 4.892, tags: { amenity: 'pharmacy', opening_hours: 'Mo-Fr 09:00-17:00' } },
        ...hospitals,
      ],
    }, { lat: 52.37, lng: 4.89 });
    expect(places.filter((p) => p.kind === 'hospital')).toHaveLength(6);
    expect(places.some((p) => p.kind === 'police' && p.lat === 52.371)).toBe(true);
    expect(places.find((p) => p.kind === 'pharmacy')?.maybeOpen24h).toBe(false);
    expect(places.find((p) => p.kind === 'pharmacy')?.openingHours).toMatch(/09:00/);
    expect(places.find((p) => p.kind === 'police')?.name.length).toBeGreaterThan(0);
  });
});
