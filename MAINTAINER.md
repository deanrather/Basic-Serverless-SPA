# Maintainer Guide

This document outlines how to run, deploy, and configure the application.

## Running Locally

Since this is a zero-build project, you only need a static file server.

### Using Python (Pre-installed on most systems)
```bash
# Run in the project root
python -m http.server 8000
```
Open [http://localhost:8000](http://localhost:8000) in your browser.

### Using VS Code
Install the **Live Server** extension and click "Go Live" in the bottom right corner.

## Deployment

You can deploy this project to any static hosting provider.

### GitHub Pages
1.  Push this repository to GitHub.
2.  Go to **Settings > Pages**.
3.  Select your branch (e.g., `main`) and folder (`/` root).
4.  Save. Your site will be live at `https://<username>.github.io/<repo-name>`.

## Google Cloud Configuration

To make the app work, you need a **Google Cloud Client ID**.

**Detailed step-by-step instructions are built directly into the application.** 
Launch the app (locally or deployed) and verify the "Help" section in the Configuration card for the latest setup guide.

### Key Configuration Requirements
-   **Authorized JavaScript Origins**: Must match your running URL (e.g., `http://localhost:8000` or `https://<username>.github.io`).
-   **Scopes**: The app requires `https://www.googleapis.com/auth/drive.file`.
-   **Test Users**: If your project is in "Testing" mode, you must manually add the email addresses of any users who will sign in.
