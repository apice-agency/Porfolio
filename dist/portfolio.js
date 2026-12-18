"use strict";

const $ = (selector, parent = document) => parent.querySelector(selector);
const navigation = $("nav");
const menu = $(".menu-toggle");
function toggleMenu(open) {
  navigation.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
}
menu.addEventListener("click", () => {
  toggleMenu(!navigation.classList.contains("open"));
  if (navigation.classList.contains("open")) $("a", navigation).focus();
});
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && navigation.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
function markCurrent() {
  for (const link of navigation.querySelectorAll("a")) {
    if (link.hash === (location.hash.split("/")[0] || "#inicio")) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange", markCurrent);
markCurrent();

const view = $("#project");
const form = $("#editor");
const file = $("#file");
const titleField = $("#title");
const photo = $("#full-image");
const editButton = $("#edit");
const restoreButton = $("#restore");
const error = $(".error");
const cards = new Map();
const drafts = new Map();
const movie = $("#movie");
const zoom = $("#zoom");
const preview = $(".preview");
const subgroups = $("#subgroups");
const gallery = $("#gallery");
const heading = $("#work-heading");
const backLink = $(".all-folders");
let current;
let position = 0;
let previewUrl;
let visible = [];
let activeFolder;

function piece(project) {
  const draft = drafts.get(project.id);
  return {
    title: draft?.title || project.title,
    src: draft?.src || project.src,
    details: project.album + (draft ? " · Vista previa" : "")
  };
}

function showCard(project) {
  const card = cards.get(project.id);
  if (!card) return;
  const item = piece(project);
  const art = $(".art", card);
  const cover = $("img", art);
  cover.onload = () => art.style.setProperty("--backdrop", 'url("' + cover.src + '")');
  cover.src = item.src;
  $(".play", art).hidden = !project.video;
  $("strong", card).textContent = item.title;
  $(".details", card).textContent = item.details;
  $(".show-project", card).setAttribute("aria-label", "Abrir " + item.title + ", " + item.details);
}

function addCard(project) {
  const card = $("#card-template").content.firstElementChild.cloneNode(true);
  cards.set(project.id, card);
  $(".show-project", card).addEventListener("click", () => openProject(project));
  gallery.append(card);
  showCard(project);
}

function workCount(n) {
  return n === 1 ? "1 trabajo" : n + " trabajos";
}

function addFolder(folder) {
  const link = $("#folder-template").content.firstElementChild.cloneNode(true);
  const count = projects.filter(p => p.folder === folder.id).length;
  link.href = "#proyectos/" + folder.id;
  link.setAttribute("aria-label", folder.title + ", " + workCount(count));
  const cover = $("img", link);
  cover.src = folder.cover;
  cover.style.objectPosition = "center " + folder.focus;
  $("strong", link).textContent = folder.title;
  $(".quantity span", link).textContent = count;
  gallery.append(link);
}

function filterBy(brand) {
  for (const button of subgroups.children) {
    button.setAttribute("aria-pressed", String(button.value === brand));
  }
  visible = activeFolder.items.filter(p => !brand || p.brand === brand);
  for (const project of activeFolder.items) {
    cards.get(project.id).hidden = !visible.includes(project);
  }
  $("#result").textContent = workCount(visible.length);
}

function renderFolder(folder) {
  if (view.open) view.close();
  cards.clear();
  gallery.replaceChildren();
  subgroups.replaceChildren();
  subgroups.hidden = true;
  gallery.classList.toggle("folders", !folder);
  backLink.hidden = !folder;
  heading.textContent = folder?.title || "Proyectos";
  if (!folder) {
    activeFolder = null;
    visible = [];
    folders.forEach(addFolder);
    $("#result").textContent = folders.length + " carpetas";
    return;
  }
  const items = projects.filter(p => p.folder === folder.id);
  activeFolder = { ...folder, items };
  items.forEach(addCard);
  const brands = [...new Set(items.map(p => p.brand))];
  if (brands.length > 1 && folder.id !== "videos") {
    subgroups.hidden = false;
    for (const brand of ["", ...brands]) {
      const button = document.createElement("button");
      button.type = "button";
      button.value = brand;
      button.textContent = brand || "Ver todo";
      button.addEventListener("click", () => filterBy(brand));
      subgroups.append(button);
    }
  }
  filterBy("");
}

// Los enlaces directos y los botones de historial abren la misma carpeta.
function route() {
  const hash = location.hash;
  const folder = folders.find(f => hash === "#proyectos/" + f.id);
  const inProjects = hash === "#proyectos" || hash.startsWith("#proyectos/");
  if (activeFolder === undefined || (inProjects && activeFolder?.id !== folder?.id)) {
    renderFolder(folder);
  }
  if (inProjects) {
    heading.focus({ preventScroll: true });
    $("#proyectos").scrollIntoView({ block: "start" });
  }
}
window.addEventListener("hashchange", route);
route();

function setZoom(enlarge) {
  preview.classList.toggle("expanded", enlarge);
  zoom.setAttribute("aria-pressed", String(enlarge));
  zoom.title = enlarge ? "Ver imagen completa" : "Ampliar imagen";
  zoom.setAttribute("aria-label", zoom.title);
  preview.scrollTop = 0;
  preview.scrollLeft = 0;
}
function displayPiece(editing = false) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  current = visible[position];
  const item = piece(current);
  if (movie.hasAttribute("src")) {
    movie.pause();
    movie.removeAttribute("src");
    movie.load();
  }
  const changed = drafts.has(current.id);
  const isVideo = Boolean(current.video);
  const count = visible.length;
  setZoom(false);
  photo.hidden = isVideo;
  movie.hidden = !isVideo;
  zoom.hidden = isVideo || editing;
  if (isVideo) {
    movie.poster = item.src;
    movie.src = current.video;
    movie.setAttribute("aria-label", item.title);
  } else {
    photo.src = item.src;
    photo.alt = item.title + ", " + item.details;
  }
  $("#project-title").textContent = item.title;
  $("#project-type").textContent = activeFolder.title;
  $("#slide-title").textContent = item.details;
  $("#slide-number").textContent = (position + 1) + " / " + count;
  $(".album-nav").hidden = editing || count < 2;
  $("span", editButton).textContent = changed ? "Editar vista previa" : "Probar otra imagen";
  editButton.hidden = editing || isVideo;
  form.hidden = !editing;
  view.classList.toggle("editing", editing);
  form.reset();
  titleField.value = item.title;
  file.required = !changed;
  restoreButton.hidden = !changed;
  error.hidden = true;
  view.scrollTop = 0;
}
function openProject(project) {
  position = visible.indexOf(project);
  displayPiece();
  view.showModal();
}
function shiftPage(distance) {
  const count = visible.length;
  if (count < 2 || !form.hidden) return;
  position = (position + distance + count) % count;
  displayPiece();
}
$("#prev").addEventListener("click", () => shiftPage(-1));
$("#next").addEventListener("click", () => shiftPage(1));
view.addEventListener("keydown", event => {
  if (event.target !== movie && form.hidden && !preview.classList.contains("expanded")) {
    if (event.key === "ArrowLeft") shiftPage(-1);
    if (event.key === "ArrowRight") shiftPage(1);
  }
});
let swipe;
preview.addEventListener("touchstart", event => {
  swipe = movie.hidden && event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
preview.addEventListener("touchend", event => {
  if (!swipe || preview.classList.contains("expanded")) return;
  const dx = event.changedTouches[0].clientX - swipe.clientX;
  const dy = event.changedTouches[0].clientY - swipe.clientY;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) shiftPage(dx < 0 ? 1 : -1);
  swipe = null;
});
function toggleZoom() {
  if (!zoom.hidden) setZoom(!preview.classList.contains("expanded"));
}
zoom.addEventListener("click", toggleZoom);
photo.addEventListener("click", toggleZoom);
$(".close", view).addEventListener("click", () => view.close());
view.addEventListener("click", event => {
  if (event.target !== view) return;
  const rect = view.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) view.close();
});
view.addEventListener("close", () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  if (!movie.hidden) {
    movie.pause();
    movie.removeAttribute("src");
    movie.load();
  }
});
editButton.addEventListener("click", () => {
  displayPiece(true);
  file.focus();
});
$("#cancel").addEventListener("click", () => {
  displayPiece();
  editButton.focus();
});

