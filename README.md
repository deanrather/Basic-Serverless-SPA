# Zero-Build Serverless SPA (Google Sheets Backend)

A Proof-of-Concept (POC) application demonstrating how to build a fully functional Single Page Application (SPA) without any backend infrastructure (no Node.js, Python, or Go servers).

This project uses **Google Sheets** as a database and **Google Identity Services (GIS)** for authentication, running entirely in the browser using Vanilla JavaScript, HTML, and CSS.

## Key Features

-   **Zero Build Step**: No `npm install`, `webpack`, or bundlers required. Just raw web standards.
-   **Serverless Database**: Reads and writes directly to a user's Google Sheet via the Google Sheets API.
-   **Secure Authentication**: Uses Google OAuth 2.0 (Implicit Grant) to authenticate users securely.
-   **bring-Your-Own-Client-ID**: The app is generic; users provide their own Google Cloud Client ID to connect to their own data.
-   **Session Persistence**: Stays logged in across page reloads using local storage for tokens.

> [!NOTE]
> This project is written in Vanilla JavaScript but uses `// @ts-check` to leverage TypeScript's powerful type-checking capabilities within the IDE, ensuring code reliability without a compile step.

## Credits
Shamelessly Vibecoded with **Gemini 3 Pro** in **Antigravity**.

## Tech Stack

-   **HTML5 / CSS3**: Semantic markup and modern CSS variables.
-   **Vanilla JavaScript (ES6+)**: Core logic without framework overhead.
-   **Google Identity Services (GIS)**: For handling OAuth 2.0 flows.
-   **Google API Client (GAPI)**: For interacting with Google Drive and Sheets APIs.
