import axios, { AxiosError, AxiosInstance } from "axios";
import {
  TARGET_ACCESS_TOKEN,
  SOURCE_ACCESS_TOKEN,
  SOURCE_API_BASE_URL,
  TARGET_API_BASE_URL,
} from "./env.config";


// ----------------------------
// Attach Error Handling to Axios Instance
// ----------------------------
const attachErrorHandling = (apiInstance: AxiosInstance) => {
  apiInstance.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      if (error.response) {
        const status = error.response.status;
        const message = error.response.data?.message || error.message;

        switch (status) {
          case 400:
            console.error(`Bad Request (400): ${message}`);
            break;
          case 401:
            console.error(`Unauthorized (401): ${message}`);
            break;
          case 403:
            console.error(`Forbidden (403): ${message}`);
            break;
          case 404:
            console.error(`Not Found (404): ${message}`);
            break;
          case 429:
            console.error(`Too Many Requests (429): ${message}`);
            break;
          case 500:
            console.error(`Internal Server Error (500): ${message}`);
            break;
          case 502:
          case 503:
          case 504:
            console.error(`Server Unavailable (${status}): ${message}`);
            break;
          default:
            console.error(`HTTP Error (${status}): ${message}`);
        }
      } else if (error.request) {
        console.error("Network Error: No response received from server.", error);
      } else {
        console.error("Request Setup Error:", error.message);
      }

      return Promise.reject(error);
    }
  );
};

// ----------------------------
// SOURCE API Instance
// ----------------------------
export const sourceApi = axios.create({
  baseURL: SOURCE_API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${SOURCE_ACCESS_TOKEN}`,
  },
});

attachErrorHandling(sourceApi);

// ----------------------------
// TARGET API Instance (HubSpot)
// ----------------------------
export const targetApi = axios.create({
  baseURL: TARGET_API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${TARGET_ACCESS_TOKEN}`,
  },
});

attachErrorHandling(targetApi);
