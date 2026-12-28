// Builds NMR-Templates.json. Run: node src/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const { base, parts } = JSON.parse(readFileSync(new URL('base.json', here), 'utf8'));

export const VERSION = '1.0.0';
const REPO = process.env.REPO ?? 'Namer03/NMR-AIOStreams-Template'; // used for the update links
const TORBOX = 'https://torbox.app/subscription?referral=31530202-eef0-4f9d-be2b-781a58c40a30';

// Audio languages: name in AIOStreams -> codes used on audio tracks
const LANGS = {
  Arabic: 'ar|ara', Bengali: 'bn|ben', Bulgarian: 'bg|bul', Chinese: 'zh|chi|zho', Croatian: 'hr|hrv',
  Czech: 'cs|cze|ces', Danish: 'da|dan', Dutch: 'nl|dut|nld', English: 'en|eng', Estonian: 'et|est',
  Finnish: 'fi|fin', French: 'fr|fre|fra', German: 'de|ger|deu', Greek: 'el|gre|ell', Gujarati: 'gu|guj',
  Hebrew: 'he|heb', Hindi: 'hi|hin', Hungarian: 'hu|hun', Indonesian: 'id|ind', Italian: 'it|ita',
  Japanese: 'ja|jpn', Kannada: 'kn|kan', Korean: 'ko|kor', Latino: 'es-419|es-mx', Latvian: 'lv|lav',
  Lithuanian: 'lt|lit', Malay: 'ms|may|msa', Malayalam: 'ml|mal', Marathi: 'mr|mar', Norwegian: 'no|nor|nb|nob',
  Persian: 'fa|per|fas', Polish: 'pl|pol', Portuguese: 'pt|por|pt-pt', 'Portuguese (Brazil)': 'pt-br|pob',
  Punjabi: 'pa|pan', Romanian: 'ro|rum|ron', Russian: 'ru|rus', Serbian: 'sr|srp', Slovak: 'sk|slo|slk',
  Slovenian: 'sl|slv', Spanish: 'es|spa', Swedish: 'sv|swe', Tamil: 'ta|tam', Telugu: 'te|tel',
  Thai: 'th|tha', Turkish: 'tr|tur', Ukrainian: 'uk|ukr', Vietnamese: 'vi|vie',
};
const names = Object.keys(LANGS);
const opt = (value, label = value) => ({ value, label });
const on = (expression, extra = {}) => ({ expression, enabled: true, ...extra });
const when = (cond, item) => ({ __if: cond, ...item });
const val = (cond, value) => ({ __if: cond, __value: value });

// ---------------------------------------------------------------- anime audio
const READY = "negate(type(uncached(streams),'debrid'), streams)";
const DUB_LANG = 'inputs.animeAudio != original and inputs.animeAudio != any and inputs.animeAudio != English';
const NOT_READY = "type(uncached(streams),'debrid')";
const audioSets = {
  // everything except dub-only releases and releases in an unrelated language
  original: `negate(merge(${NOT_READY}, regexMatched(streams, 'Dubs Only'), negate(language(streams, originalLanguage, 'English', '{{inputs.language}}', '{{inputs.language2}}', 'Dual Audio', 'Multi', 'Unknown'), streams)), streams)`,
  English: `negate(${NOT_READY}, merge(language(streams, 'English', 'Dual Audio', 'Dubbed', 'Multi'), audioTrack(streams, 'lang=eng|en|english')))`,
};
for (const [n, codes] of Object.entries(LANGS))
  if (n !== 'English')
    audioSets[n] = `negate(${NOT_READY}, merge(language(streams, '${n}', 'Multi'), audioTrack(streams, 'lang=${codes}|${n.toLowerCase()}')))`;

// Smaller files: Blu-ray and web encodes up to these bitrates (Mbps) come first.
const CAPS = {
  balanced: [['2160p', 25], ['1440p', 16], ['1080p', 10]],
};
const small = (S, [res, cap]) => `bitrate(quality(resolution(${S}, '${res}'), 'Bluray', 'WEB-DL', 'WEBRip'), 1, ${cap * 1e6})`;
const smallTiers = Object.entries(CAPS).flatMap(([mode, caps]) =>
  caps.map((c) => when(`inputs.fileMode == ${mode}`, on(`/*${c[0]} up to ${c[1]} Mbps*/ isAnime ? [] : ${small(READY, c)}`))));

