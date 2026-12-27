# Rave Treats website

A one-page site. No build step and nothing to install.

## Change the words

All the text is in the `content` folder:

| File | What it changes |
| --- | --- |
| `hero.md` | Logo, tagline and button at the top |
| `about.md` | The brand story |
| `chocolate.md` | The words next to the photo |
| `good-to-know.md` | Questions and answers |
| `contact.md` | Links and email (hidden until you fill it in) |
| `footer.md` | The line at the very bottom |

On GitHub, open a file, click the pencil icon, make your change and click **Commit changes**. Cloudflare then updates the live site by itself.

How to write in these files:

```
## A big heading
### A question or small heading
Normal text, with **bold** if you want it.
- A list item
[A link](https://example.com)
```

- Leave an empty line between paragraphs.
- A link alone on its own line turns into a button.
- Text between `<!--` and `-->` is a private note and doesn't show on the page. Anyone can still read it in the file, so don't put secrets there.
- If a file is empty, that section disappears.

The browser tab title and the Google description are near the top of `index.html`.

## Change the photo

Replace `images/chocolate-bars.jpg` with a new picture that has the same name. A square picture works best, because the site trims it to a squiggly circle. Phone photos can contain the GPS location where they were taken, so remove that first. On Windows: right-click the photo, then Properties > Details > Remove Properties and Personal Information.

## Change the logo

The letter effect is made to fit `images/logo.png` exactly. To use a different logo, upload it with a different name and change the name in `content/hero.md`. It will show as a normal picture.

## Put it online

**1. GitHub**

1. Create a new repository on github.com.
2. Choose **uploading an existing file**.
3. Open the `website` folder on your computer, select everything inside it, and drag it into the browser. `index.html` must be at the top level of the repository, not inside another folder.
4. Click **Commit changes**.

**2. Cloudflare Pages**

1. In the Cloudflare dashboard, go to **Workers & Pages > Create application > Pages > Connect to Git**.
2. Choose the repository and use these settings:
   - Framework preset: **None**
   - Build command: leave empty
   - Build output directory: `/`
3. Click **Save and Deploy**. You get a free `something.pages.dev` address.
4. To use your own domain, open the project and go to **Custom domains**.

**3. Link previews**

Once you know your address, open `index.html`, find `og:image`, and change `/images/share.jpg` to the full address, such as `https://your-site.pages.dev/images/share.jpg`. Social apps need the full address to show the picture.
