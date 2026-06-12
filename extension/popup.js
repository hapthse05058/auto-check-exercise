import { DOMAIN_BE_DEV, DOMAIN_BE, EXTENSION_SECRET_KEY, PROJECT_NUMBER } from "./config.js";

// end create fake data
const project_number = PROJECT_NUMBER;
const statusDiv = () => document.getElementById("status");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// start create fake data
const contentMain = (async () => {
  if (DOMAIN_BE === DOMAIN_BE_DEV) {
    const src = chrome.runtime.getURL("./assets/mockData.js");
    const fakeData = await import(src);
    return fakeData;
  }
})();
const basic_since_01042026 = 'basic_since_01042026';
const basic_before_31032026 = 'basic_before_31032026';
var loginBtn = document.getElementById("loginBtn");
var logoutBtn = document.getElementById("logoutBtn");
var processAllDocs = document.getElementById("processAllDocs");
var container = document.getElementById("container");
var missingTeacherScreen = document.getElementById("missingTeacherScreen");
var addClassScreen = document.getElementById("addClassScreen");
var addStudentsScreen = document.getElementById("addStudentsScreen");
var loginScreen = document.getElementById("loginScreen");
var forgotPasswordScreen = document.getElementById("forgotPasswordScreen");
var menuButton = document.getElementById("menuButton");
var menuOptions = document.getElementById("menuOptions");
var classDropdown = document.getElementById("classDropdown");
var studentClassDropdown = document.getElementById("studentClassDropdown");
var newClassNameInput = document.getElementById("newClassName");
var lessonDropdown = document.getElementById("lessonDropdown");
const PLEASE_LOGIN_MESSAGE = "Please login to use the extension...";
const READY_TO_PROCESS_MESSAGE = "Ready to process...";
const EMPTY_ANSWER = ["→ \n", "", "→", "→ \n\n→ \n", undefined, null];
const IS_CORRECT_ANSWER = "✅ Đúng";
var lessons = [];
let currentLesson;
let classList = [];
let selectedClass;
let classTypes = [];

function handleAfterLogout() {
  statusDiv().innerText = PLEASE_LOGIN_MESSAGE;
  container.style.display = "none";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";
  loginScreen.style.display = "block";
  forgotPasswordScreen.style.display = "none";
  menuButton.style.display = "none";
  menuOptions.classList.add("hidden");
  loginBtn.style.display = "block";
  logoutBtn.style.display = "none";
  sessionStorage.removeItem("teacherInfo");
}

function setTeacherInfoToSessionStorage(teacherInfo) {
  if (!teacherInfo) return;
  sessionStorage.setItem("teacherInfo", JSON.stringify(teacherInfo));
}

function getTeacherInfoFromSessionStorage() {
  const raw = sessionStorage.getItem("teacherInfo");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.warn("Invalid teacherInfo in sessionStorage", error);
    sessionStorage.removeItem("teacherInfo");
    return null;
  }
}

async function loadTeacherInfo() {
  const storedTeacher = getTeacherInfoFromSessionStorage();
  if (storedTeacher && storedTeacher.id) {
    return storedTeacher;
  }

  statusDiv().innerText = "Loading teacher info...";
  const token = await ensureValidToken();
  const response = await fetch(`${DOMAIN_BE}/teacher-info`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-api-key": EXTENSION_SECRET_KEY,
    },
  });
  if (response.status === 403) {
    alert("You're not registed. Please contact admin to use the system.");
    return null;
  }
  if (!response.ok) {
    throw new Error("Failed to fetch teacher info");
  }
  const teacherInfo = await response.json();
  setTeacherInfoToSessionStorage(teacherInfo);
  return teacherInfo;
}

async function handleAfterLogin() {
  loginScreen.style.display = "none";
  statusDiv().innerText = READY_TO_PROCESS_MESSAGE;
  loginBtn.style.display = "none";
  logoutBtn.style.display = "block";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";

  try {
    const teacherInfo = await loadTeacherInfo();
    if (!teacherInfo) {
      showMissingTeacherScreen();
      return;
    }
    await fetchClasses();
    showMainScreen();
  } catch (error) {
    console.error("Post-login error:", error);
    statusDiv().innerText = "Failed to load teacher data. Please login again.";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Initialize global variables or UI
  const status = document.getElementById("status");
  // 2. Load stored data (like your accessToken)
  const data = await chrome.storage.local.get(["access_token"]);
  if (data.access_token) {
    await handleAfterLogin();
  } else {
    handleAfterLogout();
  }

  // Add event listeners for dropdowns
  classDropdown.addEventListener("change", async () => {
    const classId = classDropdown.value;
    if (classId) {
      selectedClass = classList.find((cls) => cls.id === classId);
      lessonDropdown.disabled = true;
      lessonDropdown.innerHTML = '<option value="">Select Lesson</option>';
      await fetchLessons(selectedClass?.classType);
    } else {
      selectedClass = null;
      lessonDropdown.disabled = true;
      lessonDropdown.innerHTML = '<option value="">Select Lesson</option>';
    }
    checkEnableProcessButton();
  });

  lessonDropdown.addEventListener("change", async () => {
    checkEnableProcessButton();
    const classId = classDropdown.value;
    const lessonId = lessonDropdown.value;
    const lessonName = getLessonName(lessonId);

    if (!classId || !lessonId) return;

    const confirmed = window.confirm(`Update current lesson as ${lessonName}?`);
    if (!confirmed) {
      lessonDropdown.value = currentLesson;
      return;
    }

    await updateCurrentLessonForClass(classId, lessonId);
  });

  menuButton.onclick = (event) => {
    event.stopPropagation();
    menuOptions.classList.toggle("hidden");
  };

  document.getElementById("openAddClass").onclick = () => {
    showAddClassScreen();
    menuOptions.classList.add("hidden");
  };

  document.getElementById("openAddStudents").onclick = () => {
    showAddStudentsScreen();
    menuOptions.classList.add("hidden");
  };
  document.getElementById("missingTeacherCancel").onclick = () => {
    handleAfterLogout();
  };

  document.getElementById("missingTeacherNext").onclick = () => {
    window.location.href = chrome.runtime.getURL("signup.html");
  };

  document.getElementById("newClassName").addEventListener("input", () => {
    setNewClassNameError("");
    updateSaveClassBtnState();
  });
  document.getElementById("newClassName").addEventListener("blur", async () => {
    await verifyClassNameField();
    updateSaveClassBtnState();
  });
  document
    .getElementById("newClassType")
    .addEventListener("change", async () => {
      await loadLessonsForNewClass();
      updateSaveClassBtnState();
    });
  document.getElementById("newClassLesson").addEventListener("change", () => {
    updateSaveClassBtnState();
  });

  document.addEventListener("click", (event) => {
    if (!menuOptions.contains(event.target) && event.target !== menuButton) {
      menuOptions.classList.add("hidden");
    }
  });

  document.getElementById("classBackBtn").onclick = () => {
    showMainScreen();
  };

  document.getElementById("backToHomePageBtn").onclick = () => {
    showMainScreen();
  };

  document.getElementById("saveClassBtn").onclick = saveNewClass;

  // Login method switcher
  document.getElementById("googleTab").onclick = () => switchLoginMethod("google");
  document.getElementById("usernameTab").onclick = () => switchLoginMethod("username");

  // Username/Password login
  document.getElementById("usernameLoginBtn").onclick = handleUsernamePasswordLogin;
  document.getElementById("loginPassword").addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleUsernamePasswordLogin();
  });

  // Forgot password
  // document.getElementById("forgotPasswordLink").onclick = (e) => {
  //   e.preventDefault();
  //   showForgotPasswordScreen();
  // };

  document.getElementById("cancelResetBtn").onclick = () => {
    showLoginScreen();
  };

  document.getElementById("sendResetBtn").onclick = handleForgotPassword;
  document.getElementById("resetIdentifier").addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleForgotPassword();
  });

  // Reset password screen event listeners
  const resetPasswordScreen = document.getElementById("resetPasswordScreen");
  if (resetPasswordScreen) {
    document.getElementById("cancelResetPasswordBtn").onclick = () => {
      sessionStorage.removeItem("reset_token");
      sessionStorage.removeItem("reset_token_expires_in");
      showLoginScreen();
    };

    document.getElementById("submitResetPasswordBtn").onclick = handleResetPassword;
    document.getElementById("newPasswordInput").addEventListener("keypress", (e) => {
      if (e.key === "Enter") handleResetPassword();
    });
    document.getElementById("confirmPasswordInput").addEventListener("keypress", (e) => {
      if (e.key === "Enter") handleResetPassword();
    });
  }
});

