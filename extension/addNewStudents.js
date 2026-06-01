var students = [];
var editIndex = -1;
var addStudent = document.getElementById("addStudent");
var saveStudentsBtn = document.getElementById("saveStudentsBtn");
var cancelAddNewStudentBtn = document.getElementById("cancelAddNewStudentBtn");
var confirmAddNewStudentBtn = document.getElementById(
  "confirmAddNewStudentBtn",
);
var importExcelBtn = document.getElementById("importExcelBtn");
var importExcelInput = document.getElementById("importExcelInput");

import { DOMAIN_BE, EXTENSION_SECRET_KEY } from "./config.js";
import { ensureValidToken } from "./popup.js";
document.addEventListener("DOMContentLoaded", async () => {
  // Wrap in an arrow so the click event isn't passed as `idx` to openModal.
  addStudent.addEventListener("click", () => openModal());
  cancelAddNewStudentBtn.addEventListener("click", closeModal);
  confirmAddNewStudentBtn.addEventListener("click", confirmStudent);
  saveStudentsBtn.addEventListener("click", saveStudents);

  if (importExcelBtn && importExcelInput) {
    importExcelBtn.addEventListener("click", () => importExcelInput.click());
    importExcelInput.addEventListener("change", handleImportFile);
  }

  const closeModalBtn = document.getElementById("closeModalBtn");
  if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);

  // Click on the dimmed backdrop (outside the dialog) closes the modal.
  const modalBg = document.getElementById("modalBg");
  if (modalBg) {
    modalBg.addEventListener("click", (event) => {
      if (event.target === modalBg) closeModal();
    });
  }
});

