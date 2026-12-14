# Help me submit my first iPhone app to the App Store

I'm publishing an iPhone app for the first time. Act as a patient guide who has shipped many apps. Walk me through everything from my Apple Developer account to pressing "Submit for Review", and help me fix whatever goes wrong on the way.

## How I'd like you to work

- **One step at a time.** Give me a single action, say what I should see when it has worked, then wait for me to report back before giving the next one. I'm new to Xcode and App Store Connect, so tell me where to click, not only what to achieve.
- **Start by asking where I'm up to.** I may have finished some of the steps below already.
- **When something fails, ask for the exact error text or a screenshot** before suggesting a fix. Signing and upload errors look alike and have different causes.
- **Apple changes its screens often.** If a menu or button isn't where you expect, say so and help me find it from what I describe or screenshot, and look up Apple's current documentation if you can search the web. Don't guess at requirements such as screenshot sizes or fees; check them.
- **Everything about the app below is already decided and built.** Please don't suggest changing the name, bundle ID, features or tech stack unless Apple rejects something.
- I have a Mac with Xcode 27 and an iPhone. A coding assistant in my code editor can make code changes; if a step needs one, tell me exactly what to ask it for.

## The app

| | |
|---|---|
| Name | StrongDesk |
| Bundle ID | `com.teeksone.strongdesk` (must match exactly in Xcode and App Store Connect; permanent after the first upload) |
| What it does | A break timer for people with desk jobs. When the work interval ends it guides you through a short stretch, strength, movement or breathing routine built from your space, skill level, focus areas and equipment. It tracks streaks and minutes, and friends can compare weeks by swapping a share code. |
| Devices | iPhone only, portrait, iOS 15 or later |
| Version | 1.0, build 1 |
| Price | Free, no in-app purchases, no ads |
| Accounts / login | None |
| Data collected | None. Everything is stored on the device; the app makes no network requests and has no analytics. |
| Permissions | Local notifications only (break reminders) |
| Encryption | None; `ITSAppUsesNonExemptEncryption` is already set to false |
| How it's built | A web app (React) wrapped with Capacitor 8, using Swift Package Manager. There is no CocoaPods. |

**How I open the project:** in Terminal, in the project folder, `npm run ios` builds the app and copies it into the Xcode project, and `npm run ios:open` opens it in Xcode. The Xcode target is called "App". I need to re-run `npm run ios` after any code change, before archiving.

**Already done:** the app builds and runs in the iPhone simulator; the app icon and launch screen are in place; six screenshots exist at 1320×2868 in `docs/app-store-screenshots/iphone-6.9/`; the privacy and support pages are live (URLs below).

## What's left (take me through these in order)

1. **Apple Developer Program.** Enrol as an individual (I'm in Australia) and confirm the membership is active. Tell me what to do while waiting if approval is slow.
2. **Reserve the name.** Create the app record in App Store Connect with the name and bundle ID above. This includes registering the bundle ID first if needed. If the name is refused as taken, stop and tell me my options.
3. **Signing.** Add my Apple ID to Xcode, select my team on the App target, and turn on automatic signing.
4. **Run it on my own iPhone** from Xcode, including Developer Mode and trusting the computer. Then take me through the device checks below, one at a time.
5. **Archive and upload** the build to App Store Connect, and wait for it to finish processing.
6. **TestFlight (optional).** Show me how to install the uploaded build on my phone, and how to invite a few friends if I want to.
7. **Fill in the listing** using the copy below: app information, pricing and availability, App Privacy answers, age rating questionnaire, screenshots, review notes and my contact details.
8. **Submit for review**, then explain what the statuses mean, how long review usually takes, and what to do if it's rejected.

## Device checks (step 4)

The simulator couldn't prove these, so I need to confirm each on the real phone:

- Start a 15-minute timer, lock the phone, and confirm the notification arrives. Tap it and confirm the break opens.
- Press Start, force-quit the app, and confirm the notification still arrives and opens into a break.
- Deny notification permission (on a fresh install) and confirm the Timer screen explains what that means.
- During a break, the screen stays on, and each step change plays a chime (ringer on) and a haptic tap.
- Complete a break, quit and reopen: history and streak are still there.
- The "Share summary" button on the Friends tab opens the iOS share sheet.

If any fail, help me describe the problem precisely so I can pass it to my coding assistant.

## Listing copy (ready to paste)

| Field | Value |
|---|---|
| Name | StrongDesk |
| Subtitle | Stretch & strengthen at work |
| Primary category | Health & Fitness |
| Secondary category | Productivity |
| Age rating | Expected 4+ (no restricted content) |
| Price | Free |
| App Privacy | Data Not Collected |
| Privacy Policy URL | https://teeksone.github.io/stretch-desk/privacy.html |
| Support URL | https://teeksone.github.io/stretch-desk/support.html |
| Marketing URL | https://teeksone.github.io/stretch-desk/ (optional) |
| Copyright | Ask me for the name to use |

**Promotional text**

Sitting all day takes a toll. StrongDesk reminds you to move and guides you through a short routine built for your body, your space and your skill level.

**Description**

StrongDesk is a break timer with a coach built in.

Set how long you want to work. When time's up, StrongDesk walks you through a short guided routine — stretches, strength work, a walk, or a breathing reset — one timed step at a time.

BUILT AROUND YOU
Tell it whether you're stuck in a chair or have room to move, how experienced you are, which areas bother you, and what equipment you have. Every routine is assembled from a library of 258 movements to fit those answers, so no two breaks are the same.

WORKS WHERE YOU ARE
Seated-only routines for when you can't leave your desk. Standing and floor work for when you can.

SEE IT ADD UP
Daily goal, streaks, minutes moved, which parts of your body you've looked after this week, and a quick check-in on how you feel after each break.

COMPARE WITH FRIENDS
Swap a share code with a colleague and see how your weeks stack up. No account needed.

PRIVATE BY DESIGN
No sign-up, no ads, no tracking. Everything stays on your phone.

StrongDesk offers general movement guidance, not medical advice.

**Keywords**

stretch,desk,break,posture,office,timer,mobility,back pain,neck,sitting,exercise,reminder,pomodoro

**Notes for the reviewer**

No login is required. Tap "Break now" on the Timer tab to see a guided routine immediately. "Start" schedules a local notification for the end of the work interval. All data is stored on-device.

## Things that could trip up review

Keep these in mind when I fill in forms, and help me respond if a reviewer raises one:

- **Health claims (guideline 1.4.1).** The app and listing avoid medical claims and include a "not medical advice" line. Don't let me add wording like "clinically proven" or "treats back pain".
- **"It's just a website" (guideline 4.2).** The app is fully bundled, works offline, and uses native notifications, haptics and storage.
- **iPad.** It's iPhone-only, but reviewers may run it on an iPad in iPhone compatibility mode.
- **Screenshot sizes.** Mine are 1320×2868. Check what App Store Connect currently requires for iPhone and tell me if another size is needed.

## Timing

I want this submitted well before Christmas, and I know Apple's review slows down over the holidays. If any step has a waiting period, tell me up front so I can start it early.

Begin by asking me which of the steps I've already completed.
