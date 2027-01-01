window.onerror = function(msg, url, line) {
  var b = document.getElementById("errBar");
  if (b) {
    b.style.display = "block";
    b.textContent = "JS Error (line " + line + "): " + msg;
  }
};

var PROXY_URL = ["https:", "", "goat-ai-proxy.keeratsingh783.workers.dev"].join("/");
var AUTH_ID = "999943880620-pcnkdm0i9biempndim9jkia4nghl1k48.apps.googleusercontent.com";

var sTag = document.createElement("script");
sTag.src = ["https:", "", "accounts.google.com", "gsi", "client"].join("/");
sTag.async = true;
document.head.appendChild(sTag);

var pendingFiles = [];
var currentSessionId = null;
var isSending = false;
var lastGreetingIdx = -1;
var activeTool = "";
var currentMode = localStorage.getItem("goat_ai_mode") || "auto";
var sessions = [];
var visualViewport = window.visualViewport;
if (visualViewport) {
  function isTextEntry(element) {
    return element && (
      element.tagName === "TEXTAREA" ||
      (element.tagName === "INPUT" &&
        ["text", "search", "email", "url", "tel", "password"].indexOf(element.type) !== -1)
    );
  }

  function updateVisibleViewport() {
    document.documentElement.style.setProperty(
      "--visible-viewport-height",
      visualViewport.height + "px"
    );
  }

  document.addEventListener("focusin", function(e) {
    if (!isTextEntry(e.target)) return;
    document.body.classList.add("keyboard-open");
    updateVisibleViewport();
  });
  document.addEventListener("focusout", function() {
    setTimeout(function() {
      if (isTextEntry(document.activeElement)) {
        updateVisibleViewport();
        return;
      }
      document.body.classList.remove("keyboard-open");
      document.documentElement.style.removeProperty("--visible-viewport-height");
    }, 0);
  });
  visualViewport.addEventListener("resize", function() {
    if (document.body.classList.contains("keyboard-open")) updateVisibleViewport();
  });
}
try {
  var rawS = localStorage.getItem("goat_ai_sessions");
  var saved = JSON.parse(rawS);
  if (Array.isArray(saved)) sessions = saved;
} catch (e) {}

function getTodayDDMMYYYY() {
  var d = new Date();
  var dd = String(d.getDate()).padStart(2, "0");
  var mm = String(d.getMonth() + 1).padStart(2, "0");
  var yyyy = d.getFullYear();
  return dd + "/" + mm + "/" + yyyy;
}

var modeWrap = document.getElementById("modeWrap");
var modePillBtn = document.getElementById("modePillBtn");
var modePillText = document.getElementById("modePillText");
var modeLabels = { light: "Light", auto: "Auto", pro: "Pro" };

function selectMode(mode) {
  if (!modeLabels[mode]) mode = "auto";
  currentMode = mode;
  localStorage.setItem("goat_ai_mode", mode);
  modePillText.textContent = modeLabels[mode];
  document.querySelectorAll(".mode-opt").forEach(function(b) {
    var m = b.getAttribute("data-mode");
    b.classList.toggle("selected", m === mode);
  });
  modeWrap.classList.remove("open");
}

selectMode(currentMode);

modePillBtn.onclick = function(e) {
  e.stopPropagation();
  toolsWrap.classList.remove("open");
  modeWrap.classList.toggle("open");
};

document.querySelectorAll(".mode-opt").forEach(function(b) {
  b.onclick = function(e) {
    e.stopPropagation();
    selectMode(b.getAttribute("data-mode"));
  };
});

var toolsWrap = document.getElementById("toolsWrap");
var toolNames = {
  search: "Search"
};

function setTool(tool) {
  activeTool = tool || "";
  var bar = document.getElementById("activeToolBar");
  var lbl = document.getElementById("activeToolName");
  if (activeTool && toolNames[activeTool]) {
    lbl.textContent = toolNames[activeTool] + " (" + getTodayDDMMYYYY() + ")";
    bar.style.display = "flex";
  } else {
    bar.style.display = "none";
  }
  toolsWrap.classList.remove("open");
}

document.getElementById("plusBtn").onclick = function(e) {
  e.stopPropagation();
  modeWrap.classList.remove("open");
  toolsWrap.classList.toggle("open");
};

document.getElementById("toolUploadBtn").onclick = function() {
  toolsWrap.classList.remove("open");
  document.getElementById("fileInput").click();
};

