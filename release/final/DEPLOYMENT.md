# Wrap World deployment

## Local builds

Use Node.js 22 or later. Run the game build from the repository root.

```sh
npm run build
npm start
```

Open `http://localhost:8080/dist/` for the game and `http://localhost:8080/showcase/` for the case study. The game must be served over HTTP or HTTPS. For Pages, `npm run build -- --pages` adds the case study and promotional media to the artifact. Setting `WRAP_PUBLIC_URL` to the HTTPS public base URL makes the social card image URL absolute.

## GitHub Pages

After release approval, merge the reviewed pull request and dispatch the workflow from the approved branch. The workflow builds its own artifact from source.

In the repository’s **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**. Then dispatch the workflow after approving publication.

```sh
gh workflow run pages.yml --ref main
gh run list --workflow pages.yml --limit 1
```

Open the deployment URL reported by the workflow. The existing repository’s expected project URL is `https://shreeyakamath.github.io/Wrap-World/` with the case study at `showcase/`. Confirm the live URL before replacing the README’s public link placeholder. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## itch.io

Generate `wrap-world-html5.zip` from the current source with Python 3 after building.

```sh
npm run build
python release/final/package-html5.py
```

Create an itch.io project with **Kind of project → HTML**. Upload the ZIP, select **This file will be played in the browser**, use `media/cover.jpg` as the cover, and preview the draft on a desktop and phone before changing its visibility. The archive contains `index.html` at its root. [itch.io HTML5 upload documentation](https://itch.io/docs/creators/html5)

Progress is stored by browser origin. A local save stays in its original origin when the game is first published elsewhere. Embedded or private browsing can restrict storage and service workers. Verify the actual itch.io embed before setting project visibility to public.
