import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { Resvg } from '@resvg/resvg-js';

const ROOT = path.resolve('.');
const PUB = path.join(ROOT, 'public');

const DEFAULT_SEO = {
 siteName: 'Rebirth Worship',
 siteUrl: 'https://gen-lang-client-0268159249.web.app',
 defaultImageMode: 'auto',
 defaultImage: '',
 homeTitle: 'Rebirth Worship',
 homeDescription: 'Worship. Fellowship. Community. A fellowship of believers in Regina, Saskatchewan. We that are born of God.',
 seedsTitle: 'SEEDS by Rebirth Worship',
 seedsDescription: 'Monthly Christian writing, Scripture reflection, music and fellowship from Rebirth Worship in Regina, Saskatchewan.',
 aboutTitle: 'About Rebirth Worship',
 aboutDescription: 'Rebirth Worship is an Afro-Canadian Christian fellowship in Regina, Saskatchewan. We build community through worship.',
 councilTitle: 'Council | Rebirth Worship',
 councilDescription: 'Meet the people who lead each office at Rebirth Worship in Regina.',
 editorialTitle: 'SEEDS Editorial Team | Rebirth Worship',
 editorialDescription: 'Editors, writers and curators shaping SEEDS by Rebirth Worship.',
 musicTitle: 'Music | Rebirth Worship',
 musicDescription: 'Recordings and live worship sessions from Rebirth Worship in Regina, Saskatchewan.',
 gatheringsTitle: 'Gatherings | Rebirth Worship',
 gatheringsDescription: 'In-person worship and Scripture gatherings with Rebirth Worship in Regina, Saskatchewan.'
};

const FONT_FILES = [
 path.join(PUB, 'fonts/fraunces/Fraunces_400Regular.ttf'),
 path.join(PUB, 'fonts/inter/Inter_400Regular.ttf'),
 path.join(PUB, 'fonts/dm-mono/DMMono_400Regular.ttf'),
 path.join(PUB, 'fonts/RebirthPoster-Regular.ttf')
];

let marksCache = null;
function getMarks() {
 if (marksCache) return marksCache;
 const art = vm.runInNewContext(fs.readFileSync(path.join(PUB, 'art.js'), 'utf8') + '\nart');
 const bornOfGod = fs.readFileSync(path.join(PUB, 'marks/3-We-that-are-born-of-God-White.svg'), 'utf8');
 const symbol = fs.readFileSync(path.join(PUB, 'marks/Symbol.svg'), 'utf8');
 marksCache = { ...art, bornOfGod, symbol };
 return marksCache;
}

export function escXml(s) {
 return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function stripHtml(s) {
 return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function wrapLines(text, maxChars = 28, maxLines = 3) {
 const words = String(text || '').trim().split(/\s+/).filter(Boolean);
 const lines = [];
 let cur = '';
 for (const w of words) {
  const next = cur ? cur + ' ' + w : w;
  if (next.length > maxChars && cur) {
   lines.push(cur);
   cur = w;
   if (lines.length >= maxLines) break;
  } else {
   cur = next;
  }
 }
 if (cur && lines.length < maxLines) lines.push(cur);
 if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
  lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(4, maxChars - 1)) + '…';
 }
 return lines;
}

function fmtMonth(s) {
 try {
  return new Date(s + 'T12:00:00Z').toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
 } catch { return String(s || ''); }
}

function fmtDate(s) {
 try {
  return new Date(s + 'T12:00:00Z').toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
 } catch { return String(s || ''); }
}

function readConfig() {
 let cfg = { firebase: null, newsletter: '' };
 try {
  cfg = vm.runInNewContext(fs.readFileSync(path.join(PUB, 'config.js'), 'utf8') + '\nCONFIG');
 } catch {}
 if (!cfg.firebase && fs.existsSync(path.join(ROOT, 'firebase-applet-config.json'))) {
  try {
   const fc = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-applet-config.json'), 'utf8'));
   if (fc.projectId && fc.apiKey) cfg.firebase = fc;
  } catch {}
 }
 return cfg;
}

