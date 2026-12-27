// Which source file a piece of the original map goes to, by position of its centre (game units).
export function zoneOf([x, y]) {
  if (y < -1090) return 'amphis';
  if (x < -745) return y >= 1276 ? 'bibliotheque' : y >= 480 ? 'hall-bleu' : 'ailes-ouest';
  if (x > 700) return y > 480 ? 'hall-est' : 'ailes-est';
  if (y >= 1090) return 'gymnase';
  return 'cafeteria';
}
