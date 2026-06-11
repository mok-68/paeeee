const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberInput = document.getElementById("remember");
    const statusMessage = document.getElementById("statusMessage");
    const savedUser = window.Dek69App.getCurrentUser();

    if (savedUser && savedUser.email) {
      emailInput.value = savedUser.email;
      rememberInput.checked = true;
    }

    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value.trim();
      const emailPattern = /^[a-z0-9._%+-]+@msu\.ac\.th$/i;

      if (!email || !password) {
        showStatus("กรุณากรอกอีเมลมหาวิทยาลัยและรหัสผ่านให้ครบถ้วน", "error");
        return;
      }

      if (!emailPattern.test(email)) {
        showStatus("ใช้อีเมลมหาวิทยาลัยเท่านั้น โดยต้องลงท้ายด้วย @msu.ac.th", "error");
        emailInput.focus();
        return;
      }

      window.Dek69App.setCurrentUser({
        email,
        remember: rememberInput.checked
      });

      showStatus("ตรวจสอบสำเร็จ กำลังเข้าสู่หน้าสุ่มพี่รหัส...", "success");
      window.setTimeout(() => {
        window.location.href = "./dek69/index.html";
      }, 650);
    });

    function showStatus(message, type) {
      statusMessage.textContent = message;
      statusMessage.className = "status-message " + type;
    }