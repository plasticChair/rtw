# Rave Treats website (the dressed-up one)

A one-page site. No build step and nothing to install. To see it on your computer, double-click `preview-classy.bat` in the RaveTreats folder.

## Before you go live

- [ ] Real prices in `content/flavors.md` (they all say $00)
- [ ] Your real email and Instagram name in `content/rsvp.md`
- [ ] Full ingredients and allergens. The footer says "Contains milk" because your labels do. Check for soy, nuts and anything else.
- [ ] The full web address for the link preview picture (see "Link previews" below)

## Change the words

All the text is in the `content` folder:

| File | What it changes |
| --- | --- |
| `hero.md` | Tagline and button at the top |
| `chocolate.md` | The words next to the photo |
| `flavors.md` | The flavors, prices and order buttons |
| `rules.md` | House rules |
| `rsvp.md` | How to order |
| `footer.md` | The line at the very bottom |

How to write in these files:

```
## A big heading
### A flavor, or a rule
Normal text, with **bold** if you want it.
[A link](https://example.com)
```

- Leave an empty line between paragraphs.
- A link alone on its own line turns into a button.
- Text between `<!--` and `-->` is a private note and doesn't show on the page. Anyone can still read it in the file, so don't put secrets there.

## Add a flavor

Open `content/flavors.md`, copy a block and change it:

```
### Mango

Sweet, sunny and always early.

$12

[Order mango](#rsvp)
```

- The price is a line on its own, such as `$12`. You can also write `Coming soon` or `Sold out`.
- Ube, Lychee and Strawberry have their own artwork. Any other name gets the Rave Treats gem.
- To use a photo instead, put it in the `images` folder and add this line under the name: `![Mango bar](images/mango.jpg)`. Square photos work best.
- When you have an online shop, replace `#rsvp` with the link to that product.

## Change the colors

They are at the top of `css/style.css`.

## Change the photo

Replace `images/chocolate-bars.jpg` with a square picture that has the same name. Phone photos can contain the GPS location where they were taken, so remove that first. On Windows: right-click the photo, then Properties > Details > Remove Properties and Personal Information.

## Put it online

It works the same way as your first site: upload everything inside this folder to its own GitHub repository, then connect that repository in Cloudflare under **Workers & Pages**. The name in `wrangler.jsonc` is `rave-treats-classy`, so it won't overwrite your current site. If you pick another project name in Cloudflare, change it there too.

**Link previews:** once you know your address, open `index.html`, find `og:image`, and change `/images/share.jpg` to the full address, such as `https://your-site.pages.dev/images/share.jpg`.
