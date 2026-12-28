// Builds NMR-Templates.json. Run: node src/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const { base, parts } = JSON.parse(readFileSync(new URL('base.json', here), 'utf8'));

export const VERSION = '1.2.3';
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

// "nmr" follows the preset: Slow shows everything, all other presets are tidy.
const follow = (id, slow, other) => ({
  [slow]: `inputs.${id} == ${slow} or inputs.${id} == nmr and inputs.preset == slow`,
  [other]: `inputs.${id} == ${other} or inputs.${id} == nmr and inputs.preset != slow`,
});
const RESULTS = follow('extras.results', 'everything', 'tidy');
const LOW = follow('lowQuality', 'show', 'hide');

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
  is('blockHi10p', 'true', `merge(visualTag(encode(${S}, 'AVC'), '10bit'), keyword(${S}, 'filename,folderName', 'hi10p', 'hi10'), keyword(encode(${S}, 'AVC'), 'filename,folderName', 'yuv420p10', 'yuv422p10', 'yuv444p10'))`),
  is('blockDvOnly', 'true', `negate(visualTag(${S}, 'HDR', 'HDR10', 'HDR10+'), visualTag(${S}, 'DV'))`),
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
const bypass = `/*SeaDex & Library Bypass*/ passthrough(negate(${rejected('streams')}, merge(count(streams) == 1 ? library(streams) : [], ('{{inputs.extras.results}}' == 'tidy' or ('{{inputs.extras.results}}' == 'nmr' and '{{inputs.preset}}' != 'slow')) ? seadex(streams, 'best') : [])), ${STAGES})`;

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
  p.options.timeout = '{{inputs.timeout}}';
  p.category ??= 'Debrid';
  return when(`inputs.preset == slow or ${type === 'meteor' ? 'inputs.preset == fast or ' : ''}inputs.preset == custom and inputs.addons includes ${type}`, p);
});

// Smaller files: the size tiers decide first, then language and release group.
const FIRST = ['streamExpressionMatched', 'resolution', 'language', 'streamExpressionScore'];
const smallSort = [
  ...FIRST.map((k) => base.sortCriteria.cached.find((x) => x.key === k)),
  ...base.sortCriteria.cached.filter((x) => !FIRST.includes(x.key)),
];

const bestSort = [...base.sortCriteria.cached].sort((a, b) => (b.key === 'streamExpressionMatched') - (a.key === 'streamExpressionMatched'));

// ------------------------------------------------------------ badge formatter
// For apps that draw badges (Nuvio, Fluxa). Badges are matched against this text
// and the filename, so whatever the filename already says is left out here.
// A word is only written when the filename lacks it, which also brings its badge back.
const missing = (cond, word, spellings) =>
  `{${cond}${spellings.map((x) => `::and::stream.filename::lower::~${x}::isfalse`).join('')}["${word} "||""]}`;