const tiers = (label, S, full) => {
  const t = (name, body) => on(`/*Anime ${label}${name}*/ isAnime ? ${body} : []`);
  const remux = [
    t('UHD Remux', `resolution(quality(${S}, 'Bluray REMUX', 'DVD REMUX'), '2160p', '1440p')`),
    t('Remux', `quality(${S}, 'Bluray REMUX', 'DVD REMUX')`),
  ];
  const seadex = [
    t('SeaDex Best', `seadex(${S}, 'best')`),
    t('SeaDex Alt', `seadex(${S}, 'alt')`),
  ];
  return [
    ...Object.entries(CAPS).flatMap(([mode, caps]) => [
      t(`Small SeaDex (${mode})`, `seadex(merge(${caps.map((c) => small(S, c)).join(', ')}), 'best')`),
      ...[...caps].sort((a, b) => (b[0] === '1080p') - (a[0] === '1080p')).map((c) => t(`${c[0]} up to ${c[1]} Mbps`, small(S, c))),
    ].map((x) => when(`inputs.fileMode == ${mode}`, x))),
    ...remux.map((x) => when('inputs.animeTop == remux', x)),
    ...seadex,
    ...remux.map((x) => when('inputs.animeTop == seadex', x)),
    ...(full
      ? [t('FHD', `resolution(${S}, '1080p')`), t('UHD', `resolution(${S}, '2160p', '1440p')`), t('Any', S)]
      : []),
  ];
};
const audioTiers = {
  __switch: 'inputs.animeAudio',
  cases: Object.fromEntries(Object.entries(audioSets).map(([k, S]) => [k, tiers(`${k} Audio `, S, true)])),
  default: [],
};
const wrongDub = {
  __switch: 'inputs.animeAudio',
  cases: Object.fromEntries(
    names.filter((n) => n !== 'English').map((n) => [n, [{
      expression: `/*Wrong Dub*/ isAnime and originalLanguage != 'English' ? negate(merge(seadex(streams), language(streams, '${n}'), audioTrack(streams, 'lang=${LANGS[n]}|${n.toLowerCase()}')), regexMatched(streams, 'Dubs Only')) : []`,
      score: -10000, enabled: true,
    }]])
  ),
  default: [],
};

