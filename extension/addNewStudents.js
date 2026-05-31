var students = [];
var editIndex = -1;
var addStudent = document.getElementById("addStudent");
var saveStudentsBtn = document.getElementById("saveStudentsBtn");
var cancelAddNewStudentBtn = document.getElementById("cancelAddNewStudentBtn");
var confirmAddNewStudentBtn = document.getElementById(
  "confirmAddNewStudentBtn",
);
var studentListToAdd = document.getElementById("studentList");
import { DOMAIN_BE, EXTENSION_SECRET_KEY } from "./config.js";
import { ensureValidToken, showMainScreen } from "./popup.js";
document.addEventListener("DOMContentLoaded", async () => {
  addStudent.addEventListener("click", openModal);
  cancelAddNewStudentBtn.addEventListener("click", closeModal);
  confirmAddNewStudentBtn.addEventListener("click", confirmStudent);
  saveStudentsBtn.addEventListener("click", saveStudents);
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
  var empty = document.getElementById("emptyState");
  var badge = document.getElementById("countBadge");
  badge.textContent =
    students.length + (students.length === 1 ? " student" : " students");
  if (students.length === 0) {
    empty.style.display = "";
    studentListToAdd.innerHTML = "";
    return;
  }
  empty.style.display = "none";
  studentListToAdd.innerHTML = students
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
  console.log("openModal func");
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

    const confirmed = window.confirm(`Students added successfully. Do you want to return to Homepage?`);
    if (confirmed) {
      students = [];
      render();
      showMainScreen();
    }
  } catch (error) {
    console.error("Error saving students:", error);
    if (status) status.innerText = "Unable to save students. Please try again.";
    else alert("Unable to save students. Please try again.");
  }
}

render();
