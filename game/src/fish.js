// The fish of Stillwater Lake: eight original species, each with its own look, weight
// range, value, fight strength and habits. Where and when you fish decides what bites:
// shallows hold the small common fish, the deep drop hides the big ones, trout love a
// clear dawn, catfish come out at dusk and in the rain, and the Old Mossback only shows
// when the evening rain falls over deep water.

export const SPECIES = [
  {
    id: 'bluegill', name: 'Sunny Bluegill', rarity: 'Common', color: '#e8a13c', belly: '#f6d488',
    minKg: 0.2, maxKg: 0.6, value: 5, strength: 0.4, spots: ['shallows', 'mid'],
    hours: [6, 18], weather: ['clear', 'clouds', 'rain'], weight: 30,
  },
  {
    id: 'perch', name: 'Yellow Perch', rarity: 'Common', color: '#c9b458', belly: '#efe3a1',
    minKg: 0.3, maxKg: 0.9, value: 8, strength: 0.5, spots: ['shallows', 'mid'],
    hours: [6, 18], weather: ['clear', 'clouds', 'rain'], weight: 24,
  },
  {
    id: 'carp', name: 'Muddy Carp', rarity: 'Uncommon', color: '#8a6f3c', belly: '#c8ab6a',
    minKg: 1.0, maxKg: 4.0, value: 15, strength: 0.8, spots: ['mid', 'deep'],
    hours: [6, 18], weather: ['clear', 'clouds', 'rain'], weight: 16,
  },
  {
    id: 'bass', name: 'Largemouth Bass', rarity: 'Uncommon', color: '#4e7a3a', belly: '#cfe0a8',
    minKg: 1.0, maxKg: 3.5, value: 25, strength: 1.1, spots: ['mid', 'deep'],
    hours: [6, 10], weather: ['clear', 'clouds'], weight: 12,
    duskHours: [16, 18],
  },
  {
    id: 'trout', name: 'Rainbow Trout', rarity: 'Uncommon', color: '#7a9cc0', belly: '#e8b7c4',
    minKg: 0.5, maxKg: 2.0, value: 30, strength: 1.2, spots: ['mid'],
    hours: [6, 10], weather: ['clear'], weight: 10,
  },
  {
    id: 'catfish', name: 'Channel Catfish', rarity: 'Rare', color: '#5a5f6e', belly: '#b9bec9',
    minKg: 2.0, maxKg: 8.0, value: 45, strength: 1.5, spots: ['deep'],
    hours: [16, 18], weather: ['clear', 'clouds', 'rain'], weight: 8,
    rainHours: [6, 18],
  },
  {
    id: 'koi', name: 'Golden Koi', rarity: 'Rare', color: '#f2b705', belly: '#ffe9a8',
    minKg: 0.5, maxKg: 1.5, value: 80, strength: 1.0, spots: ['mid'],
    hours: [11, 15], weather: ['clear'], weight: 5,
  },
  {
    id: 'mossback', name: 'Old Mossback', rarity: 'Legendary', color: '#2f5d3a', belly: '#7fae6e',
    minKg: 6.0, maxKg: 12.0, value: 200, strength: 2.0, spots: ['deep'],
    hours: [16, 18], weather: ['rain'], weight: 3,
  },
];

/** True when the species will bite at this hour in this weather. */
export function speciesActive(species, hour, weather) {
  if (!species.weather.includes(weather)) return false;
  const inRange = (range) => hour >= range[0] && hour < range[1];
  if (inRange(species.hours)) return true;
  if (species.duskHours && inRange(species.duskHours)) return true;
  if (species.rainHours && weather === 'rain' && inRange(species.rainHours)) return true;
  return false;
}

/**
 * Choose what bites at a spot, at an hour, in the weather. Bait raises every rare
 * fish's weight, so a golden-baited hook in the right place at the right time is how
 * the lake's legends are caught.
 */
export function pickSpecies(random, spotId, hour, weather, baitLevel) {
  const candidates = [];
  for (const species of SPECIES) {
    if (!species.spots.includes(spotId)) continue;
    if (!speciesActive(species, hour, weather)) continue;
    let weight = species.weight;
    if (species.rarity === 'Rare' || species.rarity === 'Legendary') weight *= 1 + 0.6 * baitLevel;
    candidates.push({ species, weight });
  }
  if (candidates.length === 0) return SPECIES[0];
  let total = 0;
  for (const candidate of candidates) total += candidate.weight;
  let roll = random() * total;
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (roll <= 0) return candidate.species;
  }
  return candidates[candidates.length - 1].species;
}

/** Roll a catch of a species: its weight in kg and its coin value. */
export function rollCatch(random, species) {
  const weightKg = species.minKg + random() * (species.maxKg - species.minKg);
  return { species, weightKg, baseValue: species.value };
}

/** How long, in pixels, a fish of this weight is drawn. */
export function fishLengthPx(weightKg) {
  return Math.round(26 + Math.min(weightKg, 12) * 5);
}