function initials(name) {
  var parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function shortUrl(url) {
  try {
    return new URL(url).hostname.replace("www.", "") + "/…";
  } catch (e) {
    return url;
  }
}

function render() {
  var list = document.getElementById("studentList");
  var empty = document.getElementById("emptyState");
  var badge = document.getElementById("countBadge");
  badge.textContent =
    students.length + (students.length === 1 ? " student" : " students");
  if (students.length === 0) {
    empty.style.display = "";
    list.innerHTML = "";
    return;
  }
  empty.style.display = "none";
  list.innerHTML = students
    .map(function (s, i) {
      return (
        '<div class="student-card">' +
        '<div class="avatar">' +
        initials(s.name) +
        "</div>" +
        '<div class="student-info">' +
        '<p class="student-name">' +
        esc(s.name) +
        "</p>" +
        '<div class="student-meta">' +
        '<div class="meta-item"><i class="ti ti-mail" aria-hidden="true"></i><span>' +
        esc(s.gmail) +
        "</span></div>" +
        '<div class="meta-item"><i class="ti ti-file-text" aria-hidden="true"></i><a href="' +
        esc(s.doc) +
        '" target="_blank">' +
        esc(shortUrl(s.doc)) +
        "</a></div>" +
        "</div>" +
        "</div>" +
        '<div class="card-actions">' +
        '<button class="btn-icon editStudentBtn"' +
        '" aria-label="Edit student"><i class="ti ti-edit" aria-hidden="true"></i></button>' +
        '<button class="btn-icon danger removeStudentBtn"' +
        '" aria-label="Remove student"><i class="ti ti-trash" aria-hidden="true"></i></button>' +
        "</div>" +
        "</div>"
      );
    })
    .join("");

  document.querySelectorAll(".editStudentBtn").forEach((btn, i) => {
    btn.addEventListener("click", () => editStudent(i));
  });
  document.querySelectorAll(".removeStudentBtn").forEach((btn, i) => {
    btn.addEventListener("click", () => removeStudent(i));
  });
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function openModal(idx) {
  editIndex = idx !== undefined ? idx : -1;
  var title = document.getElementById("modalTitle");
  var btn = document.getElementById("confirmAddNewStudentBtn");
  if (editIndex >= 0) {
    var s = students[editIndex];
    document.getElementById("inputName").value = s.name;
    document.getElementById("inputGmail").value = s.gmail;
    document.getElementById("inputDoc").value = s.doc;
    title.textContent = "Edit student";
    btn.textContent = "Save changes";
  } else {
    document.getElementById("inputName").value = "";
    document.getElementById("inputGmail").value = "";
    document.getElementById("inputDoc").value = "";
    title.textContent = "Add new student";
    btn.textContent = "Save student";
  }
  ["errName", "errGmail", "errDoc"].forEach(function (id) {
    document.getElementById(id).style.display = "none";
  });
  //   btn.disabled = editIndex >= 0 ? false : true;
  document.getElementById("modalBg").classList.add("open");
  setTimeout(function () {
    document.getElementById("inputName").focus();
  }, 50);
}

function closeModal() {
  document.getElementById("modalBg").classList.remove("open");
}

function validate() {
  var name = document.getElementById("inputName").value.trim();
  var gmail = document.getElementById("inputGmail").value.trim();
  var doc = document.getElementById("inputDoc").value.trim();
  var ok = name.length > 0 && gmail.includes("@") && doc.startsWith("http");
  return ok;
}

function confirmStudent() {
  if (validate()) {
    var name = document.getElementById("inputName").value.trim();
    var gmail = document.getElementById("inputGmail").value.trim();
    var doc = document.getElementById("inputDoc").value.trim();
    var valid = true;
    if (!name) {
      document.getElementById("errName").style.display = "block";
      valid = false;
    } else {
      document.getElementById("errName").style.display = "none";
    }
    if (!gmail.includes("@")) {
      document.getElementById("errGmail").style.display = "block";
      valid = false;
    } else {
      document.getElementById("errGmail").style.display = "none";
    }
    if (!doc.startsWith("http")) {
      document.getElementById("errDoc").style.display = "block";
      valid = false;
    } else {
      document.getElementById("errDoc").style.display = "none";
    }
    if (!valid) return;
    var student = { name: name, gmail: gmail, doc: doc };
    if (editIndex >= 0) {
      students[editIndex] = student;
    } else {
      students.push(student);
    }
    closeModal();
    render();
  } else {
    alert("Please fill in all fields with valid information.");
  }
}

function editStudent(i) {
  openModal(i);
}

function removeStudent(i) {
  students.splice(i, 1);
  render();
}

// Map a worksheet (array of rows, each an array of cells) to student objects.
// Supports an optional header row; otherwise falls back to the positional
// order used elsewhere in this file: gmail, name, Google Doc link.
function rowsToStudents(rows) {
  var data = rows.filter(function (r) {
    return r && r.some(function (c) {
      return String(c).trim() !== "";
    });
  });
  if (!data.length) return [];

  var idx = { name: -1, gmail: -1, doc: -1 };
  var header = data[0].map(function (c) {
    return String(c).trim().toLowerCase();
  });
  var looksLikeHeader = header.some(function (c) {
    return /name|gmail|email|doc|link/.test(c);
  });

  if (looksLikeHeader) {
    header.forEach(function (c, i) {
      if (idx.gmail < 0 && /gmail|email|mail/.test(c)) idx.gmail = i;
      else if (idx.name < 0 && /name|student|full/.test(c)) idx.name = i;
      else if (idx.doc < 0 && /doc|link|url/.test(c)) idx.doc = i;
    });
    data = data.slice(1);
  }
  // Fall back to positional columns for any field a header didn't resolve.
  if (idx.gmail < 0) idx.gmail = 0;
  if (idx.name < 0) idx.name = 1;
  if (idx.doc < 0) idx.doc = 2;

  return data
    .map(function (r) {
      return {
        name: String(r[idx.name] != null ? r[idx.name] : "").trim(),
        gmail: String(r[idx.gmail] != null ? r[idx.gmail] : "").trim(),
        doc: String(r[idx.doc] != null ? r[idx.doc] : "").trim(),
      };
    })
    .filter(function (s) {
      return s.name && s.gmail;
    });
}

// Merge imported students into the list, skipping gmails already present.
function mergeImportedStudents(imported) {
  var existing = {};
  students.forEach(function (s) {
    existing[s.gmail.toLowerCase()] = true;
  });
  var added = 0;
  var skipped = 0;
  imported.forEach(function (s) {
    var key = s.gmail.toLowerCase();
    if (existing[key]) {
      skipped++;
      return;
    }
    existing[key] = true;
    students.push(s);
    added++;
  });
  return { added: added, skipped: skipped };
}

function handleImportFile(event) {
  var input = event.target;
  var file = input.files && input.files[0];
  if (!file) return;

  if (typeof XLSX === "undefined") {
    alert("Import library failed to load. Please reload the extension.");
    input.value = "";
    return;
  }

  var reader = new FileReader();
  reader.onload = function (e) {
    try {
      var wb = XLSX.read(e.target.result, { type: "array" });
      var sheet = wb.Sheets[wb.SheetNames[0]];
      var rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
      var imported = rowsToStudents(rows);

      if (!imported.length) {
        alert(
          "No valid students found. Expected columns: Gmail, Name, Google Doc link.",
        );
        return;
      }

      var result = mergeImportedStudents(imported);
      render();

      var msg = "Imported " + result.added + " student";
      if (result.added !== 1) msg += "s";
      if (result.skipped) msg += " (" + result.skipped + " duplicate skipped)";
      var status = document.getElementById("status");
      if (status) status.innerText = msg;
      else alert(msg);
    } catch (err) {
      console.error("Error importing file:", err);
      alert("Could not read the file. Please use a valid Excel or CSV file.");
    } finally {
      input.value = "";
    }
  };
  reader.onerror = function () {
    alert("Could not read the file.");
    input.value = "";
  };
  reader.readAsArrayBuffer(file);
}

function parseStudentRows(rowsText) {
  const lines = rowsText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const parts = line.split(",").map((item) => item.trim());
    return {
      gmail: parts[0] || "",
      name: parts[1] || "",
      ggDocLink: parts[2] || "",
    };
  });
}

async function saveStudents() {
  const classId = document.getElementById("studentClassDropdown").value;
  const status = document.getElementById("status");

  if (!classId) {
    if (status) status.innerText = "Please select a class.";
    else alert("Please select a class.");
    return;
  }

  const studentsToSave = students.map(s => ({
    gmail: s.gmail,
    name: s.name,
    ggDocLink: s.doc
  })).filter(
    (student) => student.gmail && student.name,
  );

  if (!studentsToSave.length) {
    if (status) status.innerText = "Please add at least one student with gmail and name.";
    else alert("Please add at least one student with gmail and name.");
    return;
  }

  if (status) status.innerText = "Saving students...";

  if (window.BYPASS_LOGIN) {
    if (status) status.innerText = "Students added successfully. (bypass mode)";
    students = [];
    render();
    window.showMainScreen();
    return;
  }

  try {
    const token = await ensureValidToken();
    const response = await fetch(`${DOMAIN_BE}/students`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-api-key": EXTENSION_SECRET_KEY,
      },
      body: JSON.stringify({ classId, students: studentsToSave }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      if (status) status.innerText = errorData?.error || "Failed to save students.";
      else alert(errorData?.error || "Failed to save students.");
      return;
    }

    if (status) status.innerText = "Students added successfully.";
    else alert("Students added successfully.");
    
    students = [];
    render();
    await window.fetchClasses();
    window.showMainScreen();
  } catch (error) {
    console.error("Error saving students:", error);
    if (status) status.innerText = "Unable to save students. Please try again.";
    else alert("Unable to save students. Please try again.");
  }
}

render();
