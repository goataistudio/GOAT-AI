window.onerror = function(msg, url, line) {
  var b = document.getElementById("errBar");
  if (b) {
    b.style.display = "block";
    b.textContent = "JS Error (line " + line + "): " + msg;
  }
};

var PROXY_URL = "https://goat-ai-proxy." +
  "keeratsingh783" + ".workers.dev";
var AUTH_ID = "999943880620-" +
  "pcnkdm0i9biempndim9jkia4nghl1k48" +
  ".apps.googleusercontent.com";

var sTag = document.createElement("script");
sTag.src = "https://accounts." +
  "google.com" + "/gsi/client";
sTag.async = true;
document.head.appendChild(sTag);

var pendingFiles = [];
var currentSessionId = null;
var isSending = false;
var lastGreetingIdx = -1;
var activeTool = "";
var currentMode = localStorage.getItem("goat_ai_mode") || "auto";
var sessions = [];
try {
  var rawS = localStorage.getItem("goat_ai_sessions");
  var saved = JSON.parse(rawS);
  if (Array.isArray(saved)) sessions = saved;
} catch (e) {}

var modeWrap = document.getElementById("modeWrap");
var modePillBtn = document.getElementById("modePillBtn");
var modePillText = document.getElementById("modePillText");
var modeLabels = { light: "Light", auto: "Auto", pro: "Pro" };