document.querySelectorAll("[data-set-tool]").forEach(function(b) {
  b.onclick = function() {
    setTool(b.getAttribute("data-set-tool"));
    document.getElementById("input").focus();
  };
});

document.getElementById("clearToolBtn").onclick = function() {
  setTool("");
};

document.addEventListener("click", function() {
  modeWrap.classList.remove("open");
  toolsWrap.classList.remove("open");
});

function getEffectiveMode(text, files) {
  if (currentMode === "light" || currentMode === "pro") return currentMode;
  if ((files && files.length) || text.length > 140) return "pro";
  return "light";
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderMd(text) {
  var blocks = [];
  var fence = /```(\w*)\n?([\s\(\S\)]*?)```/g;
  var out = text.replace(fence, function(_, l, c) {
    var idx = blocks.length;
    var clean = c.replace(/\n$/, "");
    var h = '<div class="code-wrap"><div class="code-head">';
    h += "<span>" + esc(l || "code") + "</span>";
    h += "</div><pre><code>" + esc(clean) + "</code></pre></div>";
    blocks.push(h);
    return "___CB_" + idx + "___";
  });
  out = esc(out);
  out = out.replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  var lines = out.split("\n");
  var html = "";
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i].trim();
    if (ln.indexOf("- ") === 0 || ln.indexOf("* ") === 0) {
      html += "<p>• " + ln.slice(2) + "</p>";
    } else if (ln !== "") {
      html += "<p>" + lines[i] + "</p>";
    }
  }
  for (var j = 0; j < blocks.length; j++) {
    html = html.replace("<p>___CB_" + j + "___</p>", blocks[j]);
    html = html.replace("___CB_" + j + "___", blocks[j]);
  }
  return html;
}

function setThoughtLabel(bubble, secLabel) {
  if (!secLabel) return;
  var old = bubble.querySelector(".thought-line");
  if (old) old.remove();
  var line = document.createElement("div");
  line.className = "thought-line";
  line.textContent = "Thought for " + secLabel;
  bubble.insertBefore(line, bubble.firstChild);
}

