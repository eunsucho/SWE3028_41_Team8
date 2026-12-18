<img src="docs/images/banner.png" alt="Dupilog, a diary for your scalp" width="100%">

# Dupilog

[한국어](README.ko.md)

When you switch shampoo, it takes weeks to find out whether it suits you. The top of your head is hard to see in a mirror, and nobody remembers what their scalp looked like a month ago.

Dupilog is an Android app for that. You plug a USB microscope into your phone, take a photo of your scalp, and the app tells you what changed since last time. The photo is analyzed by an AI model on the phone, not on a server.

It was built by Team 8 for SWE3028 Capstone Design Project, 2026. "Dupi" (두피) is Korean for scalp.

## Screens

<table>
  <tr>
    <td width="25%"><img src="docs/images/receipt.gif" alt="The app prints a receipt that compares each symptom with the last photo"></td>
    <td width="25%"><img src="docs/images/home.png" alt="Home screen with scalp type, main symptom and current shampoo"></td>
    <td width="25%"><img src="docs/images/spots.png" alt="Scores for five places shown on a picture of the head"></td>
    <td width="25%"><img src="docs/images/tracking.png" alt="Changes over 22 days with a new shampoo"></td>
  </tr>
  <tr>
    <td valign="top"><b>After a photo.</b> A receipt goes through the six symptoms one by one. Here oiliness improved from 59 to 68.</td>
    <td valign="top"><b>Home.</b> Scalp type, the symptom that stands out most, and the shampoo in use.</td>
    <td valign="top"><b>Five places.</b> Crown, front, left, right and back each get their own score.</td>
    <td valign="top"><b>New shampoo, day 22.</b> How each symptom moved since the switch.</td>
  </tr>
</table>

The records shown are sample data. The black character is the user's "dupelganger". Its hair changes color and shape with the state of the scalp.

The app itself is in Korean. These are the words you will see most:

| On screen | Meaning | | On screen | Meaning |
| --- | --- | --- | --- | --- |
| 기름기 | Oiliness | | 양호 | Good |
| 붉은기 | Redness | | 주의 | Watch |
| 각질 | Fine scaling | | 관리 필요 | Needs care |
| 비듬 | Dandruff | | 집중 관리 | Needs intensive care |
| 뾰루지 | Pustules | | 지난번 | Last time |
| 탈모 | Hair loss | | 오늘 | Today |

## How the analysis works

<img src="docs/images/architecture.png" alt="USB microscope, the app on the phone, and Supabase" width="820">

1. The model first checks whether the photo shows a scalp. If not, the app suggests taking another one. Photos that are badly out of focus are caught here too.
2. The model grades six symptoms on four levels each. It is a PVT-v2-b0 converted to TFLite (6.9 MB), with a mean QWK of 0.704 over the six symptoms on our test set.
3. The probabilities for the four levels become a score from 40 to 100. Higher is better.
4. The score is compared with the last record. If the grade moved by 0.3 or less (about 6 points), the app says it is about the same, because two photos of the same place never give exactly the same number. The 0.3 is a provisional value.

The formulas are in [screen-metrics.md](docs/screen-metrics.md) (Korean). The app and the server both have to pass the same [test cases](shared/test-cases).

The app is written in React Native with Expo. Most phones do not recognize a USB microscope as a camera, so we wrote a separate [Kotlin module](app/modules/usb-camera) for it, using the open-source UVCAndroid library. Accounts, records and photos are stored in Supabase.

## What we changed along the way

**Analysis moved from a server to the phone.** In the first design a model server analyzed the photos. One failed server or bad Wi-Fi connection would have stopped a demo, and we had nowhere to keep a server running. ([ADR 0008](docs/adr/0008-on-device-analysis.md))

**We removed the automatic shutter.** It took the photo as soon as the image was in focus. With the real microscope, that was before people had found the right place. Now the user watches the live view and presses the shutter.

**We dropped the baseline photos.** Starting a new shampoo used to mean taking two photos of the same place on the first day. Once we added five places, that became ten photos. The app now uses the latest record from the week before the switch. ([ADR 0011](docs/adr/0011-one-capture-experiment-as-period.md))

**Analysis worked in development but always failed in the APK.** On Android, the TFLite library opens a model only through a URL, and a file bundled inside an APK does not have one. We now copy the model to the cache first and pass its `file://` address.

The other decisions are listed in English in the [docs guide](docs/README.md#decisions). [CHANGELOG.md](CHANGELOG.md) (Korean) has the changes by date.

## Running it

You need Node.js 24. The app connects to the team's Supabase project without a `.env` file.

```bash
cd app
npm install
npx expo start
```

Scan the QR code with Expo Go to open the app. Expo Go cannot run the microscope or the real model, so the results there are made up. For real analysis, build an APK and install it on an Android phone:

```bash
npx eas-cli@latest build -p android --profile preview
```

This needs an Expo account that has been invited to the project.

The app and the server have separate tests. On Windows:

```bash
cd app && npm test
```

```bash
cd server
py -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m pytest
```

## Folders

| Folder | Contents |
| --- | --- |
| [app](app) | The app. Screens are in `src/app`, calculation rules in `src/domain`, on-device analysis in `src/analysis` |
| [supabase](supabase) | SQL for tables and permissions, and the function that shares a report |
| [server](server) | Reserve model server (FastAPI), not used in normal operation |
| [shared](shared) | API specification and test cases used by both the app and the server |
| [tools](tools) | Scripts for model conversion, product ingredient collection and artwork |
| [docs](docs) | Documents, mostly in Korean. Start with the [docs guide](docs/README.md) |

The default branch is `ui`.

## Team

| Name | Role |
| --- | --- |
| [Cho Eunsu](https://github.com/eunsucho) | Planning, design, app, data |
| [Oh Geunwan](https://github.com/skhdsmr) | AI model |
| [Im Gyeongtaek](https://github.com/KTaek) | AI model |

---

Dupilog gives general health information. It does not replace medical diagnosis or treatment.