function showMissingTeacherScreen() {
  statusDiv().innerText =
    "You haven't had info in the system, please create once.";
  container.style.display = "none";
  missingTeacherScreen.style.display = "block";
  loginScreen.style.display = "none";
  forgotPasswordScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";
  menuButton.style.display = "none";
  loginBtn.style.display = "none";
  logoutBtn.style.display = "block";
}

function setNewClassNameError(text) {
  const errorElement = document.getElementById("newClassNameError");
  if (errorElement) {
    errorElement.innerText = text || "";
  }
}

function updateSaveClassBtnState() {
  const btn = document.getElementById("saveClassBtn");
  if (!btn) return;
  const name = document.getElementById("newClassName")?.value.trim();
  const type = document.getElementById("newClassType")?.value;
  const lesson = document.getElementById("newClassLesson")?.value;
  btn.disabled = !(name && type && lesson);
}

async function checkClassNameExists(name) {
  const token = await ensureValidToken();
  const response = await fetch(
    `${DOMAIN_BE}/classes/check-name?name=${encodeURIComponent(name)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-key": EXTENSION_SECRET_KEY,
      },
    },
  );

  if (!response.ok) {
    throw new Error("Failed to verify class name");
  }

  const data = await response.json();
  return data.exists === true;
}

async function verifyClassNameField() {
  const name = document.getElementById("newClassName").value.trim();
  if (!name) {
    setNewClassNameError("");
    return false;
  }

  const localDuplicate = classList.some(
    (cls) => cls.name?.trim().toLowerCase() === name.toLowerCase(),
  );
  if (localDuplicate) {
    setNewClassNameError(
      "This class name is duplicated with another once in the system",
    );
    return false;
  }

  try {
    const exists = await checkClassNameExists(name);
    if (exists) {
      setNewClassNameError(
        "This class name is duplicated with another once in the system",
      );
      return false;
    }
    setNewClassNameError("");
    return true;
  } catch (error) {
    console.error("Error checking class name:", error);
    setNewClassNameError(
      "Unable to verify class name. Please try again later.",
    );
    return false;
  }
}

async function fetchClassTypes() {
  const typeSelect = document.getElementById("newClassType");
  typeSelect.innerHTML = '<option value="">Loading class types...</option>';

  try {
    const token = await ensureValidToken();
    const response = await fetch(`${DOMAIN_BE}/class-types`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-key": EXTENSION_SECRET_KEY,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch class types");
    }

    const responseBody = await response.json();
    const data = Array.isArray(responseBody)
      ? responseBody
      : responseBody.classTypes || responseBody.data || responseBody.items || [];
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error("Invalid class type payload");
    }

    classTypes = data;
    typeSelect.innerHTML = '<option value="">Select class type</option>';
    classTypes.forEach((classType) => {
      const option = document.createElement("option");
      option.value = classType.code;
      option.textContent = classType.name || classType.code || classType.id;
      typeSelect.appendChild(option);
    });
  } catch (error) {
    console.error("Error loading class types:", error);
  }
}


async function loadLessonsForNewClass() {
  const classType = document.getElementById("newClassType").value;
  const lessonSelect = document.getElementById("newClassLesson");
  if (!classType) {
    lessonSelect.innerHTML = '<option value="">Select lesson</option>';
    return;
  }
  lessonSelect.innerHTML = '<option value="">Loading lessons...</option>';

  try {
    const token = await ensureValidToken();
    const response = await fetch(
      `${DOMAIN_BE}/lessons?classType=${encodeURIComponent(classType)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": EXTENSION_SECRET_KEY,
        },
      },
    );

    if (!response.ok) {
      throw new Error("Failed to load lessons");
    }

    const lessonOptions = await response.json();
    if (!Array.isArray(lessonOptions) || lessonOptions.length === 0) {
      lessonSelect.innerHTML = '<option value="">No lessons available</option>';
      return;
    }

    lessonSelect.innerHTML = '<option value="">Select lesson</option>';
    lessonOptions.forEach((lesson) => {
      const option = document.createElement("option");
      option.value = lesson.id;
      option.textContent = lesson.name || lesson.id;
      lessonSelect.appendChild(option);
    });
  } catch (error) {
    console.error("Error loading lessons for new class:", error);
    lessonSelect.innerHTML = '<option value="">Failed to load lessons</option>';
  }
}

export function showMainScreen() {
  container.style.display = "block";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";
  loginScreen.style.display = "none";
  forgotPasswordScreen.style.display = "none";
  menuButton.style.display = "inline-flex";
  loginBtn.style.display = "none";
  logoutBtn.style.display = "block";
  statusDiv().innerText = READY_TO_PROCESS_MESSAGE;
}

async function showAddClassScreen() {
  container.style.display = "none";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "block";
  addStudentsScreen.style.display = "none";
  loginScreen.style.display = "none";
  forgotPasswordScreen.style.display = "none";
  statusDiv().innerText = "Create a new class for your account.";
  await fetchClassTypes();
  document.getElementById("newClassLesson").innerHTML = '<option value="">Select lesson</option>';
  updateSaveClassBtnState();
}

function showAddStudentsScreen() {
  container.style.display = "none";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "block";
  loginScreen.style.display = "none";
  forgotPasswordScreen.style.display = "none";
  statusDiv().innerText = "Add students into an existing class.";
}

