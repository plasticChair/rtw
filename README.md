# Rave Treats website

A one-page site, live at ravetreats.com. No build step and nothing to install. To see it on your computer, double-click `preview.bat` in the RaveTreats folder.

## Open the shop

Everything is controlled from `content/shop.md`:

| You fill in | Visitors see |
| --- | --- |
| Nothing | "Doors open soon", with no buttons |
| Email, `Orders: closed` | A "Get on the list" button that emails you |
| Email, `Orders: open`, and prices in `flavors.md` | An order list that adds up the bars and emails you the order |

Adding your Instagram name shows an Instagram button in every stage. The site doesn't take payment. You reply to the email and arrange that yourself.

Before you set `Orders: open`:

- [ ] Your label is finished and legal
- [ ] A real price for each flavor in `content/flavors.md`
- [ ] Real ingredients and allergens in `content/good-to-know.md`, and the footer matches them
- [ ] You sent yourself a test order from your phone

Use a business email address, because everyone can see it. If your domain is on Cloudflare, its free Email Routing can forward an address such as `hello@ravetreats.com` to your normal inbox. Test it before you put it on the site.

## Change the words

All the text is in the `content` folder:

| File | What it changes |
| --- | --- |
| `hero.md` | Tagline and button at the top |
| `chocolate.md` | The words next to the photo |
| `flavors.md` | The flavors and prices |
| `rules.md` | House rules. The 3D bar acts some of them out, see below |
| `good-to-know.md` | Questions and answers |
| `rsvp.md` | The words above the order buttons, one set for closed and one for open |
| `shop.md` | Email, Instagram, and whether orders are open |
| `footer.md` | The line at the very bottom |

How to write in these files:

```
## A big heading
### A flavor, a rule or a question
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
- The order button only shows when there is a price and orders are open.
- Ube, Lychee and Strawberry have their own artwork. Any other name gets the Rave Treats gem.
- To use a photo instead, put it in the `images` folder and add this line under the name: `![Mango bar](images/mango.jpg)`. Square photos work best.
- When you have an online shop or a payment link, replace `#rsvp` with that link. The button then goes straight there.
- Four flavors sit side by side on a computer. With five or more, they go three across.

## The house rules and the bar

Pointing at a rule, or tapping it, makes the 3D bar show it. The bar looks for words in the rule's heading:

| Heading has | The bar |
| --- | --- |
| dim, light, dark or lamp | sits in the dark and glows |
| tilt, turn or look | tilts back and forth |
| share, snap, break or piece | snaps into five pieces |
| cool, melt, heat or warm | goes glossy and loses its hologram |

A rule without any of these words still shows. It just doesn't move the bar.

## Change the colors

They are at the top of `css/style.css`.

## Change the photo

Replace `images/chocolate-bars.jpg` with a square picture that has the same name. People who visited recently may see the old one for up to a day. Phone photos can contain the GPS location where they were taken, so remove that first. On Windows: right-click the photo, then Properties > Details > Remove Properties and Personal Information.

## Put changes online

Push the folder to its GitHub repository. Cloudflare picks it up from there. Keep the name in `wrangler.jsonc` the same as the project name in Cloudflare.

- `_headers` tells browsers how long to keep fonts and images.
- `.assetsignore` lists files that stay in the folder but aren't published.
