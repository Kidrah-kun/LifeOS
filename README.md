# LifeOS

A React Native planner for tasks, habits, focus sessions and journaling. The everyday workflow runs on the device. Optional integrations add health data, weekly summaries and task extraction from images.

## Try a day in the app

Create a task, start a focus session, then check the dashboard and Stats screen. Reopen the app to check that the task is still there. This workflow needs no AI provider key.

| Feature | Implementation | Data boundary |
| --- | --- | --- |
| Tasks and journal | [Local database](src/api/localDB.ts) | App data lives in AsyncStorage on the device. |
| Focus | [Timer hook](src/hooks/useTimer.ts) and [timer service](src/utils/timerService.ts) | Session timing and notifications run locally. |
| Health | [Health Connect adapter](src/api/healthConnect.ts) | Requires a compatible Android device and user permission. |
| Reviews and image extraction | [Groq client](src/api/groq.ts) | Selected inputs leave the device for inference. Configure a personal API key in the app. |

## Run locally

Install Node.js, npm and the Android Studio or Xcode toolchain for your target platform.

```sh
npm ci
npm run android
```

For iOS, use `npm run ios` on macOS. Use a native Android build for Health Connect. [EAS profiles](eas.json) cover development, preview and production builds.
