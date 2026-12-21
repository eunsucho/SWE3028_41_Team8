<img src="docs/images/banner.png" alt="Dupilog, a diary for your scalp" width="100%">

# Dupilog

[한국어](README.ko.md)

![Android](https://img.shields.io/badge/Android-app-3DDC84?logo=android&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-Expo-000020?logo=expo&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-USB_camera_module-7F52FF?logo=kotlin&logoColor=white)
![TensorFlow Lite](https://img.shields.io/badge/TFLite-on--device_AI-FF6F00?logo=tensorflow&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-auth_%C2%B7_storage-3FCF8E?logo=supabase&logoColor=white)

When you switch shampoo, it takes weeks to find out whether it suits you. The top of your head is hard to see in a mirror, and nobody remembers what their scalp looked like a month ago.

Dupilog is an Android app for that. You plug a USB microscope into your phone, take a photo of your scalp, and the app tells you your scalp type, which ingredients and shampoos fit it, and what changed since last time. The photo is analyzed by an AI model on the phone, not on a server.

It was built by Team 8 for SWE3028 Capstone Design Project, 2026. "Dupi" (두피) is Korean for scalp.

**At a glance**

- **On-device AI.** A PVT-v2-b0 model (TFLite, 6.9 MB) grades six symptoms on the phone, not on a server. Mean QWK on our test set: 0.704.
- **USB microscope.** Most phones do not see one as a camera, so the app has its own Kotlin module for it.
- **From score to action.** Eight scalp types, a 25-entry ingredient dictionary and the ingredient lists of 333 shampoos.
- **Change over time.** Every photo is compared with the last one, and you can track a shampoo or a habit from the day you start it.

**Contents:** [Screens](#screens) · [Features](#features) · [Scalp types](#scalp-types) · [Shampoo recommendations](#shampoo-recommendations) · [How the analysis works](#how-the-analysis-works) · [Running it](#running-it) · [Folders](#folders) · [Team](#team)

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

## Features

**Taking a photo**

- The microscope picture is shown live, and you press the shutter yourself. Without a microscope you can use a photo from the album.
- Quick mode takes one place you choose. Full mode takes five: crown, front, left, right and back.
- You note how long ago you washed your hair. From the second time you can also mark drinking, lack of sleep, stress, exercise, hair dye or a perm.

**Reading the result**

- You get a [scalp type](#scalp-types) and a score for each of six symptoms.
- From the second photo, the receipt compares every symptom with last time.
- The detail screen has this photo and the last one, a chart of all six symptoms, the recent trend, and one thing to try next. With five places, it also shows which one needs the most care.
- You can pick the concern closest to yours from a list of 19, such as "my hair is greasy by the afternoon".

**Following the change**

- Start tracking a shampoo, another product or a habit, and the app shows how each symptom has moved since that day.
- Two photos from different dates can be laid over each other and compared with a slider.
- Home has the monthly change and a calendar of the days you took photos.
- The record list points out patterns, for example whether your scalp was oilier on days marked with drinking. It calls this a tendency, not a cause.

**Ingredients and shampoos**

- The ingredient dictionary has 25 entries. You can search by name or filter by symptom. Each entry says what the ingredient does, how strong the evidence is (A, B or C), what to be careful about, and for most of them links to a study.
- Entries are sorted into ingredients to look for, ingredients to ask a pharmacist about, and ingredients to be careful with.
- The app [recommends shampoos](#shampoo-recommendations) for your scalp type and checks the one you use now.

**Keeping and sharing records**

- A one-page summary of your scores, first and latest photos, and what you have tried can be shown to a doctor or a pharmacist.
- Guide pages explain what to ask at a pharmacy and when to see a dermatologist.
- Reminders come weekly, every two weeks or monthly, on the day and time you choose.
- You can delete one record, or all records and photos.

## Scalp types

<img src="docs/images/types.png" alt="Result screens for the eight scalp types: normal, dry, oily, sensitive, seborrheic, dandruff, inflammatory and hair loss" width="820">

The first result screen shows your type. There are eight, and each has its own scene and character.

| On screen | Type | What the photo shows | Ingredients to look for | First thing to try |
| --- | --- | --- | --- | --- |
| 양호 | Normal | No symptom stands out | Salicylic acid, panthenol, niacinamide | Washing habit |
| 건성 | Dry | Fine scaling | Salicylic acid, panthenol, urea | Washing habit |
| 지성 | Oily | Oiliness | Salicylic acid, niacinamide, tea tree | Washing habit |
| 민감성 | Sensitive | Redness | Salicylic acid, panthenol, urea | Washing habit |
| 지루성 | Seborrheic | Oiliness and redness together | Salicylic acid, panthenol, niacinamide | Change shampoo |
| 비듬성 | Dandruff | Dandruff | Piroctone olamine, climbazole, zinc pyrithione, panthenol, tea tree | Change shampoo |
| 염증성 | Inflammatory | Pustules | Panthenol, tea tree | See a dermatologist |
| 탈모성 | Hair loss | Hair loss | Salicylic acid, panthenol, niacinamide | See a dermatologist |

The model does not choose the type. It grades the six symptoms, and the app applies a rule based on the guideline table of the AI Hub scalp dataset. A symptom counts when its expected grade is 0.5 or more. If the symptoms match no row exactly, the app takes the closest one.

The washing habit is to wash in the evening and dry the scalp right away. If any symptom other than hair loss is at the most severe level, the app suggests a dermatologist first, whatever the type. Hair loss is only a reference, because one close-up photo cannot show how much hair has been lost.

## Shampoo recommendations

<table>
  <tr>
    <td width="25%"><img src="docs/images/ingredients.png" alt="Ingredient tab with the ingredients for an oily scalp and the dictionary"></td>
    <td width="25%"><img src="docs/images/shampoos.png" alt="List of shampoos that contain the chosen ingredients"></td>
    <td width="25%"><img src="docs/images/match.png" alt="Result saying the current shampoo fits an oily scalp"></td>
  </tr>
  <tr>
    <td valign="top"><b>Ingredients.</b> The ones that help your type come first, above the dictionary.</td>
    <td valign="top"><b>Shampoos for you.</b> "3/3" means all three chosen ingredients are in it.</td>
    <td valign="top"><b>The shampoo you use now.</b> Checked against your scalp type.</td>
  </tr>
</table>

We collected the full ingredient lists of 333 shampoos.

- **Finding a shampoo.** The ingredients for your type are chosen first, and you can change them. Shampoos that contain more of them come first. If two are equal, the one with fewer ingredients to be careful with comes first.
- **Checking your shampoo.** The app says whether it has ingredients that help your type and whether it has ones that may irritate, such as strong cleansing agents.
- **What it cannot tell.** The app only knows whether an ingredient is in the product, not how much. Products with pharmacy ingredients are left out of the list, and there are no purchase links.

## How the analysis works

<img src="docs/images/architecture.png" alt="USB microscope, the app on the phone, and Supabase" width="820">

1. The model first checks whether the photo shows a scalp. If not, the app suggests taking another one. Photos that are badly out of focus are caught here too.
2. The model grades six symptoms on four levels each. It is a PVT-v2-b0 converted to TFLite (6.9 MB), with a mean QWK of 0.704 over the six symptoms on our test set.
3. The probabilities for the four levels become a score from 40 to 100. Higher is better.
4. The score is compared with the last record. If the grade moved by 0.3 or less (about 6 points), the app says it is about the same, because two photos of the same place never give exactly the same number. The 0.3 is a provisional value.

The formulas are in [screen-metrics.md](docs/screen-metrics.md) (Korean). The app and the server both have to pass the same [test cases](shared/test-cases).

The app is written in React Native with Expo. Most phones do not recognize a USB microscope as a camera, so we wrote a separate [Kotlin module](app/modules/usb-camera) for it, using the open-source UVCAndroid library. Accounts, records and photos are stored in Supabase.

The reasons behind these choices are in the [list of decisions](docs/README.md#decisions), and [CHANGELOG.md](CHANGELOG.md) (Korean) has the changes by date.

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

The default branch is `ui`. The code we used to train the model is in the [model branch](https://github.com/eunsucho/SWE3028_41_Team8/tree/model).

## Team

Team 8: [Cho Eunsu](https://github.com/eunsucho), [Oh Geunwan](https://github.com/skhdsmr), [Im Gyeongtaek](https://github.com/KTaek)

---

Dupilog gives general health information. It does not replace medical diagnosis or treatment.