// ------------------------------------------------- what the device can't play
// The SeaDex and library bypasses skip the normal filters, so everything the
// user rejected has to be taken out of them first.
const is = (id, v, sel) => `'{{inputs.${id}}}' == '${v}' ? ${sel} : []`;
const MOVIE = "queryType in ['movie', 'anime.movie']";
const limit = (id, sel) => `'{{inputs.${id}}}' in ['', '0'] ? [] : (${sel})`;
// "Hardsub" is a tag from the synced release rules. Korean-only burned-in subs
// (KORSUB) only count when Korean is a chosen language.
const BURNED = "negate('Korean' in ['{{inputs.language}}', '{{inputs.language2}}'] ? [] : keyword(streams, 'filename,folderName', 'korsub', 'korsubs'), merge(regexMatched(streams, 'Hardsub'), quality(streams, 'HC HD-Rip')))";
const DTS = ['DTS:X', 'DTS-HD MA', 'DTS-HD', 'DTS-ES', 'DTS'];
const HDR = ['HDR', 'HDR10', 'HDR10+', 'HLG'];
const q = (a) => a.map((x) => `'${x}'`).join(', ');
const RES = { '1440p': ['2160p'], '1080p': ['2160p', '1440p'], '720p': ['2160p', '1440p', '1080p'] };
// Files over the user's limits stay in the list, but rank lower. The order is:
// anime with the chosen audio within the limits, the same audio over the limits,
// everything else within the limits, everything else over the limits, uncached.
const overLimit = `merge(${[
  limit('maxMovie', `${MOVIE} ? size(streams, '{{inputs.maxMovie}}GB') : []`),
  limit('maxEpisode', `${MOVIE} ? [] : size(streams, '{{inputs.maxEpisode}}GB')`),
  limit('maxBitrate', "bitrate(streams, '{{inputs.maxBitrate}}Mbps')"),
].map((x) => `(${x})`).join(', ')})`;
const rankByLimit = {
  __switch: 'inputs.animeAudio',
  cases: Object.fromEntries(Object.entries(audioSets).map(([k, S]) => [k, [
    on(`/*Within Limits First*/ isAnime and '{{inputs.burnedIn}}' != 'prefer' ? pin(negate(${overLimit}, ${S}), 'top') : []`),
    on(`/*Over Limits Last*/ pin(merge(negate(isAnime ? ${S} : [], ${overLimit}), ${NOT_READY}), 'bottom')`),
  ]])),
  default: [on(`/*Over Limits Last*/ pin(merge(${overLimit}, ${NOT_READY}), 'bottom')`)],
};
const rejected = (S) => `merge(${[
  is('hi10p', 'hide', `merge(visualTag(encode(${S}, 'AVC'), '10bit'), keyword(${S}, 'filename,folderName', 'hi10p', 'hi10'), keyword(encode(${S}, 'AVC'), 'filename,folderName', 'yuv420p10', 'yuv422p10', 'yuv444p10'))`),
  is('dvOnly', 'hide', `negate(visualTag(${S}, 'HDR', 'HDR10', 'HDR10+'), visualTag(${S}, 'DV'))`),
  is('device.hdr', 'true', `visualTag(${S}, ${q(HDR)}, 'DV')`),
  is('device.av1', 'true', `encode(${S}, 'AV1')`),
  is('device.vc1', 'true', `encode(${S}, 'VC-1')`),
  is('device.truehd', 'true', `audioTag(${S}, 'TrueHD')`),
  is('device.dts', 'true', `audioTag(${S}, ${q(DTS)})`),
  is('burnedIn', 'hide', `keyword(${S}, 'filename,folderName', 'hardsub', 'hardsubs', 'hardsubbed', 'hardcoded', 'korsub', 'hc')`),
  is('burnedIn', 'only', S),
  ...Object.entries(RES).map(([r, x]) => is('maxResolution', r, `resolution(${S}, ${q(x)})`)),
].map((x) => `(${x})`).join(', ')})`;
const STAGES = "'filter', 'language', 'subtitle', 'limit', 'excluded', 'required', 'title', 'year', 'episode', 'digitalRelease'";
const bypass = `/*SeaDex & Library Bypass*/ passthrough(negate(${rejected('streams')}, merge(count(streams) == 1 ? library(streams) : [], '{{inputs.results}}' == 'tidy' ? seadex(streams, 'best') : [])), ${STAGES})`;

// Drop rips once there are enough good sources.
const GOOD = `count(quality(resolution(${READY}, '2160p', '1440p', '1080p', '720p'), 'Bluray REMUX', 'DVD REMUX', 'Bluray', 'WEB-DL')) > 10`;
const RIPS = "'HDRip', 'HC HD-Rip', 'DVDRip', 'HDTV'";
const TRUSTED = [
  ...['DE Bluray', 'UHD Bluray', 'HD Bluray', 'DE Web', 'Web', 'Asian'].flatMap((x) => [1, 2, 3].map((n) => `${x} T${n}`)),
  'DE Web Scene', 'Web Scene',
];
const tidyQuality = `/*Tidy Quality*/ isAnime ? (count(quality(seadex(streams), ${RIPS}, 'DVD REMUX')) == 0 and ${GOOD} ? quality(streams, ${RIPS}) : []) : (count(rseMatched(quality(${READY}, 'Bluray REMUX', 'Bluray', 'WEB-DL'), ${q(TRUSTED)})) > 5 or ${GOOD} ? quality(streams, ${RIPS}, 'Unknown') : [])`;
// Drop low resolutions once there is something better.
const FULL_HD = `count(resolution(${READY}, '2160p', '1440p', '1080p'))`;
const HD = `count(resolution(${READY}, '720p'))`;
const tidyResolution = `/*Tidy Resolution*/ merge(${FULL_HD} >= 15 ? resolution(streams, '720p') : [], (${FULL_HD} > 0 or ${HD} >= 12) ? resolution(streams, '576p', '480p', 'Unknown') : [], (${FULL_HD} > 0 or ${HD} > 0) ? resolution(streams, '360p', '240p', '144p') : [])`;

