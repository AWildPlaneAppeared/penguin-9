# Penguin workout app: build plan for Claude Code

Working title: **Penguin 9** (企鹅九式). Change it in `src/config.ts` only.

## 1. What this is

A phone and iPad app that plays one fixed bodyweight circuit per day. A neon penguin performs each exercise in time with a beat. A large number counts down the reps or seconds. Finishing the session stamps the day on a 30-day card.

`reference/penguin-motion-test.html` already contains the working penguin, all nine moves and the countdown. Port it. Do not redraw the penguin from scratch.

## 2. Decisions already made

| Topic | Decision | Reason |
|---|---|---|
| Delivery | Installable web app (PWA), added to the Home Screen from a link | No App Store account, no review, one codebase for iPhone, iPad and Android |
| Stack | Vite, TypeScript, no UI framework | Five screens. A framework adds weight and no capability |
| Penguin | Drawn in code on a 2D canvas from joint positions | No video, no 3D model, no animation licence. Sharp at any size, and new moves are rows of numbers |
| Glow | Stacked translucent strokes | Canvas `shadowBlur` and SVG blur filters are slow on older iPads |
| Music | An original lofi loop, rendered on the device with Web Audio (`src/music.ts`) | No music licence and nothing to download. It runs at 120 BPM with half-time drums, so it feels slow and the moves still land on the beat |
| Storage | On the device, in localStorage | No accounts and no server in version 1. The data is a few hundred kilobytes a year, so IndexedDB adds nothing |
| Language | Chinese and English, switchable | The source article is Chinese |
| Offline | Full offline use after first load | Works with poor signal and reduces dependence on the host |
| Hosting | GitHub Pages from a public repository, `penguin-9` | Users are in New Zealand. Free, no extra account, and the same setup as the existing `uhyc-website` repository |

## 3. The workout

Source: 《一个月，让你练出魔鬼身材～男女通用，效果极佳》, 森林佳人, 8 June 2014. The article gives nine sets, rest of 30 to 45 seconds between sets if needed, and says to adjust to ability.

The title, introduction and first set were read from the WeChat article. Sets 2 to 9 come from reposts with the same title and introduction. Compare them with the original once before release.

**The tempo column is a design choice and is not in the article.** Everything runs at 120 BPM, so one beat is 0.5 seconds.

| # | id | Chinese | English | Target | Beats per rep | Work time |
|---|---|---|---|---|---|---|
| 1 | burpee | 波比跳 | Burpees | 15 reps | 8 | 60 s |
| 2 | squat | 深蹲 | Squats | 50 reps | 4 | 100 s |
| 3 | plank | 平板支撑 | Plank | 45 s | hold | 45 s |
| 4 | jack | 跳跃击掌 | Jumping jacks | 100 reps | 2 | 100 s |
| 5 | situp | 仰卧起坐 | Sit-ups | 50 reps | 6 | 150 s |
| 6 | wallsit | 靠墙静蹲 | Wall sit | 60 s | hold | 60 s |
| 7 | kneepush | 跪姿俯卧撑 | Knee push-ups | 40 reps | 4 | 80 s |
| 8 | lunge | 跳跃箭步蹲 | Jumping lunges | 35 reps | 2 | 35 s |
| 9 | highknee | 高抬腿 | High knees | 30 s | timed | 30 s |

Work totals 660 s (11:00). Eight rests add 240 s at 30 s each, or 360 s at 45 s each. The circuit is therefore 15:00 to 17:00. The optional 90 s warm-up brings it to 16:30 to 18:30.

### Levels

Standard is the article. Light is a design addition with fewer reps and no jumping.

| # | Standard | Light |
|---|---|---|
| 1 | 15 burpees | 6 step-back burpees, no jump |
| 2 | 50 squats | 20 half squats |
| 3 | 45 s plank | 20 s knee plank |
| 4 | 100 jumping jacks | 40 step jacks |
| 5 | 50 sit-ups | 15 crunches |
| 6 | 60 s wall sit | 30 s wall sit, higher seat |
| 7 | 40 knee push-ups | 12 wall push-ups |
| 8 | 35 jumping lunges | 12 step-back lunges |
| 9 | 30 s high knees | 20 s marching |

Light runs at 100 BPM with 45 s rests. It needs new key poses for step-back burpee, knee plank, step jack, crunch, wall push-up, step-back lunge and march. The squat and wall sit reuse the existing rig with a higher hip.

Every set also has a **Swap** button that replaces that one move with its Light version. The day still counts in full.

## 4. Screens

1. **Home.** Penguin idling, a Start button, today's status, current streak, level.
2. **Get ready.** Sound and level check, then 3, 2, 1.
3. **Session.** Penguin, move name, countdown, nine-segment progress bar, Pause, Skip, Swap.
4. **Rest.** Rest countdown, plus the next penguin move playing small so people can get into position. Buttons: Add 15 s, Skip rest.
5. **Finish and card.** Stamp animation, 30-day card, streak, unlocked item.

Settings is a sheet over Home: language, level, rest length, sound, voice, backup.

