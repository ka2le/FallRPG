const paths={
 sword:'m5 19 4-4m-3-2 5 5m-3-4L18 4l2-1-1 4-9 9M4 20l2-2',
 charge:'m4 19 5-5m-3-2 6 6m-3-4L18 4l2-1-1 4-9 9M4 20l2-2M4 8l3-4m10 16 4-4M2 13l2-2',
 play:'m8 4 12 8-12 8Z',pause:'M8 5v14M16 5v14',
 sound:'m11 5-5 4H3v6h3l5 4ZM15 8q6 4 0 8m3-11q9 7 0 14',
 muted:'m11 5-5 4H3v6h3l5 4ZM16 9l6 6m0-6-6 6',
 fullscreen:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
 shrink:'M3 9h6V3m6 0v6h6M9 21v-6H3m12 6v-6h6',
 map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16',
 close:'m6 6 12 12M6 18 18 6',back:'m10 5-7 7 7 7M3 12h18',
 help:'M8 7q0-5 6-4t0 8q-3 1-3 5m0 4v1',
};
export function icon(name){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.sword}"/></svg>`;}
