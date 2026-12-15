import Constants from "expo-constants";

/**
 * Where is the Flask backend?
 *  - Normally nothing to do: when you run `npx expo start`, Expo tells the app your computer's
 *    Wi-Fi address and we reuse it, so the phone finds the backend on port 5000.
 *  - To force an address, create mobile/.env with:  EXPO_PUBLIC_API_URL=http://192.168.1.20:5000/api
 */
const hostUri = Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost;
const devHost = hostUri ? hostUri.split(":")[0] : "localhost";

export const API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${devHost}:5000/api`;

// Used when someone taps "Share" on a post
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL || "http://localhost:5173";

export const APP_NAME = "FEGGO PROJ";
export const COMPANY_NAME = "FEGGO GLOBAL SERVICES";
