import { DOMAIN_BE } from './config.js';
const project_number = "159733287448";
const EXTENSION_SECRET_KEY = "SuperSecretKey_hongHa_321";

const statusDiv = () => document.getElementById("signupStatus");

function getStoredAccessToken() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["access_token"], (result) => {
      resolve(result.access_token);
    });
  });
}

async function initializeSignupPage() {
  const token = await getStoredAccessToken();
  if (!token) {
    statusDiv().innerText = "Please login first to register your teacher account.";
    return;
  }

  document.getElementById("goBackBtn").onclick = () => {
    window.location.href = chrome.runtime.getURL("popup.html");
  };

  document.getElementById("saveBtn").onclick = async () => {
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();
    const gmail = document.getElementById("gmail").value.trim();
    const name = document.getElementById("name").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const dob = document.getElementById("dob").value;
    const address = document.getElementById("address").value.trim();
    const notes = document.getElementById("notes").value.trim();

    if (!username || !password || !gmail || !name || !phone || !dob) {
      statusDiv().innerText =
        "Please fill in all mandatory fields: Username, Password, Gmail, Full name, phone number, and DOB.";
      return;
    }

    const emailRegex = /^[^\s@]+@gmail\.com$/;
    if (!emailRegex.test(gmail)) {
      statusDiv().innerText = "Please enter a valid Gmail address.";
      return;
    }

    if (username.length < 3) {
      statusDiv().innerText = "Username must be at least 3 characters long.";
      return;
    }

    if (password.length < 6) {
      statusDiv().innerText = "Password must be at least 6 characters long.";
      return;
    }

    statusDiv().innerText = "Saving your teacher information...";

    try {
      const response = await fetch(`${DOMAIN_BE}/teacher-signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-api-key": EXTENSION_SECRET_KEY,
        },
        body: JSON.stringify({
          username,
          password,
          gmail,
          name,
          phone,
          dob,
          address,
          notes,
        }),
      });

      if (response.status === 409) {
        statusDiv().innerText =
          "An account already exists for this email. Returning to the extension.";
        setTimeout(() => {
          window.location.href = chrome.runtime.getURL("popup.html");
        }, 1200);
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        statusDiv().innerText =
          data?.error || "Failed to save teacher info. Please try again.";
        return;
      }

      statusDiv().innerText = "Teacher info saved successfully. Redirecting...";
      setTimeout(() => {
        window.location.href = chrome.runtime.getURL("popup.html");
      }, 900);
    } catch (error) {
      console.error("Signup error:", error);
      statusDiv().innerText =
        "Unable to connect to the backend. Please try again later.";
    }
  };
}

document.addEventListener("DOMContentLoaded", initializeSignupPage);