function formatDisplayName(raw) {
  if (!raw) return "";
  return raw.trim().split(/\s+/).map(function(w) {
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(" ");
}

function updateGreeting() {
  var uRaw = localStorage.getItem("goat_ai_user") || "null";
  var u = JSON.parse(uRaw);
  var pRaw = localStorage.getItem("goat_ai_preferred_name") || "";
  var pref = pRaw.trim();
  var rawName = pref || (u && u.name ? u.name.split(" ")[0] : "");
  var name = formatDisplayName(rawName);
  var el = document.getElementById("welcomeGreeting");
  var lines = name
    ? [
        "Hello " + name + ", what can I help you with today?",
        "Hey " + name + "! What's on your mind?",
        "Welcome back, " + name + " — ready when you are.",
        "Good to see you, " + name + "! How can I help?",
        "Hi " + name + ", what are we working on today?"
      ]
    : [
        "What can I help you with today?",
        "Ask anything or upload a file to get started.",
        "Ready whenever you are — what's on your mind?",
        "How can GOAT AI help you right now?"
      ];
  var idx = Math.floor(Math.random() * lines.length);
  if (lines.length > 1 && idx === lastGreetingIdx) {
    idx = (idx + 1) % lines.length;
  }
  lastGreetingIdx = idx;
  el.textContent = lines[idx];
}

function saveSessions() {
  var safe = sessions.map(function(s) {
    return {
      id: s.id,
      title: s.title,
      date: s.date || getTodayDDMMYYYY(),
      messages: s.messages.map(function(m) {
        return {
          role: m.role,
          text: m.text,
          dateStamp: m.dateStamp || "",
          thoughtTime: m.thoughtTime || ""
        };
      })
    };
  });
  localStorage.setItem("goat_ai_sessions", JSON.stringify(safe));
}

function createNewSession() {
  var id = "chat_" + Date.now();
  sessions.unshift({
    id: id,
    title: "New Chat",
    date: getTodayDDMMYYYY(),
    messages: []
  });
  currentSessionId = id;
  saveSessions();
  renderSidebar();
  renderChat();
}

function getSession() {
  var s = sessions.find(function(x) { return x.id === currentSessionId; });
  if (!s) {
    createNewSession();
    s = sessions[0];
  }
  return s;
}

function renderSidebar() {
  var list = document.getElementById("chatList");
  var q = (document.getElementById("searchChats").value || "").toLowerCase();
  list.innerHTML = "";
  sessions.forEach(function(s) {
    var dStr = s.date || "";
    var matchTitle = s.title.toLowerCase().indexOf(q) !== -1;
    var matchDate = dStr.indexOf(q) !== -1;
    if (q && !matchTitle && !matchDate) return;
    var item = document.createElement("div");
    item.className = "chat-item" + (s.id === currentSessionId ? " active" : "");

    var info = document.createElement("div");
    info.className = "chat-item-info";

    var span = document.createElement("span");
    span.className = "chat-item-title";
    span.textContent = s.title;
    info.appendChild(span);

    if (dStr) {
      var dSpan = document.createElement("span");
      dSpan.className = "chat-item-date";
      dSpan.textContent = dStr;
      info.appendChild(dSpan);
    }

    var del = document.createElement("button");
    del.className = "del-chat-btn";
    del.textContent = "✕";
    del.onclick = function(e) {
      e.stopPropagation();
      sessions = sessions.filter(function(x) { return x.id !== s.id; });
      if (!sessions.length) createNewSession();
      else {
        currentSessionId = sessions[0].id;
        saveSessions();
        renderSidebar();
        renderChat();
      }
    };
    item.appendChild(info);
    item.appendChild(del);
    item.onclick = function() {
      currentSessionId = s.id;
      renderSidebar();
      renderChat();
    };
    list.appendChild(item);
  });
}

document.getElementById("searchChats").oninput = renderSidebar;

function renderChat() {
  var chat = document.getElementById("chat");
  var welcome = document.getElementById("welcome");
  var s = getSession();
  chat.innerHTML = "";
  if (!s.messages.length) {
    chat.style.display = "none";
    welcome.style.display = "flex";
    updateGreeting();
    return;
  }
  welcome.style.display = "none";
  chat.style.display = "flex";
  s.messages.forEach(function(m, idx) {
    appendMsg(
      m.role,
      m.text,
      m.attachments || [],
      m.thoughtTime || "",
      idx,
      m.dateStamp || ""
    );
  });
}

function speakText(text, btn) {
  if (!("speechSynthesis" in window)) return;
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    btn.textContent = "🔊";
    return;
  }
  var clean = text.replace(/[*#_`]/g, "");
  var u = new SpeechSynthesisUtterance(clean);
  btn.textContent = "⏹️";
  u.onend = function() { btn.textContent = "🔊"; };
  u.onerror = function() { btn.textContent = "🔊"; };
  window.speechSynthesis.speak(u);
}

function startInlineEdit(role, box, msgIdx) {
  var s = getSession();
  var m = s.messages[msgIdx];
  if (!m) return;
  var origText = m.text || "";
  box.innerHTML = "";

  var ta = document.createElement("textarea");
  ta.className = "inline-edit-area";
  ta.value = origText;

  var btnRow = document.createElement("div");
  btnRow.className = "inline-edit-btns";

  var cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "edit-cancel-btn";
  cancelBtn.textContent = "Cancel";
  cancelBtn.onclick = function() { renderChat(); };

  var saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "edit-save-btn";
  saveBtn.textContent = role === "user" ? "Save & Send" : "Save";
  saveBtn.onclick = function() {
    var updated = ta.value.trim();
    if (!updated) return;
    if (role === "user") {
      var keptAtts = m.attachments || [];
      s.messages = s.messages.slice(0, msgIdx);
      saveSessions();
      renderChat();
      runPrompt(updated, keptAtts);
    } else {
      m.text = updated;
      saveSessions();
      renderChat();
    }
  };

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(saveBtn);
  box.appendChild(ta);
  box.appendChild(btnRow);
  ta.focus();
}

function attachAiActions(row, box, msgIdx) {
  var old = row.querySelector(".msg-actions");
  if (old) old.remove();
  var bar = document.createElement("div");
  bar.className = "msg-actions";

  function getCurText() {
    var s = getSession();
    var m = s.messages[msgIdx];
    return m ? (m.text || "") : "";
  }

  var copyBtn = document.createElement("button");
  copyBtn.className = "act-btn";
  copyBtn.textContent = "📋 Copy";
  copyBtn.onclick = function() {
    navigator.clipboard.writeText(getCurText());
    copyBtn.textContent = "✓ Copied";
    setTimeout(function() { copyBtn.textContent = "📋 Copy"; }, 1400);
  };

  var editBtn = document.createElement("button");
  editBtn.className = "act-btn";
  editBtn.textContent = "✎ Edit";
  editBtn.onclick = function() { startInlineEdit("ai", box, msgIdx); };

  var readBtn = document.createElement("button");
  readBtn.className = "act-btn";
  readBtn.textContent = "🔊";
  readBtn.title = "Read aloud";
  readBtn.onclick = function() { speakText(getCurText(), readBtn); };

  var upBtn = document.createElement("button");
  upBtn.className = "act-btn";
  upBtn.textContent = "👍";
  upBtn.onclick = function() {
    upBtn.classList.toggle("active");
    downBtn.classList.remove("active");
  };

  var downBtn = document.createElement("button");
  downBtn.className = "act-btn";
  downBtn.textContent = "👎";
  downBtn.onclick = function() {
    downBtn.classList.toggle("active");
    upBtn.classList.remove("active");
  };

  var regenBtn = document.createElement("button");
  regenBtn.className = "act-btn";
  regenBtn.textContent = "↻ Retry";
  regenBtn.onclick = function() { regenerateLast(); };

  bar.appendChild(copyBtn);
  bar.appendChild(editBtn);
  bar.appendChild(readBtn);
  bar.appendChild(upBtn);
  bar.appendChild(downBtn);
  bar.appendChild(regenBtn);
  row.appendChild(bar);
}

function appendMsg(role, text, files, thoughtTime, msgIdx, dateStamp) {
  var chat = document.getElementById("chat");
  document.getElementById("welcome").style.display = "none";
  chat.style.display = "flex";

  var row = document.createElement("div");
  row.className = "msg-row " + (role === "user" ? "user-row" : "ai-row");

  var div = document.createElement("div");
  div.className = "msg " + role;

  if (role === "user" && dateStamp) {
    var dTag = document.createElement("div");
    dTag.className = "search-date-tag";
    dTag.textContent = "🌐 Search • " + dateStamp;
    div.appendChild(dTag);
  }

  if (role === "ai" && thoughtTime) {
    setThoughtLabel(div, thoughtTime);
  }

  if (Array.isArray(files) && files.length) {
    var grid = document.createElement("div");
    grid.className = "msg-media-grid";
    files.forEach(function(att) {
      if (att.isImage && att.dataUrl) {
        var img = document.createElement("img");
        img.src = att.dataUrl;
        grid.appendChild(img);
      } else if (att.name) {
        var b = document.createElement("div");
        b.className = "file-badge";
        b.textContent = "📎 " + att.name;
        grid.appendChild(b);
      }
    });
    div.appendChild(grid);
  }

  var box = document.createElement("div");
  if (role === "ai") {
    box.className = "md-body";
    box.innerHTML = renderMd(text || "");
  } else {
    box.textContent = text || "";
  }
  div.appendChild(box);
  row.appendChild(div);

  if (role === "user" && text) {
    var uBar = document.createElement("div");
    uBar.className = "msg-actions";

    var uCopyBtn = document.createElement("button");
    uCopyBtn.className = "act-btn";
    uCopyBtn.textContent = "📋 Copy";
    uCopyBtn.onclick = function() {
      navigator.clipboard.writeText(text);
      uCopyBtn.textContent = "✓ Copied";
      setTimeout(function() { uCopyBtn.textContent = "📋 Copy"; }, 1400);
    };

    var editBtn = document.createElement("button");
    editBtn.className = "act-btn";
    editBtn.textContent = "✎ Edit";
    editBtn.onclick = function() {
      if (typeof msgIdx === "number") startInlineEdit("user", box, msgIdx);
    };

    uBar.appendChild(uCopyBtn);
    uBar.appendChild(editBtn);
    row.appendChild(uBar);
  } else if (role === "ai" && text && text !== "Thinking...") {
    attachAiActions(row, box, msgIdx);
  }

  chat.appendChild(row);
  chat.scrollTop = chat.scrollHeight;
  return { row: row, div: div, box: box };
}

function parseJwt(token) {
  var p = token.split(".")[1];
  var b64 = p.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(b64));
}

function updateAccountUI(user) {
  var outBox = document.getElementById("loggedOutSection");
  var inBox = document.getElementById("loggedInSection");
  var chip = document.getElementById("sidebarUserChip");
  var pref = localStorage.getItem("goat_ai_preferred_name") || "";
  if (user) {
    outBox.style.display = "none";
    inBox.style.display = "flex";
    var name = formatDisplayName(pref.trim() || user.name);
    document.getElementById("modalAvatar").src = user.picture;
    document.getElementById("modalName").textContent = name;
    document.getElementById("modalEmail").textContent = user.email;
    document.getElementById("preferredNameInput").value = name;
    chip.style.display = "flex";
    document.getElementById("sidebarAvatar").src = user.picture;
    document.getElementById("sidebarUserName").textContent = name;
  } else {
    outBox.style.display = "flex";
    inBox.style.display = "none";
    chip.style.display = "none";
    document.getElementById("preLoginNameInput").value = pref;
  }
  updateGreeting();
}

function handleAuth(res) {
  var p = parseJwt(res.credential);
  var user = { name: p.name, email: p.email, picture: p.picture };
  var pre = document.getElementById("preLoginNameInput").value.trim();
  localStorage.setItem("goat_ai_user", JSON.stringify(user));
  if (pre) localStorage.setItem("goat_ai_preferred_name", pre);
  updateAccountUI(user);
}

function initAuth() {
  if (!/\.apps\.googleusercontent\.com$/.test(AUTH_ID)) return;
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.initialize({
      client_id: AUTH_ID,
      callback: handleAuth
    });
    var btnBox = document.getElementById("googleSignInButton");
    google.accounts.id.renderButton(
      btnBox,
      { theme: "outline", size: "large", width: "300" }
    );
    document.getElementById("googleSignInFallback").hidden = true;
  } else {
    setTimeout(initAuth, 300);
  }
}

document.getElementById("googleSignInFallback").onclick = function() {
  var bar = document.getElementById("errBar");
  bar.style.display = "block";
  bar.textContent = "Google sign-in needs a valid OAuth Web client ID.";
};

document.getElementById("toggleBtn").onclick = function() {
  document.getElementById("sidebar").classList.toggle("collapsed");
};
document.getElementById("newChatBtn").onclick = function() {
  pendingFiles = [];
  renderChips();
  setTool("");
  createNewSession();
};
document.getElementById("openSettingsBtn").onclick = function() {
  document.getElementById("settingsModal").classList.add("open");
};
document.getElementById("closeSettingsBtn").onclick = function() {
  document.getElementById("settingsModal").classList.remove("open");
};

var guestNameInput = document.getElementById("preLoginNameInput");
function saveGuestName() {
  var v = guestNameInput.value.trim();
  localStorage.setItem("goat_ai_preferred_name", v);
  updateAccountUI(null);
}
guestNameInput.onchange = saveGuestName;
guestNameInput.onkeydown = function(e) {
  if (e.key === "Enter") guestNameInput.blur();
};
var guestBtn = document.getElementById("saveGuestNameBtn");
guestBtn.onclick = function() {
  saveGuestName();
  guestBtn.textContent = "Saved!";
  setTimeout(function() { guestBtn.textContent = "Save"; }, 1200);
};
var nameBtn = document.getElementById("saveNameBtn");
nameBtn.onclick = function() {
  var v = document.getElementById("preferredNameInput").value.trim();
  localStorage.setItem("goat_ai_preferred_name", v);
  var uRaw = localStorage.getItem("goat_ai_user") || "null";
  var uParsed = JSON.parse(uRaw);
  updateAccountUI(uParsed);
  nameBtn.textContent = "Saved!";
  setTimeout(function() { nameBtn.textContent = "Save"; }, 1200);
};
document.getElementById("signOutBtn").onclick = function() {
  localStorage.removeItem("goat_ai_user");
  localStorage.removeItem("goat_ai_preferred_name");
  updateAccountUI(null);
};
document.getElementById("clearAllChatsBtn").onclick = function() {
  localStorage.removeItem("goat_ai_sessions");
  sessions = [];
  createNewSession();
  document.getElementById("settingsModal").classList.remove("open");
};

function renderChips() {
  var list = document.getElementById("filePreviewList");
  list.innerHTML = "";
  list.style.display = pendingFiles.length ? "flex" : "none";
  pendingFiles.forEach(function(f, idx) {
    var chip = document.createElement("div");
    chip.className = "file-chip";
    chip.textContent = f.name + " ";
    var rm = document.createElement("button");
    rm.textContent = "✕";
    rm.onclick = function() {
      pendingFiles.splice(idx, 1);
      renderChips();
    };
    chip.appendChild(rm);
    list.appendChild(chip);
  });
}

document.getElementById("fileInput").onchange = function(e) {
  var files = Array.from(e.target.files || []);
  files.forEach(function(file) {
    var r = new FileReader();
    r.onload = function(ev) {
      pendingFiles.push({
        name: file.name,
        isImage: file.type.startsWith("image/"),
        mime: file.type || "application/octet-stream",
        dataUrl: ev.target.result
      });
      renderChips();
    };
    r.readAsDataURL(file);
  });
  document.getElementById("fileInput").value = "";
};

async function askGemini(session, files, text, isVoice) {
  var todayStr = getTodayDDMMYYYY();
  var mode = getEffectiveMode(text, files);
  var pRaw = localStorage.getItem("goat_ai_preferred_name") || "";
  var pref = pRaw.trim();
  var nameRule = pref ? (" Address the user as " + pref + ".") : "";
  var modeRule = mode === "pro"
    ? " Provide thorough, step-by-step, expert-level reasoning."
    : " Be concise and helpful.";
  var toolRule = " Current date (dd/mm/yyyy): " + todayStr + ".";
  if (activeTool === "search") {
    toolRule += " Search query date (dd/mm/yyyy): " + todayStr +
      ". Provide verified, factual, up-to-date search results.";
  }
  if (isVoice) {
    toolRule = " Reply in 2 short spoken sentences with no markdown.";
  }
  var sys = "You are GOAT AI. GOAT AI was created by Jaskeerat Singh." +
    nameRule + modeRule + toolRule;

  var recent = session.messages.slice(-10);
  var contents = recent.map(function(m, idx) {
    var parts = [];
    if (m.text) {
      var promptTxt = m.dateStamp
        ? ("[" + m.dateStamp + "] " + m.text)
        : m.text;
      parts.push({ text: promptTxt });
    }
    if (idx === recent.length - 1 && files.length) {
      files.forEach(function(att) {
        var cIdx = att.dataUrl.indexOf(",");
        var b64Str = cIdx > -1 ? att.dataUrl.slice(cIdx + 1) : "";
        parts.push({
          inline_data: {
            mime_type: att.mime,
            data: b64Str
          }
        });
      });
    }
    return {
      role: m.role === "user" ? "user" : "model",
      parts: parts
    };
  });

  var res = await fetch(PROXY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: sys }] },
      contents: contents
    })
  });
  var data = await res.json();
  if (!res.ok || data.error) {
    var msg = (data.error && data.error.message) || ("HTTP " + res.status);
    throw new Error(msg);
  }
  var c = data.candidates && data.candidates[0];
  var p = c && c.content && c.content.parts && c.content.parts[0];
  return p && p.text ? p.text : JSON.stringify(data);
}

