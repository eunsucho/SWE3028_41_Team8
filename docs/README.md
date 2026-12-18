# Docs guide

[한국어](README.ko.md)

The documents are written in Korean, the team's working language. This page says what is in each one.

| Document | What it covers |
| --- | --- |
| [setup.md](setup.md) | Setting up Supabase, environment variables and Kakao login |
| [local-dev.md](local-dev.md) | Running the app from a PC and opening it on a phone |
| [architecture.md](architecture.md) | Screen flow, where the code is, how records are compared |
| [screen-metrics.md](screen-metrics.md) | Every formula between the model output and the numbers on screen |
| [model-integration.md](model-integration.md) | What the model takes and returns, and how it is converted and connected |
| [research/ingredients-1125](research/ingredients-1125/README.md) | Evidence behind the ingredient guide |

## Decisions

Each decision has its own record in [adr](adr/README.md). Superseded ones are kept.

| No. | Decision | Status |
| --- | --- | --- |
| [0001](adr/0001-react-native-expo.md) | Build the app with React Native and Expo | In use |
| [0002](adr/0002-supabase-backend.md) | Use Supabase for the backend instead of Firebase | In use |
| [0003](adr/0003-async-analysis-server-writes.md) | Analyze in the background; only the server writes results | Partly replaced by 0008 |
| [0004](adr/0004-camera-expo-camera-first.md) | Start with expo-camera | Phone camera removed in November; the app now uses the USB microscope |
| [0005](adr/0005-demo-backend-mock-analyzer.md) | Build first with a demo backend and a mock analyzer | Demo backend removed |
| [0006](adr/0006-shared-judge-cases.md) | Fix the grading rules with test cases shared by the app and server | In use |
| [0007](adr/0007-experiment-comparison.md) | Compare two baseline photos with the last two under the same conditions | Baseline part replaced by 0011 |
| [0008](adr/0008-on-device-analysis.md) | Run the analysis on the phone and keep the server in reserve | In use |
| [0009](adr/0009-presence-by-expected-value.md) | Count a symptom as present when its expected grade is 0.5 or more | In use |
| 0010 | Take three photos at a time and use the median | On hold, no record |
| [0011](adr/0011-one-capture-experiment-as-period.md) | One way to take a photo; a product trial is just a period of time | In use |
| [0012](adr/0012-tabs-home-record.md) | Remove the separate trial tab | In use; the record tab later became Detail (0015) |
| [0013](adr/0013-first-trial-flow.md) | First use: photo, scalp type, concern, current shampoo, ingredient match | In use |
| [0015](adr/0015-home-detail-tab.md) | Home shows the current state; Detail shows each place | In use |

## Older notes

These describe the project on the day they were written and differ from the current code.

| Document | Written |
| --- | --- |
| [handoff.md](handoff.md) | Mid-November. Building the APK, state of every screen |
| [handoff-salon.md](handoff-salon.md) | November 28. Salon mode |
| [expo-check.md](expo-check.md) | November. Checking screens in Expo Go |
| [usability-test.md](usability-test.md) | First plan for the usability test |
| [copy-review-1129.xlsx](copy-review-1129.xlsx) | November 29. Review of all text in the app |