const tag = (field, value, word, spellings) => missing(`stream.${field}::~${value}::istrue`, word, spellings);
const FALLBACK = [
  ...['2160p', '1440p', '1080p', '720p', '576p', '480p'].map((x) => missing(`stream.resolution::=${x}::istrue`, x, [x])),
  // from 1080p up the title already says REMUX
  missing('stream.quality::~REMUX::istrue::and::stream.resolution::~2160p::isfalse::and::stream.resolution::~1440p::isfalse::and::stream.resolution::~1080p::isfalse', 'REMUX', ['remux']),
  missing('stream.quality::=BluRay::istrue', 'BluRay', ['bluray', 'blu-ray', 'bdrip', 'brrip']),
  missing('stream.quality::=WEB-DL::istrue', 'WEB-DL', ['web']),
  missing('stream.quality::=WEBRip::istrue', 'WEBRip', ['web']),
  missing('stream.quality::=HDTV::istrue', 'HDTV', ['hdtv']),
  tag('visualTags', 'DV', 'DV', ['.dv.', '.dv-', 'dovi', 'dolby vision', 'dolby.vision']),
  tag('visualTags', 'HDR10+', 'HDR10+', ['hdr10+', 'hdr10plus', 'hdr10p']),
  tag('visualTags', 'HDR10', 'HDR10', ['hdr10']),
  tag('visualTags', 'HDR', 'HDR', ['hdr']),
  tag('visualTags', '10bit', '10bit', ['10bit', '10-bit', '10 bit', 'hi10p']),
  missing('stream.encode::=HEVC::istrue', 'HEVC', ['hevc', 'x265', 'h265', 'h.265', 'h 265']),
  missing('stream.encode::=AVC::istrue', 'AVC', ['avc', 'x264', 'h264', 'h.264', 'h 264']),
  missing('stream.encode::=AV1::istrue', 'AV1', ['av1']),
  tag('audioTags', 'Atmos', 'Atmos', ['atmos']),
  tag('audioTags', 'TrueHD', 'TrueHD', ['truehd', 'true-hd']),
  tag('audioTags', 'DTS:X', 'DTS:X', ['dts-x', 'dts:x', 'dtsx', 'dts.x']),
  tag('audioTags', 'DTS-HD MA', 'DTS-HD MA', ['dts-hd', 'dts.hd', 'dtshd', 'dts hd']),
  tag('audioTags', 'DTS', 'DTS', ['dts']),
  tag('audioTags', 'DD+', 'DD+', ['ddp', 'dd+', 'eac3', 'e-ac-3', 'eac-3']),
  tag('audioTags', 'DD', 'DD', ['dd5', 'dd.5', 'dd 5', 'dd2', 'dd.2', 'dd 2', 'ac3', 'ac-3']),
  tag('audioTags', 'FLAC', 'FLAC', ['flac']),
  tag('audioTags', 'AAC', 'AAC', ['aac']),
  tag('audioTags', 'OPUS', 'Opus', ['opus']),
  ...['7.1', '5.1'].map((x) => // "DDP5.1" gets no 5.1 badge, so a separator is needed in front
    tag('audioChannels', x, x, ['.', '-', '_', 'p', 'd', 'c', 's', 'a'].map((c) => c + x))),
].join('');
// Results without a filename (often direct links) get everything written out.
const ALL_TAGS = ['{stream.resolution}', '{stream.quality}', "{stream.visualTags::join(' ')}", '{stream.encode}', "{stream.audioTags::join(' ')}", "{stream.audioChannels::join(' ')}"]
  .map((x) => `{?${x} ?}`).join('');
const bold = (x) => [...x].map((c) => {
  const n = c.codePointAt(0);
  return n >= 48 && n <= 57 ? String.fromCodePoint(0x1d7ec + n - 48) : n >= 65 && n <= 90 ? String.fromCodePoint(0x1d5d4 + n - 65) : c;
}).join('');
const TIERS = [['BD', 'BD', 8], ['Remux', 'REMUX', 3], ['UHD Bluray', 'UHD', 3], ['HD Bluray', 'HD', 3], ['Web', 'WEB', 6], ['Asian', 'ASIAN', 3]]
  .flatMap(([name, label, n]) => Array.from({ length: n }, (_, i) =>
    `{stream.seadex::isfalse::and::stream.rseMatched::~${name} T${i + 1}::istrue["🎚️ ${bold(`${label} T${i + 1}`)} "||""]}`)).join('');
// Same title as the NMR formatter, without DV/HDR because the badges show those.
const NMR_TITLE = parts.formatter.name.slice(0, parts.formatter.name.indexOf('{stream.visualTags'));
// Written as words, because language badges only appear when the text names the language.
const LANGUAGES = '{stream.languages::exists["🗣️ {stream.languages::join(\' / \')} "||""]}';
const badgeFormatter = {
  name: NMR_TITLE,
  description: [
    // season and episode as read from the file; without a filename, the title too
    '{stream.filename::exists[""||"🎬 {stream.title::title} {stream.year} "]}{?🍂 {stream.formattedSeasons} ?}{?🎞️ {stream.formattedEpisodes}?}',
    `{stream.seadexBest::istrue["🎚️ SeaDex Best "||""]}{stream.seadex::istrue::and::stream.seadexBest::isfalse["🎚️ SeaDex Alt "||""]}${TIERS}${LANGUAGES}`,
    '{stream.size::>0["📦 {stream.size::sbytes} "||""]}{stream.folderSize::>0["/ {stream.folderSize::sbytes} "||""]}{stream.bitrate::>0["📊 {stream.bitrate::sbitrate} "||""]}{service.cached::isfalse::and::stream.seeders::>0["🌱 {stream.seeders} "||""]}{stream.type::=usenet::and::stream.age::exists["📅 {stream.age} "||""]}',
    '{service.cached::istrue["⚡Ready "||""]}{service.cached::isfalse["❌ Not Ready "||""]}{service.id::exists["[{service.shortName}] "||""]}{stream.library::istrue["📌 Library "||""]}{stream.type::=usenet["📰 Usenet "||""]}{stream.type::=http["💻 Direct Link "||""]}{stream.type::=p2p["🧲 P2P "||""]}{stream.proxied::istrue["🔒 Proxied "||""]}{stream.private::istrue["🔑 Private "||""]}🔍 {addon.name}',
    `{stream.filename::exists["${FALLBACK}"||"${ALL_TAGS}"]}`,
    '{?ℹ️ {stream.message}?}',
    '{?📁 {stream.filename}?}',
  ].join('\n'),
};

