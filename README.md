# LifeOS

LifeOS is a React Native and Expo productivity app for tasks, habits, journaling, focus sessions, and reminders. It keeps app data on-device with AsyncStorage. On supported Android devices, it can read health data through Health Connect after the user grants permission.

The Intelligence and Weekly Review screens use Groq for productivity summaries and task or schedule extraction from images. Set up a Groq API key in the app to try those features.

## Run locally

1. Install dependencies with `npm ci`.
2. Run `npm run android` or `npm run ios` with the corresponding native toolchain set up.
3. To try Health Connect, use an Android build on a compatible device and grant access in the Health screen.

The repository contains Expo Application Services build profiles for development, preview, and production.
