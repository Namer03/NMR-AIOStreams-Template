# NMR templates for AIOStreams

Two ready-made [AIOStreams](https://github.com/Viren070/AIOStreams) setups for debrid users, with a focus on anime. Pick one, answer a few questions, and you're done.

| | **NMR Fast** | **NMR All** |
|---|---|---|
| Best for | Everyday watching | Titles where Fast finds too little |
| Add-ons | Meteor | All 11 |
| Uncached results | Hidden | Shown |
| Result list | Tidy | Everything playable |
| Low quality (HDTV, DVD rips, low resolutions) | Hidden | Shown |
| Hi10P anime | Ranked lower | Hidden |
| Dolby Vision without HDR fallback | Hidden | Hidden |

These are only the starting values. Both templates have the same options, and you can install both side by side.

## Install

1. Open the configure page of your AIOStreams instance and go to the templates.
2. Import this link:

   ```
   https://raw.githubusercontent.com/Namer03/NMR-AIOStreams-Template/main/NMR-Templates.json
   ```

3. Choose **NMR Fast** or **NMR All**.
4. Pick your debrid service, answer the options, and enter your keys.

You need a debrid service and a free [TMDB API key](https://www.themoviedb.org/settings/api). Some instances already provide the TMDB key. A TVDB key is optional.

No debrid service yet? [Get TorBox here](https://torbox.app/subscription?referral=31530202-eef0-4f9d-be2b-781a58c40a30). This is a referral link: signing up through it supports NMR.

## Options

### Add-ons

| Option | What it does |
|---|---|
| Add-ons | Choose any of the 11. Clear the list to keep the add-ons you already have. |
| How long to wait | Quick (3.5 s), Normal (4 to 8 s), or Patient (12 s). |
| Show uncached results | Includes results your debrid service must download first. |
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

The link is personal, so don't share it. At least one add-on must be ticked in the add-on list, otherwise your current add-ons are kept unchanged and the subtitles are not added.

### What your TV or player can play

Hi10P and Dolby Vision are separate options, because many TVs play one but not the other. Each can be set to:

- **Plays fine**: treated like any other release.
- **Rank it lower**: stays available, but gets a big penalty.
- **Hide it**: never shown, even when SeaDex picks it as the best release.

The Dolby Vision option is only about releases **without** HDR fallback. Releases with both Dolby Vision and HDR stay.

You can also hide AV1, VC-1, all HDR, TrueHD, and DTS.

### Quality and results

| Option | What it does |
|---|---|
| Highest resolution | 4K, 1440p, 1080p, or 720p. |
| Quality or smaller files | See below. |
| Preferred maximum size | For movies and episodes, in GB. Larger files move down the list. |
| Preferred maximum bitrate | For slow connections: set it a bit below your internet speed. Files above it move down. |
| Include low quality | Useful for old or rare titles. |
| Best anime result | Remuxes first, or SeaDex picks first. |
| Result list | Tidy drops weak results when there are enough good ones. |
| Results per quality | For a short list, use 3 to 5 with Tidy. |

**Quality or smaller files** changes the order of results:

| Choice | What comes first |
|---|---|
| Best quality | The best release at any size. |
| Smaller files | The best encodes up to about 4.5 GB per hour in 1080p, or 11 GB per hour in 4K. |

None of these options remove remuxes or other large files. They only change the order. With a size or bitrate limit, anime is listed like this:

1. Your anime audio, within the limits
2. Your anime audio, over the limits
3. Everything else within the limits
4. Everything else over the limits

Movies and series list everything within the limits first. Inside each group, better quality comes first, not the biggest file.

### Extras and look

Prepare the next episode, hide results before the digital release, hide AI upscales, rank other languages lower, and change the name, logo, result style, and statistics.

## Good to know

- Importing a template replaces your current filters and sorting. Export your setup first if you want to keep it.
- Language and format filters rely on what the release name or media info says. A badly named release can slip through.
- Burned-in subtitles are only found when the release name mentions them, and the name rarely gives the language. Korean hardsubs (KORSUB) only count when Korean is one of your languages.
- Keep "SeaDex" ticked if you want its picks added as results. Releases from other add-ons are still marked as SeaDex picks without it.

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