// Same info as the NMR formatter, with every detail only once: what the title says
// (resolution, remux, HDR) is not repeated below it. Typewriter font in the title,
// script font in the description, bold only for the SeaDex label and release tier.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
// the plain-looking letters in between are italic, as Unicode has no script version there
const SCRIPT = [...'𝒜𝐵𝒞𝒟𝐸𝐹𝒢𝐻𝐼𝒥𝒦𝐿𝑀𝒩𝒪𝒫𝒬𝑅𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵𝒶𝒷𝒸𝒹𝑒𝒻𝑔𝒽𝒾𝒿𝓀𝓁𝓂𝓃𝑜𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏𝟢𝟣𝟤𝟥𝟦𝟧𝟨𝟩𝟪𝟫'];
const script = (x) => [...x].map((c) => SCRIPT[LETTERS.indexOf(c)] ?? c).join('');
const mono = (x) => [...x].map((c) => {
  const i = LETTERS.indexOf(c);
  return i < 0 ? c : String.fromCodePoint(i < 52 ? 0x1d670 + i : 0x1d7f6 + i - 52);
}).join('');
const TITLE_FONT = `::translate('${LETTERS}','${mono(LETTERS)}')`;
const FONT = `::translate('${LETTERS}','${script(LETTERS)}')`;
const BAR = ' ┃ ';
const swap = (pairs) => pairs.map(([from, to]) => `::replace('${from}','${to}')`).join('');
const SMALL_SIZE = swap([[' TB', 'ᵀᴮ'], [' GB', 'ᴳᴮ'], [' MB', 'ᴹᴮ'], [' KB', 'ᴷᴮ']]) + FONT;
const SMALL_RATE = swap([[' Mbps', 'ᴹᵇᵖˢ'], [' Kbps', 'ᴷᵇᵖˢ']]) + FONT;
const has = (tag, yes = true) => `stream.visualTags::~${tag}::is${yes}`;
const showIf = (conditions, text) => `{${conditions.join('::and::')}["${text}"||""]}`;
const HDR_KINDS = [[[has('HDR10+')], 'HDR10+'], [[has('HDR10'), has('HDR10+', false)], 'HDR10'], [[has('HDR'), has('HDR10', false), has('HDR10+', false)], 'HDR']];
const tierNames = [['BD', 'BD', 8], ['Remux', 'Remux', 3], ['UHD Bluray', 'UHD', 3], ['HD Bluray', 'HD', 3], ['Web', 'Web', 6], ['Asian', 'Asian', 3]]
  .flatMap(([name, label, n]) => Array.from({ length: n }, (_, i) =>
    showIf(['stream.seadex::isfalse', `stream.rseMatched::~${name} T${i + 1}::istrue`], `☆ ${bold(`${label} T${i + 1}`.toUpperCase())} `))).join('');
