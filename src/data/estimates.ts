/**
 * Estimation questions with well-established answers. `log` marks quantities that span
 * orders of magnitude, which are scored on a log scale.
 * Answers are rounded reference values; sources are standard references (CIA World Factbook,
 * NASA fact sheets, CODATA, encyclopaedias). Add questions freely, but keep them checkable.
 */
export interface EstimateQ {
  id: string;
  q: string;
  answer: number;
  unit: string;
  log: boolean;
}

export const ESTIMATES: EstimateQ[] = [
  { id: "everest", q: "Height of Mount Everest", answer: 8849, unit: "m", log: false },
  { id: "moon", q: "Average distance from the Earth to the Moon", answer: 384400, unit: "km", log: true },
  { id: "sun", q: "Average distance from the Earth to the Sun", answer: 149.6e6, unit: "km", log: true },
  { id: "bones", q: "Number of bones in an adult human body", answer: 206, unit: "bones", log: false },
  { id: "principia", q: "Year Newton's Principia was first published", answer: 1687, unit: "year", log: false },
  { id: "sound", q: "Speed of sound in dry air at 20 °C", answer: 343, unit: "m/s", log: false },
  { id: "un", q: "Number of member states of the United Nations", answer: 193, unit: "states", log: false },
  { id: "piano", q: "Keys on a standard piano", answer: 88, unit: "keys", log: false },
  { id: "gold", q: "Atomic number of gold", answer: 79, unit: "", log: false },
  { id: "light", q: "Speed of light in a vacuum", answer: 299792, unit: "km/s", log: true },
  { id: "marathon", q: "Length of a marathon", answer: 42.195, unit: "km", log: false },
  { id: "equator", q: "Circumference of the Earth at the equator", answer: 40075, unit: "km", log: true },
  { id: "mars", q: "Length of a Martian year", answer: 687, unit: "Earth days", log: false },
  { id: "elements", q: "Number of confirmed chemical elements", answer: 118, unit: "elements", log: false },
  { id: "eiffel", q: "Height of the Eiffel Tower, including antennas", answer: 330, unit: "m", log: false },
  { id: "burj", q: "Height of the Burj Khalifa", answer: 828, unit: "m", log: false },
  { id: "earthmass", q: "Mass of the Earth", answer: 5.97e24, unit: "kg", log: true },
  { id: "avogadro", q: "Avogadro's number", answer: 6.022e23, unit: "per mole", log: true },
  { id: "sunlight", q: "Time for sunlight to reach the Earth", answer: 499, unit: "seconds", log: false },
  { id: "ethanol", q: "Boiling point of ethanol at sea level", answer: 78.4, unit: "°C", log: false },
  { id: "nyse", q: "Year of the Buttonwood Agreement that founded the NYSE", answer: 1792, unit: "year", log: false },
  { id: "apollo", q: "Year of the first crewed Moon landing", answer: 1969, unit: "year", log: false },
  { id: "australia", q: "Land area of Australia", answer: 7.69e6, unit: "km²", log: true },
  { id: "earthdiam", q: "Mean diameter of the Earth", answer: 12742, unit: "km", log: true },
  { id: "heart", q: "Typical resting heartbeats of an adult in one day", answer: 100800, unit: "beats", log: true },
  { id: "secsyear", q: "Seconds in a (non-leap) year", answer: 31536000, unit: "seconds", log: true },
  { id: "chess", q: "Number of possible positions after each player has made one move in chess", answer: 400, unit: "positions", log: true },
  { id: "dice3", q: "Probability that three fair dice all show different numbers, in percent", answer: 55.56, unit: "%", log: false },
  { id: "bday", q: "Smallest group size for which two people more likely than not share a birthday", answer: 23, unit: "people", log: false },
  { id: "e10", q: "Value of e to the power of 10", answer: 22026, unit: "", log: true },
  { id: "twopow", q: "2 to the power of 40", answer: 1.0995e12, unit: "", log: true },
  { id: "sqrt", q: "Square root of 2,000", answer: 44.72, unit: "", log: false },
  { id: "jupiter", q: "Number of Earths that would fit inside Jupiter by volume", answer: 1321, unit: "Earths", log: true },
  { id: "ocean", q: "Average depth of the world's oceans", answer: 3688, unit: "m", log: false },
  { id: "pi20", q: "Number of decimal digits of 100! (100 factorial)", answer: 158, unit: "digits", log: false },
];