// --------------------------------------------------------------------- add-ons
const ADDON_INFO = {
  meteor: 'Meteor: fast torrent scraper with web downloads',
  torrentio: 'Torrentio: the classic, widest torrent coverage',
  stremthruTorz: 'STorz (StremThru): shared torrent cache',
  mediafusion: 'MediaFusion: torrents, good for regional content',
  torznab: 'ComeTorz: Comet through Torznab',
  knaben: 'Knaben: searches many trackers at once',
  'neko-bt': 'nekoBT: anime, with subtitle quality tags',
  seadex: 'SeaDex: hand-picked best anime releases',
  library: 'Library: what is already in your debrid account',
  sootio: 'Sootio: direct HTTP links, no debrid needed',
  hdhub: 'HdHub: direct HTTP links, no debrid needed',
};
const ORDER = Object.keys(ADDON_INFO);
const presets = ORDER.map((type) => {
  const p = structuredClone(parts.presets.find((x) => x.type === type));
  delete p.options.services; // use every service the user picks
  p.options.timeout = {
    __switch: 'inputs.timeout',
    cases: { quick: 3500, patient: 12000 },
    default: type === 'meteor' ? 8000 : p.options.timeout,
  };
  p.category ??= 'Debrid';
  return when(`inputs.addons includes ${type}`, p);
});

// Smaller files: the size tiers decide first, then language and release group.
const FIRST = ['streamExpressionMatched', 'resolution', 'language', 'streamExpressionScore'];
const smallSort = [
  ...FIRST.map((k) => base.sortCriteria.cached.find((x) => x.key === k)),
  ...base.sortCriteria.cached.filter((x) => !FIRST.includes(x.key)),
];

const bestSort = [...base.sortCriteria.cached].sort((a, b) => (b.key === 'streamExpressionMatched') - (a.key === 'streamExpressionMatched'));