// tags the title doesn't show, such as 10bit or 3D
const OTHER_TAGS = "stream.visualTags::remove('HDR+DV','DV Only','HDR Only','DV','HDR10+','HDR10','HDR','HLG','SDR','IMAX','Unknown')";
const SOURCE = ['stream.quality::exists', 'stream.quality::~REMUX::isfalse', 'stream.quality::~Unknown::isfalse'];
const minimalFormatter = {
  name: `{stream.resolution::exists["{stream.resolution::replace('2160p','4K')::replace('1440p','2K')::replace('p','P')${TITLE_FONT}}"||"${mono('N/A')}"]}`
    // full star: cached, empty star: not cached yet
    + '{service.cached::istrue[" ✦"||""]}{service.cached::isfalse[" ✧"||""]}'
    + showIf(['stream.quality::~REMUX::istrue'], ` ${mono('Remux')}`)
    // the star already separates, so the bar is only for Remux or when there is no star
    + showIf(['stream.quality::~REMUX::istrue'], BAR)
    + showIf(['stream.quality::~REMUX::isfalse', 'service.cached::exists'], ' ')
    + showIf(['stream.quality::~REMUX::isfalse', 'service.cached::exists::isfalse'], BAR)
    + showIf([has('DV')], mono('DV'))
    + HDR_KINDS.map(([c, word]) => showIf([has('DV'), ...c], '•' + mono(word)) + showIf([has('DV', false), ...c], mono(word))).join('')
    + showIf([has('HLG')], mono('HLG'))
    + showIf(['DV', 'HDR10+', 'HDR10', 'HDR', 'HLG'].map((x) => has(x, false)), mono('SDR')),
  description: [
    showIf(['stream.seadexBest::istrue'], `☆ ${bold('BEST')} `) + showIf(['stream.seadex::istrue', 'stream.seadexBest::isfalse'], `☆ ${bold('ALTERNATIVE')} `) + tierNames
      + showIf(['stream.editions::exists'], `☆ {stream.editions::join('${BAR}')${FONT}}`) + showIf([has('IMAX'), 'stream.editions::~IMAX::isfalse'], `☆ ${script('IMAX')}`),
    `{?✎ {stream.title::title${FONT}} ?}{?({stream.year::string${FONT}}) ?}{?❖ {stream.formattedSeasons${FONT}} ?}{?{stream.formattedEpisodes${FONT}}?}`,
    showIf(SOURCE, `▣ {stream.quality${FONT}} `) + showIf([...SOURCE, 'stream.encode::exists'], '┃ ')
      + showIf(['stream.quality::~REMUX::istrue', 'stream.encode::exists'], '▣ ') + showIf(['stream.quality::exists::isfalse', 'stream.encode::exists'], '▣ ') + showIf(['stream.quality::~Unknown::istrue', 'stream.encode::exists'], '▣ ')
      + `{?{stream.encode${FONT}} ?}{${OTHER_TAGS}::length::>0["┃ {${OTHER_TAGS}::join('${BAR}')${FONT}} "||""]}`
      + `{stream.regexMatched::exists::and::stream.rseMatched::exists::isfalse::and::stream.seadex::isfalse["┃ {stream.regexMatched${FONT}} "||""]}{stream.duration::>0["◷ {stream.duration::time::replace(':0s','')${FONT}}"||""]}`,
    `{?♫ {stream.audioTags::join('${BAR}')${FONT}} ?}{?♯ {stream.audioChannels::join('${BAR}')${FONT}}?}`,
    // "Dual Audio" says nothing new next to the two languages
    `{stream.languages::exists["⛿ "||""]}{stream.languages::length::>2["{stream.languageCodes::remove('Dual Audio')::join(' / ')${FONT}} "||"{?{stream.languageCodes::join(' / ')${FONT}} ?}"]}{stream.subtitles::exists["✐ ${script('Sub')} {stream.subtitleCodes::join(' / ')${FONT}}"||""]}`,
    `{stream.size::>0["◈ {stream.size::sbytes${SMALL_SIZE}} "||""]}{stream.folderSize::>0["/ {stream.folderSize::sbytes${SMALL_SIZE}} "||""]}{stream.bitrate::>0["≋ {stream.bitrate::sbitrate${SMALL_RATE}} "||""]}{stream.type::=usenet::and::stream.age::exists["◴ {stream.age${FONT}}"||""]}`,
    `{?▷ {stream.network${FONT}}?}`,
    `» {service.id::exists["{service.shortName${FONT}}${BAR}"||""]}`
      + [['stream.library::istrue', 'Library'], ['stream.type::=usenet::or::stream.type::=stremio-usenet', 'Usenet'], ['stream.type::=p2p', 'P2P'], ['stream.type::=http', 'Web Link'], ['stream.type::=youtube', 'Youtube'], ['stream.type::=live', 'Live'], ['stream.proxied::istrue', 'Proxied'], ['stream.private::istrue', 'Private']]
        .map(([cond, word]) => showIf([cond], script(word) + BAR)).join('')
      + `{addon.name${FONT}}`,
    `{?ℹ {stream.message${FONT}}?}`,
    "{?▤ {stream.filename::replace('RARBG','')::replace('rarbg','')}?}",
  ].join('\n'),
};
const FORMATTERS = { nmr: parts.formatter, minimal: minimalFormatter, badges: badgeFormatter };

