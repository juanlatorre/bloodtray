# Icon

A red drop falling into a white tray, on a dark red background.

- `icon.svg` — the source, 1024×1024.
- `icon.icns` — the app's icon (`src/bundle.blood` packs it).

## Regenerate

Needs `rsvg-convert` (`brew install librsvg`).

```sh
cd assets && mkdir icon.iconset
for s in 16 32 128 256 512; do
  rsvg-convert -w $s -h $s icon.svg -o icon.iconset/icon_${s}x${s}.png
  rsvg-convert -w $((s*2)) -h $((s*2)) icon.svg -o icon.iconset/icon_${s}x${s}@2x.png
done
iconutil -c icns icon.iconset -o icon.icns
rm -r icon.iconset
```