export async function fetchLiveState() {
 const base = vm.runInNewContext(fs.readFileSync(path.join(PUB, 'content.js'), 'utf8') + '\nBASE');
 const cfg = readConfig();
 const state = {
  config: cfg,
  edition: JSON.parse(JSON.stringify(base)),
  seedsIssues: [],
  peopleProfiles: [],
  seedsContributors: [],
  peopleGroups: []
 };
 if (!cfg.firebase?.projectId) {
  if (fs.existsSync(path.join(PUB, 'samples.js'))) {
   try {
    const samp = vm.runInNewContext(fs.readFileSync(path.join(PUB, 'samples.js'), 'utf8') + '\nSAMPLE');
    state.edition = { ...state.edition, ...samp };
   } catch {}
  }
  return state;
 }
 const dbId = cfg.firebase.firestoreDatabaseId || '(default)';
 const apiBase = `https://firestore.googleapis.com/v1/projects/${cfg.firebase.projectId}/databases/${encodeURIComponent(dbId)}/documents`;
 const fetchDoc = async (p) => {
  try {
   const r = await fetch(apiBase + '/' + p, { signal: AbortSignal.timeout(4500) });
   if (!r.ok) return null;
   return await r.json();
  } catch { return null; }
 };
 const [pubDoc, issList, profList, contribList, grpList] = await Promise.all([
  fetchDoc('edition/public'),
  fetchDoc('seeds_issues?pageSize=100'),
  fetchDoc('people_profiles?pageSize=100'),
  fetchDoc('seeds_contributors?pageSize=100'),
  fetchDoc('people_groups?pageSize=50')
 ]);
 if (pubDoc?.fields?.body?.stringValue) {
  try { state.edition = JSON.parse(pubDoc.fields.body.stringValue); } catch {}
 }
 if (Array.isArray(issList?.documents)) {
  for (const d of issList.documents) {
   try {
    if (d.fields?.status?.stringValue === 'published' && d.fields?.body?.stringValue) {
     state.seedsIssues.push(JSON.parse(d.fields.body.stringValue));
    }
   } catch {}
  }
 }
 state.seedsIssues.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (Number(b.issueNumber || 0) - Number(a.issueNumber || 0)));
 if (Array.isArray(profList?.documents)) {
  for (const d of profList.documents) {
   try {
    if (d.fields?.isPublic?.booleanValue && d.fields?.body?.stringValue) {
     state.peopleProfiles.push(JSON.parse(d.fields.body.stringValue));
    }
   } catch {}
  }
 }
 if (Array.isArray(contribList?.documents)) {
  for (const d of contribList.documents) {
   try {
    if (d.fields?.isPublic?.booleanValue && d.fields?.body?.stringValue) {
     state.seedsContributors.push(JSON.parse(d.fields.body.stringValue));
    }
   } catch {}
  }
 }
 if (Array.isArray(grpList?.documents)) {
  for (const d of grpList.documents) {
   try {
    if (d.fields?.isPublic?.booleanValue && d.fields?.body?.stringValue) {
     state.peopleGroups.push(JSON.parse(d.fields.body.stringValue));
    }
   } catch {}
  }
 }
 return state;
}

export function allSeedsMerged(state) {
 const map = new Map();
 for (const x of (state.edition?.seeds || [])) map.set(x.id, x);
 for (const x of (state.seedsIssues || [])) if (x.status === 'published' || !x.status) map.set(x.id, x);
 return [...map.values()].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (Number(b.issueNumber || 0) - Number(a.issueNumber || 0)));
}

async function resolveImageDataUri(src) {
 const s = String(src || '').trim();
 if (!s) return '';
 if (/^data:image\/(jpeg|png|webp);base64,/i.test(s)) return s;
 if (/^https:\/\//i.test(s)) {
  try {
   const r = await fetch(s, { signal: AbortSignal.timeout(4500) });
   if (!r.ok) return '';
   const ct = (r.headers.get('content-type') || 'image/jpeg').split(';')[0];
   if (!/^image\/(jpeg|png|webp)$/i.test(ct)) return '';
   const buf = Buffer.from(await r.arrayBuffer());
   if (buf.length > 2_500_000) return '';
   return `data:${ct};base64,${buf.toString('base64')}`;
  } catch { return ''; }
 }
 return '';
}

function dataUriBuffer(dataUri) {
 const m = String(dataUri || '').match(/^data:image\/[a-z0-9+.-]+;base64,([A-Za-z0-9+/=]+)$/i);
 return m ? Buffer.from(m[1], 'base64') : null;
}

function nestedSvg(rawSvg, x, y, w, h, color) {
 const vbMatch = rawSvg.match(/viewBox="([^"]+)"/);
 const vb = vbMatch ? vbMatch[1] : '0 0 100 100';
 let inner = rawSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
 if (color) {
  inner = inner.replaceAll('currentColor', color).replaceAll('#ffffff', color).replaceAll('#FFFFFF', color).replaceAll('#E8642C', color);
 }
 return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}

export function renderSvgToPng(svg, width = 1200) {
 const resvg = new Resvg(svg, {
  fitTo: { mode: 'width', value: width },
  font: { fontFiles: FONT_FILES, loadSystemFonts: false }
 });
 return resvg.render().asPng();
}

function ellipsesSvg(strokeColor, opacity = 0.25) {
 let v = '';
 for (let j = 0; j < 28; j++) {
  v += `<ellipse rx="${95 - j * 1.7}" ry="${39 - j * 0.8}" cx="100" cy="100" transform="rotate(${j * 3 - 60} 100 100)"/>`;
 }
 return `<svg x="730" y="-40" width="540" height="540" viewBox="0 0 200 200" fill="none" stroke="${strokeColor}" stroke-width="0.6" opacity="${opacity}">${v}</svg>`;
}

