// Hand-cut lettering on a common six-foot grid. No fetched typefaces.
const letters = {
  U: 'M0 0H20V72L23 75H37L40 72V0H60V80L48 92H12L0 80Z',
  N: 'M0 92V0H19L42 50L41 0H60V92H42L18 41L19 92Z',
  D: 'M0 0H46L60 14V78L46 92H0ZM20 17V75H35L40 70V22L35 17Z',
  E: 'M0 0H57V17H20V37H50V54H20V75H57V92H0Z',
  R: 'M0 0H47L60 13V45L49 56L63 92H41L29 59H20V92H0ZM20 17V42H36L40 38V21L36 17Z',
  T: 'M0 0H60V18H40V92H20V18H0Z',
  S: 'M13 0H48L60 12V29H40V20L37 17H23L20 20V31L24 35L50 43L60 53V80L48 92H12L0 80V62H20V72L23 75H37L40 72V61L36 57L10 49L0 39V13Z',
  H: 'M0 0H20V36H40V0H60V92H40V54H20V92H0Z',
};
const strip = (text, advance) =>
  Array.from(
    text,
    (c, i) => '<path transform="translate(' + i * advance + ' 0)" d="' + letters[c] + '"/>',
  ).join('');
export function wordmark() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="813" height="386" viewBox="0 0 406 193" role="img" aria-label="Under the Street">
    <g fill-rule="evenodd">
      <g fill="#fff6da" transform="scale(.97 1)">${strip('UNDER', 68)}</g>
      <g fill="#fff6da" transform="translate(334 25) scale(.36 .445)">${strip('THE', 70)}</g>
      <path fill="#ffbb36" d="M334 0h72v8h-72zM334 83h21l4 8h-25zm51 0h21v8h-25zm-27-10h24l-12 19z"/>
      <g fill="#ffb529" transform="translate(0 101) scale(1.015 1)">${strip('STREET', 68)}</g>
    </g>
  </svg>`;
}
