(function () {
  const toast = document.querySelector(".toast");
  const emailButtons = document.querySelectorAll(".email-btn");
  let toastTimer;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove("show");
    }, 1800);
  }

  function copyEmail(email) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(email).then(
        function () {
          showToast("이메일 주소를 복사했습니다.");
        },
        function () {
          fallbackCopy(email);
        }
      );
      return;
    }
    fallbackCopy(email);
  }

  function fallbackCopy(email) {
    const field = document.createElement("textarea");
    field.value = email;
    field.setAttribute("readonly", "");
    field.style.position = "absolute";
    field.style.left = "-9999px";
    document.body.appendChild(field);
    field.select();
    try {
      document.execCommand("copy");
      showToast("이메일 주소를 복사했습니다.");
    } catch (error) {
      window.location.href = "mailto:" + email;
    }
    document.body.removeChild(field);
  }

  emailButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      copyEmail(button.dataset.email);
    });
  });

  const experienceItems = document.querySelectorAll(".experience-item");

  function closeExperience(item) {
    const toggle = item.querySelector(".experience-toggle");
    const panel = item.querySelector(".experience-panel");
    item.classList.remove("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    if (panel) panel.hidden = true;
  }

  function openExperience(item) {
    experienceItems.forEach(function (other) {
      if (other !== item) closeExperience(other);
    });
    const toggle = item.querySelector(".experience-toggle");
    const panel = item.querySelector(".experience-panel");
    item.classList.add("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "true");
    if (panel) panel.hidden = false;
  }

  experienceItems.forEach(function (item) {
    const toggle = item.querySelector(".experience-toggle");
    if (!toggle) return;

    toggle.addEventListener("click", function () {
      if (item.classList.contains("is-open")) {
        closeExperience(item);
      } else {
        openExperience(item);
      }
    });
  });

  const filterButtons = document.querySelectorAll(".field-filter");

  function applyFilter(filter) {
    filterButtons.forEach(function (button) {
      const active = button.dataset.filter === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    experienceItems.forEach(function (item) {
      const tags = (item.getAttribute("data-tags") || "").split(/\s+/);
      const show = filter === "all" || tags.indexOf(filter) !== -1;
      item.classList.toggle("is-hidden", !show);
      if (!show) closeExperience(item);
    });
  }

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      applyFilter(button.dataset.filter);
    });
  });

  document.querySelectorAll(".detail-tabs").forEach(function (tablist) {
    const tabs = Array.prototype.slice.call(tablist.querySelectorAll(".detail-tab"));

    function activateTab(nextTab, moveFocus) {
      tabs.forEach(function (tab) {
        const selected = tab === nextTab;
        tab.classList.toggle("is-active", selected);
        tab.setAttribute("aria-selected", selected ? "true" : "false");
        const panel = document.getElementById(tab.getAttribute("aria-controls"));
        if (!panel) return;
        panel.classList.toggle("is-active", selected);
        panel.hidden = !selected;
      });
      if (moveFocus) nextTab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function (event) {
        event.stopPropagation();
        activateTab(tab, false);
      });

      tab.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const offset = event.key === "ArrowRight" ? 1 : -1;
        const nextIndex = (index + offset + tabs.length) % tabs.length;
        activateTab(tabs[nextIndex], true);
      });
    });
  });

  const navLinks = document.querySelectorAll(".side-nav a");
  const navSections = [];

  navLinks.forEach(function (link) {
    const target = document.querySelector(link.getAttribute("href"));
    if (target) navSections.push({ link: link, target: target });
  });

  function setActiveNav(id) {
    navLinks.forEach(function (link) {
      const active = link.getAttribute("href") === "#" + id;
      link.classList.toggle("is-active", active);
    });
  }

  if (navSections.length && "IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(
      function (entries) {
        const visible = entries
          .filter(function (entry) {
            return entry.isIntersecting;
          })
          .sort(function (a, b) {
            return b.intersectionRatio - a.intersectionRatio;
          });
        if (!visible.length) return;
        setActiveNav(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] }
    );

    navSections.forEach(function (item) {
      navObserver.observe(item.target);
    });
  }

  if (window.location.hash) {
    setActiveNav(window.location.hash.slice(1));
  } else {
    setActiveNav("about");
  }

  const blocks = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.style.animationPlayState = "running";
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    blocks.forEach(function (block) {
      block.style.animationPlayState = "paused";
      observer.observe(block);
    });
  }

  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const loginError = document.getElementById("login-error");
  const signupError = document.getElementById("signup-error");
  const guestBox = document.querySelector(".auth-guest");
  const userBox = document.querySelector(".auth-user");
  const userName = document.querySelector(".auth-user-name");
  const logoutBtn = document.getElementById("logout-btn");
  const onAuthPage = Boolean(document.querySelector(".auth-page"));

  function setError(el, message) {
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = message;
  }

  function renderUser(user) {
    if (user) {
      if (guestBox) guestBox.hidden = true;
      if (userBox) userBox.hidden = false;
      if (userName) userName.textContent = user.name + " 님";
    } else {
      if (guestBox) guestBox.hidden = false;
      if (userBox) userBox.hidden = true;
      if (userName) userName.textContent = "";
    }
  }

  function api(path, options) {
    return fetch(path, Object.assign({ credentials: "include" }, options)).then(function (response) {
      return response.json().then(function (data) {
        return { ok: response.ok, status: response.status, data: data };
      });
    });
  }

  function goHome() {
    window.location.href = "/";
  }

  function loadSession() {
    return api("/api/me")
      .then(function (result) {
        const user = result.data && result.data.user;
        renderUser(user);
        if (user && onAuthPage) {
          goHome();
        }
      })
      .catch(function () {
        renderUser(null);
      });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      setError(loginError, "");
      const formData = new FormData(loginForm);
      api("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      })
        .then(function (result) {
          if (!result.ok) {
            setError(loginError, result.data.error || "로그인에 실패했습니다.");
            return;
          }
          goHome();
        })
        .catch(function () {
          setError(loginError, "서버에 연결할 수 없습니다. npm start로 실행해 주세요.");
        });
    });
  }

  if (signupForm) {
    signupForm.addEventListener("submit", function (event) {
      event.preventDefault();
      setError(signupError, "");
      const formData = new FormData(signupForm);
      api("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      })
        .then(function (result) {
          if (!result.ok) {
            setError(signupError, result.data.error || "회원가입에 실패했습니다.");
            return;
          }
          goHome();
        })
        .catch(function () {
          setError(signupError, "서버에 연결할 수 없습니다. npm start로 실행해 주세요.");
        });
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      api("/api/logout", { method: "POST" })
        .then(function () {
          renderUser(null);
          showToast("로그아웃했습니다.");
        })
        .catch(function () {
          showToast("로그아웃에 실패했습니다.");
        });
    });
  }

  loadSession();
})();