### Session layout rules

- The device stands 2 to 3 metres away. The countdown is at least 17% of screen height in portrait and 24% in landscape.
- The penguin faces the user as a mirror. In front-view moves the yellow flipper is on screen left and matches the user's left arm.
- Controls are at least 48 px tall. Tapping an empty part of the stage also pauses.
- The last 5 reps or seconds get a sound per count and a colour change. Colour is never the only signal.
- Landscape puts the count on the left and the penguin on the right. Portrait puts the count under the penguin.

## 5. Session engine

One state machine. Rendering reads from it and never changes it.

```
idle -> ready(3 s) -> [warmup 90 s] -> work(1) -> rest(1) -> work(2) ... work(9) -> done
any running state <-> paused
work -> skipped -> rest
```

- Music has two stems. Sets play both, rests drop the drums and muffle the rest, and a bar always starts with the set. Settings can turn the music off and keep the countdown sounds, for people who play their own.
- Master clock is `performance.now()`. Each note is mapped onto the audio clock when it is scheduled. A muted or interrupted audio context therefore cannot freeze the workout. Do not count frames.
- `beat = (clock - setStart) * bpm / 60`. Pose phase, rep count and drum hits all derive from `beat`, so they cannot drift apart.
- Pausing stores the elapsed time. Resuming sets a new `setStart`.
- When the page is hidden, pause automatically. On return, show Resume with a 3 s count-in.
- Rep counts advance with the penguin. The app does not detect the user's movement.

## 6. Penguin rig

Already implemented in the motion test. Keep these properties.

- World units, y up, ground at 0, penguin about 180 units tall.
- A key pose is hips, body lean, two feet and two hands. Two-bone IK solves knees and elbows.
- Side view for eight moves. Front view for jumping jacks.
- Draw order: far limbs, body and head, near leg, near flipper. Raised flippers go behind the head in the front view.
- The yellow flipper is the lead limb. Moving limbs leave short cyan and pink echoes.

Changes to make while porting:

- Split into `rig.ts` (poses and IK, pure functions), `penguin.ts` (drawing) and `moves.ts` (data).
- Blend from the last pose to the next over 0.4 s when the move or state changes.
- Add idle, cheer and tired poses for Home, Finish and Rest.
- Remove the Google Fonts link. Bundle the Latin font locally and use system fonts for Chinese (PingFang SC on Apple devices).

The penguin is an original character. Do not copy the look, name or outfit of any existing penguin or dance game.

## 7. Daily sign-in

- **Full stamp:** all nine sets finished. Swapped moves count.
- **Half stamp:** at least three sets finished. It keeps the streak.
- **Day off:** two per calendar week, Monday to Sunday, for rest or the gym, taken with one tap. It keeps the streak without adding to it and shows a sleeping penguin. Two fits five penguin days plus a gym day and a full day off.
- **One stamp per local date.** A second session the same day is logged and does not add a stamp.
- The date is the device's local date when the third set is finished, so a workout that crosses midnight makes one stamp. Store it as `YYYY-MM-DD` text. Never derive it from UTC.
- A flight between time zones can skip a local date. Compare stored offsets, and if the offset changed, do not break the streak for one missing date.
- Missing a day resets the streak count. The card and total stamps never reset.
- Unlocks at 3, 7, 14, 21 and 30 stamps: headband colour, scarf, stage theme, sunglasses, gold outline.

No weight, calorie or body-measurement tracking. The article supplies no data for it and the app cannot measure it.

## 8. Data

```ts
type Level = 'standard' | 'light';
interface SetResult { moveId: string; level: Level; target: number; done: number; status: 'done' | 'skipped' }
interface Session { id: string; localDate: string; utcOffsetMin: number; startedAt: number; finishedAt: number | null; level: Level; sets: SetResult[] }
interface Stamp { localDate: string; kind: 'full' | 'half' | 'rest'; utcOffsetMin: number; sessionId?: string }
interface Settings { schema: 1; lang: 'zh' | 'en'; level: Level; restSec: 30 | 45 | 60; sound: boolean; voice: boolean; warmup: boolean }
```

- Streak and unlocks are calculated from stamps. Do not store them.
- Save after every set, so a crash loses one set at most.
- Backup is a text code the user can copy, plus a paste box to restore it. Merge by date and never delete existing stamps.

## 9. Platform constraints

