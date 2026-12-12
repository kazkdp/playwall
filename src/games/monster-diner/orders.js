// B burger, I swirl, T cherry swirl, S soda. Later guests rotate through
// variations without ever requiring the player to restart a missed order.
export function order(n) {
  if (n === 1) return [0, 'B'];
  if (n === 2) return [1, 'I'];
  if (n === 3) return [7, 'BS'];
  if (n % 5 === 0) return [4, 'BTS'];
  if (n % 10 === 6) return [5, 'B'];
  if (n % 10 === 7) return [6, 'BS'];
  if (n % 10 === 8) return [7, 'IS'];
  if (n % 5 === 4) return [2, n === 4 ? 'I' : 'IS'];
  return [
    [0, 'BI'],
    [1, 'IS'],
    [0, 'BS'],
    [1, 'BIS'],
  ][n % 4];
}
export function match(want, items) {
  let wrong = false;
  for (const item of items) {
    const id = item === 'T' && !want.includes('T') ? 'I' : item;
    if (want.includes(id)) want = want.replace(id, '');
    else wrong = true;
  }
  return { want, wrong };
}