// ---------------------------------------------------------------------- config
const subtitleAddon = {
  type: 'custom', instanceId: '5c5', enabled: true, category: 'Subs',
  options: { name: 'Community Subtitles', manifestUrl: '{{inputs.subtitleUrl}}', timeout: '{{inputs.timeout}}', resources: ['subtitles'], mediaTypes: [] },
};
const config = {
  ...base,
  addonName: '{{inputs.look.addonName}}',
  addonLogo: '{{inputs.look.addonLogo}}',
  addonDescription: `NMR v${VERSION}`,
  tmdbApiKey: '<template_placeholder>',
  tvdbApiKey: '<optional_template_placeholder>',
  addonCategoryColors: parts.categoryColors,
  variants: { __if: 'services.torbox', __value: parts.torboxDown },
  presets: { __if: 'inputs.preset != keep', __value: [...presets, when('inputs.subtitleUrl', subtitleAddon)] },
  formatter: {
    __if: 'inputs.look.formatter != keep',
    __value: {
      id: 'custom',
      definitions: {
        custom: { __switch: 'inputs.look.formatter', cases: FORMATTERS, default: FORMATTERS.nmr },
        // all stay selectable later in AIOStreams
        saved: { NMR: FORMATTERS.nmr, 'NMR Minimal': FORMATTERS.minimal, 'NMR Badges': FORMATTERS.badges },
      },
    },
  },
  statistics: { ...parts.statistics, enabled: '{{inputs.look.stats}}' },
  precacheNextEpisode: '{{inputs.extras.nextEpisode}}',
  digitalReleaseFilter: { ...parts.digital, enabled: '{{inputs.extras.digitalRelease}}' },
  episodeTitleMatching: parts.episodeTitle.fast,
  seasonEpisodeMatching: {
    ...base.seasonEpisodeMatching,
    requestTypes: ['series', 'anime', val('inputs.preset == slow', 'movie')],
  },
  excludeUncached: {
    __switch: 'inputs.uncached',
    cases: { show: false, hide: true },
    default: { __switch: 'inputs.preset', cases: { slow: false }, default: true },
  },

  excludedResolutions: [
    val(LOW.hide, ['240p', '144p', '360p', '576p']),
    ...Object.entries(RES).map(([r, x]) => val(`inputs.maxResolution == ${r}`, x)),
  ],
  excludedQualities: [
    'SCR', 'TC', 'TS', 'CAM',
    val(LOW.hide, ['HDTV', 'DVDRip']),
  ],
  excludedVisualTags: [
    '3D', 'H-OU', 'H-SBS',
    val('inputs.blockDvOnly', 'DV Only'),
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
    when(RESULTS.everything, on(parts.movieParts)),
    on(parts.aliases.fast),
  ],
  excludedStreamExpressions: [
    on(`/*NMR v${VERSION}*/ []`),
    on('<SYNCED: https://git.tamtaro.de/ESE.json>'),
    when('inputs.torboxTier == pro', on("/*TB Pro Download Limit*/ folderSize(uncached(service(streams, 'torbox')), '1TB')")),
    when('inputs.torboxTier == nonPro', on("/*TB Non-Pro Download Limit*/ folderSize(uncached(service(streams, 'torbox')), '200GB')")),
    when('inputs.burnedIn == hide', on("/*No Burned-in Subs*/ merge(regexMatched(streams, 'Hardsub'), quality(streams, 'HC HD-Rip'))")),
    when('inputs.burnedIn == only', on(`/*Only Burned-in Subs*/ count(${BURNED}) > 0 ? negate(${BURNED}, streams) : []`)),
    when('inputs.blockHi10p', on(parts.protectHide)),
    when('!inputs.blockHi10p', on(parts.protect)),
    when('inputs.blockHi10p', on(parts.noHi10p)),
    val('inputs.maxMovie > 0 or inputs.maxEpisode > 0', [rankByLimit]),
    when('inputs.burnedIn == prefer', on(`/*Burned-in Subs First*/ pin(passthrough(negate(${NOT_READY}, ${BURNED}), 'excluded'), 'top')`)),
    when('inputs.burnedIn == only', on(`/*Keep Burned-in Subs*/ passthrough(${BURNED}, 'excluded')`)),
    ...parts.keepFilters.map((e) => when(RESULTS.tidy, on(e.replace(/\b100\b/g, '{{inputs.extras.perQuality}}')))),
    when(RESULTS.tidy, on(tidyQuality)),
    when(RESULTS.tidy, on(tidyResolution)),
    when(RESULTS.everything, on(parts.lowRes)),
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
    when('inputs.extras.otherLanguages', { expression: "/*Other Languages (low priority)*/ negate(language(streams, '{{inputs.language}}', '{{inputs.language2}}', '{{inputs.animeAudio}}', originalLanguage, 'Dual Audio', 'Multi', 'Dubbed', 'Unknown'), streams)", score: -1000, enabled: true }),
  ],
  selOverrides: [
    ...parts.overridesCommon,
    { expression: '[]', exprNames: ['Library'], disabled: true },
    // Dub-only (English) releases: fine for English or "any", replaced by "Wrong Dub"
    // for other dub languages, and left at the synced -10000 for original audio.
    when('inputs.animeAudio == English or inputs.animeAudio == any', { expression: '[]', score: 0, exprNames: ['Dubs Only'] }),
    when(DUB_LANG, { expression: '[]', exprNames: ['Dubs Only'], disabled: true }),
    when('!inputs.blockHi10p', { expression: '[]', score: -10000, exprNames: ['H.264 10bit'], disabled: false }),
    parts.dualTag,
    // These groups are only "bad" because their second audio is Portuguese.
    ...['Radarr', 'Sonarr'].map((x) => when('inputs.language == Portuguese or inputs.language == Portuguese (Brazil) or inputs.language2 == Portuguese or inputs.language2 == Portuguese (Brazil)', { expression: '[]', exprNames: [x, 'Bad Dual'], disabled: true })),
    // HEVC is the point of smaller files, so it must not be penalised there.
    when('inputs.fileMode != best', { expression: '[]', exprNames: ['x265'], disabled: true }),
    ...parts.overridesAll.map((o) => when(RESULTS.everything, o)),
  ],
};