async function saveNewClass() {
  const name = document.getElementById("newClassName").value.trim();
  const classType = document.getElementById("newClassType").value;
  const currentLesson = document.getElementById("newClassLesson").value.trim();
  const status = document.getElementById("classStatus");

  if (!name) {
    setNewClassNameError("Class name is required.");
    return;
  }

  const validClassName = await verifyClassNameField();
  if (!validClassName) {
    status.innerText = "Please fix the class name before saving.";
    return;
  }

  status.innerText = "Saving class...";
  try {
    const token = await ensureValidToken();
    const response = await fetch(`${DOMAIN_BE}/classes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-api-key": EXTENSION_SECRET_KEY,
      },
      body: JSON.stringify({
        name,
        classType,
        currentLesson,
        teacherId: getTeacherInfoFromSessionStorage()?.id,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      status.innerText = errorData?.error || "Failed to create class.";
      return;
    }

    status.innerText = "Class created successfully.";
    await fetchClasses();
    showMainScreen();
  } catch (error) {
    console.error("Error creating class:", error);
    status.innerText = "Unable to create class. Please try again.";
  }
}


export async function ensureValidToken() {
  const result = await new Promise((resolve) => {
    chrome.storage.local.get(["access_token", "expiry_date"], resolve);
  });

  const now = Date.now();
  // Nếu token còn hạn trên 5 phút, dùng tiếp
  if (
    result.access_token &&
    result.expiry_date &&
    result.expiry_date - now > 300000
  ) {
    return result.access_token;
  }

  // Nếu token hết hạn, thử refresh ngầm
  try {
    return await refreshSilentToken();
  } catch (err) {
    console.warn("Silent refresh failed:", err);
    // QUAN TRỌNG: Thông báo cho user biết cần login thủ công
    statusDiv().innerText =
      "Session expired. Please click 'Login' to continue.";
    handleAfterLogout();
    throw new Error("RE-AUTH_NEEDED");
  }
}

/**
 * Returns a token valid for the Google Docs API (docs.googleapis.com).
 *
 * - Google OAuth login: no separate Google token is stored, so the backend
 *   `access_token` IS a real Google token — fall back to ensureValidToken().
 * - Username/password login: a `google_access_token` (service account) is
 *   stored separately. Use it while valid; re-mint via /auth/google-token when
 *   it expires. The JWT `access_token` must NOT be sent to Google (it 401s).
 */
export async function ensureValidGoogleToken() {
  const result = await new Promise((resolve) => {
    chrome.storage.local.get(
      ["google_access_token", "google_token_expiry"],
      resolve,
    );
  });

  // No separate Google token => Google-login user; access_token works for Docs.
  if (!result.google_access_token) {
    return await ensureValidToken();
  }

  const now = Date.now();
  // Reuse while it has more than 2 minutes left.
  if (result.google_token_expiry && result.google_token_expiry - now > 120000) {
    return result.google_access_token;
  }

  // Expired/near expiry: mint a fresh one from the backend using our JWT.
  const backendToken = await ensureValidToken();
  const response = await fetch(`${DOMAIN_BE}/auth/google-token`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${backendToken}`,
      "x-api-key": EXTENSION_SECRET_KEY,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to refresh Google access token for Docs API");
  }

  const data = await response.json();
  await chrome.storage.local.set({
    google_access_token: data.google_access_token,
    google_token_expiry: Date.now() + (data.expires_in || 3600) * 1000,
  });
  return data.google_access_token;
}

/**
 * True when the current session uses the service-account Google token
 * (username/password login). In that case the Docs API must NOT receive the
 * `x-goog-user-project` header — the service account lacks serviceusage on that
 * project, which causes a 403 on writes. Gmail-login tokens keep the header.
 */
async function isServiceAccountGoogleToken() {
  const result = await new Promise((resolve) => {
    chrome.storage.local.get(["google_access_token"], resolve);
  });
  return !!result.google_access_token;
}

async function refreshSilentToken() {
  const result = await new Promise((resolve) => {
    chrome.storage.local.get(
      ["refresh_token", "refresh_token_expires_date"],
      resolve,
    );
  });
  
  // Make these functions globally available for addNewStudents.js
  window.ensureValidToken = ensureValidToken;
  window.ensureValidGoogleToken = ensureValidGoogleToken;
  window.fetchClasses = fetchClasses;
  window.showMainScreen = showMainScreen;
  window.DOMAIN_BE = DOMAIN_BE;
  window.EXTENSION_SECRET_KEY = EXTENSION_SECRET_KEY;

  if (
    !result.refresh_token ||
    result.refresh_token_expires_date - Date.now() <= 0
  ) {
    handleAfterLogout();
    statusDiv().innerText = "No refresh token available. Please login again.";
    throw new Error("No refresh token available. Please login again.");
  }
  try {
    const response = await fetch(`${DOMAIN_BE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: result.refresh_token }),
    });

    if (!response.ok) {
      handleAfterLogout();
      statusDiv().innerText = "Failed to refresh token. Please login again.";
      throw new Error("Failed to refresh token");
    }

    const data = await response.json();

    // Cập nhật Access Token mới vào storage
    await chrome.storage.local.set({
      access_token: data.access_token,
      expiry_date: data.expiry_date,
      refresh_token: data.refresh_token,
      refresh_token_expires_date: data.refresh_token_expires_date,
      // Refresh the Google Docs token too (present for username/password login).
      ...(data.google_access_token
        ? {
            google_access_token: data.google_access_token,
            google_token_expiry: Date.now() + 3600 * 1000,
          }
        : {}),
    });

    await handleAfterLogin();
    return data.access_token;
  } catch (error) {
    console.error("Refresh error:", error);
    handleAfterLogout();
    statusDiv().innerText = "Error refreshing token. Please login again.";
    throw error;
  }
}

async function fetchClasses() {
  try {
    const token = await ensureValidToken();
    let teacherInfo = getTeacherInfoFromSessionStorage();
    if (!teacherInfo || !teacherInfo.id) {
      teacherInfo = await loadTeacherInfo();
    }
    if (!teacherInfo || !teacherInfo.id) {
      throw new Error("Teacher information is missing.");
    }

    const response = await fetch(
      `${DOMAIN_BE}/classes?teacherId=${encodeURIComponent(teacherInfo.id)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": EXTENSION_SECRET_KEY,
        },
      },
    );
    if (!response.ok) throw new Error("Failed to fetch classes");
    classList = await response.json();
    if (classList.length === 0) {
      alert(
        "No classes found for your account. Please create a class in the system first.",
      );
    }
    populateClassDropdown(classList);
    populateStudentClassDropdown(classList);
  } catch (error) {
    console.error("Error fetching classes:", error);
    statusDiv().innerText = "Failed to load classes.";
  }
}

function populateClassDropdown(classes) {
  classDropdown.innerHTML = '<option value="">Select Class</option>';
  classes.forEach((cls) => {
    const option = document.createElement("option");
    option.value = cls.id;
    option.textContent = cls.name;
    classDropdown.appendChild(option);
  });
}

function populateStudentClassDropdown(classes) {
  if (!studentClassDropdown) return;
  studentClassDropdown.innerHTML = '<option value="">Select a class</option>';
  classes.forEach((cls) => {
    const option = document.createElement("option");
    option.value = cls.id;
    option.textContent = cls.name;
    studentClassDropdown.appendChild(option);
  });
}

async function fetchLessons(classType) {
  try {
    const token = await ensureValidToken();
    const response = await fetch(
      `${DOMAIN_BE}/lessons?classType=${encodeURIComponent(classType)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": EXTENSION_SECRET_KEY,
        },
      },
    );
    if (!response.ok) throw new Error("Failed to fetch lessons");
    lessons = await response.json();
    populateLessonDropdown(lessons);

    const classId = selectedClass?.id;
    currentLesson = classId ? await fetchCurrentLesson(classId) : null;
    if (
      currentLesson &&
      lessons.some((lesson) => lesson.id === currentLesson)
    ) {
      lessonDropdown.value = currentLesson;
    }
    checkEnableProcessButton();
  } catch (error) {
    console.error("Error fetching lessons:", error);
    statusDiv().innerText = "Failed to load lessons.";
  }
}

async function fetchCurrentLesson(classId) {
  try {
    const token = await ensureValidToken();
    const response = await fetch(
      `${DOMAIN_BE}/current-lesson?classId=${classId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": EXTENSION_SECRET_KEY,
        },
      },
    );
    if (!response.ok) {
      console.warn(
        "No current lesson available or failed to fetch current lesson",
      );
      return null;
    }
    const data = await response.json();
    return data.currentLesson || null;
  } catch (error) {
    console.error("Error fetching current lesson:", error);
    return null;
  }
}

async function updateCurrentLessonForClass(classId, lessonId) {
  if (!classId || !lessonId) return false;
  try {
    const token = await ensureValidToken();
    const response = await fetch(`${DOMAIN_BE}/classes/current-lesson`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-key": EXTENSION_SECRET_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ classId, currentLesson: lessonId }),
    });
    if (!response.ok) {
      const errorBody = await response.text();
      console.error(
        "Failed to update current lesson:",
        response.status,
        errorBody,
      );
      return false;
    }
    currentLesson = lessonId;
    return true;
  } catch (error) {
    console.error("Error updating current lesson:", error);
    return false;
  }
}