async function runPrompt(text, files) {
  if (isSending) return;
  isSending = true;
  document.getElementById("sendBtn").disabled = true;

  var dateStamp = activeTool === "search" ? getTodayDDMMYYYY() : "";
  var session = getSession();
  if (!session.messages.some(function(m) { return m.role === "user"; })) {
    session.title = text ? text.slice(0, 28) : files[0].name;
    session.date = getTodayDDMMYYYY();
  }
  var uIdx = session.messages.length;
  session.messages.push({
    role: "user",
    text: text,
    dateStamp: dateStamp,
    attachments: files
  });
  saveSessions();
  renderSidebar();
  appendMsg("user", text, files, "", uIdx, dateStamp);

  var startTime = performance.now();
  var aiIdx = uIdx + 1;
  var msgObj = appendMsg("ai", "Thinking...", [], "", aiIdx, "");
  try {
    var reply = await askGemini(session, files, text, false);
    var sec = Math.max(0.2, (performance.now() - startTime) / 1000);
    var secLabel = sec.toFixed(1) + "s";

    setThoughtLabel(msgObj.div, secLabel);
    msgObj.box.innerHTML = renderMd(reply);

    session.messages.push({
      role: "ai",
      text: reply,
      thoughtTime: secLabel
    });
    saveSessions();
    attachAiActions(msgObj.row, msgObj.box, aiIdx);
  } catch (err) {
    msgObj.box.textContent = "Error: " + err.message;
  } finally {
    isSending = false;
    document.getElementById("sendBtn").disabled = false;
  }
}