export function renderHomeOgSvg(seo = DEFAULT_SEO) {
 const m = getMarks();
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ff682e"/>
  ${nestedSvg(m.logo, 76, 48, 224, 54, '#180817')}
  <text x="1124" y="82" text-anchor="end" font-family="DM Mono" font-size="16" letter-spacing="2" fill="#180817">REGINA, SK</text>
  ${nestedSvg(m.number, 138, 146, 924, 332, '#180817')}
  <line x1="76" y1="518" x2="1124" y2="518" stroke="#180817" stroke-width="1.5"/>
  <text x="76" y="574" font-family="Fraunces" font-size="36" letter-spacing="-1.5" fill="#180817">Jn 12:24</text>
  <text x="1124" y="572" text-anchor="end" font-family="Rebirth Poster" font-size="28" letter-spacing="-0.5" fill="#180817">We that are born of God.</text>
 </svg>`;
}

export function renderSeedsOgSvg() {
 const m = getMarks();
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#2f1827"/>
  <rect width="1200" height="12" fill="#ff682e"/>
  ${nestedSvg(m.varsity, 230, 125, 740, 240, '#fcf3e4')}
  <text x="415" y="420" font-family="Rebirth Poster" font-size="26" fill="#fcf3e4">by</text>
  ${nestedSvg(m.by, 462, 377, 290, 99, '#fcf3e4')}
  <line x1="180" y1="515" x2="1020" y2="515" stroke="#fcf3e4" stroke-opacity="0.28" stroke-width="1"/>
  <text x="600" y="564" text-anchor="middle" font-family="DM Mono" font-size="16" letter-spacing="3" fill="#fcf3e4" opacity="0.88">MONTHLY PUBLICATION · REBIRTH WORSHIP · REGINA, SK</text>
 </svg>`;
}

export async function renderSeedsArticleOgSvg(issue) {
 const m = getMarks();
 const accentMap = { Orange: '#ff682e', Lilac: '#e6d4ff', Milk: '#fcf3e4', Plum: '#e6d4ff' };
 const accent = accentMap[issue.tone] || '#ff682e';
 const coverData = await resolveImageDataUri(issue.cover);
 const hasCover = Boolean(coverData);
 const maxChars = hasCover ? 22 : 30;
 const titleLines = wrapLines(issue.title || 'SEEDS', maxChars, 3);
 const fontSize = titleLines.length >= 3 ? 52 : (issue.title || '').length > 26 ? 58 : 66;
 const lineGap = Math.round(fontSize * 1.12);
 const author = issue.contributor?.name || issue.author || 'Rebirth Worship';
 const issueLabel = [issue.issueNumber ? `ISSUE #${issue.issueNumber}` : '', issue.date ? fmtMonth(issue.date).toUpperCase() : '', issue.reference ? String(issue.reference).toUpperCase() : ''].filter(Boolean).join('  ·  ');

 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#2f1827"/>
  <rect width="1200" height="12" fill="${accent}"/>
  ${nestedSvg(m.varsity, 76, 52, 200, 65, '#fcf3e4')}
  <text x="292" y="96" font-family="Rebirth Poster" font-size="18" fill="#fcf3e4" opacity="0.9">by</text>
  ${nestedSvg(m.by, 324, 65, 165, 56, '#fcf3e4')}
  <text x="1124" y="94" text-anchor="end" font-family="DM Mono" font-size="17" letter-spacing="2" fill="${accent}">${escXml(issueLabel || 'SEEDS EDITION')}</text>
  <line x1="76" y1="148" x2="1124" y2="148" stroke="#fcf3e4" stroke-opacity="0.22" stroke-width="1"/>
  ${hasCover ? `<rect x="780" y="182" width="344" height="344" rx="6" fill="#180817"/><image href="${coverData}" x="780" y="182" width="344" height="344" preserveAspectRatio="xMidYMid slice"/>` : ''}
  ${titleLines.map((ln, idx) => `<text x="76" y="${242 + idx * lineGap}" font-family="Fraunces" font-size="${fontSize}" letter-spacing="-2" fill="#fcf3e4">${escXml(ln)}</text>`).join('')}
  <line x1="76" y1="518" x2="${hasCover ? 740 : 1124}" y2="518" stroke="#fcf3e4" stroke-opacity="0.28" stroke-width="1"/>
  <text x="76" y="566" font-family="Inter" font-size="25" fill="#fcf3e4">By ${escXml(author)}</text>
  <text x="${hasCover ? 740 : 1124}" y="566" text-anchor="end" font-family="DM Mono" font-size="16" letter-spacing="2" fill="#fcf3e4" opacity="0.8">REBIRTH WORSHIP</text>
 </svg>`;
}

export async function renderMusicOgSvg(release) {
 const m = getMarks();
 const coverData = release ? await resolveImageDataUri(release.cover || release.picture) : '';
 if (!release) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
   <rect width="1200" height="630" fill="#fcf3e4"/>
   <rect width="1200" height="12" fill="#ff682e"/>
   ${nestedSvg(m.logo, 76, 54, 240, 58, '#2f1827')}
   <text x="76" y="310" font-family="Fraunces" font-size="92" letter-spacing="-4" fill="#2f1827">The recordings.</text>
   <text x="76" y="382" font-family="Inter" font-size="28" fill="#2f1827" opacity="0.85">Songs, sessions and live recordings from our fellowship in Regina.</text>
   <text x="76" y="564" font-family="DM Mono" font-size="17" letter-spacing="2" fill="#2f1827">MUSIC · REBIRTH WORSHIP</text>
  </svg>`;
 }
 const titleLines = wrapLines(release.title, 20, 2);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#fcf3e4"/>
  <rect width="1200" height="12" fill="#ff682e"/>
  <rect x="76" y="85" width="460" height="460" rx="6" fill="#e6d4ff" stroke="#2f1827" stroke-opacity="0.2"/>
  ${coverData ? `<image href="${coverData}" x="76" y="85" width="460" height="460" preserveAspectRatio="xMidYMid slice"/>` : ellipsesSvg('#2f1827', 0.22)}
  ${nestedSvg(m.logo, 584, 92, 210, 51, '#2f1827')}
  <text x="584" y="196" font-family="DM Mono" font-size="16" letter-spacing="2" fill="#a13b16">${escXml((release.type || 'RELEASE').toUpperCase())}  ·  ${escXml(fmtDate(release.date).toUpperCase())}</text>
  ${titleLines.map((ln, idx) => `<text x="584" y="${276 + idx * 72}" font-family="Fraunces" font-size="64" letter-spacing="-2.5" fill="#2f1827">${escXml(ln)}</text>`).join('')}
  <text x="584" y="456" font-family="Inter" font-size="30" fill="#2f1827">${escXml(release.artist || 'Rebirth Worship')}</text>
  <text x="584" y="534" font-family="DM Mono" font-size="16" letter-spacing="2" fill="#2f1827" opacity="0.72">LISTEN ON ${escXml((release.platform || 'STREAMING').toUpperCase())}</text>
 </svg>`;
}

export function renderGatheringOgSvg(ev) {
 const m = getMarks();
 const tones = {
  Orange: ['#ff682e', '#180817'],
  Lilac: ['#e6d4ff', '#180817'],
  Plum: ['#2f1827', '#fcf3e4'],
  Milk: ['#fcf3e4', '#2f1827']
 };
 const [bg, fg] = tones[ev?.tone] || tones.Plum;
 if (!ev) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
   <rect width="1200" height="630" fill="#2f1827"/>
   ${ellipsesSvg('#ff682e', 0.25)}
   ${nestedSvg(m.logo, 76, 54, 240, 58, '#fcf3e4')}
   <text x="76" y="310" font-family="Fraunces" font-size="94" letter-spacing="-4" fill="#fcf3e4">Gatherings.</text>
   <text x="76" y="382" font-family="Inter" font-size="28" fill="#fcf3e4" opacity="0.88">Join us in person around Scripture, prayer and worship in Regina, SK.</text>
   <text x="76" y="564" font-family="DM Mono" font-size="17" letter-spacing="2" fill="#ff682e">IN PERSON · REBIRTH WORSHIP</text>
  </svg>`;
 }
 const titleLines = wrapLines(ev.title, 22, 2);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${bg}"/>
  ${ellipsesSvg(fg, 0.22)}
  ${nestedSvg(m.logo, 76, 52, 230, 56, fg)}
  <text x="76" y="182" font-family="DM Mono" font-size="18" letter-spacing="2" fill="${fg}">${escXml(fmtDate(ev.date).toUpperCase())}  ·  ${escXml(ev.time || '')} REGINA</text>
  ${titleLines.map((ln, idx) => `<text x="76" y="${274 + idx * 82}" font-family="Fraunces" font-size="76" letter-spacing="-3" fill="${fg}">${escXml(ln)}</text>`).join('')}
  ${ev.subtitle ? `<text x="76" y="438" font-family="Inter" font-size="28" fill="${fg}" opacity="0.9">${escXml(ev.subtitle)}</text>` : ''}
  <line x1="76" y1="518" x2="1124" y2="518" stroke="${fg}" stroke-opacity="0.3" stroke-width="1"/>
  <text x="76" y="568" font-family="DM Mono" font-size="17" letter-spacing="1.5" fill="${fg}">${escXml(ev.venue || 'Regina, Saskatchewan')}</text>
 </svg>`;
}

export function renderAboutOgSvg() {
 const m = getMarks();
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ff682e"/>
  ${nestedSvg(m.bornOfGod, 68, 128, 520, 280, '#180817')}
  ${nestedSvg(m.logo, 650, 118, 250, 60, '#180817')}
  <text x="650" y="254" font-family="Fraunces" font-size="68" letter-spacing="-2.5" fill="#180817">About us.</text>
  <text x="650" y="316" font-family="Inter" font-size="24" fill="#180817">A fellowship of believers in Regina, SK.</text>
  <text x="650" y="352" font-family="Inter" font-size="24" fill="#180817">Gathered around Scripture, prayer and music.</text>
  <line x1="68" y1="518" x2="1124" y2="518" stroke="#180817" stroke-width="1.5"/>
  <text x="68" y="568" font-family="DM Mono" font-size="17" letter-spacing="2" fill="#180817">JOHN 12:24  ·  WORSHIP FELLOWSHIP</text>
 </svg>`;
}

