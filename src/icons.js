const icons = {
  send:'<path d="M21 3 3 10.2 11 13l2.8 8L21 3ZM11 13 21 3"/>',
  phone:'<path d="M7 3H4.8A1.8 1.8 0 0 0 3 5a18 18 0 0 0 16 16 1.8 1.8 0 0 0 2-1.8V17a2 2 0 0 0-1.5-2l-3.1-.8a1.8 1.8 0 0 0-1.8.6l-1.3 1.4a14.5 14.5 0 0 1-5.5-5.5l1.4-1.3a1.8 1.8 0 0 0 .6-1.8L9 4.5A2 2 0 0 0 7 3Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18m-13 5h.3m3.7 0h.3m3.7 0h.3"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  prev:'<path d="m14.5 6-6 6 6 6"/>',next:'<path d="m9.5 6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  pin:'<path d="M20 10c0 5-6 10-8 12-2-2-8-7-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  add:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
  car:'<path d="M4 10 5.7 5.5Q6 4.5 8 4.5h8q2 0 2.3 1L20 10m-16 0h16l1.5 2v5H2.5v-5L4 10Zm0 7v2.5h2.5V17m11 0v2.5H20V17M6 13.5h1.5m9 0H18M2 9h1.5M20.5 9H22"/>',
  bus:'<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 7h16M4 13h16M12 7v6M7 19v2m10-2v2M8 16h.1m7.9 0h.1"/>',
  check:'<path d="m4 12.5 5 5L20 6.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.8V12l3.5 2"/>',
  delay:'<path d="M20.9 11a9 9 0 1 0-9.9 10M12 7v5l2 1m1 5h7m-3.5-3.5v7"/>',
  dots:'<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></g>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4q0-1-2-1H5q-2 0-2 2v9q0 2 2 2"/>',
  link:'<path d="m9 15 6-6m-5.5-2.5 2.1-2.1a5.6 5.6 0 0 1 8 8l-2.1 2.1M6.5 9.5l-2.1 2.1a5.6 5.6 0 0 0 8 8l2.1-2.1"/>',
  reset:'<path d="M3 5v6h6M3.3 11a8.8 8.8 0 1 1 1.8 6"/>',
  open:'<path d="M14 4h6v6m0-6L10 14m9 0v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>',
  focus:'<circle cx="12" cy="12" r="7"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/><circle cx="12" cy="12" r="2"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3h.1"/>',
  route:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h8a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h8"/>',
  work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12q9 4 18 0M12 13v3"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.1 2q-1.7 1-1.7 2.5m0 3h.1"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7"/>',
  edit:'<path d="M4 16 16 4q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4"/>',
  nav:'<path d="m3 11 18-8-8 18-2-8Z"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 6 0 0 1 16 0"/>'
};
function icon(name,size=20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}
const brand=`<span class="brand"><svg width="39" height="39" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#ffcc32"/><path d="M9 18.5 20 9l11 9.5V29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2Z" fill="#21242b"/><path d="M15.2 21.3a4.8 4.8 0 1 1 9.6 0c0 2.4-3 5.4-4.8 7.1-1.8-1.7-4.8-4.7-4.8-7.1Z" fill="#ffcc32"/><circle cx="20" cy="21" r="2" fill="#21242b"/></svg>OnHome</span>`;
const avatar=`<svg class="avatar" width="42" height="42" viewBox="0 0 48 48" aria-hidden="true"><defs><clipPath id="av"><circle cx="24" cy="24" r="24"/></clipPath></defs><g clip-path="url(#av)"><rect width="48" height="48" fill="#ffdf92"/><path d="M4 50q1-14 17-15h7q14 1 17 15" fill="#30465a"/><path d="M18 29v8q6 7 12-1l-1-9" fill="#de8652"/><path d="M14 22q-5-3-3 2 1 3 4 3 1 7 9 8 9 1 10-10l-1-11H14" fill="#ffb881"/><path fill="#25252b" d="M16 24q-2-4-4-3Q6 5 21 7 33 2 37 10q2 6-4 7v-3q-7 4-15 2l-1 8Zm1 1q2 5 6 4 4-3 8 0l3-4q0 11-9 11-9-1-8-11Z"/><path d="M23 31q2.5 2 5 0" fill="none" stroke="white" stroke-linecap="round"/><circle cx="21" cy="22" r="1.2"/><circle cx="30" cy="22" r="1.2"/><path d="m26 22 1 4h-2" stroke="#ae6039" fill="none"/></g></svg>`;