function handleSend() {
  var inp = document.getElementById("input");
  var text = inp.value.trim();
  if (!text && !pendingFiles.length) return;
  var files = pendingFiles.slice();
  inp.value = "";
  pendingFiles = [];
  renderChips();
  runPrompt(text, files);
}

function regenerateLast() {
  if (isSending) return;
  var s = getSession();
  if (!s.messages.length) return;
  if (s.messages[s.messages.length - 1].role === "ai") {
    s.messages.pop();
  }
  var lastUser = s.messages.pop();
  if (!lastUser) return;
  saveSessions();
  renderChat();
  runPrompt(lastUser.text || "", lastUser.attachments || []);
}

document.getElementById("sendBtn").onclick = handleSend;
document.getElementById("input").onkeydown = function(e) {
  if (e.key === "Enter") handleSend();
};

var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
var dictateRec = null;
var isDictating = false;
var dictateBtn = document.getElementById("dictateBtn");

dictateBtn.onclick = function() {
  if (!SpeechRec) return;
  if (isDictating && dictateRec) {
    try { dictateRec.stop(); } catch (_) {}
    return;
  }
  dictateRec = new SpeechRec();
  dictateRec.lang = "en-US";
  dictateRec.interimResults = true;
  isDictating = true;
  dictateBtn.classList.add("recording");
  var inp = document.getElementById("input");
  var base = inp.value ? inp.value + " " : "";
  dictateRec.onresult = function(e) {
    var txt = "";
    for (var i = 0; i < e.results.length; i++) {
      txt += e.results[i][0].transcript;
    }
    inp.value = base + txt;
  };
  dictateRec.onend = function() {
    isDictating = false;
    dictateBtn.classList.remove("recording");
    inp.focus();
  };
  dictateRec.onerror = function() {
    isDictating = false;
    dictateBtn.classList.remove("recording");
  };
  dictateRec.start();
};