function getLessonName(lessonId) {
  return lessons.find((item) => item.id === lessonId)?.name;
}

async function fetchStudents(classId) {
  try {
    const token = await ensureValidToken();
    const response = await fetch(`${DOMAIN_BE}/students?classId=${classId}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-key": EXTENSION_SECRET_KEY,
      },
    });
    if (!response.ok) throw new Error("Failed to fetch students");
    const students = await response.json();
    const links = [];
    students.forEach((student) => {
      const match = student.ggDocLink.match(/\/document\/d\/([a-zA-Z0-9-_]+)/);
      if (match) {
        links.push({ docId: match[1], tabId: "t.0" });
      }
    });
    return links;
  } catch (error) {
    console.error("Error fetching students:", error);
    throw error;
  }
}

function populateLessonDropdown(lessons) {
  lessonDropdown.innerHTML = '<option value="">Select Lesson</option>';
  lessons.forEach((lesson) => {
    const option = document.createElement("option");
    option.value = lesson.id;
    option.textContent = lesson.name;
    lessonDropdown.appendChild(option);
  });
  lessonDropdown.disabled = false;
}

function checkEnableProcessButton() {
  const classSelected = classDropdown.value;
  const lessonSelected = lessonDropdown.value;
  processAllDocs.disabled = !(classSelected && lessonSelected);
}

//Get content by doc id and tab id
async function processDocs() {
  let docLinksInput = document.getElementById("docLinks").value.trim();
  let links = [];
  if (docLinksInput) {
    links = parseDocLinks(docLinksInput);
  } else {
    links = await fetchStudents(classDropdown.value);
  }
  if (!links.length) {
    processAllDocs.disabled = false;
    alert("No student documents found for this class.");
    return;
  }

  let accessToken;

  let tableIndex = [];
  let studentsExerciseList = [];
  for (const student of links) {
    statusDiv().innerText = `Processing Doc: ${student.docId}...`;
    try {
      // Trước mỗi lần gọi API lớn, nên check lại token nếu list docs quá dài
      // Google Docs API needs a REAL Google token, not the backend JWT.
      accessToken = await ensureValidGoogleToken();

      const doc = await getTabContent(student.docId, accessToken);
      if (!doc) continue;
      student.exercise = doc;
      student.tabId = doc.tabProperties.tabId;
      if (!tableIndex.length) tableIndex = getTableIndexOfExercise(doc.tabProperties.title);
      let quesAndAnsArr = getQesAndAnsFromPartIVOfTheTargetTab(doc, tableIndex);
      if (quesAndAnsArr && quesAndAnsArr.length > 0) {
        studentsExerciseList.push({
          quesAndAnsArr: quesAndAnsArr,
          student: student,
        });
      }
    } catch (err) {
      console.error(err);
      statusDiv().innerText = `Failed ${student.docId}: ${err.message}`;
    }
  }
  if (studentsExerciseList.length) {
    statusDiv().innerText = `Finished fetching content from all docs. Starting auto-check...`;
  }

  autoCheckExercises(studentsExerciseList);
}

function getTablesWhichContainStudentExercise(targetTab) {
  const tableIndex = getTableIndexOfExercise(targetTab.tabProperties.title);
  if (!tableIndex) return;
  let exercisePart4 = [];
  tableIndex.forEach((index) => {
    exercisePart4.push(
      ...(targetTab.documentTab.body?.content || []).flatMap(
        (block) => block.table || [],
      )[index].tableRows
    );
  });
  return exercisePart4;
}

async function autoCheckExercises(studentsExerciseList) {
  if (!studentsExerciseList.length) return;

  const CONCURRENCY_LIMIT = 5;
  const chunks = chunkArray(studentsExerciseList, CONCURRENCY_LIMIT);

  try {
    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(async (stuExercise, index) => {
          await sleep(index * 25000);

          // Refresh token trước khi viết file vì quá trình chờ AI có thể rất lâu (25s * index)
          const currentToken = await ensureValidToken();

          const { quesAndAnsArr, student } = stuExercise;
          if (wasExerciseReviewedByAI(student.exercise)) {
            // alert(`Some student's exercise in your class have been checked!`)
            statusDiv().innerText += `\n This exercise has been checked: ${student.docId}. Skip checking it again...`;
          } else {
              try {
                const gradeResponse = await fetch(`${DOMAIN_BE}/grade`, {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${currentToken}`,
                    "Content-Type": "application/json",
                    "x-api-key": EXTENSION_SECRET_KEY,
                  },
                  body: JSON.stringify({ items: quesAndAnsArr }),
                });

                const result = await gradeResponse.json();
                // const result = await contentMain.then((module) => module.fakeApiResponse);//fake data
                if (result.assistantText) {
                  // Writing to the doc needs a REAL Google token, not the JWT.
                  const googleToken = await ensureValidGoogleToken();
                  await writeToGGDocFile(
                    result.assistantText,
                    student,
                    googleToken,
                  );
                }
              } catch(err) {
                console.log(err)
              }
          }
        }),
      );
      statusDiv().innerText += `\n Complete handling ${chunk.length} doc, continue...`;
    }
    // Play success sound todo
    const soundUrl = chrome.runtime.getURL("assets/successful_sound.mp3");
    const sound = new Audio(soundUrl);
    await sound.play().catch((err) => console.error("Error playing sound:", err));
    processAllDocs.disabled = false;
  } catch (err) {
    console.error("AutoCheck Error:", err);
  }
  // alert(`Đã chấm bài xong, bạn hãy review lại kết quả nhé!`);
  statusDiv().innerText += `\n Processing complete!\nGrading student's exercises completed! You can review the result!!`;
}

// Username/Password Login Functions
function switchLoginMethod(method) {
  const googleForm = document.getElementById("googleLoginForm");
  const usernameForm = document.getElementById("usernameLoginForm");
  const googleTab = document.getElementById("googleTab");
  const usernameTab = document.getElementById("usernameTab");

  if (method === "google") {
    googleForm.classList.remove("hidden");
    usernameForm.classList.add("hidden");
    googleTab.classList.add("active");
    usernameTab.classList.remove("active");
  } else {
    googleForm.classList.add("hidden");
    usernameForm.classList.remove("hidden");
    googleTab.classList.remove("active");
    usernameTab.classList.add("active");
  }
}

async function handleUsernamePasswordLogin() {
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value.trim();
  const statusElement = document.getElementById("usernameLoginStatus");

  if (!username || !password) {
    statusElement.innerText = "Please enter both username and password.";
    statusElement.style.color = "red";
    return;
  }

  statusElement.innerText = "Logging in...";
  statusElement.style.color = "black";

  try {
    const response = await fetch(`${DOMAIN_BE}/auth/username-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": EXTENSION_SECRET_KEY,
      },
      body: JSON.stringify({ username, password }),
    });

    if (response.status === 401) {
      statusElement.innerText = "Invalid username or password.";
      statusElement.style.color = "red";
      return;
    }

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      statusElement.innerText = data?.error || "Login failed. Please try again.";
      statusElement.style.color = "red";
      return;
    }

    const data = await response.json();
    await chrome.storage.local.set({
      access_token: data.access_token,
      expiry_date: Date.now() + (data.expires_in || 3600) * 1000,
      refresh_token: data.refresh_token || null,
      refresh_token_expires_date: data.refresh_token_expires_date || null,
      // Real Google token (service account) for the Google Docs API.
      // `access_token` above is a JWT valid for THIS backend only.
      google_access_token: data.google_access_token || null,
      google_token_expiry: data.google_access_token
        ? Date.now() + (data.expires_in || 3600) * 1000
        : null,
    });

    statusElement.innerText = "Login successful. Loading...";
    statusElement.style.color = "green";
    await sleep(500);
    await handleAfterLogin();
  } catch (error) {
    console.error("Login error:", error);
    statusElement.innerText = "Error connecting to server. Please try again.";
    statusElement.style.color = "red";
  }
}

async function handleForgotPassword() {
  const identifier = document.getElementById("resetIdentifier").value.trim();
  const statusElement = document.getElementById("resetStatus");

  if (!identifier) {
    statusElement.innerText = "Please enter your username or email.";
    statusElement.style.color = "red";
    return;
  }

  statusElement.innerText = "Sending reset link...";
  statusElement.style.color = "black";

  try {
    const response = await fetch(`${DOMAIN_BE}/auth/forgot-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": EXTENSION_SECRET_KEY,
      },
      body: JSON.stringify({ identifier }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      statusElement.innerText = data?.error || "Failed to send reset link.";
      statusElement.style.color = "red";
      return;
    }

    const data = await response.json();
    
    // Store the reset token for use in the next step
    if (data.reset_token) {
      sessionStorage.setItem("reset_token", data.reset_token);
      sessionStorage.setItem("reset_token_expires_in", data.reset_token_expires_in);
      
      statusElement.innerText = "Reset link sent! Proceed to set your new password.";
      statusElement.style.color = "green";
      await sleep(1000);
      showResetPasswordScreen();
    } else {
      statusElement.innerText = data.message || "Reset request processed.";
      statusElement.style.color = "green";
      await sleep(2000);
      showLoginScreen();
    }
  } catch (error) {
    console.error("Forgot password error:", error);
    statusElement.innerText = "Error connecting to server. Please try again.";
    statusElement.style.color = "red";
  }
}

async function handleResetPassword() {
  const newPassword = document.getElementById("newPasswordInput").value.trim();
  const confirmPassword = document.getElementById("confirmPasswordInput").value.trim();
  const statusElement = document.getElementById("resetPasswordStatus");

  if (!newPassword || !confirmPassword) {
    statusElement.innerText = "Please enter and confirm your new password.";
    statusElement.style.color = "red";
    return;
  }

  if (newPassword.length < 6) {
    statusElement.innerText = "Password must be at least 6 characters long.";
    statusElement.style.color = "red";
    return;
  }

  if (newPassword !== confirmPassword) {
    statusElement.innerText = "Passwords do not match. Please try again.";
    statusElement.style.color = "red";
    return;
  }

  statusElement.innerText = "Resetting password...";
  statusElement.style.color = "black";

  try {
    const reset_token = sessionStorage.getItem("reset_token");
    if (!reset_token) {
      statusElement.innerText = "Reset token not found. Please start over.";
      statusElement.style.color = "red";
      return;
    }

    const response = await fetch(`${DOMAIN_BE}/auth/reset-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": EXTENSION_SECRET_KEY,
      },
      body: JSON.stringify({ reset_token, new_password: newPassword }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      statusElement.innerText = data?.error || "Failed to reset password.";
      statusElement.style.color = "red";
      return;
    }

    statusElement.innerText = "Password reset successfully! Redirecting to login...";
    statusElement.style.color = "green";
    
    // Clear the reset token
    sessionStorage.removeItem("reset_token");
    sessionStorage.removeItem("reset_token_expires_in");
    
    await sleep(2000);
    showLoginScreen();
  } catch (error) {
    console.error("Reset password error:", error);
    statusElement.innerText = "Error connecting to server. Please try again.";
    statusElement.style.color = "red";
  }
}

function showForgotPasswordScreen() {
  container.style.display = "none";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";
  loginScreen.style.display = "none";
  forgotPasswordScreen.style.display = "block";
  menuButton.style.display = "none";
  loginBtn.style.display = "none";
  logoutBtn.style.display = "none";
  statusDiv().innerText = "Reset your password";
  // Clear any previous input
  document.getElementById("resetIdentifier").value = "";
  document.getElementById("resetStatus").innerText = "";
}

function showResetPasswordScreen() {
  container.style.display = "none";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";
  loginScreen.style.display = "none";
  forgotPasswordScreen.style.display = "none";
  const resetPasswordScreen = document.getElementById("resetPasswordScreen");
  if (resetPasswordScreen) {
    resetPasswordScreen.style.display = "block";
  }
  menuButton.style.display = "none";
  loginBtn.style.display = "none";
  logoutBtn.style.display = "none";
  statusDiv().innerText = "Enter your new password";
  // Clear any previous input
  document.getElementById("newPasswordInput").value = "";
  document.getElementById("confirmPasswordInput").value = "";
  document.getElementById("resetPasswordStatus").innerText = "";
}

function showLoginScreen() {
  container.style.display = "none";
  missingTeacherScreen.style.display = "none";
  addClassScreen.style.display = "none";
  addStudentsScreen.style.display = "none";
  loginScreen.style.display = "block";
  forgotPasswordScreen.style.display = "none";
  menuButton.style.display = "none";
  loginBtn.style.display = "block";
  logoutBtn.style.display = "none";
  statusDiv().innerText = "Choose a login method";
}

document.getElementById("loginBtn").onclick = () => {
  const status = statusDiv();
  status.innerText = "Logging in...";

  const manifest = chrome.runtime.getManifest();
  const clientId = manifest.oauth2.client_id;
  const scopes = manifest.oauth2.scopes;
  const redirectUri = chrome.identity.getRedirectURL();

  // Trong popup.js - Hàm Login
  const authUrl =
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(clientId)}&` +
    `response_type=code&` + // Chuyển thành 'code' thay vì 'token'
    `redirect_uri=${encodeURIComponent(redirectUri)}&` +
    `scope=${encodeURIComponent(scopes.join(" "))}&` +
    `prompt=consent&` +
    `access_type=offline&` + // BẮT BUỘC để lấy Refresh Token
    `include_granted_scopes=true`;

  chrome.identity.launchWebAuthFlow(
    { url: authUrl, interactive: true },
    async (redirectUrl) => {
      const url = new URL(redirectUrl);
      const code = url.searchParams.get("code"); // Lấy 'code' từ query string

      if (code) {
        // Gửi code này lên Backend của bạn để xử lý đổi Token
        const response = await fetch(`${DOMAIN_BE}/auth/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const tokens = await response.json();

        // Lưu Access Token và Refresh Token vào storage
        await chrome.storage.local.set({
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token, // Lưu Refresh Token ở đây
          refresh_token_expires_date: tokens.refresh_token_expires_date, // Lưu thời gian hết hạn của Refresh Token
          expiry_date: tokens.expiry_date,
        });
        await handleAfterLogin();
        status.innerText = READY_TO_PROCESS_MESSAGE;
      }
    },
  );
};


// }

/**
 * Fetches text content from a specific tab in a Google Doc using the REST API.
 * @param {string} docId - The ID of the Google Document.
 * @param {string} tabId - The ID of the specific tab.
 * @param {string} accessToken - Your OAuth2 access token.
 */
async function getTabContent(docId, accessToken) {
  const url = `https://docs.googleapis.com/v1/documents/${docId}?includeTabsContent=true`;
  const tabTitle = getLessonName(lessonDropdown.value);
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    // 1. Find the tab recursively
    const targetTab = findTabByTitle(data.tabs, tabTitle);
    if (!targetTab || !targetTab.documentTab) {
      statusDiv().innerText += `\n Tab with title ${tabTitle} not found in document ${docId}.`;
      throw new Error(`Tab with title ${tabTitle} not found in this document.`);
    }

    // 2. Parse and return the text

    return targetTab;
  } catch (error) {
    console.error("Error fetching document:", error);
  }
}

// Helper functions (same logic as before)
function findTabByTitle(tabs, title) {
  for (const tab of tabs) {
    if (tab.tabProperties.title === title) return tab;
    if (tab.childTabs) {
      const found = findTabByTitle(tab.childTabs, title);
      if (found) return found;
    }
  }
  return null;
}
const chunkArray = (array, size) => {
  const result = [];
  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size));
  }
  return result;
};

document.getElementById("processAllDocs").addEventListener("click", (e) => {
  // Add this explicit safety guard at the very top
  if (e.currentTarget.disabled) {
    return; 
  }
  processDocs();
  // Your processing logic here...
});

document.getElementById("logoutBtn").onclick = () => {
  const keysToClear = ["access_token", "google_access_token", "google_token_expiry"];
  chrome.identity.getAuthToken({ interactive: false }, (token) => {
    if (token) {
      chrome.identity.removeCachedAuthToken({ token }, () => {
        chrome.storage.local.remove(keysToClear, () => {
          statusDiv().innerText = PLEASE_LOGIN_MESSAGE;
        });
      });
    } else {
      chrome.storage.local.remove(keysToClear, () => {
        statusDiv().innerText = PLEASE_LOGIN_MESSAGE;
      });
    }
    handleAfterLogout();
  });
};

//Last index is index of the table which contains overall feedback
const TAB_NAME_LIST = [
  { tableIndex: [5, 6], tabName: "BUỔI 02" },
  { tableIndex: [5, 6], tabName: "BUỔI 03" },
  { tableIndex: [5, 6, 7, 8, 9], tabName: "BUỔI 04" },
  { tableIndex: [5, 6, 7, 8], tabName: "BUỔI 05" },
  { tableIndex: [7, 8, 9, 10], tabName: "BUỔI 09" },
  { tableIndex: [7, 8], tabName: "BUỔI 10" },
  { tableIndex: [7, 8], tabName: "BUỔI 11" },
  { tableIndex: [7, 8], tabName: "BUỔI 12" },
  { tableIndex: [7, 8], tabName: "BUỔI 13" },
  { tableIndex: [7, 8], tabName: "BUỔI 14" },
  { tableIndex: [7, 8], tabName: "BUỔI 15" },
  { tableIndex: [7, 8], tabName: "BUỔI 16" },
  { tableIndex: [7, 8], tabName: "BUỔI 17" },
  { tableIndex: [7, 8], tabName: "BUỔI 18" },
  { tableIndex: [7, 8], tabName: "BUỔI 21" },
  { tableIndex: [7, 8], tabName: "BUỔI 22" },
  { tableIndex: [7, 8], tabName: "BUỔI 23" },
];

const TAB_NAME_LIST_FOR_BASIC_CLASS_BEFORE_31032026 = [
  { tableIndex: [4, 5], tabName: "BUỔI 02" },
  { tableIndex: [4], tabName: "BUỔI 03" },
  { tableIndex: [3, 4, 5, 6, 7, 8], tabName: "BUỔI 04" },
  { tableIndex: [4, 5, 6, 7, 8], tabName: "BUỔI 05" },
  { tableIndex: [6, 7, 8, 9], tabName: "BUỔI 09" },
  { tableIndex: [6, 7], tabName: "BUỔI 10" },
  { tableIndex: [6, 7], tabName: "BUỔI 11" },
  { tableIndex: [6, 7], tabName: "BUỔI 12" },
  { tableIndex: [6, 7], tabName: "BUỔI 13" },
  { tableIndex: [6, 7], tabName: "BUỔI 14" },
  { tableIndex: [6, 7], tabName: "BUỔI 15" },
  { tableIndex: [6, 7], tabName: "BUỔI 16" },
  { tableIndex: [6, 7], tabName: "BUỔI 17" },
  { tableIndex: [6], tabName: "BUỔI 18" },
  { tableIndex: [6], tabName: "BUỔI 21" },
  { tableIndex: [6], tabName: "BUỔI 22" },
  { tableIndex: [6], tabName: "BUỔI 23" },
];

function getTableIndexOfExercise(tabName) {
  let foundTab;
  if (selectedClass.classType === basic_since_01042026) {
    foundTab = TAB_NAME_LIST.find((item) => tabName.includes(item.tabName));
  } else if (selectedClass.classType === basic_before_31032026) {
    foundTab = TAB_NAME_LIST_FOR_BASIC_CLASS_BEFORE_31032026.find((item) => tabName.includes(item.tabName));
  }
  return foundTab ? foundTab.tableIndex : null;
}

function getQuesAndAnsForLesson23(exercisePart4) {
  let quesAndAnsArrPartIV = [];
  for (let i = 0; i < exercisePart4.length; i++) {
    if (![0, 1].includes(i)) {
      let item = exercisePart4[i];
      let qna = item.tableCells[0].content.map(
        (item) => item.paragraph.elements[0].textRun,
      );

      if (qna.length < 3) {
        let qnaObj = getNormalSentence(qna);
        if (qnaObj?.question && qnaObj?.answer) {
          quesAndAnsArrPartIV.push(qnaObj);
          qnaObj = {};
        }
      } else if (qna.length === 3) {
        qna = qna.map((item) => item.content);
        let ques = [qna[0], qna[1]].join("");
        let ans = qna[2];
        let qnaObj = { question: ques, answer: ans };
        if (qnaObj?.question && qnaObj?.answer) {
          quesAndAnsArrPartIV.push(qnaObj);
          qnaObj = {};
        }
      }
    }
  }

  return quesAndAnsArrPartIV;
}

//Hanlde special lesson: Buổi 15, 16, 17. Excercise part III contain complex senctence
function getQuesAndAnsForSpecialLesson(exercisePart4) {
  let quesAndAnsArrPartIV = [];
  for (let i = 0; i < exercisePart4.length; i++) {
    if (![0, 1].includes(i)) {
      let item = exercisePart4[i];
      let qna = item.tableCells[0].content.map(
        (item) => item.paragraph.elements[0].textRun,
      );
      if (qna.length < 4) {
        let qnaObj = getNormalSentence(qna);
        if (qnaObj?.question && qnaObj?.answer) {
          quesAndAnsArrPartIV.push(qnaObj);
          qnaObj = {};
        }
      } else {
        qna = item.tableCells[0].content.map((item) => {
          if (item.paragraph.elements.length === 1) {
            return item.paragraph.elements[0].textRun.content;
          }
          let content = item.paragraph.elements
            .map((item) => item.textRun?.content)
            .join("");
          return content;
        });
        let qnaObj = getComplexSentence(qna);
        if (qnaObj?.question && qnaObj?.answer) {
          quesAndAnsArrPartIV.push(qnaObj);
          qnaObj = {};
        }
      }
    }
  }

  return quesAndAnsArrPartIV;
}

function getNormalSentence(qna) {
  let qnaObj = {};
  for (let j = 0; j < qna.length; j++) {
    let qnaChild = qna[j].content;
    let question = startsWithNumberDot(qnaChild) ? qnaChild : null;
    let answer = startsWithArrow(qnaChild) ? qnaChild : null;
    if (question) {
      qnaObj.question = question;
    }
    if (answer) {
      qnaObj.answer = answer;
    }
  }
  if (qnaObj.question) return qnaObj;
}

function getComplexSentence(qna) {
  let qnaObj = { question: "", answer: "" };
  for (let j = 0; j < qna.length; j++) {
    let qnaChild = qna[j];
    if (startsWithNumberDot(qnaChild)) {
      qnaObj.question = qnaChild;
    } else if (startsWithArrow(qnaChild)) {
      if (!qnaObj.answer) {
        qnaObj.answer = qnaChild;
      } else {
        qnaObj.answer += "\n" + qnaChild;
      }
    } else {
      if (qnaObj.question) {
        qnaObj.question += "\n" + qnaChild;
      }
    }
  }
  return qnaObj;
}

function getQuesAndAnsForNormalLession(exercisePart4) {
  let quesAndAnsArrPartIV = [];
  for (let i = 0; i < exercisePart4.length; i++) {
    if (![0, 1].includes(i)) {
      let item = exercisePart4[i];
      let qna = item.tableCells[0].content.map((i) => i.paragraph?.elements);
      let qnaObj = {};
      for (let j = 0; j < qna.length; j++) {
        let qnaChild = qna[j];
        if (qnaChild.length > 0) {
          let question = qnaChild.find((qa) =>
            startsWithNumberDot(qa.textRun.content),
          );
          if (question) {
            qnaObj.question = question.textRun.content;
            continue;
          }
          let answer = qnaChild.find((qa) =>
            startsWithArrow(qa.textRun.content),
          );
          if (answer) {
            qnaObj.answer = qnaChild.map((ans) => ans.textRun.content).join("");
          }
          if (qnaObj?.question && qnaObj?.answer) {
            quesAndAnsArrPartIV.push(qnaObj);
            qnaObj = {};
          }
        }
      }
    }
  }
  //Check if student did exercisets in part IV or not
  if (quesAndAnsArrPartIV.some((qna) => !!qna.answer)) {
    return quesAndAnsArrPartIV;
  }

  return [];
}

function isSpecialLesson(tabTitle) {
  return ["BUỔI 15", "BUỔI 16", "BUỔI 17", "BUỔI 22"].find((tabName) =>
    tabTitle.includes(tabName),
  );
}

function getQesAndAnsFromPartIVOfTheTargetTab(targetTab, tableIndex) {
  if (!tableIndex) return;
  let exercisePart4 = [];
  tableIndex.forEach((index) => {
    exercisePart4.push(
      ...(targetTab.documentTab.body?.content || []).flatMap(
        (block) => block.table || [],
      )[index].tableRows,
    );
  });
  let quesAndAnsArrPartIV = [];
  if (targetTab.tabProperties.title === "BUỔI 23") {
    quesAndAnsArrPartIV = getQuesAndAnsForLesson23(exercisePart4);
  } else if (isSpecialLesson(targetTab.tabProperties.title)) {
    quesAndAnsArrPartIV = getQuesAndAnsForSpecialLesson(exercisePart4);
  } else {
    quesAndAnsArrPartIV = getQuesAndAnsForNormalLession(exercisePart4);
  }

  console.log(quesAndAnsArrPartIV)
  //Filter to get elements which contain answer
  let finalArr = [];
  quesAndAnsArrPartIV.forEach((item) => {
    const answer = item.answer?.trim();
    if (hasAnswer(answer)) {
      finalArr.push(item);
    }
  });
  return finalArr;
}

function wasExerciseReviewedByAI(exercise) {
  let contentContainer = getTablesWhichContainStudentExercise(exercise);
  for (let j = 0; j < contentContainer.length; j++) {
    if (j > 1) {
      const row = contentContainer[j];
      const firstCellText = row.tableCells[0].content
        .map((p) =>
          p?.paragraph?.elements?.map((e) => e.textRun?.content || "").join(""),
        )
        .join("")
        .trim();

      if (firstCellText && startsWithNumberDot(firstCellText)) {
        const cellIndex = row.tableCells.length - 1;
        const targetCell = row.tableCells[cellIndex];
        const targetCellContent = targetCell.content
          .map((p) =>
            p?.paragraph?.elements?.map((e) => e.textRun?.content || "").join(""),
          )
          .join("")
          .trim();
        if (targetCellContent) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Cập nhật feedback vào đúng cột "Chữa bài" trong bảng dựa trên STT.
 */
async function writeToGGDocFile(agentResponse, student, accessToken) {
  const TAB_ID = student.tabId;
  const DOC_ID = student.docId;
  const exercise = student.exercise;

  try {
    // 1. Parse dữ liệu
    const gradingResults = parseAiResponse(agentResponse);
    if (gradingResults.length === 0) return;

    // 2. Lấy container bảng
    let contentContainer = getTablesWhichContainStudentExercise(exercise);
    // const allRequests = [];
    const groupedRequests = []; // Mảng chứa các nhóm request theo từng câu

    // 3. Duyệt kết quả chấm bài
    let currentRowPointer = 0;
    for (let item of gradingResults) {
      let feedbackText;
      let targetStartIndex = -1;

      for (let j = currentRowPointer; j < contentContainer.length; j++) {
        if (j === 1) {
          const row = contentContainer.at(-1); //handle last row to add teacher overall feedback
          const firstCellText = row.tableCells[0].content
            .map((p) =>
              p?.paragraph?.elements?.map((e) => e.textRun?.content || "").join(""),
            )
            .join("")
            .trim();

          if (firstCellText.includes("Nhận xét chung của Giáo viên")) {
            //Last row
            const targetCell = row.tableCells[0];
            targetStartIndex =
              targetCell.content[0].startIndex + firstCellText.length;
            feedbackText = generateOverallFeedback(gradingResults);
            // 4. Tạo Styled Requests (Xử lý in đậm **)
            if (targetStartIndex !== -1) {
              const styledReqs = setStyleForTeacherFeedBack(
                targetStartIndex,
                feedbackText,
                TAB_ID,
              );
              groupedRequests.push({
                startIndex: targetStartIndex,
                subRequests: styledReqs,
              });
            }
          }
        } else {
          const row = contentContainer[j];
          const firstCellText = row.tableCells[0].content
            .map((p) =>
              p?.paragraph?.elements?.map((e) => e.textRun?.content || "")
                .join(""),
            )
            .join("")
            .trim();

          if (
            firstCellText === item.questionIndex ||
            firstCellText.startsWith(`${item.questionIndex}.`)
          ) {
            feedbackText = containsCorrectMark(item.aiFeedback)
              ? IS_CORRECT_ANSWER
              : item.aiFeedback;
            const cellIndex = row.tableCells.length - 1;
            const targetCell = row.tableCells[cellIndex];

            // Lấy startIndex an toàn (bên trong đoạn văn đầu tiên của ô)
            targetStartIndex = targetCell.content[0].startIndex;
            currentRowPointer = j + 1;
            break;
          }
        }
      }

      // 4. Tạo Styled Requests (Xử lý in đậm **)
      if (targetStartIndex !== -1) {
        const styledReqs = createStyledTextRequests(
          feedbackText.replace(/\n/g, ""),
          targetStartIndex,
          TAB_ID,
        );
        groupedRequests.push({
          startIndex: targetStartIndex,
          subRequests: styledReqs,
        });
      }
    }

    // 2. Sắp xếp các NHÓM theo thứ tự Index giảm dần
    groupedRequests.sort((a, b) => b.startIndex - a.startIndex);

    // 3. Làm phẳng mảng để gửi đi
    let finalRequests = groupedRequests.flatMap((group) => group.subRequests);
    // Sắp xếp lại để tránh lỗi index khi chèn nhiều đoạn
    // 5. Gửi batchUpdate
    if (finalRequests.length > 0) {
      const updateHeaders = {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      };
      // Only end-user (Gmail) tokens need a quota project. For the service
      // account token (username/password login) this header triggers a 403
      // because the SA lacks serviceusage on that project — so omit it.
      if (!(await isServiceAccountGoogleToken())) {
        updateHeaders["x-goog-user-project"] = project_number;
      }
      const updateResponse = await fetch(
        `https://docs.googleapis.com/v1/documents/${DOC_ID}:batchUpdate`,
        {
          method: "POST",
          headers: updateHeaders,
          body: JSON.stringify({ requests: finalRequests }),
        },
      );

      if (!updateResponse.ok) {
        const err = await updateResponse.json();
        console.error("Detail:", err);
        throw new Error("Lỗi cập nhật Google Doc");
      }
    }
  } catch (error) {
    console.error(error);
    alert("Có lỗi xảy ra: " + error.message);
  }
}

/**
 * Tạo thông báo tổng quát dựa trên kết quả chấm bài
 * @param {Array} gradingResults - Mảng chứa các object có thuộc tính aiFeedback
 * @returns {string} - Thông báo phản hồi cho học sinh
 */
function generateOverallFeedback(gradingResults) {
  if (!gradingResults || gradingResults.length === 0) return "";
  // Kiểm tra xem tất cả có đúng hết không
  const isAllCorrect = gradingResults.every(
    (item) => item.aiFeedback === IS_CORRECT_ANSWER,
  );
  // TH1: Tất cả đều đúng
  if (isAllCorrect) {
    return " Làm tốt lắm, hãy cố gắng phát huy phong độ này nhé!💯🔥";
  }
  // Kiểm tra xem có câu nào đúng hay không
  const hasAnyCorrect = gradingResults.some(
    (item) => item.aiFeedback === IS_CORRECT_ANSWER,
  );
  // TH2: Không có câu nào đúng (toàn bộ là sai)
  if (!hasAnyCorrect) {
    return "  Cô đã chữa bài rồi, hãy rút kinh nghiệm và cố gắng hơn nữa nhé!🔥🔥";
  }
  // Kiểm tra xem có câu nào bị sai không (khác Đúng và không bị rỗng/null)
  const hasAnyWrong = gradingResults.some(
    (item) => item.aiFeedback !== IS_CORRECT_ANSWER && item.aiFeedback,
  );
  // TH3: Hỗn hợp (có câu đúng, có câu sai)
  if (hasAnyCorrect && hasAnyWrong) {
    return " Hãy rút kinh nghiệm và cố gắng hơn nữa nhé!🔥🔥";
  }
  return ""; // Trường hợp mặc định nếu không khớp các điều kiện trên
}

function parseAiResponse(agentResponse) {
  const responseLines = agentResponse.split("\n");
  const results = [];
  for (const line of responseLines) {
    if (line.includes("|") && !line.includes("---")) {
      const cleanLine = line.trim().replace(/^\||\|$/g, "");
      const columns = cleanLine.split("|").map((col) => col.trim());
      if (
        columns.length >= 4 &&
        (columns[0] === "" || /^\d+$/.test(columns[0]))
      ) {
        results.push({
          questionIndex: columns[0],
          aiFeedback: columns[3],
        });
      }
    }
  }
  return results;
}

function setStyleForTeacherFeedBack(baseIndex, feedbackText, tabId) {
  let requests = [];
  const endIndex = baseIndex + feedbackText.length;
  // 1. Insert the feedback text first
  requests.push({
    insertText: {
      location: { index: baseIndex, tabId: tabId },
      text: feedbackText,
    },
  });

  return requests;
}
/**
 * Tách text theo format **bold** và tạo danh sách các request tương ứng.
 * Đảm bảo chỉ in đậm nội dung bên trong cặp dấu **, tắt italic và underline.
 */
function createStyledTextRequests(text, baseIndex, tabId) {
  const requests = [];
  const boldRegex = /\*\*(.*?)\*\*/g;
  let lastIndex = 0;
  let currentAbsoluteIndex = baseIndex;
  const resetFields = "bold,italic,underline";
  const stylesToApply = [];
  let match;

  while ((match = boldRegex.exec(text)) !== null) {
    const plainTextBefore = text.substring(lastIndex, match.index);
    const boldText = match[1];

    // 1. Nếu có text thường phía trước
    if (plainTextBefore) {
      const start = currentAbsoluteIndex;
      const end = start + plainTextBefore.length;
      requests.push({
        insertText: {
          location: { index: start, tabId: tabId },
          text: plainTextBefore,
        },
      });
      stylesToApply.push({
        range: { startIndex: start, endIndex: end, tabId: tabId },
        textStyle: { bold: false, italic: false, underline: false },
      });
      currentAbsoluteIndex = end; // Dịch chuyển index tuyệt đối theo chuỗi vừa thêm
    }

    // 2. Chèn đoạn text cần in đậm
    const boldStart = currentAbsoluteIndex;
    const boldEnd = boldStart + boldText.length;
    requests.push({
      insertText: {
        location: { index: boldStart, tabId: tabId },
        text: boldText,
      },
    });

    stylesToApply.push({
      range: { startIndex: boldStart, endIndex: boldEnd, tabId: tabId },
      textStyle: { bold: true, italic: false, underline: false },
    });

    currentAbsoluteIndex = boldEnd;
    lastIndex = boldRegex.lastIndex;
  }

  // 4. Chèn nốt phần text còn lại
  const remainingText = text.substring(lastIndex);
  if (remainingText) {
    const finalStart = currentAbsoluteIndex;
    const finalEnd = finalStart + remainingText.length;
    requests.push({
      insertText: {
        location: { index: finalStart, tabId: tabId },
        text: remainingText.replaceAll(/\\n/g, ""),
      },
    });
    stylesToApply.push({
      range: { startIndex: finalStart, endIndex: finalEnd, tabId: tabId },
      textStyle: { bold: false, italic: false, underline: false },
    });
  }

  // QUAN TRỌNG: Đẩy toàn bộ lệnh updateTextStyle xuống cuối mảng requests
  // Sau khi tất cả các text đã được insert xong xuôi.
  for (const style of stylesToApply) {
    requests.push({
      updateTextStyle: {
        range: style.range,
        textStyle: style.textStyle,
        fields: resetFields,
      },
    });
  }

  return requests;
}

function startsWithNumberDot(sentence) {
  return /^\d+\./.test(sentence);
}

function startsWithArrow(sentence) {
  return /^→/.test(sentence);
}

function containsCorrectMark(str) {
  return str.includes(IS_CORRECT_ANSWER);
}

function parseDocLinks(text) {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  const docObjects = [];

  lines.forEach((link) => {
    // Regex to find the ID between /d/ and /edit
    const docIdMatch = link.match(/\/d\/(.+?)\//);
    // Regex to find the tab ID after tab=
    const tabIdMatch = link.match(/tab=(.+?)(&|$)/);

    if (docIdMatch) {
      docObjects.push({
        docId: docIdMatch[1],
        tabId: tabIdMatch[1] || "t.0", // Default to first tab if not found
      });
    }
  });

  return docObjects;
}
function hasAnswer(val) {
  // 1. If it's null or undefined, it only contains allowed values (return false)
  if (val === null || val === undefined) {
    return false;
  }

  // 2. Convert to string just in case it's a number or boolean
  const str = String(val);

  // 3. If it's an empty string, it's allowed (return false)
  if (str === "") {
    return false;
  }

  // 4. RegEx: Match any character that is NOT an arrow (→), a space ( ), or a newline (\n)
  // [^...] is a negated character set (matches anything NOT inside it)
  // \s matches all whitespace (spaces, tabs, newlines)
  const invalidCharRegex = /[^→\s]/;

  // Returns true if an illegal character is found, false if it only contains allowed ones
  return invalidCharRegex.test(str);
}