// Shared local SVG set: raised faces, recessed details and an extruded edge.
let prospectaIconSerial=0;
const prospectaSolidIcons={
 pin:['M12 1.8a7.7 7.7 0 0 0-7.7 7.7c0 5.5 7.7 12.4 7.7 12.4s7.7-6.9 7.7-12.4A7.7 7.7 0 0 0 12 1.8Z','M15 9.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
 home:['M2.4 10.6 12 2l9.6 8.6-1.7 1.8-1.4-1.2V21h-13v-9.8l-1.4 1.2Z','M9.3 20.5v-7h5.4v7'],
 chat:['M12 2.2c-5.4 0-9.7 3.8-9.7 8.7a8 8 0 0 0 2 5.3L2.6 22l6-2.9c1 .3 2.2.5 3.4.5 5.4 0 9.7-3.9 9.7-8.7S17.4 2.2 12 2.2Z','M7.4 9h9.2M7.4 12.6h6.3'],
 board:['M3 3.6h4.4v17H3ZM9.8 3.6h4.4v11.9H9.8ZM16.6 3.6H21v15h-4.4Z','M5.2 6v3M12 6v3M18.8 6v3'],
 lock:['M7.1 10V6.8a4.9 4.9 0 0 1 9.8 0V10h2.4a1.5 1.5 0 0 1 1.5 1.5v8.1a1.5 1.5 0 0 1-1.5 1.5H4.7a1.5 1.5 0 0 1-1.5-1.5v-8.1A1.5 1.5 0 0 1 4.7 10ZM9.3 10h5.4V6.8a2.7 2.7 0 0 0-5.4 0Z','M12 14v3.5'],
 users:['M12 3a3.7 3.7 0 1 1 0 7.4A3.7 3.7 0 0 1 12 3ZM6.3 4a2.8 2.8 0 1 0 0 5.6A2.8 2.8 0 0 0 6.3 4ZM17.7 4a2.8 2.8 0 1 1 0 5.6A2.8 2.8 0 0 1 17.7 4ZM7.2 12.3h9.6a3.4 3.4 0 0 1 3.4 3.4v4.8H3.8v-4.8a3.4 3.4 0 0 1 3.4-3.4Z','M7 16v3.8M17 16v3.8'],
 briefcase:['M8 3h8a1.5 1.5 0 0 1 1.5 1.5V7h3.3v13H3.2V7h3.3V4.5A1.5 1.5 0 0 1 8 3ZM9 7h6V5.5H9Z','M3.8 11c5.1 3.4 11.3 3.4 16.4 0M12 11v4'],
 mail:['M4.1 4.5h15.8a1.8 1.8 0 0 1 1.8 1.8v12a1.8 1.8 0 0 1-1.8 1.8H4.1a1.8 1.8 0 0 1-1.8-1.8v-12a1.8 1.8 0 0 1 1.8-1.8Z','m3.5 6.7 8.5 6.7 8.5-6.7M3.8 17.8l5-4M20.2 17.8l-5-4'],
 shield:['M12 1.8 21 5v7c0 4.7-9 10-9 10s-9-5.3-9-10V5Z','m7.5 11.4 3.2 3.2 5.9-6.2'],
 spark:['m12 1.8 3.2 7 7 3.2-7 3.2-3.2 7-3.2-7-7-3.2 7-3.2Z','m12 7.4 1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4Z'],
 calendar:['M4 4.8h16a1.2 1.2 0 0 1 1.2 1.2v14.4a1.2 1.2 0 0 1-1.2 1.2H4a1.2 1.2 0 0 1-1.2-1.2V6A1.2 1.2 0 0 1 4 4.8Z','M7.5 2.5v4.8M16.5 2.5v4.8M3.5 10h17M7.4 14h2M14.4 14h2M7.4 17.4h2M14.4 17.4h2'],
 search:['M10.3 2a8.3 8.3 0 1 0 4.8 15.1l5.3 5.3 2-2-5.3-5.3A8.3 8.3 0 0 0 10.3 2ZM15.8 10.3a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0','M7 7.1c.8-.9 1.8-1.3 3.1-1.3']
};
function prospectaIcon3D(name,path,cssClass='icon'){
 const alias={email:'mail',web:'globe'},key=String(alias[name]||name||'web').replace(/[^a-z0-9-]/g,''),solid=prospectaSolidIcons[key],id='pi-'+(++prospectaIconSerial),body=solid?.[0]||path;
 const defs=`<defs><linearGradient id="${id}-face" x1="0" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="var(--icon-gleam,#eaf4ff)"/><stop offset=".45" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".82"/></linearGradient><linearGradient id="${id}-edge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".65"/><stop offset="1" stop-color="currentColor" stop-opacity=".22"/></linearGradient></defs>`;
 const face=solid?`<path class="icon-face" d="${body}" fill="url(#${id}-face)" fill-rule="evenodd"/><path class="icon-detail" d="${solid[1]}" fill="none" stroke="var(--icon-detail,#142c4b)" stroke-width="1.6" opacity=".8"/>`:`<path class="icon-face" d="${body}" fill="none" stroke="url(#${id}-face)" stroke-width="1.8"/>`;
 return `<svg class="${cssClass} prospecta-icon icon-${key}" viewBox="0 0 28 28" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${defs}<g transform="translate(2 2.7)" opacity=".85"><path d="${body}" fill="${solid?'url(#'+id+'-edge)':'none'}" fill-rule="evenodd" stroke="${solid?'none':'url(#'+id+'-edge)'}" stroke-width="2.4"/></g><g transform="translate(2 1)">${face}</g></svg>`;
}
