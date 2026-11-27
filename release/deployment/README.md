# Hosting and publication

**Recommendation**  
GitHub Pages fits the existing static build and repository. Publish the contents of `dist/` using an Actions artifact from the existing repository after approval. GitHub Free supports Pages from public repositories. Check the current visibility and plan before starting. The project uses relative paths, a scope-relative manifest and service worker, and fragment URLs for shared puzzles. [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Pages Actions setup](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

| Host | Practical fit and tradeoff |
| --- | --- |
| GitHub Pages | Static artifact and HTTPS, with custom-domain support. Project sites add a repository subpath. [Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) |
| Cloudflare Pages | Static hosting with free build and file limits. A custom apex requires Cloudflare nameservers. [Limits](https://developers.cloudflare.com/pages/platform/limits/) · [Domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) |
| Netlify | Static deployment via Git or a built folder. HTTPS and custom domains are supported. The free credit limit applies to hosted traffic and deployments. [Plan terms](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) |
| Vercel | Static output works with an HTTPS project URL or custom domain. Hobby is for personal, non-commercial use. [Hobby plan](https://vercel.com/docs/plans/hobby) · [Domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain) |

All four can serve this app over HTTPS. Offline support comes from the in-scope service worker and a fully cached first visit. Moving to a different origin starts with separate browser storage. Paths within the same origin share localStorage, so use a clean browser profile when testing multiple mounts.

## Local production simulation

```sh
npm test
npm run build
npm run validate:legacy
npm run validate:advanced
npm run validate:campaign
npm run validate:challenges
git diff --check
node release/deployment/preview.mjs
```

Open `http://localhost:8081/` and `http://localhost:8081/Wrap-World/` in separate disposable browser contexts. Use the trailing slash on the project path. Check refresh, manifest resolution, audio, Creator worker validation, shared puzzle imports, and offline startup. A share route has the form `/Wrap-World/#puzzle=WW1.…`. The fragment stays in the browser during navigation. It contains the puzzle and any metadata its author entered.

On a future release, bump the cache version in `sw.js`. A new worker waits until pages controlled by the old release are closed. Keep `sw.js` at the root of the published artifact and serve every precached game file in the same release.

## Publication checklist

1. Obtain approval for the existing repository, target branch, public assets, licensing, and whether the showcase and trailer should be published separately.
2. Review the staged diff for files intended for release. The build artifact contains the game. Screenshots and the showcase can ship separately after a size and rights review.
3. After approval, move the [manual workflow template](pages.workflow.yml) to `.github/workflows/pages.yml`. Verify action versions and repository policy before use. Review and commit the selected files on the approved branch, then push that branch.
4. In Settings → Pages choose **GitHub Actions**. Restrict the `github-pages` environment to the approved branch. Run **Publish Wrap World** manually. If using the authenticated CLI later, run `gh workflow run pages.yml --ref APPROVED_BRANCH` and then `gh run watch`.
5. Check the workflow output for the actual URL. The hypothetical Pages project URL is `https://shreeyakamath.github.io/Wrap-World/`. Verify it on HTTPS, including a share import and offline reload, before adding a public Play link.
6. Review the media and source-license status before distributing screenshots, video, or a release tag. Enable a custom domain only if separately approved.