function showError(message) {
  error.textContent = message;
  error.hidden = false;
}
file.addEventListener("change", () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  error.hidden = true;
  const selected = file.files[0];
  photo.src = piece(current).src;
  if (!selected) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 12 * 1024 * 1024) {
    file.value = "";
    showError("Elegí un archivo JPG, PNG o WebP de hasta 12 MB.");
    return;
  }
  previewUrl = URL.createObjectURL(selected);
  photo.src = previewUrl;
});

// IndexedDB conserva los archivos dentro del navegador. No hay subidas a un servidor.
function storage(mode, action) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ns-portfolio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("drafts", mode);
      const operation = action(tx.objectStore("drafts"));
      tx.oncomplete = () => { db.close(); resolve(operation.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

function updateDraft(project, record) {
  const old = drafts.get(project.id);
  if (old) URL.revokeObjectURL(old.src);
  if (record) drafts.set(project.id, { ...record, src: URL.createObjectURL(record.blob) });
  else drafts.delete(project.id);
  showCard(project);
}
storage("readonly", store => store.getAll()).then(records => {
  for (const record of records) {
    const project = projects.find(p => p.id === record.id && !p.video);
    if (project) updateDraft(project, record);
  }
}).catch(() => { /* La galería también funciona con el almacenamiento bloqueado. */ });

async function saveDraft(record) {
  const project = current;
  try {
    await storage("readwrite", store => record ? store.put(record) : store.delete(project.id));
    updateDraft(project, record);
    if (current === project) view.close();
  } catch {
    showError("No se pudo guardar en este navegador. Revisá el espacio disponible y los permisos de almacenamiento.");
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const project = current;
  const blob = file.files[0] || drafts.get(project.id)?.blob;
  if (!blob || !titleField.value.trim()) return;
  try {
    await photo.decode();
  } catch {
    showError("No se pudo leer la imagen. Probá con otro archivo.");
    return;
  }
  if (view.open && project === current) {
    await saveDraft({ id: project.id, title: titleField.value.trim(), blob });
  }
});
restoreButton.addEventListener("click", () => {
  if (window.confirm("¿Querés descartar la vista previa local de esta pieza?")) saveDraft(null);
});