// ---------------------------------------------------------------------- config
const subtitleAddon = {
  type: 'custom', instanceId: '5c5', enabled: true, category: 'Subs',
  options: { name: 'Community Subtitles', manifestUrl: '{{inputs.subtitleUrl}}', timeout: 5000, resources: ['subtitles'], mediaTypes: [] },
};
const config = (kind) => ({
  ...structuredClone(base),
  addonName: '{{inputs.look.addonName}}',
  addonLogo: '{{inputs.look.addonLogo}}',
  addonDescription: `NMR ${kind === 'fast' ? 'Fast' : 'All'} v${VERSION}`,
  tmdbApiKey: '<template_placeholder>',
  tvdbApiKey: '<optional_template_placeholder>',
  addonCategoryColors: parts.categoryColors,
  variants: { __if: 'services.torbox', __value: parts.torboxDown },
  presets: { __if: 'inputs.addons', __value: [...presets, when('inputs.subtitleUrl', subtitleAddon)] },
  formatter: {
    __if: 'inputs.look.formatter != keep',
    __value: { id: 'custom', definitions: { custom: parts.formatter } },
  },
  statistics: { ...parts.statistics, enabled: '{{inputs.look.stats}}' },
  precacheNextEpisode: '{{inputs.extras.nextEpisode}}',
  digitalReleaseFilter: { ...parts.digital, enabled: '{{inputs.extras.digitalRelease}}' },
  episodeTitleMatching: parts.episodeTitle[kind],
  seasonEpisodeMatching: {
    ...base.seasonEpisodeMatching,
    requestTypes: kind === 'fast' ? ['series', 'anime'] : ['movie', 'series', 'anime'],
  },
  excludeUncached: { __switch: 'inputs.uncached', cases: { true: false }, default: true },

  excludedResolutions: [
    val('!inputs.lowQuality', ['240p', '144p', '360p', '576p']),
    ...Object.entries(RES).map(([r, x]) => val(`inputs.maxResolution == ${r}`, x)),
  ],
  excludedQualities: [
    'SCR', 'TC', 'TS', 'CAM',
    val('!inputs.lowQuality', ['HDTV', 'DVDRip']),
  ],
  excludedVisualTags: [
    '3D', 'H-OU', 'H-SBS',
    val('inputs.dvOnly == hide', 'DV Only'),
    val('inputs.device.hdr', [...HDR, 'DV']),
    val('inputs.extras.upscaled', ['Upscaled', 'AI']),
  ],
  excludedEncodes: [val('inputs.device.av1', 'AV1'), val('inputs.device.vc1', 'VC-1')],
  excludedAudioTags: [val('inputs.device.truehd', 'TrueHD'), val('inputs.device.dts', DTS)],
  preferredLanguages: [
    '{{inputs.language}}',
    val('inputs.language2 != None', '{{inputs.language2}}'),
    val('inputs.animeAudio == original', 'Original'),
    'Dual Audio', 'Multi', 'Dubbed', 'Unknown',
  ],
  preferredSubtitles: ['{{inputs.subtitles}}'],

  sortCriteria: {
    ...base.sortCriteria,
    cached: {
      __switch: 'inputs.fileMode',
      cases: { balanced: smallSort },
      default: bestSort,
    },
  },

  includedStreamExpressions: [
    on('<SYNCED: https://git.tamtaro.de/ISE.json>'),
    on(bypass),
    when('inputs.results == everything', on(parts.movieParts)),
    on(parts.aliases[kind]),
  ],
  excludedStreamExpressions: [
    on(`/*NMR ${kind === 'fast' ? 'Fast' : 'All'} v${VERSION}*/ []`),
    on('<SYNCED: https://git.tamtaro.de/ESE.json>'),
    when('inputs.torboxTier == pro', on("/*TB Pro Download Limit*/ folderSize(uncached(service(streams, 'torbox')), '1TB')")),
    when('inputs.torboxTier == nonPro', on("/*TB Non-Pro Download Limit*/ folderSize(uncached(service(streams, 'torbox')), '200GB')")),
    when('inputs.burnedIn == hide', on("/*No Burned-in Subs*/ merge(regexMatched(streams, 'Hardsub'), quality(streams, 'HC HD-Rip'))")),
    when('inputs.burnedIn == only', on(`/*Only Burned-in Subs*/ count(${BURNED}) > 0 ? negate(${BURNED}, streams) : []`)),
    when('inputs.hi10p == hide', on(parts.protectHide)),
    when('inputs.hi10p != hide', on(parts.protect)),
    when('inputs.hi10p == hide', on(parts.noHi10p)),
    val('inputs.maxMovie > 0 or inputs.maxEpisode > 0 or inputs.maxBitrate > 0', [rankByLimit]),
    when('inputs.burnedIn == prefer', on(`/*Burned-in Subs First*/ pin(passthrough(negate(${NOT_READY}, ${BURNED}), 'excluded'), 'top')`)),
    when('inputs.burnedIn == only', on(`/*Keep Burned-in Subs*/ passthrough(${BURNED}, 'excluded')`)),
    ...parts.keepFilters.map((e) => when('inputs.results == tidy', on(e.replace(/\b100\b/g, '{{inputs.perQuality}}')))),
    when('inputs.results == tidy', on(tidyQuality)),
    when('inputs.results == tidy', on(tidyResolution)),
    when('inputs.results == everything', on(parts.lowRes)),
  ],
  preferredStreamExpressions: [
    ...smallTiers,
    // Movies and series: nothing below 1080p ranks above 1080p
    on("/*1080p and Up*/ isAnime ? [] : resolution(streams, '2160p', '1440p', '1080p')"),
    audioTiers,
    ...tiers('', READY, false),
    on('<SYNCED: https://git.tamtaro.de/PSE.json>'),
  ],
  rankedStreamExpressions: [
    ...parts.ranked.map((x) => ({ ...x })),
    wrongDub,
    when('inputs.dvOnly == lower', { expression: "/*DV Only*/ negate(visualTag(streams, 'HDR', 'HDR10', 'HDR10+'), visualTag(streams, 'DV'))", score: -10000, enabled: true }),
    when('inputs.extras.otherLanguages', { expression: "/*Other Languages (low priority)*/ negate(language(streams, '{{inputs.language}}', '{{inputs.language2}}', '{{inputs.animeAudio}}', originalLanguage, 'Dual Audio', 'Multi', 'Dubbed', 'Unknown'), streams)", score: -1000, enabled: true }),
  ],
  selOverrides: [
    ...parts.overridesCommon,
    { expression: '[]', exprNames: ['Library'], disabled: true },
    // Dub-only (English) releases: fine for English or "any", replaced by "Wrong Dub"
    // for other dub languages, and left at the synced -10000 for original audio.
    when('inputs.animeAudio == English or inputs.animeAudio == any', { expression: '[]', score: 0, exprNames: ['Dubs Only'] }),
    when(DUB_LANG, { expression: '[]', exprNames: ['Dubs Only'], disabled: true }),
    when('inputs.hi10p == lower', { expression: '[]', score: -10000, exprNames: ['H.264 10bit'], disabled: false }),
    parts.dualTag,
    // These groups are only "bad" because their second audio is Portuguese.
    ...['Radarr', 'Sonarr'].map((x) => when('inputs.language == Portuguese or inputs.language == Portuguese (Brazil) or inputs.language2 == Portuguese or inputs.language2 == Portuguese (Brazil)', { expression: '[]', exprNames: [x, 'Bad Dual'], disabled: true })),
    // HEVC is the point of smaller files, so it must not be penalised there.
    when('inputs.fileMode != best', { expression: '[]', exprNames: ['x265'], disabled: true }),
    ...parts.overridesAll.map((o) => when('inputs.results == everything', o)),
  ],
});

