# NMR template for AIOStreams

<img src="https://pbs.twimg.com/tweet_video_thumb/HS7WrbvWkAEPkcR.jpg" alt="NMR logo" width="160">

A ready-made [AIOStreams](https://github.com/Viren070/AIOStreams) setup for debrid users, with a focus on anime. Pick a preset, change what you want, and you're done.

| | **Fast** (default) | **Slow** |
|---|---|---|
| Best for | Everyday watching | Titles where Fast finds too little |
| Add-ons | Meteor | All 11 |
| Uncached results | Hidden | Shown, listed last |
| Result list | Tidy | Everything playable |
| Low quality (HDTV, DVD rips, low resolutions) | Hidden | Shown |

You can also choose your own add-ons, or keep the ones you already have. Every row above can be changed separately.

## Install

1. Open the configure page of your AIOStreams instance and go to the templates.
2. Import this link:

   ```
   https://raw.githubusercontent.com/Namer03/NMR-AIOStreams-Template/main/NMR-Templates.json
   ```

3. Pick your debrid service.
4. Choose the Fast or Slow preset, change any options you like, and enter your keys.

You need a debrid service and a free [TMDB API key](https://www.themoviedb.org/settings/api). Some instances already provide the TMDB key. A TVDB key is optional.

No debrid service yet? [Get TorBox here](https://torbox.app/subscription?referral=31530202-eef0-4f9d-be2b-781a58c40a30). This is a referral link: signing up through it supports NMR.

## Options

### Add-ons

| Option | What it does |
|---|---|
| Preset | Fast, Slow, Custom (choose your own), or keep your current add-ons. |
| Add-on timeout | How long to wait for each add-on, in milliseconds. The default is 8000 (8 seconds). |
| Uncached results | Results your debrid service must download first. Shown with Slow unless you change it. |
| TorBox plan | Hides uncached downloads too big for your plan. Only shown for TorBox. |

Available add-ons: Meteor, Torrentio, STorz (StremThru), MediaFusion, ComeTorz, Knaben, nekoBT, SeaDex, your debrid library, Sootio, and HdHub.

### Languages

| Option | What it does |
|---|---|
| Main and second language | Ranked first. |
| Anime audio | See below. |
| Subtitle languages | Used for ranking when a release lists its subtitles. |
| Community Subtitles link | Optional. See [Subtitles](#subtitles). |
| Burned-in subtitles | For TVs that cannot show subtitles: show hardsubs first, show only them, or hide them. |

**Anime audio** decides which anime releases come first:

- **Original**: subbed releases first, dub-only releases pushed down.
- **English dub**: English, dual audio, dubbed, and multi releases first.
- **Another dub language**: that dub and multi releases first, dub-only releases in other languages pushed down.
- **No preference**: audio does not affect the order.

This option only changes the ranking. It never hides dual audio or multi releases.

### Subtitles

The template can add [Stremio Community Subtitles](https://stremio-community-subtitles.top). It is optional and off by default.

1. Open the [configure page](https://stremio-community-subtitles.top/configure) and create a free account.
2. Set your languages and copy your manifest link. If it starts with `stremio://`, change that to `https://`.
3. Paste it into **Community Subtitles link** when you import the template.

The link is personal, so don't share it. If you choose to keep your current add-ons, the subtitles are not added.

### What your TV or player can play

Hi10P and Dolby Vision are separate options, because many TVs play one but not the other.

- **Block Hi10P** (off by default): hides 10-bit H.264, even when SeaDex picks it as the best release. When off, Hi10P is allowed but ranked a bit lower.
- **Block Dolby Vision without HDR** (on by default): hides releases that only have Dolby Vision. Releases with both Dolby Vision and HDR stay. Turn it off if your screen supports Dolby Vision.

You can also hide AV1, VC-1, all HDR, TrueHD, and DTS.

### Quality and results

| Option | What it does |
|---|---|
| Highest resolution | 4K, 1440p, 1080p, or 720p. |
| Quality or smaller files | See below. |
| Preferred maximum size | For movies and episodes, in GB. Larger files move down the list. |
| Low quality | Useful for old or rare titles. Shown with Slow unless you change it. |
| Best anime result | Remuxes first, or SeaDex picks first. |

**Quality or smaller files** changes the order of results:

| Choice | What comes first |
|---|---|
| Best quality | The best release at any size. |
| Smaller files | The best encodes up to about 4.5 GB per hour in 1080p, or 11 GB per hour in 4K. |

None of these options remove remuxes or other large files. They only change the order. With a size limit, anime is listed like this:

1. Your anime audio, within the limits
2. Your anime audio, over the limits
3. Everything else within the limits
4. Everything else over the limits

Movies and series list everything within the limits first. Inside each group, better quality comes first, not the biggest file.

### Extras and look

**Result list** starts on the NMR default: everything with Slow, otherwise tidy. Tidy drops weak results when there are enough good ones. For a short list, use Tidy with 3 to 5 results per quality.

You can also prepare the next episode, hide results before the digital release, hide AI upscales, rank other languages lower, and change the name, logo, formatter, and statistics.

### Formatter

The formatter decides how each result is written. All of them are also saved in AIOStreams, so you can switch later.

- **NMR** (default): shows everything as text.
- **NMR Minimal**: the same info as NMR, with symbols and one clean font instead of emojis. A full star ✦ in the title means cached, an empty star ✧ means not cached yet. Only the SeaDex label or release tier is bold. The style is based on [Tam-Taro](https://github.com/Tam-Taro/SEL-Filtering-and-Sorting)'s formatter.
- **NMR for apps with badges**: for Nuvio and Fluxa. It has the same title as NMR, such as 💎UHD | REMUX, then season and episode, SeaDex or release tier, languages, size, bitrate, service, and add-on. The filename is at the bottom. Everything else is left to the badges. When the filename doesn't mention something, the formatter adds the word so its badge can still appear.

It is tested with these badge packs:

- [FR-Badges, light](https://raw.githubusercontent.com/farizmohd70/FR-Badges/main/badges-light.json) and [FR-Badges, dark icons](https://raw.githubusercontent.com/farizmohd70/FR-Badges/main/badges-icon-dark.json)
- [nuvio-badges](https://raw.githubusercontent.com/jsaxon2/nuvio-badges/main/badges.json)

## Good to know

- Importing a template replaces your current filters and sorting. Export your setup first if you want to keep it.
- Language and format filters rely on what the release name or media info says. A badly named release can slip through.
- Burned-in subtitles are only found when the release name mentions them, and the name rarely gives the language. Korean hardsubs (KORSUB) only count when Korean is one of your languages.
- SeaDex picks are marked in the results even with the Fast preset. The SeaDex add-on, included in Slow, also adds its picks as results.

## Changing the template

`NMR-Templates.json` is generated. Edit `src/build.mjs` (options and rules) or `src/base.json` (fixed settings), then run:

```
node src/build.mjs
```

For a new version, change `VERSION` in `src/build.mjs` and add an entry to `CHANGELOG.md`. If you fork this, set the `REPO` environment variable to your `owner/name` so updates come from your copy.

## Credits

- [Viren070](https://github.com/Viren070/AIOStreams) for AIOStreams.
- [Tam-Taro](https://github.com/Tam-Taro/SEL-Filtering-and-Sorting) for the synced filter rules this template loads, and for showing how a good template is built.
- [Vidhin05](https://github.com/Vidhin05/Releases-Regex) for the synced release group rankings.
- [SeaDex](https://releases.moe) for the anime picks.