// ---------------------------------------------------------------------- inputs
const head = (id, description) => ({ id, name: '', description, type: 'alert', intent: 'info-basic' });
const bool = (id, name, description, def) => ({ id, name, description, type: 'boolean', default: def });
const gb = (id, name) => ({ id, name, type: 'number', default: 0, constraints: { min: 0, max: 100 }, description: 'Good files up to this size come first, larger ones move down. 0 means no limit.' });
const inputs = [
  { id: 'intro', name: `NMR ${VERSION}`, type: 'alert', intent: 'info', description: 'Everything already starts on the NMR defaults. Pick a preset, then change only what you want.' },
  { __if: '!services', id: 'noService', name: 'No debrid service selected', type: 'alert', intent: 'warning', description: 'Only the direct HTTP add-ons (Sootio and HdHub) give playable results without a debrid service. Go back to add one, or use the Slow preset, which includes them.' },
  { id: 'referral', name: 'Need a debrid service?', type: 'alert', intent: 'info-basic', description: `[Get TorBox here](${TORBOX}). This is a referral link: signing up through it supports NMR.` },

  head('h1', '**Add-ons**'),
  { id: 'preset', name: 'Preset', type: 'select', required: true, default: 'fast',
    description: 'Fast opens quickly. Slow finds more, for titles where Fast does not find enough.',
    options: [opt('fast', 'Fast: Meteor only'), opt('slow', `Slow: all ${ORDER.length} add-ons`), opt('custom', 'Custom: choose add-ons'), opt('keep', 'Keep my current add-ons')] },
  { __if: 'inputs.preset == custom', id: 'addons', name: 'Add-ons', type: 'multi-select', required: true, default: ['meteor'], options: ORDER.map((k) => opt(k, ADDON_INFO[k])),
    description: 'Fewer add-ons is faster, more add-ons finds more.' },
  { id: 'timeout', name: 'Add-on timeout (ms)', type: 'number', required: true, default: 8000, constraints: { min: 1000, max: 50000 },
    description: 'Add-ons that take longer than this are skipped. 1000 is one second.' },
  { id: 'uncached', name: 'Uncached results', type: 'select', required: true, default: 'nmr', description: 'Uncached results must be downloaded by your debrid service before they play. They are listed last.',
    options: [opt('nmr', 'NMR default: only with the Slow preset'), opt('show', 'Show'), opt('hide', 'Hide')] },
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
  bool('blockHi10p', 'Block Hi10P', 'Turn on if your TV or player cannot play 10-bit H.264. Also blocks SeaDex picks. When off, it is allowed but ranked a bit lower.', false),
  bool('blockDvOnly', 'Block Dolby Vision without HDR', 'Leave on unless your screen supports Dolby Vision, otherwise colours look green or purple. Releases with both Dolby Vision and HDR are not affected.', true),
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
  { id: 'lowQuality', name: 'Low quality', type: 'select', required: true, default: 'nmr', description: 'Low resolutions, HDTV and DVD rips. Useful for old or rare titles. Cinema recordings are always hidden.',
    options: [opt('nmr', 'NMR default: only with the Slow preset'), opt('show', 'Show'), opt('hide', 'Hide')] },
  { id: 'animeTop', name: 'Best anime result', type: 'select', required: true, default: 'remux', description: 'What comes first within your chosen anime audio.', options: [opt('remux', 'Remuxes, then SeaDex picks'), opt('seadex', 'SeaDex picks, then remuxes')] },

  { id: 'extras', name: 'Extras', type: 'subsection', subsectionIntent: 'inline', description: 'Result list, next episode, release dates, upscales and other languages.', subOptions: [
    { id: 'results', name: 'Result list', type: 'select', default: 'nmr', description: 'Tidy drops weak results when there are enough good ones.',
      options: [opt('nmr', 'NMR default: everything with Slow, otherwise tidy'), opt('tidy', 'Tidy'), opt('everything', 'Everything playable')] },
    { id: 'perQuality', name: 'Results per quality (Tidy only)', type: 'number', default: 100, constraints: { min: 1, max: 100 }, description: 'Try 3 to 5 for a short list. 100 keeps practically all.' },
    bool('nextEpisode', 'Prepare the next episode', 'Gets the next episode ready while you watch.', true),
    bool('digitalRelease', 'Hide results before the digital release', 'Avoids fakes of films that are still only in cinemas.', false),
    bool('upscaled', 'Hide AI upscales', 'Hides releases marked as upscaled or AI enhanced.', false),
    bool('otherLanguages', 'Rank other languages lower', 'Pushes down releases that are only in languages you did not choose.', true),
  ] },
  { id: 'look', name: 'Name and look', type: 'subsection', subsectionIntent: 'inline', description: 'Add-on name, logo, formatter and statistics.', subOptions: [
    { id: 'addonName', name: 'Add-on name', description: 'Shown in your app.', type: 'string', default: 'NMR' },
    { id: 'addonLogo', name: 'Logo', description: 'Image link.', type: 'url', default: 'https://pbs.twimg.com/tweet_video_thumb/HS7WrbvWkAEPkcR.jpg' },
    { id: 'formatter', name: 'Formatter', description: 'How each result is written. Minimal shows the same info as NMR with small symbols instead of emojis. The badge version leaves out what badge packs already show, such as resolution, source, HDR, codec and audio.', type: 'select', default: 'nmr', options: [opt('nmr', 'NMR'), opt('minimal', 'NMR Minimal'), opt('badges', 'NMR for apps with badges (Nuvio, Fluxa)'), opt('keep', 'Keep my current formatter')] },
    bool('stats', 'Show statistics', 'Adds a summary under the results.', true),
  ] },
  ...(REPO ? [{ id: 'credits', name: 'Links', description: 'Guide and updates', type: 'socials', socials: [{ id: 'github', url: `https://github.com/${REPO}` }] }] : []),
];

const raw = `https://raw.githubusercontent.com/${REPO}/main`;
const template = {
  metadata: {
    id: 'nmr',
    name: 'NMR',
    description: 'Anime-focused setup for debrid users. Pick the Fast or Slow preset, then choose your languages, anime audio, and what your TV can play.',
    author: 'NMR', source: 'external', version: VERSION, category: 'Debrid',
    serviceRequired: false, setToSaveInstallMenu: true,
    ...(REPO ? { sourceUrl: `${raw}/NMR-Templates.json`, changelogUrl: `${raw}/CHANGELOG.md` } : {}),
    inputs,
  },
  config,
};
writeFileSync(new URL('../NMR-Templates.json', here), JSON.stringify(template, null, 2) + '\n');
console.log('built', VERSION);