// ---------------------------------------------------------------------- inputs
const head = (id, description) => ({ id, name: '', description, type: 'alert', intent: 'info-basic' });
const playable = (id, name, description, def) => ({
  id, name, description, type: 'select', required: true, default: def,
  options: [opt('play', 'Plays fine: treat it like any other'), opt('lower', 'Allow it, but rank it lower'), opt('hide', 'Hide it, even when SeaDex picks it')],
});
const bool = (id, name, description, def) => ({ id, name, description, type: 'boolean', default: def });
const gb = (id, name) => ({ id, name, type: 'number', default: 0, constraints: { min: 0, max: 100 }, description: 'Good files up to this size come first, larger ones move down. 0 means no limit.' });
const inputs = (fast) => [
  { id: 'intro', name: `NMR ${fast ? 'Fast' : 'All'}`, type: 'alert', intent: 'info', description: fast
    ? 'One quick add-on and cached results only, so lists open fast. Everything below can be changed.'
    : 'Every add-on, cached and uncached, for titles where Fast does not find enough. Everything below can be changed.' },
  { __if: '!services', id: 'noService', name: 'No debrid service selected', type: 'alert', intent: 'warning', description: 'Only the direct HTTP add-ons (Sootio and HdHub) give playable results without a debrid service. Go back to add one, or tick those add-ons.' },
  { id: 'referral', name: 'Need a debrid service?', type: 'alert', intent: 'info-basic', description: `[Get TorBox here](${TORBOX}). This is a referral link: signing up through it supports NMR.` },

  head('h1', '**Add-ons**'),
  { id: 'addons', name: 'Add-ons', type: 'multi-select', default: fast ? ['meteor'] : ORDER, options: ORDER.map((k) => opt(k, ADDON_INFO[k])),
    description: 'Fewer add-ons is faster, more add-ons finds more. Clear the list to keep the add-ons you already have.' },
  { id: 'timeout', name: 'How long to wait for add-ons', type: 'select', required: true, default: 'normal',
    description: 'Add-ons that take longer than this are skipped.',
    options: [opt('quick', 'Quick: 3.5 seconds'), opt('normal', 'Normal: 4 to 8 seconds, set per add-on'), opt('patient', 'Patient: 12 seconds')] },
  bool('uncached', 'Show uncached results', 'Uncached results must be downloaded by your debrid service before they play.', !fast),
  { __if: 'services.torbox', id: 'torboxTier', name: 'TorBox plan', type: 'select', required: true, default: 'pro',
    description: 'Hides uncached downloads that are too big for your plan.',
    options: [opt('pro', 'Pro: 1 TB'), opt('nonPro', 'Essential or Standard: 200 GB'), opt('none', 'No limit')] },

  head('h2', '**Languages**'),
  { id: 'language', name: 'Main language', type: 'select', required: true, default: 'English', options: names.map((n) => opt(n)),
    description: 'Ranked first. Dual audio, multi and dubbed releases stay in the list.' },
  { id: 'language2', name: 'Second language', type: 'select', required: true, default: 'None', options: [opt('None'), ...names.map((n) => opt(n))],
    description: 'Ranked right after your main language.' },
  { id: 'animeAudio', name: 'Anime audio', type: 'select', required: true, default: 'English',
    description: 'Moves anime with this audio to the top. **Original** pushes dub-only releases down. A **dub language** pushes down dubs in other languages. Dual audio and multi releases are never removed.',
    options: [opt('original', 'Original audio (subbed)'), opt('English', 'English dub'), opt('any', 'No preference'), ...names.filter((n) => !['English', 'Japanese'].includes(n)).map((n) => opt(n, `${n} dub`))] },
  { id: 'subtitles', name: 'Subtitle languages', type: 'multi-select', default: ['English'], options: names.map((n) => opt(n)), description: 'Used for ranking when the subtitle languages of a release are known.' },

  { id: 'subtitleUrl', name: 'Community Subtitles link (optional)', type: 'url',
    description: 'Adds subtitles from Stremio Community Subtitles. First [set it up here](https://stremio-community-subtitles.top/configure) with a free account, then paste your personal manifest link (starting with https). Leave empty to skip it.' },
  { id: 'burnedIn', name: 'Burned-in subtitles (hardsubs)', type: 'select', required: true, default: 'normal',
    description: 'For TVs and players that cannot show subtitles. Only works when the release name says it is hardsubbed, and the name rarely says in which language.',
    options: [opt('normal', 'No preference'), opt('prefer', 'Show them first'), opt('only', 'Show only them, if there are any'), opt('hide', 'Hide them')] },

  head('h3', '**What your TV or player can play**'),
  playable('hi10p', 'Hi10P anime (10-bit H.264)', 'Common in older anime releases. Many TVs cannot decode it in hardware.', fast ? 'lower' : 'hide'),
  playable('dvOnly', 'Dolby Vision without HDR fallback', 'Shows green or purple colours on screens without Dolby Vision. Releases with both Dolby Vision and HDR are not affected.', 'hide'),
  { id: 'device', name: 'Other formats it cannot play', type: 'subsection', subsectionIntent: 'inline', description: 'Turn on what your device cannot play and it will be hidden.', subOptions: [
    bool('av1', 'Hide AV1', 'Older TVs and streaming sticks cannot decode it.', false),
    bool('vc1', 'Hide VC-1', 'Found in some older Blu-ray remuxes.', false),
    bool('hdr', 'Hide all HDR and Dolby Vision', 'For screens without HDR.', false),
    bool('truehd', 'Hide TrueHD audio', 'For devices that play it without sound.', false),
    bool('dts', 'Hide all DTS audio', 'Many TVs have no DTS support.', false),
  ] },

  head('h4', '**Quality and results**'),
  { id: 'maxResolution', name: 'Highest resolution', type: 'select', required: true, default: '2160p', description: 'Anything above this is hidden.', options: [opt('2160p', '4K'), opt('1440p'), opt('1080p'), opt('720p')] },
  { id: 'fileMode', name: 'Quality or smaller files', type: 'select', required: true, default: 'best',
    description: 'Your anime audio still comes first. Larger files, including remuxes, move further down the list.',
    options: [opt('best', 'Best quality, any size'), opt('balanced', 'Best quality in smaller files: about 4.5 GB per hour in 1080p, 11 GB in 4K')] },
  gb('maxMovie', 'Preferred maximum movie size (GB)'),
  gb('maxEpisode', 'Preferred maximum episode size (GB)'),
  { id: 'maxBitrate', name: 'Preferred maximum bitrate (Mbps)', type: 'number', default: 0, constraints: { min: 0, max: 250 }, description: 'For slow connections: set this a bit below your internet speed. Files above it move down. 0 means no limit.' },
  bool('lowQuality', 'Include low quality', 'Low resolutions, HDTV and DVD rips. Useful for old or rare titles. Cinema recordings are always hidden.', !fast),
  { id: 'animeTop', name: 'Best anime result', type: 'select', required: true, default: 'remux', description: 'What comes first within your chosen anime audio.', options: [opt('remux', 'Remuxes, then SeaDex picks'), opt('seadex', 'SeaDex picks, then remuxes')] },
  { id: 'results', name: 'Result list', type: 'select', required: true, default: fast ? 'tidy' : 'everything', description: 'Tidy drops weak results when there are enough good ones.', options: [opt('tidy', 'Tidy'), opt('everything', 'Everything playable')] },
  { id: 'perQuality', name: 'Results per quality (Tidy only)', type: 'number', required: true, default: 100, constraints: { min: 1, max: 100 }, description: 'How many to keep for each resolution and quality, plus up to half as many again when there are few Blu-rays. Try 3 to 5 for a short list. 100 keeps practically all.' },

  { id: 'extras', name: 'Extras', type: 'subsection', subsectionIntent: 'inline', description: 'Next episode, release dates, upscales and other languages.', subOptions: [
    bool('nextEpisode', 'Prepare the next episode', 'Gets the next episode ready while you watch.', true),
    bool('digitalRelease', 'Hide results before the digital release', 'Avoids fakes of films that are still only in cinemas.', false),
    bool('upscaled', 'Hide AI upscales', 'Hides releases marked as upscaled or AI enhanced.', false),
    bool('otherLanguages', 'Rank other languages lower', 'Pushes down releases that are only in languages you did not choose.', true),
  ] },
  { id: 'look', name: 'Name and look', type: 'subsection', subsectionIntent: 'inline', description: 'Add-on name, logo, result style and statistics.', subOptions: [
    { id: 'addonName', name: 'Add-on name', description: 'Shown in your app.', type: 'string', default: fast ? 'NMR' : 'NMR | ALL' },
    { id: 'addonLogo', name: 'Logo', description: 'Image link.', type: 'url', default: fast ? 'https://pbs.twimg.com/tweet_video_thumb/HS7WrbvWkAEPkcR.jpg' : 'https://i.imgur.com/x6V7dyT.png' },
    { id: 'formatter', name: 'Result style', description: 'How each result is written.', type: 'select', default: 'nmr', options: [opt('nmr', 'NMR'), opt('keep', 'Keep my current style')] },
    bool('stats', 'Show statistics', 'Adds a summary under the results.', true),
  ] },
  ...(REPO ? [{ id: 'credits', name: 'Links', description: 'Guide and updates', type: 'socials', socials: [{ id: 'github', url: `https://github.com/${REPO}` }] }] : []),
];

const raw = `https://raw.githubusercontent.com/${REPO}/main`;
const template = (kind) => ({
  metadata: {
    id: `nmr.${kind}`,
    name: kind === 'fast' ? 'NMR Fast' : 'NMR All',
    description: kind === 'fast'
      ? 'Opens fast: one quick add-on and cached results. Choose your add-ons, languages, anime audio, and what your TV can play.'
      : 'Finds more: every add-on, cached and uncached. Choose your add-ons, languages, anime audio, and what your TV can play.',
    author: 'NMR', source: 'external', version: VERSION, category: 'Debrid',
    serviceRequired: false, setToSaveInstallMenu: true,
    ...(REPO ? { sourceUrl: `${raw}/NMR-Templates.json`, changelogUrl: `${raw}/CHANGELOG.md` } : {}),
    inputs: inputs(kind === 'fast'),
  },
  config: config(kind),
});
writeFileSync(new URL('../NMR-Templates.json', here), JSON.stringify([template('fast'), template('all')], null, 2) + '\n');
console.log('built', VERSION);