- **Install from Safari on iPhone and iPad.** A site left in a Safari tab can lose saved data after seven days of Safari use without a visit. Home Screen web apps keep their own counter, so the card must be used from the Home Screen icon. Show the install steps before the first session.
- **WeChat's built-in browser cannot install the app.** Detect `MicroMessenger` in the user agent and show a full-screen instruction to open the page in Safari or the system browser.
- **Keeping the screen on** uses the Screen Wake Lock API. It works in Home Screen apps from iOS 18.4. On older versions, tell the user to extend Auto-Lock. Request the lock again whenever the page becomes visible.
- **Sound** starts only after a tap. Create and resume the audio context in the Start button handler. A silent-mode switch can mute it, so every sound cue also needs a visual cue.
- **Reminders** are not in version 1. Push notifications need a server. Suggest a daily phone alarm.
- **Hosting is GitHub Pages.** On the free GitHub plan, Pages works from public repositories only. The code is public and the workout history is not, because it stays on each device.
- **The app lives in a subfolder**, `https://<account>.github.io/penguin-9/`. Set Vite `base` to `/penguin-9/`, and use relative paths for the manifest `start_url`, `scope`, icons and service worker. Getting this wrong gives a blank page or an app that fails offline.
- **Project sites on the same github.io address share browser storage.** Prefix the database, cache and settings names with `penguin9-`.
- **Saved stamps belong to the web address.** Changing the address or adding a custom domain later starts everyone with an empty card. Decide on the address before M4. After that, moving needs the backup code.
- **Testing from mainland China:** github.io can be slow or blocked there. A failed load on a Chinese connection says nothing about New Zealand.

## 10. Repository

```
index.html
public/        icons, manifest
src/
  config.ts    name, colours, rest options, unlock thresholds
  program.ts   the nine sets for both levels
  engine.ts    state machine and clock
  rig.ts  penguin.ts  moves.ts  stage.ts
  audio.ts     beat, cues, optional speech
  store.ts     IndexedDB, backup code
  streak.ts    stamps, streak, unlocks (pure functions)
  i18n.ts      zh and en strings
  screens/     home, ready, session, rest, finish, settings
tests/
```

### Git and deployment

- `main` is what users get. Work on a branch per milestone and merge when its checks pass.
- Leave `reference/penguin-motion-test.html` unchanged. The `index.html` in the first commit is a copy of it, so the Pages link works before M1. M1 replaces that copy.
- `.github/workflows/deploy.yml` runs on each push to `main`: install, test, build, deploy `dist/` to Pages. A failed test stops the deployment.
- The app shows its version in Settings. When a new version is waiting, apply it on Home and never during a session.
- Commit no names, photos, chat screenshots or backup codes. The repository is public.

## 11. Milestones

**Status, 28 December 2026: M1 to M4 are built.** Still open from their checks: frame rate, screen staying on, sound and offline use on a real iPhone and iPad. M5 is next. Until M5 there is only the Standard level.

Build in order. Stop after each one, run its checks and show the result.

**M1. Port the penguin.** Vite project, rig split into modules, all nine moves playing, automatic deployment to Pages.
- Check: screenshots of every move at phase 0, 0.25, 0.5 and 0.75 match the motion test.
- Check: at least 50 frames per second on the oldest device that will be used.
- Check: the github.io link opens with no missing files.

**M2. Full session.** State machine, countdown, rest, pause, skip, beat.
- Check: with a fake clock and no warm-up, Standard finishes 900 s after the count-in with 30 s rests, and 1020 s after it with 45 s rests.
- The warm-up state exists but stays switched off until M5.
- Check: pausing for 60 s adds exactly 60 s and loses no reps.
- Check: the counter reaches 0 on the final beat of each set.

**M3. Sign-in card.** Storage, stamps, streak, rest days, unlocks, backup.
- Check: unit tests for midnight, two sessions in one day, a missed day, days off, a third day off in the same week, and a China to New Zealand flight.
- Check: a backup code restores the same card on a second device.

**M4. Install and offline.** Manifest, icons, service worker, wake lock, install guide, WeChat notice.
- Check: installed on a real iPhone and a real iPad, opens in airplane mode, screen stays on for a full session.

**M5. Light level, Swap and warm-up.** New poses, 100 BPM, per-set swap. The warm-up is 30 s marching, 30 s arm circles and 30 s half squats, and is a design addition.
- Check: no Light move leaves the ground.

**M6. Finish.** Voice cues, transitions, idle and cheer poses, stage themes, translation pass.

M1 to M4 is a usable app. Give it to people at that point.

## 12. Later, only if wanted

- Shared streaks between family or friends. Needs accounts and a server.
- Push reminders. Needs a server.
- Camera-based rep counting. Possible on the device, but unreliable for floor exercises from one camera angle.
- App Store release. Wrap the same build with Capacitor.

## 13. Prompt to start Claude Code

Clone the `penguin-9` repository, open Claude Code in it and paste:

```
Read PLAN.md and reference/penguin-motion-test.html in full. Build milestone M1 only.
Port the existing rig and move data. Do not redesign the penguin.
Set up Vite with TypeScript, tests and the Pages deployment, then run the M1 checks and show me the screenshots.
List anything in the plan you think is wrong before you start writing code.
Stop when M1 passes.
```

For each later milestone:

```
Build the next milestone in PLAN.md. Run its checks, fix what fails, then stop and show me.
```

## 14. Open questions

Defaults apply until these are answered.

| Question | Default |
|---|---|
| Who will use it, and at what fitness level? | Light is preselected and Standard is one tap away |
| Which language opens first? | Chinese if the device is set to Chinese, otherwise English |
| Does one iPad serve several people? | One card per device |