var liveOn = false;
var liveMuted = false;
var liveStream = null;
var liveRec = null;
var liveOverlay = document.getElementById("liveOverlay");
var liveStatus = document.getElementById("liveStatus");
var liveCaption = document.getElementById("liveCaption");
var liveVideo = document.getElementById("liveVideo");
var liveVideoBox = document.getElementById("liveVideoBox");

function stopLiveStream() {
  if (liveStream) {
    liveStream.getTracks().forEach(function(t) { t.stop(); });
    liveStream = null;
  }
  liveVideo.srcObject = null;
  liveVideoBox.classList.remove("active");
  document.getElementById("liveScreenBtn").classList.remove("active");
  document.getElementById("liveCamBtn").classList.remove("active");
}

function grabLiveFrame() {
  if (!liveStream || !liveVideo.videoWidth) return null;
  var c = document.createElement("canvas");
  c.width = Math.min(800, liveVideo.videoWidth);
  var ratio = c.width / liveVideo.videoWidth;
  c.height = Math.round(liveVideo.videoHeight * ratio);
  c.getContext("2d").drawImage(liveVideo, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.75);
}

function listenLive() {
  if (!liveOn || liveMuted || !SpeechRec) return;
  try {
    if (liveRec) { try { liveRec.abort(); } catch (_) {} }
    liveRec = new SpeechRec();
    liveRec.lang = "en-US";
    var finalTxt = "";
    liveRec.onstart = function() { liveStatus.textContent = "Listening..."; };
    liveRec.onresult = function(e) {
      var tmp = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalTxt += e.results[i][0].transcript;
        else tmp += e.results[i][0].transcript;
      }
      liveCaption.textContent = finalTxt || tmp || "...";
    };
    liveRec.onend = async function() {
      if (!liveOn) return;
      var q = finalTxt.trim();
      if (!q) {
        if (!liveMuted) setTimeout(listenLive, 250);
        return;
      }
      liveStatus.textContent = "Thinking...";
      var frame = grabLiveFrame();
      var atts = frame ? [{
        name: "Live View",
        isImage: true,
        mime: "image/jpeg",
        dataUrl: frame
      }] : [];
      var s = getSession();
      s.messages.push({ role: "user", text: q, attachments: atts });
      appendMsg("user", q, atts, "", s.messages.length - 1, "");
      try {
        var ans = await askGemini(s, atts, q, true);
        liveCaption.textContent = ans;
        s.messages.push({ role: "ai", text: ans });
        saveSessions();
        appendMsg("ai", ans, [], "", s.messages.length - 1, "");
        if ("speechSynthesis" in window) {
          liveStatus.textContent = "Speaking...";
          var ut = new SpeechSynthesisUtterance(ans);
          ut.onend = function() { if (liveOn && !liveMuted) listenLive(); };
          window.speechSynthesis.speak(ut);
        } else if (!liveMuted) {
          listenLive();
        }
      } catch (err) {
        liveCaption.textContent = "Error: " + err.message;
      }
    };
    liveRec.start();
  } catch (_) {}
}