export async function renderLeadershipOgSvg(title, subtitle, members = []) {
 const m = getMarks();
 const portraits = [];
 for (const p of members.slice(0, 4)) {
  const data = await resolveImageDataUri(p.photo);
  if (data) portraits.push({ name: p.name, data });
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#2f1827"/>
  <rect width="1200" height="12" fill="#ff682e"/>
  ${nestedSvg(m.logo, 76, 56, 232, 56, '#fcf3e4')}
  <text x="76" y="198" font-family="DM Mono" font-size="17" letter-spacing="2.5" fill="#ff682e">REBIRTH WORSHIP · LEADERSHIP</text>
  ${wrapLines(title, 22, 2).map((ln, i) => `<text x="76" y="${282 + i * 82}" font-family="Fraunces" font-size="74" letter-spacing="-3" fill="#fcf3e4">${escXml(ln)}</text>`).join('')}
  <text x="76" y="458" font-family="Inter" font-size="26" fill="#fcf3e4" opacity="0.88">${escXml(subtitle)}</text>
  ${portraits.map((pt, i) => `<image href="${pt.data}" x="${740 + (i % 2) * 195}" y="${110 + Math.floor(i / 2) * 225}" width="175" height="205" preserveAspectRatio="xMidYMid slice"/>`).join('')}
  <line x1="76" y1="538" x2="1124" y2="538" stroke="#fcf3e4" stroke-opacity="0.28" stroke-width="1"/>
  <text x="76" y="578" font-family="DM Mono" font-size="16" letter-spacing="2" fill="#fcf3e4" opacity="0.8">REGINA, SASKATCHEWAN</text>
 </svg>`;
}

export function renderIconPng(size = 180) {
 const m = getMarks();
 const pad = Math.round(size * 0.22);
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${Math.round(size * 0.16)}" fill="#2f1827"/>
  ${nestedSvg(m.symbol, pad, pad, size - pad * 2, size - pad * 2, '#ff682e')}
 </svg>`;
 return renderSvgToPng(svg, size);
}

export function resolveRouteMeta(pathname, state, origin) {
 const baseOrigin = (origin || state.edition?.settings?.seo?.siteUrl || DEFAULT_SEO.siteUrl).replace(/\/+$/, '');
 const seo = { ...DEFAULT_SEO, ...(state.edition?.settings?.seo || {}) };
 const cleanPath = '/' + String(pathname || '/').replace(/^\/+|\/+$/g, '');
 const segs = cleanPath === '/' ? [''] : cleanPath.slice(1).split('/');
 const seedsAll = allSeedsMerged(state);
 const musicAll = [...(state.edition?.music || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
 const gatherAll = [...(state.edition?.gatherings || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

 const hasCustomDefault = seo.defaultImageMode === 'custom' && (seo.defaultImage || '').trim();
 const defaultOgUrl = `${baseOrigin}/og/${hasCustomDefault ? 'custom-default.png' : 'home.png'}`;

 const build = ({
  title = seo.homeTitle,
  description = seo.homeDescription,
  canonical = cleanPath === '/' ? baseOrigin + '/' : baseOrigin + cleanPath,
  type = 'website',
  imageUrl = defaultOgUrl,
  imageAlt = title,
  extraMeta = [],
  jsonLd = null,
  noscriptHtml = ''
 }) => ({
  siteName: seo.siteName || 'Rebirth Worship',
  title,
  description,
  canonical,
  type,
  imageUrl,
  imageAlt,
  extraMeta,
  jsonLd: jsonLd || {
   '@context': 'https://schema.org',
   '@type': 'Organization',
   name: 'Rebirth Worship',
   url: baseOrigin + '/',
   description: seo.homeDescription,
   location: { '@type': 'Place', name: 'Regina, Saskatchewan, Canada' }
  },
  noscriptHtml
 });

 if (segs[0] === '') {
  return build({
   title: seo.homeTitle,
   description: seo.homeDescription,
   canonical: baseOrigin + '/',
   imageUrl: defaultOgUrl,
   imageAlt: 'Rebirth Worship — 1224 · Jn 12:24 · We that are born of God.',
   jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
     { '@type': 'Organization', name: 'Rebirth Worship', url: baseOrigin + '/', description: seo.homeDescription, address: { '@type': 'PostalAddress', addressLocality: 'Regina', addressRegion: 'SK', addressCountry: 'CA' } },
     { '@type': 'WebSite', name: 'Rebirth Worship', url: baseOrigin + '/' }
    ]
   },
   noscriptHtml: `<h1>${escXml(seo.homeTitle)}</h1><p>${escXml(seo.homeDescription)}</p><p><a href="${baseOrigin}/seeds">Read SEEDS</a> · <a href="${baseOrigin}/about">About Rebirth Worship</a> · <a href="${baseOrigin}/council">Council</a> · <a href="${baseOrigin}/members">Members</a></p>`
  });
 }

 if (segs[0] === 'seeds' && !segs[1]) {
  return build({
   title: seo.seedsTitle,
   description: seo.seedsDescription,
   canonical: baseOrigin + '/seeds',
   imageUrl: `${baseOrigin}/og/seeds.png`,
   imageAlt: 'SEEDS by Rebirth Worship',
   jsonLd: { '@context': 'https://schema.org', '@type': 'Periodical', name: 'SEEDS by Rebirth Worship', url: baseOrigin + '/seeds', publisher: { '@type': 'Organization', name: 'Rebirth Worship' } },
   noscriptHtml: `<h1>SEEDS by Rebirth Worship</h1><p>${escXml(seo.seedsDescription)}</p>${seedsAll.map(x => `<article><h2><a href="${baseOrigin}/seeds/${escXml(x.id)}">${escXml(x.title)}</a></h2><p>${escXml(x.summary)}</p></article>`).join('')}`
  });
 }

 if (segs[0] === 'seeds' && segs[1]) {
  const issue = seedsAll.find(x => x.id === segs[1]);
  if (issue) {
   const author = issue.contributor?.name || issue.author || 'Rebirth Worship';
   const title = (issue.seoTitle || issue.title) + ' | SEEDS by Rebirth Worship';
   const desc = issue.seoDescription || issue.summary || `Read ${issue.title} by ${author} in SEEDS by Rebirth Worship.`;
   const custom = issue.seoImageMode === 'custom' && issue.seoImage;
   const imgUrl = custom ? (issue.seoImage.startsWith('https://') ? issue.seoImage : `${baseOrigin}/og/seeds-${encodeURIComponent(issue.id)}.png`) : `${baseOrigin}/og/seeds-${encodeURIComponent(issue.id)}.png`;
   return build({
    title,
    description: desc,
    canonical: `${baseOrigin}/seeds/${encodeURIComponent(issue.id)}`,
    type: 'article',
    imageUrl: imgUrl,
    imageAlt: `${issue.title} by ${author} — SEEDS by Rebirth Worship`,
    extraMeta: [
     ['article:published_time', issue.date || ''],
     ['article:author', author]
    ],
    jsonLd: {
     '@context': 'https://schema.org',
     '@type': 'Article',
     headline: issue.title,
     description: desc,
     datePublished: issue.date,
     author: { '@type': 'Person', name: author },
     publisher: { '@type': 'Organization', name: 'Rebirth Worship' },
     image: imgUrl,
     url: `${baseOrigin}/seeds/${encodeURIComponent(issue.id)}`
    },
    noscriptHtml: `<h1>${escXml(issue.title)}</h1><p>By ${escXml(author)} · ${escXml(fmtMonth(issue.date))}</p>${issue.article?.html || issue.html || ''}`
   });
  }
 }

 if (segs[0] === 'music' && !segs[1]) {
  return build({
   title: seo.musicTitle,
   description: seo.musicDescription,
   canonical: baseOrigin + '/music',
   imageUrl: `${baseOrigin}/og/music.png`,
   noscriptHtml: `<h1>Music</h1><p>${escXml(seo.musicDescription)}</p>`
  });
 }

 if (segs[0] === 'music' && segs[1]) {
  const rel = musicAll.find(x => x.id === segs[1]);
  if (rel) {
   const imgUrl = `${baseOrigin}/og/music-${encodeURIComponent(rel.id)}.png`;
   return build({
    title: `${rel.title} — ${rel.artist || 'Rebirth Worship'} | Rebirth Worship`,
    description: rel.note || `${rel.title} by ${rel.artist || 'Rebirth Worship'} (${rel.type || 'Release'}).`,
    canonical: `${baseOrigin}/music/${encodeURIComponent(rel.id)}`,
    type: 'music.song',
    imageUrl: imgUrl,
    imageAlt: `${rel.title} cover artwork`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'MusicRecording', name: rel.title, byArtist: { '@type': 'MusicGroup', name: rel.artist || 'Rebirth Worship' }, datePublished: rel.date, image: imgUrl, url: `${baseOrigin}/music/${encodeURIComponent(rel.id)}` },
    noscriptHtml: `<h1>${escXml(rel.title)}</h1><p>${escXml(rel.artist)}</p><p>${escXml(rel.note)}</p>`
   });
  }
 }

 if (segs[0] === 'gatherings' && !segs[1]) {
  return build({
   title: seo.gatheringsTitle,
   description: seo.gatheringsDescription,
   canonical: baseOrigin + '/gatherings',
   imageUrl: `${baseOrigin}/og/gatherings.png`,
   noscriptHtml: `<h1>Gatherings</h1><p>${escXml(seo.gatheringsDescription)}</p>`
  });
 }

 if (segs[0] === 'gatherings' && segs[1]) {
  const ev = gatherAll.find(x => x.id === segs[1]);
  if (ev) {
   const imgUrl = `${baseOrigin}/og/gatherings-${encodeURIComponent(ev.id)}.png`;
   return build({
    title: `${ev.title} | Gatherings — Rebirth Worship`,
    description: ev.note || `${ev.title} on ${fmtDate(ev.date)} at ${ev.venue}.`,
    canonical: `${baseOrigin}/gatherings/${encodeURIComponent(ev.id)}`,
    imageUrl: imgUrl,
    imageAlt: `${ev.title} gathering poster`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'Event', name: ev.title, startDate: `${ev.date}T${ev.time || '17:30'}:00-06:00`, location: { '@type': 'Place', name: ev.venue }, organizer: { '@type': 'Organization', name: 'Rebirth Worship' }, url: `${baseOrigin}/gatherings/${encodeURIComponent(ev.id)}` },
    noscriptHtml: `<h1>${escXml(ev.title)}</h1><p>${escXml(fmtDate(ev.date))} · ${escXml(ev.venue)}</p><p>${escXml(ev.note)}</p>`
   });
  }
 }

 if (segs[0] === 'about') {
  return build({
   title: seo.aboutTitle,
   description: seo.aboutDescription,
   canonical: baseOrigin + '/about',
   imageUrl: `${baseOrigin}/og/about.png`,
   noscriptHtml: `<h1>About Rebirth Worship</h1><p>${escXml(state.edition?.settings?.aboutVersion ? state.edition.settings.intro : seo.aboutDescription)}</p>`
  });
 }

 if (segs[0] === 'library') {
  return build({title:'Library | Rebirth Worship',description:'Constitution and approved documents of Rebirth Worship.',
   canonical:baseOrigin+'/library',imageUrl:baseOrigin+'/og/about.png',noscriptHtml:'<h1>Library</h1><p>Approved documents of Rebirth Worship.</p>'});
 }
 if (segs[0] === 'members') {
  return build({title:'Members | Rebirth Worship',description:'Meet the people who make up our fellowship in Regina.',
   canonical:baseOrigin+'/members',imageUrl:baseOrigin+'/og/about.png',noscriptHtml:'<h1>Members</h1>'});
 }
 if (['board','council'].includes(segs[0])) {
  return build({
   title: seo.councilTitle,
   description: seo.councilDescription,
   canonical: baseOrigin + '/council',
   imageUrl: `${baseOrigin}/og/council.png`,
   noscriptHtml: `<h1>Rebirth Worship Council</h1><p>${escXml(seo.councilDescription)}</p>`
  });
 }

 if (segs[0] === 'editorial-team') {
  return build({
   title: seo.editorialTitle,
   description: seo.editorialDescription,
   canonical: baseOrigin + '/editorial-team',
   imageUrl: `${baseOrigin}/og/editorial.png`,
   noscriptHtml: `<h1>SEEDS Editorial Team</h1><p>${escXml(seo.editorialDescription)}</p>`
  });
 }

 return build({
  title: segs[0] ? `${segs[0][0].toUpperCase() + segs[0].slice(1)} | Rebirth Worship` : seo.homeTitle,
  description: seo.homeDescription,
  canonical: baseOrigin + cleanPath
 });
}

export function injectSeoHead(baseHtml, meta) {
 const headBlock = `<base href="/">
<title>${escXml(meta.title)}</title>
<meta name="description" content="${escXml(meta.description)}">
<link rel="canonical" href="${escXml(meta.canonical)}">
<link rel="icon" href="/marks/Symbol.svg" type="image/svg+xml">
<link rel="icon" href="/og/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" sizes="180x180" href="/og/apple-touch-icon.png">
<meta property="og:type" content="${escXml(meta.type)}">
<meta property="og:site_name" content="${escXml(meta.siteName)}">
<meta property="og:locale" content="en_CA">
<meta property="og:title" content="${escXml(meta.title)}">
<meta property="og:description" content="${escXml(meta.description)}">
<meta property="og:url" content="${escXml(meta.canonical)}">
<meta property="og:image" content="${escXml(meta.imageUrl)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escXml(meta.imageAlt)}">
${(meta.extraMeta || []).filter(([, v]) => v).map(([p, v]) => `<meta property="${escXml(p)}" content="${escXml(v)}">`).join('\n')}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escXml(meta.title)}">
<meta name="twitter:description" content="${escXml(meta.description)}">
<meta name="twitter:image" content="${escXml(meta.imageUrl)}">
<meta name="twitter:image:alt" content="${escXml(meta.imageAlt)}">
<script type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`;

 let out = baseHtml
  .replace(/<base href="[^"]*">\s*/i, '')
  .replace(/<title>[\s\S]*?<\/title>/i, '')
  .replace(/<meta name="description"[^>]*>\s*/i, '')
  .replace(/<link rel="canonical"[^>]*>\s*/i, '')
  .replace(/<link rel="icon"[^>]*>\s*/gi, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/i, '')
  .replace(/<meta property="og:[^>]*>\s*/gi, '')
  .replace(/<meta property="article:[^>]*>\s*/gi, '')
  .replace(/<meta name="twitter:[^>]*>\s*/gi, '')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/i, '');

 out = out.replace('</head>', headBlock + '\n</head>');
 if (meta.noscriptHtml) {
  out = out.replace('<noscript>Please turn on JavaScript to open Rebirth Worship.</noscript>', `<noscript>${meta.noscriptHtml}</noscript>`);
 }
 return out;
}

export async function renderDynamicOgPng(ogFilename, state) {
 if (ogFilename === 'apple-touch-icon.png') return renderIconPng(180);
 if (ogFilename === 'favicon-32.png') return renderIconPng(32);
 const seo = state.edition?.settings?.seo || {};
 if (ogFilename === 'custom-default.png' && seo.defaultImage) {
  const b = dataUriBuffer(await resolveImageDataUri(seo.defaultImage));
  if (b) return b;
 }
 if (ogFilename === 'home.png') return renderSvgToPng(renderHomeOgSvg(seo));
 if (ogFilename === 'seeds.png') return renderSvgToPng(renderSeedsOgSvg());
 if (ogFilename === 'about.png') return renderSvgToPng(renderAboutOgSvg());
 if (ogFilename === 'music.png') return renderSvgToPng(await renderMusicOgSvg(null));
 if (ogFilename === 'gatherings.png') return renderSvgToPng(renderGatheringOgSvg(null));
 if (['board.png','council.png'].includes(ogFilename)) {
  const list = state.peopleProfiles.filter(p => p.active && p.isPublic && (p.groups || []).some(id=>id==='council'||id==='board'));
  return renderSvgToPng(await renderLeadershipOgSvg('Rebirth Worship Council', 'Meet the people who lead each office at Rebirth Worship.', list));
 }
 if (ogFilename === 'editorial.png') {
  const edMap = new Map(state.peopleProfiles.filter(p => p.active && p.isPublic && (p.groups || []).includes('editorial')).map(p => [p.id, p]));
  for (const c of (state.seedsContributors || [])) {
   if (c.active && c.isPublic && (!Array.isArray(c.groups) || c.groups.includes('editorial'))) edMap.set(c.id, c);
  }
  const list = [...edMap.values()];
  return renderSvgToPng(await renderLeadershipOgSvg('SEEDS Editorial Team', 'Editors, writers and curators shaping SEEDS.', list));
 }
 if (ogFilename.startsWith('seeds-') && ogFilename.endsWith('.png')) {
  const id = decodeURIComponent(ogFilename.slice(6, -4));
  const issue = allSeedsMerged(state).find(x => x.id === id);
  if (issue) {
   if (issue.seoImageMode === 'custom' && issue.seoImage) {
    const b = dataUriBuffer(await resolveImageDataUri(issue.seoImage));
    if (b) return b;
   }
   return renderSvgToPng(await renderSeedsArticleOgSvg(issue));
  }
 }
 if (ogFilename.startsWith('music-') && ogFilename.endsWith('.png')) {
  const id = decodeURIComponent(ogFilename.slice(6, -4));
  const rel = (state.edition?.music || []).find(x => x.id === id);
  if (rel) return renderSvgToPng(await renderMusicOgSvg(rel));
 }
 if (ogFilename.startsWith('gatherings-') && ogFilename.endsWith('.png')) {
  const id = decodeURIComponent(ogFilename.slice(11, -4));
  const ev = (state.edition?.gatherings || []).find(x => x.id === id);
  if (ev) return renderSvgToPng(renderGatheringOgSvg(ev));
 }
 return null;
}

export function buildSitemapXml(state, origin) {
 const base = (origin || state.edition?.settings?.seo?.siteUrl || DEFAULT_SEO.siteUrl).replace(/\/+$/, '');
 const urls = [
  '/', '/seeds', '/music', '/gatherings', '/about', '/members', '/council', '/library', '/editorial-team', '/subscribe', '/connect', '/privacy'
 ];
 for (const s of allSeedsMerged(state)) urls.push('/seeds/' + encodeURIComponent(s.id));
 for (const m of (state.edition?.music || [])) urls.push('/music/' + encodeURIComponent(m.id));
 for (const g of (state.edition?.gatherings || [])) urls.push('/gatherings/' + encodeURIComponent(g.id));
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${escXml(base + u)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export function buildRobotsTxt(origin) {
 const base = (origin || DEFAULT_SEO.siteUrl).replace(/\/+$/, '');
 return `User-agent: *\nAllow: /\nDisallow: /studio\nDisallow: /seeds/publisher\nSitemap: ${base}/sitemap.xml\n`;
}

export async function generateStaticSiteFiles(targetDir, state, origin) {
 const ogDir = path.join(targetDir, 'og');
 fs.mkdirSync(ogDir, { recursive: true });
 const corePngs = ['home.png', 'seeds.png', 'about.png', 'board.png', 'council.png', 'editorial.png', 'music.png', 'gatherings.png', 'apple-touch-icon.png', 'favicon-32.png'];
 if (state.edition?.settings?.seo?.defaultImageMode === 'custom' && state.edition?.settings?.seo?.defaultImage) {
  corePngs.push('custom-default.png');
 }
 for (const s of allSeedsMerged(state)) corePngs.push(`seeds-${encodeURIComponent(s.id)}.png`);
 for (const m of (state.edition?.music || [])) corePngs.push(`music-${encodeURIComponent(m.id)}.png`);
 for (const g of (state.edition?.gatherings || [])) corePngs.push(`gatherings-${encodeURIComponent(g.id)}.png`);

 for (const f of corePngs) {
  const buf = await renderDynamicOgPng(f, state);
  if (buf) fs.writeFileSync(path.join(ogDir, f), buf);
 }

 const indexFile = path.join(targetDir, 'index.html');
 const baseHtml = fs.readFileSync(indexFile, 'utf8');
 const paths = ['/', '/seeds', '/music', '/gatherings', '/about', '/board', '/members', '/council', '/library', '/editorial-team', '/subscribe', '/connect', '/privacy'];
 for (const s of allSeedsMerged(state)) paths.push('/seeds/' + s.id);
 for (const m of (state.edition?.music || [])) paths.push('/music/' + m.id);
 for (const g of (state.edition?.gatherings || [])) paths.push('/gatherings/' + g.id);

 for (const p of paths) {
  const meta = resolveRouteMeta(p, state, origin);
  let html = injectSeoHead(baseHtml, meta);
  if (p === '/library') {
   // Make the PDF available before Firebase and the interactive catalog initialize.
   html = html.replace(/<main tabindex="-1" id="main">[\s\S]*?<\/main>/, `<main tabindex="-1" id="main">
    <section class="library pad Milk"><h1>Library</h1>
    <article class="libDoc">
     <a class="libCover" href="/documents/rebirth-worship-bylaws-2027.pdf"><img src="/documents/bylaws-cover.png" alt="Open Rebirth Worship Bylaws 2027"></a>
     <div><span class="mono">Governance · PDF · 15 pages</span><h2>Rebirth Worship Bylaws 2027</h2>
     <p>Adopted by the Council on December 26, 2026.</p>
     <div class="actions"><a class="pill" href="/documents/rebirth-worship-bylaws-2027.pdf">Read PDF</a>
     <a class="under" href="/documents/rebirth-worship-bylaws-2027.pdf" download>Download</a></div></div>
    </article></section></main>`);
  }
  const outPath = p === '/' ? indexFile : path.join(targetDir, p.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html);
 }
 fs.writeFileSync(path.join(targetDir, 'sitemap.xml'), buildSitemapXml(state, origin));
 fs.writeFileSync(path.join(targetDir, 'robots.txt'), buildRobotsTxt(origin));
}
