# Shipping Stretch Desk to the App Store

The Xcode project in `ios/` builds and runs on the iPhone and iPad simulators. What remains needs your Apple account.

## 1. Before the first upload

1. **Join the Apple Developer Program** (US$99/year) at developer.apple.com.
2. **Bundle ID.** The project uses `com.stretchdesk.app`. If you want a different one, change `appId` in `capacitor.config.ts` and the bundle identifier in Xcode (App target → Signing & Capabilities) before the first upload — it can't be changed afterwards.
3. **Signing.** `npm run ios:open`, select the App target → Signing & Capabilities → tick "Automatically manage signing" and pick your team.
4. **Host the privacy policy.** `public/privacy.html` is ready; replace `CONTACT_EMAIL` (two places) and publish it at a public URL (GitHub Pages is fine). App Store Connect requires the URL.
5. **Test on a real iPhone** (plug in, pick it as the run target, press Run). Check the items in section 4 — the simulator can't prove them.

## 2. Upload

1. In Xcode: set the run target to "Any iOS Device", then Product → Archive → Distribute App → App Store Connect.
2. In App Store Connect: create the app (same bundle ID), fill in the listing below, attach the build, submit for review.
3. Use TestFlight first if you want friends to try it before it's public.

Version and build numbers live in Xcode (App target → General). Bump the build number for every upload.

## 3. Listing

| Field | Suggested |
|---|---|
| Name | Stretch Desk |
| Subtitle (30 chars) | Movement breaks for desk jobs |
| Category | Health & Fitness (secondary: Productivity) |
| Age rating | 4+ |
| Price | Free |
| Privacy "nutrition label" | Data Not Collected |
| Export compliance | No encryption (already declared in Info.plist) |

**Promotional text**

> Sitting all day takes a toll. Stretch Desk reminds you to move and guides you through a short routine built for your body, your space and your skill level.

**Description**

> Stretch Desk is a break timer with a coach built in.
>
> Set how long you want to work. When time's up, Stretch Desk walks you through a short guided routine — stretches, strength work, a walk, or a breathing reset — one timed step at a time.
>
> BUILT AROUND YOU
> Tell it whether you're stuck in a chair or have room to move, how experienced you are, which areas bother you, and what equipment you have. Every routine is assembled from a library of 258 movements to fit those answers, so no two breaks are the same.
>
> WORKS WHERE YOU ARE
> Seated-only routines for when you can't leave your desk. Standing and floor work for when you can.
>
> SEE IT ADD UP
> Daily goal, streaks, minutes moved, which parts of your body you've looked after this week, and a quick check-in on how you feel after each break.
>
> COMPARE WITH FRIENDS
> Swap a share code with a colleague and see how your weeks stack up. No account needed.
>
> PRIVATE BY DESIGN
> No sign-up, no ads, no tracking. Everything stays on your phone.
>
> Stretch Desk offers general movement guidance, not medical advice.

**Keywords (100 chars)**

`stretch,desk,break,posture,office,timer,mobility,back pain,neck,sitting,exercise,reminder,pomodoro`

**Screenshots.** Required: 6.9" iPhone (and 13" iPad if you keep iPad support). Take them in the simulator with ⌘S: Timer, a break step, the check-in, Progress, Friends, Profile.

**Notes for the reviewer**

> No login is required. Tap "Break now" on the Timer tab to see a guided routine immediately. "Start" schedules a local notification for the end of the work interval. All data is stored on-device.

## 4. Things to check on a real device

These were built but could not be exercised in the simulator from the command line:

- Start a 15-minute timer, lock the phone, and confirm the notification arrives; tap it and confirm the break opens.
- Force-quit the app after pressing Start; the notification should still arrive and tapping it should open into a break.
- Deny notification permission and confirm the Timer screen explains what that means.
- During a break, confirm the screen stays on, and that each step change chimes (ringer on) and taps.
- Complete a break, quit and reopen: history and streak should persist.

## 5. Review risks worth knowing

- **Health claims (guideline 1.4.1).** The About text and README call the library "clinically-grounded". Reviewers can ask for substantiation of medical claims. The listing copy above avoids the phrase; consider softening it in-app too unless you can cite who authored or reviewed the content.
- **"Web wrapper" (guideline 4.2).** The app is fully bundled and uses native notifications, haptics and storage, which is what reviewers look for. It needs no network connection.
- **iPad.** The project targets iPhone and iPad. If you'd rather launch iPhone-only, set the App target's "Supported Destinations" to iPhone before the first upload; removing iPad later is not allowed.
- **Paid later.** Launching free and adding a paid tier later is straightforward. Going the other way (charging up front, then making it free) is also fine; what Apple disallows is taking away features existing users paid for.