document.getElementById("openLiveBtn").onclick = function() {
  liveOn = true;
  liveMuted = false;
  liveOverlay.classList.add("open");
  listenLive();
};
document.getElementById("liveMuteBtn").onclick = function() {
  liveMuted = !liveMuted;
  this.textContent = liveMuted ? "🔇" : "🎤";
  if (liveMuted) {
    if (liveRec) { try { liveRec.abort(); } catch (_) {} }
    liveStatus.textContent = "Muted";
  } else {
    listenLive();
  }
};
document.getElementById("liveScreenBtn").onclick = async function() {
  stopLiveStream();
  try {
    liveStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    liveVideo.srcObject = liveStream;
    liveVideoBox.classList.add("active");
    this.classList.add("active");
  } catch (_) {}
};
document.getElementById("liveCamBtn").onclick = async function() {
  stopLiveStream();
  try {
    liveStream = await navigator.mediaDevices.getUserMedia({ video: true });
    liveVideo.srcObject = liveStream;
    liveVideoBox.classList.add("active");
    this.classList.add("active");
  } catch (_) {}
};
document.getElementById("liveEndBtn").onclick = function() {
  liveOn = false;
  if (liveRec) { try { liveRec.abort(); } catch (_) {} }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  stopLiveStream();
  liveOverlay.classList.remove("open");
};