function selectMode(mode) {
  if (!modeLabels[mode]) mode = "auto";
  currentMode = mode;
  localStorage.setItem("goat_ai_mode", mode);
  modePillText.textContent = modeLabels[mode];
  var opts = document.querySelectorAll(".mode-opt");
  opts.forEach(function(b) {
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
  research: "Deep Research",
  canvas: "Canvas / Code",
  search: "Fact-Check"
};

function setTool(tool) {
  activeTool = tool || "";
  var bar = document.getElementById("activeToolBar");
  var lbl = document.getElementById("activeToolName");
  if (activeTool && toolNames[activeTool]) {
    lbl.textContent = toolNames[activeTool];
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

var canvasPane = document.getElementById("canvasPane");
var canvasEditor = document.getElementById("canvasEditor");
var canvasPreview = document.getElementById("canvasPreview");

function openCanvasWithCode(code) {
  canvasEditor.value = code || "";
  canvasPane.classList.add("open");
  showCanvasTab("code");
}

function showCanvasTab(tab) {
  var isPrev = tab === "preview";
  var cBtn = document.getElementById("tabCodeBtn");
  var pBtn = document.getElementById("tabPreviewBtn");
  cBtn.classList.toggle("active", !isPrev);
  pBtn.classList.toggle("active", isPrev);
  canvasEditor.style.display = isPrev ? "none" : "block";
  canvasPreview.style.display = isPrev ? "block" : "none";
  if (isPrev) canvasPreview.srcdoc = canvasEditor.value;
}

document.getElementById("toggleCanvasBtn").onclick = function() {
  canvasPane.classList.toggle("open");
};
document.getElementById("closeCanvasBtn").onclick = function() {
  canvasPane.classList.remove("open");
};
document.getElementById("tabCodeBtn").onclick = function() {
  showCanvasTab("code");
};
document.getElementById("tabPreviewBtn").onclick = function() {
  showCanvasTab("preview");
};
document.getElementById("copyCanvasBtn").onclick = function() {
  navigator.clipboard.writeText(canvasEditor.value);
  var btn = document.getElementById("copyCanvasBtn");
  btn.textContent = "Copied";
  setTimeout(function() { btn.textContent = "Copy"; }, 1200);
};

function getEffectiveMode(text, files) {
  if (currentMode === "light" || currentMode === "pro") {
    return currentMode;
  }
  if ((files && files.length) || text.length > 140) {
    return "pro";
  }
  return "light";
}

function esc(str) {
  var s = String(str);
  s = s.replace(/&/g, "&amp;");
  s = s.replace(/</g, "&lt;");
  s = s.replace(/>/g, "&gt;");
  return s;
}

function renderMd(text) {
  var blocks = [];
  var rawCodes = [];
  var fence = new RegExp("```(\\w*)\\n?([\\s\\S]*?)```", "g");
  var out = text.replace(fence, function(_, l, c) {
    var idx = blocks.length;
    var clean = c.replace(/\n\$/, "");
    rawCodes.push(clean);
    var h = '<div class="code-wrap"><div class="code-head">';
    h += "<span>" + esc(l || "code") + "</span>";
    h += '<button type="button" class="code-open-btn" ';
    h += 'data-cidx="' + idx + '">Open in Canvas</button>';
    h += "</div><pre><code>" + esc(clean);
    h += "</code></pre></div>";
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
  return { html: html, codes: rawCodes };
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
      messages: s.messages.map(function(m) {
        return {
          role: m.role,
          text: m.text,
          thoughtTime: m.thoughtTime || ""
        };
      })
    };
  });
  localStorage.setItem("goat_ai_sessions", JSON.stringify(safe));
}

function createNewSession() {
  var id = "chat_" + Date.now();
  sessions.unshift({ id: id, title: "New Chat", messages: [] });
  currentSessionId = id;
  saveSessions();
  renderSidebar();
  renderChat();
}

function getSession() {
  var s = sessions.find(function(x) {
    return x.id === currentSessionId;
  });
  if (!s) {
    createNewSession();
    s = sessions[0];
  }
  return s;
}

function renderSidebar() {
  var list = document.getElementById("chatList");
  var qEl = document.getElementById("searchChats");
  var q = (qEl.value || "").toLowerCase();
  list.innerHTML = "";
  sessions.forEach(function(s) {
    if (q && s.title.toLowerCase().indexOf(q) === -1) return;
    var item = document.createElement("div");
    var act = s.id === currentSessionId ? " active" : "";
    item.className = "chat-item" + act;
    var span = document.createElement("span");
    span.textContent = s.title;
    var del = document.createElement("button");
    del.className = "del-chat-btn";
    del.textContent = "✕";
    del.onclick = function(e) {
      e.stopPropagation();
      sessions = sessions.filter(function(x) {
        return x.id !== s.id;
      });
      if (!sessions.length) createNewSession();
      else {
        currentSessionId = sessions[0].id;
        saveSessions();
        renderSidebar();
        renderChat();
      }
    };
    item.appendChild(span);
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
    var atts = m.attachments || [];
    var tt = m.thoughtTime || "";
    appendMsg(m.role, m.text, atts, tt, idx);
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

function appendMsg(role, text, files, thoughtTime, msgIdx) {
  var chat = document.getElementById("chat");
  document.getElementById("welcome").style.display = "none";
  chat.style.display = "flex";

  var row = document.createElement("div");
  var rCls = role === "user" ? "user-row" : "ai-row";
  row.className = "msg-row " + rCls;

  var div = document.createElement("div");
  div.className = "msg " + role;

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
    var rendered = renderMd(text || "");
    box.innerHTML = rendered.html;
    box.querySelectorAll(".code-open-btn").forEach(function(btn) {
      btn.onclick = function() {
        var ci = Number(btn.getAttribute("data-cidx"));
        openCanvasWithCode(rendered.codes[ci] || "");
      };
    });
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
    outBox.style.display = "block";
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
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.initialize({
      client_id: AUTH_ID,
      callback: handleAuth
    });
    var btnBox = document.getElementById("googleBtnContainer");
    google.accounts.id.renderButton(
      btnBox,
      { theme: "outline", size: "large", width: "300" }
    );
  } else {
    setTimeout(initAuth, 300);
  }
}

document.querySelectorAll(".chip-btn[data-prompt]").forEach(function(b) {
  b.onclick = function() {
    var t = b.getAttribute("data-tool");
    if (t) setTool(t);
    var inp = document.getElementById("input");
    inp.value = b.getAttribute("data-prompt");
    inp.focus();
  };
});
document.getElementById("chipFilesBtn").onclick = function() {
  document.getElementById("fileInput").click();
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

var guestBtn = document.getElementById("saveGuestNameBtn");
guestBtn.onclick = function() {
  var v = document.getElementById("preLoginNameInput").value.trim();
  localStorage.setItem("goat_ai_preferred_name", v);
  updateAccountUI(null);
  guestBtn.textContent = "Saved!";
  setTimeout(function() { guestBtn.textContent = "Save"; }, 1200);
};
var nameBtn = document.getElementById("saveNameBtn");
nameBtn.onclick = function() {
  var v = document.getElementById("preferredNameInput").value.trim();
  localStorage.setItem("goat_ai_preferred_name", v);
  var uRaw = localStorage.getItem("goat_ai_user") || "null";
  updateAccountUI(JSON.parse(
