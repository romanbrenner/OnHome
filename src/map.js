// Stylised city diagram. All the geometry is local so the demo also works offline.
function cityArt() {
  let seed=341, buildings='';
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let x=-130;x<680;x+=57) for(let y=-136;y<510;y+=43) {
    buildings+=`<rect x="${x}" y="${y}" width="51" height="37" rx="3" fill="${random()<.09?'#d4e9cd':'#edebe6'}"/>`;
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) {
      const w=5+random()*10,h=4+random()*5;
      if(random()<.16)continue;
      buildings+=`<rect x="${x+i*16+3}" y="${y+j*11+3}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1" fill="#e1dfda"/>`;
    }
  }
  const main=['M-10 132 253 72 550 6','M-10 228 253 167 548 100','M83 360 52 222 3 98','M98 -20 137 155 182 354','M212 -10 240 132 296 369','M275 -20 305 155 315 207 340 263 357 370','M-30 297 315 207 547 150','M170 390 315 207 374 180 537 148','M423 388 402 302 340 263 315 207','M413 369 511 294 550 281','M363 -33 415 79 476 294','M60 243 121 162 185 92 250 -13','M176 304 340 263 485 220 557 204','M235 408 402 302 533 258','M196 386 185 312 153 276 116 262 66 242 42 204 29 136 -5 72'];
  let parks=`<path fill="#c6e7bf" d="m335 97 55-12 9 44-56 12zM42-9h80L95 56 65 67 34 36Zm438 180 60-10v67l-32 6-16-16Zm-291 65 52-14 8 33-46 12zM158 312l38 29 19 36h-35zm167-317 13 55 38-9-18-46z"/><path d="m344 138 43-50m-49 14 57 23M184 319l10 35" stroke="white" opacity=".8" fill="none" stroke-width="2"/>`;
  for(const [x,y,w,h] of [[342,101,46,26],[53,3,44,41],[501,178,26,39],[199,241,38,12]]) {
    for(let i=0;i<19;i++)parks+=`<circle cx="${Math.round(x+w*random())}" cy="${Math.round(y+h*random())}" r="${2+Math.floor(random()*4)}" fill="#add8a8" opacity=".7"/>`;
  }
  const water='M-10 116Q3 175 43 227Q58 250 100 265T156 298Q201 340 204 388H-10Z';
  const labels=[
    [224,48,-12,'ЖЕЛЕЗНОДОРОЖНЫЙ',10],[441,130,-12,'ЦЕНТРАЛЬНЫЙ',10],
    [373,118,-12,'Центральный',10,'#528354'],[375,129,-12,'парк',10,'#528354'],
    [205,142,77,'Советская ул.',10],[115,60,78,'ул. Нарымская',10],
    [107,207,-13,'ул. Ленина',11],[271,249,-15,'ул. Горького',10],
    [262,98,79,'Красный просп.',10],[366,210,-14,'ул. Каменская',10],
    [217,98,-13,'ул. Гоголя',10],[474,276,-19,'ул. Кирова',10],
    [83,305,34,'Обь',16,'#4e99c2'],[334,335,-12,'ОКТЯБРЬСКИЙ',11],
    [79,165,-12,'Вокзал',11,'#677592'],[465,47,-12,'ул. Фрунзе',10],
    [270,198,0,'пл. Ленина',11,'#676b74'],[205,284,-13,'ул. Чаплыгина',10],
    [460,200,74,'Ипподромская',10]
  ];
  return `<rect x="-200" y="-200" width="950" height="800" fill="#fbfaf7"/>
    <g transform="rotate(-13 265 175)">${buildings}</g>${parks}
    ${[12,9].map((w,i)=>`<path d="${main.join(' ')}" fill="none" stroke="${i?'#fffefb':'#e5e2dc'}" stroke-linejoin="round" stroke-width="${w}"/>`).join('')}
    <path d="${water}" fill="#b3ddf2" stroke="#bfdfbb" stroke-width="12"/>
    <path d="M22 384 117 261 153 222" stroke="#cecfc9" stroke-width="13" fill="none"/><path d="M22 384 117 261 153 222" stroke="#fff" stroke-width="9" fill="none"/>
    <path d="M240 385 206 309 170 277 109 249 60 196 35 113-23 23" stroke="#c9c6c1" fill="none" stroke-width="5"/><path d="M240 385 206 309 170 277 109 249 60 196 35 113-23 23" stroke="#fff" fill="none" stroke-width="2.5" stroke-dasharray="7 4"/>
    ${labels.map(([x,y,r,s,z,c])=>`<text transform="translate(${x} ${y}) rotate(${r})" fill="${c||'#858991'}" font-size="${z}" font-weight="650" stroke="#fff" stroke-opacity=".62" stroke-width="2" paint-order="stroke" text-anchor="middle">${s}</text>`).join('')}
    ${[[306,193],[279,54],[426,315]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" stroke="white" fill="#df6c68"/><text x="${x}" y="${y+3}" fill="white" font-size="9" font-weight="800" text-anchor="middle">М</text>`).join('')}`;
}
const bends={
  '0-1':[[130,108],[185,89],[291,65],[300,116]],
  '1-2':[[315,207],[340,263],[376,286]],
  '1-3':[[306,155],[239,172],[219,182]],
  '2-3':[[340,263],[324,227],[201,256]],
  '0-3':[[130,108],[137,155],[177,145]],
  '0-2':[[130,108],[137,155],[240,132],[257,222],[315,207],[340,263]]
};
let city, zoom=1;
function routeDiagram(rows,selected,mode) {
  city??=cityArt();
  const keys=rows.map(j=>stopIndex(j.address));
  let lines='',markers='';
  keys.forEach((key,i)=>{
    if(key<0)return;
    const [,x,y]=stops[key];
    const prev=keys[i-1];
    if(prev>=0&&prev!==key){
      const [,px,py]=stops[prev];
      const turns=bends[[Math.min(key,prev),Math.max(key,prev)].join('-')]||[[(x+px)/2,(y+py)/2-(x-px)*.11]];
      lines+=`M${px},${py} ${(prev>key?[...turns].reverse():turns).map(p=>p.join(',')).join(' ')} ${x},${y} `;
    }
    const active=rows[i].id===selected;
    const offset=keys.slice(0,i).filter(n=>n===key).length*27;
    markers+=`<g class="marker" transform="translate(${x+offset} ${y})" data-act="select" data-id="${rows[i].id}" tabindex="0" role="button" aria-label="Выезд ${i+1}">
      <ellipse rx="9" ry="3" fill="#171c2a" opacity=".17"/>
      <path d="M0 0C-4-5-18-18-18-29a18 18 0 1 1 36 0C18-18 4-5 0 0Z" fill="${active?'#ffcd32':'#232735'}" stroke="#fff" stroke-width="2.5"/>
      <text y="-23" font-size="17" font-weight="850" fill="${active?'#1f222c':'white'}" text-anchor="middle">${i+1}</text></g>`;
  });
  const point=stops[keys[rows.findIndex(j=>j.id===selected)]];
  const cx=point?point[1]:265,cy=point?point[2]-22:180;
  const transform=`translate(${(1-zoom)*cx} ${(1-zoom)*cy}) scale(${zoom})`;
  return `<svg class="map" viewBox="0 0 530 360" aria-label="Демонстрационная схема маршрута в Новосибирске">
    <g transform="${transform}">${city}
    <g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${lines}" stroke="#fff" stroke-width="10"/><path d="${lines}" stroke="#6360e8" stroke-width="6" ${mode==='bus'?'stroke-dasharray="8 8"':''}/></g>
    ${markers}</g></svg>`;
}