var iconOptions = document.querySelectorAll("[data-icon-option]");
var homeLogo = document.getElementById("homeLogo");
function applyIcon(mode, nativeCall) {
  homeLogo.src = mode === "light" ? "./logo-light.png?v=3" : "./logo-dark.png?v=3";
  iconOptions.forEach(function(option) {
    var selected = option.getAttribute("data-icon-option") === mode;
    option.classList.toggle("selected", selected);
    option.setAttribute("aria-pressed", selected ? "true" : "false");
  });
  localStorage.setItem("goat_ai_app_icon", mode);
  if (nativeCall && window.AndroidIconSwitcher) {
    window.AndroidIconSwitcher.setIcon(mode);
  }
}
applyIcon(localStorage.getItem("goat_ai_app_icon") || "dark", false);
iconOptions.forEach(function(option) {
  option.onclick = function() {
    applyIcon(option.getAttribute("data-icon-option"), true);
  };
});

var uRaw = localStorage.getItem("goat_ai_user") || "null";
var uSaved = JSON.parse(uRaw);/* Full-screen history on phones; app opens on the chat */
(function () {
  var side = document.getElementById("sidebar");
  var phone = window.matchMedia("(max-width: 700px)");
  var style = document.createElement("style");
  style.textContent =
    ".history-back{display:none}" +
    "@media (max-width:700px){" +
    ".sidebar{position:fixed;inset:0;width:100%;z-index:90;border-right:none}" +
    ".sidebar.collapsed{display:none}" +
    ".history-back{display:block;background:none;border:none;color:inherit;" +
    "font-size:16px;font-weight:600;text-align:left;padding:8px 4px}" +
    "}";
  document.head.appendChild(style);

  function closeHistory() {
    if (phone.matches) side.classList.add("collapsed");
  }

  var back = document.createElement("button");
  back.type = "button";
  back.className = "history-back";
  back.textContent = "← Chat history";
  back.onclick = closeHistory;
  side.insertBefore(back, side.firstChild);

  document.getElementById("newChatBtn").addEventListener("click", closeHistory);
  document.getElementById("chatList").addEventListener("click", function (e) {
    if (e.target.closest(".chat-item")) closeHistory();
  });

  closeHistory();
})();
updateAccountUI(uSaved);
if (sessions.length) {
  localStorage.setItem("goat_ai_first_visit_greeting", "true");
  currentSessionId = sessions[0].id;
  renderSidebar();
  renderChat();
} else if (localStorage.getItem("goat_ai_first_visit_greeting") !== "true") {
  createNewSession();
  var firstVisitSession = getSession();
  firstVisitSession.messages.push({
    role: "ai",
    text: "Hi! I'm GOAT AI, created by Jaskeerat Singh. How can I help you today?",
    thoughtTime: "0.9s"
  });
  localStorage.setItem("goat_ai_first_visit_greeting", "true");
  saveSessions();
  renderSidebar();
  renderChat();
} else {
  createNewSession();
}
initAuth();
