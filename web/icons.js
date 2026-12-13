const glyphs = {
  portfolio:'M3 4h7v6H3z M14 4h7v6h-7z M3 14h7v6H3z M14 14h7v6h-7z',
  alerts:'M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9 M10 21h4',
  challenge:'M4 20V10h5v10M9 20V4h6v16M15 20v-7h5v7M2 20h20',
  overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  quality:'M12 2 3.5 5.5V12c0 5 4.5 8.5 8.5 10 4-1.5 8.5-5 8.5-10V5.5Z M8.5 12l2.4 2.4L16 9',
  changes:'M6 8v9 M6 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z M6 22a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z M18 22a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z M18 17V9c0-3-1-4-4-4h-2m3-3-3 3 3 3',
  incidents:'M2 12h5l3-9 4.5 18 2.7-9H22',
  targets:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12 21 3 M16 8V4l3-3v4h4l-3 3z',
  production:'m12 3 9 5-9 5-9-5z M3 12l9 5 9-5M3 16l9 5 9-5',
  sources:'M4 6a8 3.5 0 1 1 16 0 8 3.5 0 1 1-16 0 M4 6v12a8 3.5 0 0 0 16 0V6M4 12a8 3.5 0 0 0 16 0',
  help:'M12 5C9 3 5 3 2 4v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1v15',
  down:'m6 9 6 6 6-6', right:'m9 6 6 6-6 6',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 3v4m10-4v4M3 10h18',
  branch:'M6 2v13m0 7a3 3 0 1 0 0-6 3 3 0 1 0 0 6M18 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6M6 16c7-1 12-2 12-8',
  repo:'M5 20V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12M9 7h6',
  users:'M3 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M16 3a4 4 0 0 1 0 8 M18 14a5 5 0 0 1 3 5v1',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 10v4l3-2 M9 2h6m-3 0v3m6 3 2-2',
  recovery:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 8v5l3 1',
  check:'m5 12 5 5L20 7', pass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7.5 12l3 3 6-6',
  fail:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9l6 6m0-6-6 6',
  close:'m6 6 12 12M6 18 18 6', menu:'M3 6h18M3 12h18M3 18h18',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.1',
  warning:'m10 4-8 14a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 4a2.3 2.3 0 0 0-4 0 M12 9v4m0 4h.01',
  search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M15.5 15.5 21 21',
  settings:'M3 6h6m4 0h8M3 18h9m4 0h5M3 12h2m4 0h12M9 4v4h4V4zM5 10v4h4v-4zM12 16v4h4v-4z',
  link:'M10 6H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5M14 3h7v7m0-7L10 14',
  upload:'M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3 M12 3v12m-5-7 5-5 5 5',
  chart:'M4 4v16h16M8 15l4-5 3 2 5-7',
  merge:'M6 8v8m0 6a3 3 0 1 0 0-6 3 3 0 1 0 0 6M6 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6M18 15a3 3 0 1 0 0-6 3 3 0 1 0 0 6M6 8c0 3 4 4 9 4'
};
function icon(name,size=18) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
}
const mark = '<svg aria-hidden="true" width="36" height="36" viewBox="0 0 40 40"><path fill="#45dfb6" d="M1 34 16 5h8l15 29h-9L20 14 10 34z"/><path fill="#fff" d="m15 34 5-10 5 10z"/></svg>';
