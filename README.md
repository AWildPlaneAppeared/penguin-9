# Penguin 9 企鹅九式

A daily nine-move bodyweight circuit led by a neon penguin. It runs in the browser, installs to a phone or iPad Home Screen and works offline.

Live: https://awildplaneappeared.github.io/penguin-9/

- Guided session with an original lofi track, countdown, rests, pause and skip
- One stamp a day on a 30-day card, two days off a week, and outfits for the penguin
- Chinese and English
- Stamps stay on the device. Settings has a backup code

## Work on it

```
npm install
npm run dev      # local copy
npm test         # timing, streak and storage rules
npm run build    # production build in dist/
```

Every push to `main` is tested and then deployed to GitHub Pages. A failed test stops the deployment. Raise `version` in `package.json` for each release.

`PLAN.md` holds the design decisions and the next milestones. `reference/penguin-motion-test.html` is the original motion test.

The Baloo 2 font is bundled under the SIL Open Font License.
